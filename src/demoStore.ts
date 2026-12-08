import { Timestamp } from 'firebase/firestore';
import {
  AuthorizedUser,
  CaseItem,
  ConsultationItem,
  DEFAULT_NOTIFICATION_SETTINGS,
  DEFAULT_PRINT_SETTINGS,
  DoctorProfile,
  NotificationLog,
  NotificationRun,
  NotificationSettings,
  PrintSettings,
  ProcedureItem,
  ProcedureType,
} from './types';
import { getTodayBucharest } from './utils/dates';

export const isDemoPreviewMode = import.meta.env.VITE_DEMO_PREVIEW === 'true';

const STORAGE_KEY = 'program_operator_demo_preview_v1';
const AUTH_KEY = 'program_operator_demo_auth_uid_v1';
const EVENT_NAME = 'demo-store-updated';

export interface DemoUserAccount extends AuthorizedUser {
  password: string;
}

interface DemoState {
  cases: CaseItem[];
  consultations: ConsultationItem[];
  doctors: DoctorProfile[];
  procedureTypes: ProcedureType[];
  procedures: ProcedureItem[];
  users: DemoUserAccount[];
  notificationSettings: NotificationSettings;
  printSettings: PrintSettings;
  notificationRuns: Record<string, NotificationRun>;
  notificationDispatches: Record<
    string,
    {
      targetDate: string;
      doctorId: string;
      doctorName: string;
      doctorEmail: string;
      lastNotifiedCount: number;
    }
  >;
  notificationLogs: NotificationLog[];
}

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

function nowTs(): Timestamp {
  return Timestamp.now();
}

function createInitialState(): DemoState {
  const today = getTodayBucharest();
  const ts = nowTs();

  return {
    doctors: [
      {
        id: 'doc-exemplu-a',
        lastName: 'Exemplu',
        firstName: 'Andrei',
        displayTitle: 'Dr. Exemplu A',
        email: 'dr.exemplu.a@exemplu.ro',
        phone: '0700 000 001',
        active: true,
        createdAt: ts,
        updatedAt: ts,
      },
      {
        id: 'doc-exemplu-b',
        lastName: 'Exemplu',
        firstName: 'Bianca',
        displayTitle: 'Dr. Exemplu B',
        email: 'dr.exemplu.b@exemplu.ro',
        phone: '0700 000 002',
        active: true,
        createdAt: ts,
        updatedAt: ts,
      },
      {
        id: 'doc-exemplu-c',
        lastName: 'Exemplu',
        firstName: 'Cristian',
        displayTitle: 'Dr. Exemplu C',
        email: 'dr.exemplu.c@exemplu.ro',
        phone: '0700 000 003',
        active: true,
        createdAt: ts,
        updatedAt: ts,
      },
      {
        id: 'doc-exemplu-d',
        lastName: 'Exemplu',
        firstName: 'Diana',
        displayTitle: 'Dr. Exemplu D',
        email: 'dr.exemplu.d@exemplu.ro',
        phone: '0700 000 004',
        active: true,
        createdAt: ts,
        updatedAt: ts,
      },
    ],
    procedureTypes: [
      { id: 'type-histeroscopie', name: 'Histeroscopie', active: true },
      { id: 'type-laparoscopie', name: 'Laparoscopie', active: true },
      { id: 'type-obstetrica', name: 'Obstetrică', active: true },
      {
        id: 'type-chirurgie-clasica',
        name: 'Chirurgie ginecologică clasică',
        active: true,
      },
    ],
    procedures: [
      {
        id: 'proc-histeroscopie-operatorie',
        typeId: 'type-histeroscopie',
        name: 'Histeroscopie operatorie',
        active: true,
      },
      {
        id: 'proc-polipectomie-histeroscopica',
        typeId: 'type-histeroscopie',
        name: 'Polipectomie histeroscopică',
        active: true,
      },
      {
        id: 'proc-rezectie-sept',
        typeId: 'type-histeroscopie',
        name: 'Rezecție sept uterin histeroscopică',
        active: true,
      },
      {
        id: 'proc-chistectomie-laparoscopica',
        typeId: 'type-laparoscopie',
        name: 'Chistectomie ovariană laparoscopică',
        active: true,
      },
      {
        id: 'proc-miomectomie-laparoscopica',
        typeId: 'type-laparoscopie',
        name: 'Miomectomie laparoscopică',
        active: true,
      },
      {
        id: 'proc-cezariana',
        typeId: 'type-obstetrica',
        name: 'Operație cezariană segmentotransversală',
        active: true,
      },
      {
        id: 'proc-cerclaj',
        typeId: 'type-obstetrica',
        name: 'Cerclaj col uterin',
        active: true,
      },
      {
        id: 'proc-histerectomie-totala',
        typeId: 'type-chirurgie-clasica',
        name: 'Histerectomie totală cu anexectomie bilaterală',
        active: true,
      },
      {
        id: 'proc-conizatie',
        typeId: 'type-chirurgie-clasica',
        name: 'Conizație col uterin',
        active: true,
      },
    ],
    notificationSettings: { ...DEFAULT_NOTIFICATION_SETTINGS },
    printSettings: { ...DEFAULT_PRINT_SETTINGS },
    notificationRuns: {},
    notificationDispatches: {},
    notificationLogs: [],
    cases: [
      {
        id: 'demo-case-today-1',
        date: today,
        orderIndex: 1,
        status: 'scheduled',
        patientName: 'Pacientă demonstrativă A',
        age: 45,
        diagnosis: 'Diagnostic demonstrativ',
        procedures: [
          {
            procedureId: 'proc-histeroscopie-operatorie',
            typeId: 'type-histeroscopie',
            typeName: 'Histeroscopie',
            name: 'Histeroscopie operatorie',
          },
        ],
        team: [
          {
            doctorId: 'doc-exemplu-a',
            displayTitle: 'Dr. Exemplu A',
            email: 'dr.exemplu.a@exemplu.ro',
            isPrimary: true,
          },
          {
            doctorId: 'doc-exemplu-b',
            displayTitle: 'Dr. Exemplu B',
            email: 'dr.exemplu.b@exemplu.ro',
            isPrimary: false,
          },
        ],
        doctorIds: ['doc-exemplu-a', 'doc-exemplu-b'],
        createdByUid: 'demo-staff-1',
        createdByEmail: 'programare@exemplu.ro',
        createdByName: 'Personal Programare Demo',
        createdAt: ts,
        updatedByUid: 'demo-staff-1',
        updatedByEmail: 'programare@exemplu.ro',
        updatedByName: 'Personal Programare Demo',
        updatedAt: ts,
      },
    ],
    consultations: createInitialConsultations(today, ts),
    users: createInitialUsers(ts),
  };
}

function createInitialUsers(ts: Timestamp): DemoUserAccount[] {
  return [
    {
      uid: 'master-derselas',
      username: 'Derselas',
      email: 'derselas@program-operator.ro',
      password: 'D3rs3las8$',
      displayName: 'Derselas',
      role: 'admin',
      staffCategory: 'Master',
      active: true,
      createdAt: ts,
    },
    {
      uid: 'demo-staff-1',
      username: 'programare',
      email: 'programare@exemplu.ro',
      password: 'ParolaDemo2026!',
      displayName: 'Asist. Programare Demo',
      role: 'staff',
      staffCategory: 'Asistent',
      active: true,
      createdAt: ts,
    },
  ];
}

function createInitialConsultations(today: string, ts: Timestamp): ConsultationItem[] {
  return [
    {
      id: 'demo-consult-today-1',
      date: today,
      time: '09:30',
      status: 'scheduled',
      patientName: 'Pacientă consultație demonstrativă B',
      age: 34,
      phone: '0700 111 222',
      doctorId: 'doc-exemplu-a',
      doctorDisplayTitle: 'Dr. Exemplu A',
      doctorEmail: 'dr.exemplu.a@exemplu.ro',
      reason: 'Polip endometrial suspect ecografic – evaluare pentru histeroscopie',
      linkedCaseId: null,
      linkedSurgeryDate: null,
      createdByUid: 'demo-staff-1',
      createdByEmail: 'programare@exemplu.ro',
      createdByName: 'Asist. Programare Demo',
      createdAt: ts,
      updatedByUid: 'demo-staff-1',
      updatedByEmail: 'programare@exemplu.ro',
      updatedByName: 'Asist. Programare Demo',
      updatedAt: ts,
    },
    {
      id: 'demo-consult-today-2',
      date: today,
      time: '11:00',
      status: 'completed',
      patientName: 'Pacientă consultație demonstrativă C',
      age: 29,
      phone: '0700 333 444',
      doctorId: 'doc-exemplu-b',
      doctorDisplayTitle: 'Dr. Exemplu B',
      doctorEmail: 'dr.exemplu.b@exemplu.ro',
      reason: 'Chist ovarian persistent 6 cm – indicație chirurgicală laparoscopică',
      linkedCaseId: null,
      linkedSurgeryDate: null,
      createdByUid: 'demo-staff-1',
      createdByEmail: 'programare@exemplu.ro',
      createdByName: 'Asist. Programare Demo',
      createdAt: ts,
      updatedByUid: 'demo-staff-1',
      updatedByEmail: 'programare@exemplu.ro',
      updatedByName: 'Asist. Programare Demo',
      updatedAt: ts,
    },
  ];
}

function reviveTimestamps(obj: unknown): unknown {
  if (!obj || typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) return obj.map(reviveTimestamps);
  const rec = obj as Record<string, unknown>;
  const keys = Object.keys(rec);
  const isSerializedTimestamp =
    typeof rec.seconds === 'number' &&
    typeof rec.nanoseconds === 'number' &&
    (keys.length === 2 ||
      (keys.length === 3 && rec.type === 'firestore/timestamp/1.0'));
  if (isSerializedTimestamp) {
    return new Timestamp(rec.seconds as number, rec.nanoseconds as number);
  }
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(rec)) {
    out[k] = reviveTimestamps(v);
  }
  return out;
}

export function getDemoState(): DemoState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const init = createInitialState();
      saveDemoState(init);
      return init;
    }
    const parsed = reviveTimestamps(JSON.parse(raw)) as DemoState;
    let mutated = false;
    if (!Array.isArray(parsed.consultations)) {
      parsed.consultations = createInitialConsultations(getTodayBucharest(), nowTs());
      mutated = true;
    }
    if (!Array.isArray(parsed.users) || parsed.users.length === 0) {
      parsed.users = createInitialUsers(nowTs());
      mutated = true;
    } else if (!parsed.users.some((u) => u.uid === 'master-derselas')) {
      parsed.users.unshift(createInitialUsers(nowTs())[0]);
      mutated = true;
    }
    if (mutated) saveDemoState(parsed);
    return parsed;
  } catch {
    const init = createInitialState();
    saveDemoState(init);
    return init;
  }
}

export function saveDemoState(state: DemoState) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  window.dispatchEvent(new Event(EVENT_NAME));
}

export function subscribeDemoState(cb: () => void): () => void {
  window.addEventListener(EVENT_NAME, cb);
  return () => window.removeEventListener(EVENT_NAME, cb);
}

export function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function getDemoAuthUser(): AuthorizedUser | null {
  const uid = localStorage.getItem(AUTH_KEY);
  if (!uid) return null;
  const state = getDemoState();
  const found = (state.users || []).find((u) => u.uid === uid && u.active !== false);
  if (!found) return null;
  const { password: _pw, ...profile } = found;
  return profile;
}

export function authenticateDemoUser(
  identifier: string,
  password: string
): AuthorizedUser | null {
  const idLower = identifier.trim().toLowerCase();
  const state = getDemoState();
  const found = (state.users || []).find(
    (u) =>
      u.active !== false &&
      u.password === password &&
      (u.email.toLowerCase() === idLower ||
        (u.username || '').toLowerCase() === idLower)
  );
  if (!found) return null;
  localStorage.setItem(AUTH_KEY, found.uid);
  const { password: _pw, ...profile } = found;
  return profile;
}

export function logoutDemoUser() {
  localStorage.removeItem(AUTH_KEY);
}

function formatDayMonthRO(dateStr: string): string {
  const [, m, d] = dateStr.split('-').map(Number);
  return `${d} ${ROMANIAN_MONTHS[(m || 1) - 1] ?? ''}`;
}

export function demoTriggerNotifications(targetDate: string) {
  const state = getDemoState();
  const settings = state.notificationSettings;
  const run = state.notificationRuns[targetDate];
  const mode: 'initial' | 'update' = run?.initialSentAt ? 'update' : 'initial';

  const activeCases = state.cases.filter(
    (c) => c.date === targetDate && c.status === 'scheduled'
  );
  const doctorsById = new Map(state.doctors.map((d) => [d.id, d]));

  const counts = new Map<
    string,
    { doctorId: string; displayTitle: string; email: string; count: number }
  >();

  for (const c of activeCases) {
    const seen = new Set<string>();
    for (const member of c.team || []) {
      if (seen.has(member.doctorId)) continue;
      seen.add(member.doctorId);
      const live = doctorsById.get(member.doctorId);
      const existing = counts.get(member.doctorId);
      if (existing) {
        existing.count += 1;
      } else {
        counts.set(member.doctorId, {
          doctorId: member.doctorId,
          displayTitle: live?.displayTitle || member.displayTitle,
          email: live?.email || member.email,
          count: 1,
        });
      }
    }
  }

  const allDoctorIds = new Set<string>([
    ...counts.keys(),
    ...Object.values(state.notificationDispatches)
      .filter((d) => d.targetDate === targetDate)
      .map((d) => d.doctorId),
  ]);

  let simulatedCount = 0;
  let skippedCount = 0;
  let errorCount = 0;
  const dayMonth = formatDayMonthRO(targetDate);

  for (const doctorId of allDoctorIds) {
    const cur = counts.get(doctorId);
    const dispatchKey = `${targetDate}_${doctorId}`;
    const prev = state.notificationDispatches[dispatchKey];
    const newCount = cur?.count ?? 0;
    const prevCount = prev?.lastNotifiedCount ?? 0;

    if (mode === 'initial' && newCount === 0) continue;
    if (mode === 'update' && newCount === prevCount) {
      skippedCount += 1;
      continue;
    }

    const doctorName = cur?.displayTitle || prev?.doctorName || 'Medic';
    const doctorEmail = cur?.email || prev?.doctorEmail || '';
    const deliveredTo = settings.testMode
      ? settings.testRecipientEmail
      : doctorEmail;

    const countLabel =
      newCount === 1
        ? '1 intervenție programată'
        : `${newCount} intervenții programate`;

    let subject =
      mode === 'initial'
        ? `Program operator – ${dayMonth} (${newCount} ${newCount === 1 ? 'intervenție' : 'intervenții'})`
        : newCount === 0
          ? `Actualizare program operator – ${dayMonth} (fără intervenții)`
          : `Actualizare program operator – ${dayMonth} (${newCount} ${newCount === 1 ? 'intervenție' : 'intervenții'})`;

    if (settings.testMode) subject = `[MOD TEST] ${subject}`;

    const mainLine =
      mode === 'initial'
        ? `Pentru mâine, ${dayMonth}, aveți ${countLabel} în Blocul Operator Obstetrică-Ginecologie.`
        : newCount === 0
          ? `Actualizare program operator: Pentru mâine, ${dayMonth}, nu mai aveți intervenții programate în Blocul Operator Obstetrică-Ginecologie.`
          : `Actualizare program operator: Pentru mâine, ${dayMonth}, aveți acum ${countLabel} în Blocul Operator Obstetrică-Ginecologie.`;

    const banner = settings.testMode
      ? `[MOD TEST – Destinatar real: ${doctorName} <${doctorEmail}>]\n\n`
      : '';

    const bodyPreview = `${banner}Bună ziua, ${doctorName},\n\n${mainLine}\n\nDetaliile clinice și lista pacientelor sunt disponibile exclusiv în aplicația internă a blocului operator.\n\nCu stimă,\nBlocul Operator Obstetrică-Ginecologie`;

    const hasError = !deliveredTo;
    if (hasError) errorCount += 1;
    else simulatedCount += 1;

    state.notificationDispatches[dispatchKey] = {
      targetDate,
      doctorId,
      doctorName,
      doctorEmail,
      lastNotifiedCount: hasError ? prevCount : newCount,
    };

    state.notificationLogs.unshift({
      id: makeId('log'),
      targetDate,
      doctorId,
      doctorName,
      doctorEmail,
      deliveredTo,
      count: newCount,
      previousCount: prevCount,
      kind: mode,
      testMode: settings.testMode,
      status: hasError ? 'error' : 'simulated',
      transportMode: 'local-simulated',
      subject,
      bodyPreview,
      error: hasError
        ? 'Adresa de e-mail pentru modul de test nu este configurată.'
        : null,
      triggeredBy: 'preview-demo',
      createdAt: nowTs(),
    });
  }

  state.notificationRuns[targetDate] = {
    targetDate,
    initialSentAt: run?.initialSentAt || nowTs(),
    lastRunAt: nowTs(),
    lastMode: mode,
    testMode: settings.testMode,
    lastSentCount: simulatedCount,
    lastErrorCount: errorCount,
    status: errorCount > 0 ? 'partial_error' : 'ok',
  };

  saveDemoState(state);

  return {
    targetDate,
    mode,
    testMode: settings.testMode,
    sentCount: 0,
    simulatedCount,
    skippedCount,
    errorCount,
  };
}
