import { useEffect, useState } from 'react';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  where,
} from 'firebase/firestore';
import { db } from '../firebase';
import {
  getDemoState,
  isDemoPreviewMode,
  subscribeDemoState,
} from '../demoStore';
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
} from '../types';

export function useScheduleData(
  selectedDate: string,
  consultationDate: string,
  enabled: boolean,
  isMasterAdmin: boolean
) {
  const [cases, setCases] = useState<CaseItem[]>([]);
  const [casesLoading, setCasesLoading] = useState(true);
  const [consultations, setConsultations] = useState<ConsultationItem[]>([]);
  const [consultationsLoading, setConsultationsLoading] = useState(true);
  const [authorizedUsers, setAuthorizedUsers] = useState<AuthorizedUser[]>([]);
  const [doctors, setDoctors] = useState<DoctorProfile[]>([]);
  const [procedureTypes, setProcedureTypes] = useState<ProcedureType[]>([]);
  const [procedures, setProcedures] = useState<ProcedureItem[]>([]);
  const [notificationSettings, setNotificationSettings] =
    useState<NotificationSettings>(DEFAULT_NOTIFICATION_SETTINGS);
  const [printSettings, setPrintSettings] =
    useState<PrintSettings>(DEFAULT_PRINT_SETTINGS);
  const [notificationRuns, setNotificationRuns] = useState<
    Record<string, NotificationRun>
  >({});
  const [notificationLogs, setNotificationLogs] = useState<NotificationLog[]>([]);

  useEffect(() => {
    if (!enabled) {
      setCases([]);
      setCasesLoading(false);
      setConsultations([]);
      setConsultationsLoading(false);
      setAuthorizedUsers([]);
      return;
    }

    if (isDemoPreviewMode) {
      const sync = () => {
        const s = getDemoState();
        setCases(
          s.cases
            .filter((c) => c.date === selectedDate)
            .sort((a, b) => a.orderIndex - b.orderIndex)
        );
        setConsultations(
          (s.consultations || [])
            .filter((c) => c.date === consultationDate)
            .sort((a, b) => (a.time || '').localeCompare(b.time || ''))
        );
        setAuthorizedUsers(
          (s.users || []).map(({ password: _pw, ...profile }) => profile)
        );
        setDoctors(
          [...s.doctors].sort((a, b) =>
            `${a.lastName} ${a.firstName}`.localeCompare(
              `${b.lastName} ${b.firstName}`,
              'ro'
            )
          )
        );
        setProcedureTypes(
          [...s.procedureTypes].sort((a, b) => a.name.localeCompare(b.name, 'ro'))
        );
        setProcedures(
          [...s.procedures].sort((a, b) => a.name.localeCompare(b.name, 'ro'))
        );
        setNotificationSettings(s.notificationSettings);
        setPrintSettings(s.printSettings);
        setNotificationRuns({ ...s.notificationRuns });
        setNotificationLogs([...s.notificationLogs]);
        setCasesLoading(false);
        setConsultationsLoading(false);
      };
      sync();
      return subscribeDemoState(sync);
    }

    setCasesLoading(true);
    const q = query(
      collection(db, 'cases'),
      where('date', '==', selectedDate)
    );

    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: CaseItem[] = snap.docs
          .map((d) => ({
            id: d.id,
            ...(d.data() as Omit<CaseItem, 'id'>),
          }))
          .sort((a, b) => (a.orderIndex ?? 0) - (b.orderIndex ?? 0));
        setCases(list);
        setCasesLoading(false);
      },
      (err) => {
        console.error('Eroare la încărcarea programului:', err);
        setCasesLoading(false);
      }
    );

    return () => unsub();
  }, [selectedDate, consultationDate, enabled]);

  useEffect(() => {
    if (!enabled || isDemoPreviewMode) return;

    setConsultationsLoading(true);
    const q = query(
      collection(db, 'consultations'),
      where('date', '==', consultationDate)
    );

    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: ConsultationItem[] = snap.docs
          .map((d) => ({
            id: d.id,
            ...(d.data() as Omit<ConsultationItem, 'id'>),
          }))
          .sort((a, b) => (a.time || '').localeCompare(b.time || ''));
        setConsultations(list);
        setConsultationsLoading(false);
      },
      (err) => {
        console.error('Eroare la încărcarea consultațiilor:', err);
        setConsultationsLoading(false);
      }
    );

    return () => unsub();
  }, [consultationDate, enabled]);

  useEffect(() => {
    if (!enabled || isDemoPreviewMode) return;

    const unsubDoctors = onSnapshot(collection(db, 'doctors'), (snap) => {
      const list: DoctorProfile[] = snap.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<DoctorProfile, 'id'>),
        }))
        .sort((a, b) =>
          `${a.lastName} ${a.firstName}`.localeCompare(
            `${b.lastName} ${b.firstName}`,
            'ro'
          )
        );
      setDoctors(list);
    });

    const unsubTypes = onSnapshot(collection(db, 'procedureTypes'), (snap) => {
      const list: ProcedureType[] = snap.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<ProcedureType, 'id'>),
        }))
        .sort((a, b) => a.name.localeCompare(b.name, 'ro'));
      setProcedureTypes(list);
    });

    const unsubProcs = onSnapshot(collection(db, 'procedures'), (snap) => {
      const list: ProcedureItem[] = snap.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<ProcedureItem, 'id'>),
        }))
        .sort((a, b) => a.name.localeCompare(b.name, 'ro'));
      setProcedures(list);
    });

    const unsubNotifSettings = onSnapshot(
      doc(db, 'settings', 'notifications'),
      (snap) => {
        if (snap.exists()) {
          setNotificationSettings({
            ...DEFAULT_NOTIFICATION_SETTINGS,
            ...(snap.data() as Partial<NotificationSettings>),
          });
        } else {
          setNotificationSettings(DEFAULT_NOTIFICATION_SETTINGS);
        }
      }
    );

    const unsubPrintSettings = onSnapshot(doc(db, 'settings', 'print'), (snap) => {
      if (snap.exists()) {
        setPrintSettings({
          ...DEFAULT_PRINT_SETTINGS,
          ...(snap.data() as Partial<PrintSettings>),
        });
      } else {
        setPrintSettings(DEFAULT_PRINT_SETTINGS);
      }
    });

    const unsubRuns = onSnapshot(collection(db, 'notificationRuns'), (snap) => {
      const map: Record<string, NotificationRun> = {};
      snap.docs.forEach((d) => {
        map[d.id] = d.data() as NotificationRun;
      });
      setNotificationRuns(map);
    });

    const logsQuery = query(
      collection(db, 'notificationLogs'),
      orderBy('createdAt', 'desc'),
      limit(60)
    );
    const unsubLogs = onSnapshot(logsQuery, (snap) => {
      const list: NotificationLog[] = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<NotificationLog, 'id'>),
      }));
      setNotificationLogs(list);
    });

    return () => {
      unsubDoctors();
      unsubTypes();
      unsubProcs();
      unsubNotifSettings();
      unsubPrintSettings();
      unsubRuns();
      unsubLogs();
    };
  }, [enabled]);

  useEffect(() => {
    if (!enabled || !isMasterAdmin || isDemoPreviewMode) {
      if (!isDemoPreviewMode) setAuthorizedUsers([]);
      return;
    }

    const unsubUsers = onSnapshot(collection(db, 'authorizedUsers'), (snap) => {
      const list: AuthorizedUser[] = snap.docs
        .map((d) => ({
          uid: d.id,
          ...(d.data() as Omit<AuthorizedUser, 'uid'>),
        }))
        .sort((a, b) => {
          if (a.role === 'admin' && b.role !== 'admin') return -1;
          if (b.role === 'admin' && a.role !== 'admin') return 1;
          return a.displayName.localeCompare(b.displayName, 'ro');
        });
      setAuthorizedUsers(list);
    });

    return () => unsubUsers();
  }, [enabled, isMasterAdmin]);

  return {
    cases,
    casesLoading,
    consultations,
    consultationsLoading,
    authorizedUsers,
    doctors,
    procedureTypes,
    procedures,
    notificationSettings,
    printSettings,
    notificationRuns,
    notificationLogs,
  };
}
