import { Timestamp } from 'firebase/firestore';

export type StaffCategory =
  | 'Master'
  | 'Medic'
  | 'Medic rezident'
  | 'Asistent'
  | 'Personal programare';

export interface AuthorizedUser {
  uid: string;
  username?: string;
  email: string;
  displayName: string;
  role: 'admin' | 'staff';
  staffCategory?: StaffCategory | string;
  active: boolean;
  createdAt?: Timestamp | null;
}

export interface DoctorProfile {
  id: string;
  lastName: string;
  firstName: string;
  displayTitle: string;
  email: string;
  phone?: string;
  active: boolean;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface ProcedureType {
  id: string;
  name: string;
  active: boolean;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface ProcedureItem {
  id: string;
  typeId: string;
  name: string;
  active: boolean;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface CaseProcedureSnapshot {
  procedureId: string;
  typeId: string;
  typeName: string;
  name: string;
}

export interface CaseTeamMember {
  doctorId: string;
  displayTitle: string;
  email: string;
  isPrimary: boolean;
}

export interface CaseItem {
  id: string;
  date: string; // YYYY-MM-DD
  orderIndex: number;
  status: 'scheduled' | 'cancelled';
  patientName: string;
  age: number | null;
  diagnosis: string;
  procedures: CaseProcedureSnapshot[];
  team: CaseTeamMember[];
  doctorIds: string[];
  createdByUid: string;
  createdByEmail: string;
  createdByName: string;
  createdAt?: Timestamp | null;
  updatedByUid: string;
  updatedByEmail: string;
  updatedByName: string;
  updatedAt?: Timestamp | null;
  cancelledAt?: Timestamp | null;
  cancelledByEmail?: string | null;
  cancelledByName?: string | null;
  sourceConsultationId?: string | null;
}

export type ConsultationStatus =
  | 'scheduled'
  | 'completed'
  | 'moved_to_surgery'
  | 'cancelled';

export interface ConsultationItem {
  id: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  status: ConsultationStatus;
  patientName: string;
  age: number | null;
  phone?: string;
  doctorId: string;
  doctorDisplayTitle: string;
  doctorEmail: string;
  reason: string; // Motiv consultație / Diagnostic prezumtiv / Observații
  linkedCaseId?: string | null;
  linkedSurgeryDate?: string | null;
  createdByUid: string;
  createdByEmail: string;
  createdByName: string;
  createdAt?: Timestamp | null;
  updatedByUid: string;
  updatedByEmail: string;
  updatedByName: string;
  updatedAt?: Timestamp | null;
  cancelledAt?: Timestamp | null;
  cancelledByEmail?: string | null;
  cancelledByName?: string | null;
}

export interface NotificationSettings {
  enabled: boolean;
  sendTime: string; // HH:mm
  timezone: string; // Europe/Bucharest
  testMode: boolean;
  testRecipientEmail: string;
}

export interface PrintSettings {
  leftRoleTitle: string;
  leftSignatoryName: string;
  rightRoleTitle: string;
  rightSignatoryName: string;
}

export interface NotificationRun {
  targetDate: string;
  initialSentAt?: Timestamp | null;
  lastRunAt?: Timestamp | null;
  lastMode?: 'initial' | 'update';
  testMode?: boolean;
  lastSentCount?: number;
  lastErrorCount?: number;
  status?: 'ok' | 'partial_error';
}

export interface NotificationLog {
  id: string;
  targetDate: string;
  doctorId: string;
  doctorName: string;
  doctorEmail: string;
  deliveredTo: string;
  count: number;
  previousCount?: number;
  kind: 'initial' | 'update';
  testMode: boolean;
  status: 'sent' | 'simulated' | 'error';
  transportMode?: 'smtp' | 'local-simulated';
  subject: string;
  bodyPreview: string;
  error?: string | null;
  triggeredBy?: string;
  createdAt?: Timestamp | null;
}

export const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettings = {
  enabled: true,
  sendTime: '16:00',
  timezone: 'Europe/Bucharest',
  testMode: true,
  testRecipientEmail: 'test-notificari@exemplu.ro',
};

export const DEFAULT_PRINT_SETTINGS: PrintSettings = {
  leftRoleTitle: 'Medic șef clinică,',
  leftSignatoryName: 'Prof. Univ. Dr. Exemplu Șef',
  rightRoleTitle: 'Medic coordonator bloc operator,',
  rightSignatoryName: 'Dr. Exemplu Coordonator',
};
