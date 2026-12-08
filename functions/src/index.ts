import * as admin from 'firebase-admin';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { onDocumentWritten } from 'firebase-functions/v2/firestore';
import { onCall, HttpsError } from 'firebase-functions/v2/https';
import {
  dispatchNotificationsForDate,
  getCurrentHHMMInTimezone,
  getDateInTimezone,
  getNotificationSettings,
  getTomorrowInTimezone,
} from './notifications';

if (!admin.apps.length) {
  admin.initializeApp();
}

const db = admin.firestore();
const REGION = 'europe-west1';

/**
 * Funcție programată (rulează pe server la fiecare 15 minute, chiar și când aplicația este închisă).
 * Verifică ora configurată în Europe/Bucharest (implicit 16:00) și trimite o singură notificare
 * inițială pe medic pentru programul zilei de mâine.
 */
export const scheduledDailyNotifications = onSchedule(
  {
    schedule: 'every 15 minutes',
    timeZone: 'Europe/Bucharest',
    region: REGION,
  },
  async () => {
    const settings = await getNotificationSettings(db);
    if (!settings.enabled) {
      return;
    }

    const nowHHMM = getCurrentHHMMInTimezone(new Date(), settings.timezone);
    if (nowHHMM < settings.sendTime) {
      return;
    }

    const tomorrow = getTomorrowInTimezone(settings.timezone);
    const runDoc = await db.collection('notificationRuns').doc(tomorrow).get();
    if (runDoc.exists && runDoc.data()?.initialSentAt) {
      // Notificarea inițială pentru mâine a fost deja trimisă.
      return;
    }

    await dispatchNotificationsForDate(db, tomorrow, {
      mode: 'initial',
      triggeredBy: 'scheduler',
    });
  }
);

/**
 * Trigger Firestore: dacă după trimiterea notificării inițiale pentru o dată se adaugă,
 * se mută, se modifică echipa sau se anulează un caz, trimite actualizare doar medicilor afectați.
 */
export const onCaseWritten = onDocumentWritten(
  {
    document: 'cases/{caseId}',
    region: REGION,
  },
  async (event) => {
    const beforeData = event.data?.before?.exists ? event.data.before.data() : null;
    const afterData = event.data?.after?.exists ? event.data.after.data() : null;

    const affectedDates = new Set<string>();
    if (typeof beforeData?.date === 'string' && beforeData.date) {
      affectedDates.add(beforeData.date);
    }
    if (typeof afterData?.date === 'string' && afterData.date) {
      affectedDates.add(afterData.date);
    }

    if (affectedDates.size === 0) return;

    const settings = await getNotificationSettings(db);
    if (!settings.enabled) return;

    const today = getDateInTimezone(new Date(), settings.timezone);

    for (const dateStr of affectedDates) {
      // Trimitem actualizări doar pentru zilele care nu au trecut (în special mâine)
      // și doar dacă notificarea inițială pentru acea zi a fost deja trimisă.
      if (dateStr <= today) continue;

      const runSnap = await db.collection('notificationRuns').doc(dateStr).get();
      if (!runSnap.exists || !runSnap.data()?.initialSentAt) {
        continue;
      }

      await dispatchNotificationsForDate(db, dateStr, {
        mode: 'update',
        triggeredBy: 'case-change',
      });
    }
  }
);

/**
 * Funcție apelabilă din interfață pentru a testa sau declanșa manual notificarea pentru o dată
 * (implicit mâine) fără a aștepta ora 16:00.
 */
export const triggerNotificationsNow = onCall(
  {
    region: REGION,
  },
  async (request) => {
    if (!request.auth) {
      throw new HttpsError('unauthenticated', 'Autentificarea este obligatorie.');
    }

    const authUserSnap = await db
      .collection('authorizedUsers')
      .doc(request.auth.uid)
      .get();

    const userRole = authUserSnap.data()?.role;
    if (
      !authUserSnap.exists ||
      authUserSnap.data()?.active !== true ||
      (userRole !== 'staff' && userRole !== 'admin')
    ) {
      throw new HttpsError(
        'permission-denied',
        'Nu aveți permisiunea de a declanșa notificările.'
      );
    }

    const settings = await getNotificationSettings(db);
    const requestedDate =
      typeof request.data?.targetDate === 'string' &&
      /^\d{4}-\d{2}-\d{2}$/.test(request.data.targetDate)
        ? request.data.targetDate
        : getTomorrowInTimezone(settings.timezone);

    const runSnap = await db.collection('notificationRuns').doc(requestedDate).get();
    const alreadyInitialSent = Boolean(runSnap.exists && runSnap.data()?.initialSentAt);
    const mode: 'initial' | 'update' = alreadyInitialSent ? 'update' : 'initial';

    const summary = await dispatchNotificationsForDate(db, requestedDate, {
      mode,
      triggeredBy: request.auth.token.email || request.auth.uid,
    });

    return summary;
  }
);
