import { FieldValue, Firestore, Timestamp } from 'firebase-admin/firestore';
import { sendEmail } from './mailer';

export interface NotificationSettings {
  enabled: boolean;
  sendTime: string; // HH:mm
  timezone: string; // Europe/Bucharest
  testMode: boolean;
  testRecipientEmail: string;
}

export const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettings = {
  enabled: true,
  sendTime: '16:00',
  timezone: 'Europe/Bucharest',
  testMode: true,
  testRecipientEmail: 'test-notificari@exemplu.ro',
};

const ROMANIAN_MONTHS = [
  'ianuarie',
  'februarie',
  'martie',
  'aprilie',
  'mai',
  'iunie',
  'iulie',
  'august',
  'septembrie',
  'octombrie',
  'noiembrie',
  'decembrie',
];

export function getDateInTimezone(date: Date, timeZone = 'Europe/Bucharest'): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);

  const year = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const month = parts.find((p) => p.type === 'month')?.value ?? '01';
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${year}-${month}-${day}`;
}

export function getCurrentHHMMInTimezone(date: Date, timeZone = 'Europe/Bucharest'): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(date);

  const hour = parts.find((p) => p.type === 'hour')?.value ?? '00';
  const minute = parts.find((p) => p.type === 'minute')?.value ?? '00';
  return `${hour}:${minute}`;
}

export function addDaysToDateString(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d + days));
  const yy = utc.getUTCFullYear();
  const mm = String(utc.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(utc.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export function getTomorrowInTimezone(timeZone = 'Europe/Bucharest'): string {
  const today = getDateInTimezone(new Date(), timeZone);
  return addDaysToDateString(today, 1);
}

export function formatRomanianDayMonth(dateStr: string): string {
  const [, m, d] = dateStr.split('-').map(Number);
  const monthName = ROMANIAN_MONTHS[(m || 1) - 1] ?? '';
  return `${d} ${monthName}`;
}

export async function getNotificationSettings(db: Firestore): Promise<NotificationSettings> {
  const snap = await db.collection('settings').doc('notifications').get();
  if (!snap.exists) {
    return { ...DEFAULT_NOTIFICATION_SETTINGS };
  }
  const data = snap.data() || {};
  return {
    enabled: data.enabled !== undefined ? Boolean(data.enabled) : DEFAULT_NOTIFICATION_SETTINGS.enabled,
    sendTime: typeof data.sendTime === 'string' && /^\d{2}:\d{2}$/.test(data.sendTime)
      ? data.sendTime
      : DEFAULT_NOTIFICATION_SETTINGS.sendTime,
    timezone: typeof data.timezone === 'string' && data.timezone.trim()
      ? data.timezone.trim()
      : DEFAULT_NOTIFICATION_SETTINGS.timezone,
    testMode: data.testMode !== undefined ? Boolean(data.testMode) : DEFAULT_NOTIFICATION_SETTINGS.testMode,
    testRecipientEmail: typeof data.testRecipientEmail === 'string' ? data.testRecipientEmail.trim() : '',
  };
}

interface DoctorCaseAggregate {
  doctorId: string;
  displayTitle: string;
  email: string;
  count: number;
}

interface CaseTeamMember {
  doctorId: string;
  displayTitle: string;
  email?: string;
  isPrimary?: boolean;
}

export async function computeDoctorCountsForDate(
  db: Firestore,
  targetDate: string
): Promise<Map<string, DoctorCaseAggregate>> {
  const casesSnap = await db
    .collection('cases')
    .where('date', '==', targetDate)
    .where('status', '==', 'scheduled')
    .get();

  const doctorsSnap = await db.collection('doctors').get();
  const doctorsById = new Map<string, { displayTitle: string; email: string }>();
  doctorsSnap.forEach((doc) => {
    const d = doc.data();
    doctorsById.set(doc.id, {
      displayTitle: String(d.displayTitle || `${d.lastName || ''} ${d.firstName || ''}`).trim(),
      email: String(d.email || '').trim(),
    });
  });

  const aggregates = new Map<string, DoctorCaseAggregate>();

  casesSnap.forEach((caseDoc) => {
    const data = caseDoc.data();
    const team: CaseTeamMember[] = Array.isArray(data.team) ? data.team : [];
    const seenInCase = new Set<string>();

    for (const member of team) {
      if (!member?.doctorId || seenInCase.has(member.doctorId)) continue;
      seenInCase.add(member.doctorId);

      const liveDoctor = doctorsById.get(member.doctorId);
      const displayTitle = liveDoctor?.displayTitle || member.displayTitle || 'Medic';
      const email = liveDoctor?.email || member.email || '';

      const existing = aggregates.get(member.doctorId);
      if (existing) {
        existing.count += 1;
      } else {
        aggregates.set(member.doctorId, {
          doctorId: member.doctorId,
          displayTitle,
          email,
          count: 1,
        });
      }
    }
  });

  return aggregates;
}

function buildEmailContent(params: {
  kind: 'initial' | 'update';
  targetDate: string;
  doctorDisplayTitle: string;
  doctorEmail: string;
  count: number;
  testMode: boolean;
}): { subject: string; text: string } {
  const dayMonth = formatRomanianDayMonth(params.targetDate);
  const countLabel =
    params.count === 1
      ? '1 intervenție programată'
      : `${params.count} intervenții programate`;

  let subject: string;
  let mainParagraph: string;

  if (params.kind === 'initial') {
    subject = `Program operator – ${dayMonth} (${params.count} ${params.count === 1 ? 'intervenție' : 'intervenții'})`;
    mainParagraph = `Pentru mâine, ${dayMonth}, aveți ${countLabel} în Blocul Operator Obstetrică-Ginecologie.`;
  } else if (params.count === 0) {
    subject = `Actualizare program operator – ${dayMonth} (fără intervenții)`;
    mainParagraph = `Actualizare program operator: Pentru mâine, ${dayMonth}, nu mai aveți intervenții programate în Blocul Operator Obstetrică-Ginecologie.`;
  } else {
    subject = `Actualizare program operator – ${dayMonth} (${params.count} ${params.count === 1 ? 'intervenție' : 'intervenții'})`;
    mainParagraph = `Actualizare program operator: Pentru mâine, ${dayMonth}, aveți acum ${countLabel} în Blocul Operator Obstetrică-Ginecologie.`;
  }

  const testBanner = params.testMode
    ? `[MOD TEST – Destinatar real: ${params.doctorDisplayTitle} <${params.doctorEmail || 'fără e-mail'}>]\n\n`
    : '';

  if (params.testMode) {
    subject = `[MOD TEST] ${subject}`;
  }

  // Nu includem niciodată numele pacientelor, diagnosticele sau detalii clinice în e-mail.
  const text = `${testBanner}Bună ziua, ${params.doctorDisplayTitle},\n\n${mainParagraph}\n\nDetaliile clinice și lista pacientelor sunt disponibile exclusiv în aplicația internă a blocului operator.\n\nCu stimă,\nBlocul Operator Obstetrică-Ginecologie`;

  return { subject, text };
}

export interface DispatchSummary {
  targetDate: string;
  mode: 'initial' | 'update';
  testMode: boolean;
  sentCount: number;
  simulatedCount: number;
  skippedCount: number;
  errorCount: number;
  recipients: Array<{
    doctorId: string;
    doctorName: string;
    doctorEmail: string;
    deliveredTo: string;
    count: number;
    kind: 'initial' | 'update';
    status: 'sent' | 'simulated' | 'error' | 'skipped';
    error?: string;
  }>;
}

export async function dispatchNotificationsForDate(
  db: Firestore,
  targetDate: string,
  options: { mode: 'initial' | 'update'; triggeredBy?: string }
): Promise<DispatchSummary> {
  const settings = await getNotificationSettings(db);
  const currentCounts = await computeDoctorCountsForDate(db, targetDate);

  const dispatchesSnap = await db
    .collection('notificationDispatches')
    .where('targetDate', '==', targetDate)
    .get();

  const existingDispatches = new Map<
    string,
    {
      doctorId: string;
      doctorName: string;
      doctorEmail: string;
      lastNotifiedCount: number;
      lastStatus: string;
      lastIdempotencyKey: string;
      updateSequence: number;
    }
  >();

  dispatchesSnap.forEach((doc) => {
    const d = doc.data();
    existingDispatches.set(String(d.doctorId), {
      doctorId: String(d.doctorId),
      doctorName: String(d.doctorName || 'Medic'),
      doctorEmail: String(d.doctorEmail || ''),
      lastNotifiedCount: Number(d.lastNotifiedCount ?? 0),
      lastStatus: String(d.lastStatus || ''),
      lastIdempotencyKey: String(d.lastIdempotencyKey || ''),
      updateSequence: Number(d.updateSequence ?? 0),
    });
  });

  const allDoctorIds = new Set<string>([
    ...currentCounts.keys(),
    ...existingDispatches.keys(),
  ]);

  const summary: DispatchSummary = {
    targetDate,
    mode: options.mode,
    testMode: settings.testMode,
    sentCount: 0,
    simulatedCount: 0,
    skippedCount: 0,
    errorCount: 0,
    recipients: [],
  };

  for (const doctorId of allDoctorIds) {
    const current = currentCounts.get(doctorId);
    const previous = existingDispatches.get(doctorId);

    const newCount = current?.count ?? 0;
    const prevCount = previous?.lastNotifiedCount ?? 0;
    const doctorName = current?.displayTitle || previous?.doctorName || 'Medic';
    const doctorEmail = current?.email || previous?.doctorEmail || '';

    // La trimiterea inițială notificăm doar medicii care au >= 1 intervenție.
    if (options.mode === 'initial' && newCount === 0) {
      continue;
    }

    // La actualizare notificăm doar medicii al căror număr de intervenții s-a modificat
    // (sau pentru care ultima trimitere a eșuat).
    if (
      options.mode === 'update' &&
      newCount === prevCount &&
      previous?.lastStatus !== 'error'
    ) {
      summary.skippedCount += 1;
      continue;
    }

    const deliveredTo = settings.testMode ? settings.testRecipientEmail : doctorEmail;
    const dispatchDocRef = db
      .collection('notificationDispatches')
      .doc(`${targetDate}_${doctorId}`);

    const idempotencyKey =
      options.mode === 'initial'
        ? `${targetDate}_${doctorId}_initial_c${newCount}_to_${deliveredTo}`
        : `${targetDate}_${doctorId}_update_from${prevCount}_to${newCount}_to_${deliveredTo}`;

    // Verificare tranzacțională pentru a preveni mesajele duplicate la reîncercări concurente.
    const shouldProceed = await db.runTransaction(async (tx) => {
      const snap = await tx.get(dispatchDocRef);
      if (snap.exists) {
        const data = snap.data() || {};
        if (
          data.lastIdempotencyKey === idempotencyKey &&
          data.lastStatus !== 'error'
        ) {
          return false;
        }
        if (
          options.mode === 'update' &&
          Number(data.lastNotifiedCount ?? 0) === newCount &&
          data.lastStatus !== 'error'
        ) {
          return false;
        }
      }

      tx.set(
        dispatchDocRef,
        {
          targetDate,
          doctorId,
          doctorName,
          doctorEmail,
          deliveredTo,
          pendingIdempotencyKey: idempotencyKey,
          lastStatus: 'sending',
          updatedAt: FieldValue.serverTimestamp(),
        },
        { merge: true }
      );
      return true;
    });

    if (!shouldProceed) {
      summary.skippedCount += 1;
      summary.recipients.push({
        doctorId,
        doctorName,
        doctorEmail,
        deliveredTo,
        count: newCount,
        kind: options.mode,
        status: 'skipped',
      });
      continue;
    }

    const { subject, text } = buildEmailContent({
      kind: options.mode,
      targetDate,
      doctorDisplayTitle: doctorName,
      doctorEmail,
      count: newCount,
      testMode: settings.testMode,
    });

    let sendResult: {
      status: 'sent' | 'simulated' | 'error';
      messageId?: string;
      error?: string;
      transportMode: 'smtp' | 'local-simulated';
    };

    if (!deliveredTo) {
      sendResult = {
        status: 'error',
        error: settings.testMode
          ? 'Adresa de e-mail pentru modul de test nu este configurată.'
          : `Medicul ${doctorName} nu are o adresă de e-mail configurată.`,
        transportMode: 'local-simulated',
      };
    } else {
      sendResult = await sendEmail({
        to: deliveredTo,
        subject,
        text,
      });
    }

    const finalStatus = sendResult.status;

    await dispatchDocRef.set(
      {
        targetDate,
        doctorId,
        doctorName,
        doctorEmail,
        deliveredTo,
        lastNotifiedCount: finalStatus === 'error' ? prevCount : newCount,
        lastKind: options.mode,
        lastStatus: finalStatus,
        lastIdempotencyKey: idempotencyKey,
        lastError: sendResult.error || null,
        updateSequence: (previous?.updateSequence ?? 0) + 1,
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true }
    );

    await db.collection('notificationLogs').add({
      targetDate,
      doctorId,
      doctorName,
      doctorEmail,
      deliveredTo,
      count: newCount,
      previousCount: prevCount,
      kind: options.mode,
      testMode: settings.testMode,
      status: finalStatus,
      transportMode: sendResult.transportMode,
      subject,
      bodyPreview: text,
      messageId: sendResult.messageId || null,
      error: sendResult.error || null,
      idempotencyKey,
      triggeredBy: options.triggeredBy || 'system',
      createdAt: FieldValue.serverTimestamp(),
    });

    if (finalStatus === 'sent') summary.sentCount += 1;
    else if (finalStatus === 'simulated') summary.simulatedCount += 1;
    else summary.errorCount += 1;

    summary.recipients.push({
      doctorId,
      doctorName,
      doctorEmail,
      deliveredTo,
      count: newCount,
      kind: options.mode,
      status: finalStatus,
      error: sendResult.error,
    });
  }

  const runRef = db.collection('notificationRuns').doc(targetDate);
  const runSnap = await runRef.get();
  const runUpdate: Record<string, unknown> = {
    targetDate,
    lastRunAt: Timestamp.now(),
    lastMode: options.mode,
    testMode: settings.testMode,
    lastSentCount: summary.sentCount + summary.simulatedCount,
    lastErrorCount: summary.errorCount,
    status: summary.errorCount > 0 ? 'partial_error' : 'ok',
  };

  if (options.mode === 'initial' || !runSnap.exists || !runSnap.data()?.initialSentAt) {
    runUpdate.initialSentAt = Timestamp.now();
  }

  await runRef.set(runUpdate, { merge: true });

  return summary;
}
