import React, { useState } from 'react';
import {
  Timestamp,
  addDoc,
  collection,
  doc,
  getDocs,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db } from './firebase';
import {
  getDemoState,
  isDemoPreviewMode,
  makeId,
  saveDemoState,
} from './demoStore';
import { useAuth } from './hooks/useAuth';
import { useScheduleData } from './hooks/useScheduleData';
import { CaseItem, ConsultationItem } from './types';
import { formatDateDDMMYYYY, getTodayBucharest } from './utils/dates';
import { LoginView } from './components/LoginView';
import { ActiveTab, Header } from './components/Header';
import { ScheduleView } from './components/ScheduleView';
import { ConsultationsView } from './components/ConsultationsView';
import {
  ConsultationFormPayload,
  ConsultationModal,
} from './components/ConsultationModal';
import { CaseFormPayload, CaseModal } from './components/CaseModal';
import { PrintableSheet, PrintSheetModal } from './components/PrintSheetModal';
import { DoctorsView } from './components/DoctorsView';
import { CatalogView } from './components/CatalogView';
import { SettingsView } from './components/SettingsView';
import { UsersView } from './components/UsersView';

export function App() {
  const {
    firebaseUser,
    staffProfile,
    loading: authLoading,
    unauthorizedError,
    login,
    logout,
  } = useAuth();

  const [activeTab, setActiveTab] = useState<ActiveTab>('consultations');
  const [selectedDate, setSelectedDate] = useState<string>(getTodayBucharest());
  const [consultationDate, setConsultationDate] = useState<string>(
    getTodayBucharest()
  );
  const [caseModalOpen, setCaseModalOpen] = useState(false);
  const [editingCase, setEditingCase] = useState<CaseItem | null>(null);
  const [transferringConsultation, setTransferringConsultation] =
    useState<ConsultationItem | null>(null);
  const [consultationModalOpen, setConsultationModalOpen] = useState(false);
  const [editingConsultation, setEditingConsultation] =
    useState<ConsultationItem | null>(null);
  const [printPreviewOpen, setPrintPreviewOpen] = useState(false);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  const isAuthorized = Boolean(firebaseUser && staffProfile);
  const isMasterAdmin = staffProfile?.role === 'admin';

  const {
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
  } = useScheduleData(selectedDate, consultationDate, isAuthorized, isMasterAdmin);

  if (authLoading) {
    return (
      <div className="login-page">
        <div className="login-card" style={{ textAlign: 'center' }}>
          Se încarcă aplicația...
        </div>
      </div>
    );
  }

  if (!isAuthorized || !staffProfile) {
    return (
      <LoginView
        onLogin={login}
        onLogout={logout}
        isSignedInUnauthorized={Boolean(firebaseUser && !staffProfile)}
        unauthorizedError={unauthorizedError}
      />
    );
  }

  const getNextOrderIndexForDate = async (dateStr: string): Promise<number> => {
    const q = query(
      collection(db, 'cases'),
      where('date', '==', dateStr)
    );
    const snap = await getDocs(q);
    let maxIdx = 0;
    snap.forEach((d) => {
      const data = d.data();
      if (data.status === 'scheduled') {
        const idx = Number(data.orderIndex || 0);
        if (idx > maxIdx) maxIdx = idx;
      }
    });
    return maxIdx + 1;
  };

  const handleSaveCase = async (
    payload: CaseFormPayload,
    existing?: CaseItem | null
  ) => {
    setStatusBanner(null);
    const doctorIds = payload.team.map((m) => m.doctorId);

    if (isDemoPreviewMode) {
      const state = getDemoState();
      const now = Timestamp.now();
      const maxForDate = state.cases
        .filter((c) => c.date === payload.date && c.status === 'scheduled')
        .reduce((max, c) => Math.max(max, c.orderIndex), 0);

      if (existing) {
        const dateChanged = existing.date !== payload.date;
        const wasCancelled = existing.status === 'cancelled';
        const nextOrderIndex =
          dateChanged || wasCancelled ? maxForDate + 1 : existing.orderIndex;

        state.cases = state.cases.map((c) =>
          c.id === existing.id
            ? {
                ...c,
                date: payload.date,
                orderIndex: nextOrderIndex,
                status: 'scheduled',
                patientName: payload.patientName,
                age: payload.age,
                diagnosis: payload.diagnosis,
                procedures: payload.procedures,
                team: payload.team,
                doctorIds,
                cancelledAt: null,
                cancelledByEmail: null,
                cancelledByName: null,
                updatedByUid: staffProfile.uid,
                updatedByEmail: staffProfile.email,
                updatedByName: staffProfile.displayName,
                updatedAt: now,
              }
            : c
        );
        if (dateChanged && existing.sourceConsultationId) {
          state.consultations = (state.consultations || []).map((cons) =>
            cons.id === existing.sourceConsultationId
              ? { ...cons, linkedSurgeryDate: payload.date, updatedAt: now }
              : cons
          );
        }
        saveDemoState(state);
        if (dateChanged || payload.date !== selectedDate) {
          setSelectedDate(payload.date);
        }
        if (wasCancelled) {
          setStatusBanner(
            `Operația pentru „${payload.patientName}” a fost redeschisă și programată pe ${formatDateDDMMYYYY(
              payload.date
            )}.`
          );
        } else if (dateChanged) {
          setStatusBanner(
            `Cazul „${payload.patientName}” a fost reprogramat pentru data de ${formatDateDDMMYYYY(
              payload.date
            )}.`
          );
        } else {
          setStatusBanner(
            `Programarea pacientei „${payload.patientName}” a fost actualizată.`
          );
        }
      } else {
        const newCaseId = makeId('case');
        state.cases.push({
          id: newCaseId,
          date: payload.date,
          orderIndex: maxForDate + 1,
          status: 'scheduled',
          patientName: payload.patientName,
          age: payload.age,
          diagnosis: payload.diagnosis,
          procedures: payload.procedures,
          team: payload.team,
          doctorIds,
          sourceConsultationId: payload.sourceConsultationId ?? null,
          createdByUid: staffProfile.uid,
          createdByEmail: staffProfile.email,
          createdByName: staffProfile.displayName,
          createdAt: now,
          updatedByUid: staffProfile.uid,
          updatedByEmail: staffProfile.email,
          updatedByName: staffProfile.displayName,
          updatedAt: now,
        });

        if (payload.sourceConsultationId) {
          state.consultations = (state.consultations || []).map((cons) =>
            cons.id === payload.sourceConsultationId
              ? {
                  ...cons,
                  status: 'moved_to_surgery',
                  linkedCaseId: newCaseId,
                  linkedSurgeryDate: payload.date,
                  updatedByUid: staffProfile.uid,
                  updatedByEmail: staffProfile.email,
                  updatedByName: staffProfile.displayName,
                  updatedAt: now,
                }
              : cons
          );
        }

        saveDemoState(state);
        setSelectedDate(payload.date);
        if (payload.sourceConsultationId) {
          setStatusBanner(
            `Pacienta „${payload.patientName}” a fost mutată în Caiet operații pentru data de ${formatDateDDMMYYYY(
              payload.date
            )}.`
          );
        } else {
          setStatusBanner(`Pacienta „${payload.patientName}” a fost adăugată în program.`);
        }
      }
      return;
    }

    if (existing) {
      const dateChanged = existing.date !== payload.date;
      const wasCancelled = existing.status === 'cancelled';
      const nextOrderIndex =
        dateChanged || wasCancelled
          ? await getNextOrderIndexForDate(payload.date)
          : existing.orderIndex;

      await updateDoc(doc(db, 'cases', existing.id), {
        date: payload.date,
        orderIndex: nextOrderIndex,
        status: 'scheduled',
        patientName: payload.patientName,
        age: payload.age,
        diagnosis: payload.diagnosis,
        procedures: payload.procedures,
        team: payload.team,
        doctorIds,
        cancelledAt: null,
        cancelledByEmail: null,
        cancelledByName: null,
        updatedByUid: staffProfile.uid,
        updatedByEmail: staffProfile.email,
        updatedByName: staffProfile.displayName,
        updatedAt: serverTimestamp(),
      });

      if (dateChanged && existing.sourceConsultationId) {
        await updateDoc(doc(db, 'consultations', existing.sourceConsultationId), {
          linkedSurgeryDate: payload.date,
          updatedAt: serverTimestamp(),
        });
      }

      if (dateChanged || payload.date !== selectedDate) {
        setSelectedDate(payload.date);
      }
      if (wasCancelled) {
        setStatusBanner(
          `Operația pentru „${payload.patientName}” a fost redeschisă și programată pe ${formatDateDDMMYYYY(
            payload.date
          )}.`
        );
      } else if (dateChanged) {
        setStatusBanner(
          `Cazul „${payload.patientName}” a fost reprogramat pentru data de ${formatDateDDMMYYYY(
            payload.date
          )}.`
        );
      } else {
        setStatusBanner(`Programarea pacientei „${payload.patientName}” a fost actualizată.`);
      }
    } else {
      const nextOrderIndex = await getNextOrderIndexForDate(payload.date);
      const caseRef = await addDoc(collection(db, 'cases'), {
        date: payload.date,
        orderIndex: nextOrderIndex,
        status: 'scheduled',
        patientName: payload.patientName,
        age: payload.age,
        diagnosis: payload.diagnosis,
        procedures: payload.procedures,
        team: payload.team,
        doctorIds,
        sourceConsultationId: payload.sourceConsultationId ?? null,
        createdByUid: staffProfile.uid,
        createdByEmail: staffProfile.email,
        createdByName: staffProfile.displayName,
        createdAt: serverTimestamp(),
        updatedByUid: staffProfile.uid,
        updatedByEmail: staffProfile.email,
        updatedByName: staffProfile.displayName,
        updatedAt: serverTimestamp(),
      });

      setSelectedDate(payload.date);
      if (payload.sourceConsultationId) {
        await updateDoc(doc(db, 'consultations', payload.sourceConsultationId), {
          status: 'moved_to_surgery',
          linkedCaseId: caseRef.id,
          linkedSurgeryDate: payload.date,
          updatedByUid: staffProfile.uid,
          updatedByEmail: staffProfile.email,
          updatedByName: staffProfile.displayName,
          updatedAt: serverTimestamp(),
        });
        setStatusBanner(
          `Pacienta „${payload.patientName}” a fost mutată în Caiet operații pentru data de ${formatDateDDMMYYYY(
            payload.date
          )}.`
        );
      } else {
        setStatusBanner(`Pacienta „${payload.patientName}” a fost adăugată în program.`);
      }
    }
  };

  const handleSaveConsultation = async (
    payload: ConsultationFormPayload,
    existing?: ConsultationItem | null
  ) => {
    setStatusBanner(null);
    if (isDemoPreviewMode) {
      const state = getDemoState();
      const now = Timestamp.now();
      if (!Array.isArray(state.consultations)) state.consultations = [];
      if (existing) {
        state.consultations = state.consultations.map((c) =>
          c.id === existing.id
            ? {
                ...c,
                ...payload,
                updatedByUid: staffProfile.uid,
                updatedByEmail: staffProfile.email,
                updatedByName: staffProfile.displayName,
                updatedAt: now,
              }
            : c
        );
        setStatusBanner(`Consultația pentru „${payload.patientName}” a fost actualizată.`);
      } else {
        state.consultations.push({
          id: makeId('consult'),
          ...payload,
          linkedCaseId: null,
          linkedSurgeryDate: null,
          createdByUid: staffProfile.uid,
          createdByEmail: staffProfile.email,
          createdByName: staffProfile.displayName,
          createdAt: now,
          updatedByUid: staffProfile.uid,
          updatedByEmail: staffProfile.email,
          updatedByName: staffProfile.displayName,
          updatedAt: now,
        });
        setStatusBanner(`Consultația pentru „${payload.patientName}” a fost adăugată.`);
      }
      saveDemoState(state);
      if (payload.date !== consultationDate) setConsultationDate(payload.date);
      return;
    }

    if (existing) {
      await updateDoc(doc(db, 'consultations', existing.id), {
        ...payload,
        updatedByUid: staffProfile.uid,
        updatedByEmail: staffProfile.email,
        updatedByName: staffProfile.displayName,
        updatedAt: serverTimestamp(),
      });
      setStatusBanner(`Consultația pentru „${payload.patientName}” a fost actualizată.`);
    } else {
      await addDoc(collection(db, 'consultations'), {
        ...payload,
        linkedCaseId: null,
        linkedSurgeryDate: null,
        createdByUid: staffProfile.uid,
        createdByEmail: staffProfile.email,
        createdByName: staffProfile.displayName,
        createdAt: serverTimestamp(),
        updatedByUid: staffProfile.uid,
        updatedByEmail: staffProfile.email,
        updatedByName: staffProfile.displayName,
        updatedAt: serverTimestamp(),
      });
      setStatusBanner(`Consultația pentru „${payload.patientName}” a fost adăugată.`);
    }
    if (payload.date !== consultationDate) setConsultationDate(payload.date);
  };

  const handleCancelConsultation = async (item: ConsultationItem) => {
    if (isDemoPreviewMode) {
      const state = getDemoState();
      const now = Timestamp.now();
      state.consultations = (state.consultations || []).map((c) =>
        c.id === item.id
          ? {
              ...c,
              status: 'cancelled',
              cancelledAt: now,
              cancelledByEmail: staffProfile.email,
              cancelledByName: staffProfile.displayName,
              updatedByUid: staffProfile.uid,
              updatedByEmail: staffProfile.email,
              updatedByName: staffProfile.displayName,
              updatedAt: now,
            }
          : c
      );
      saveDemoState(state);
      setStatusBanner(`Consultația pentru „${item.patientName}” a fost anulată.`);
      return;
    }

    await updateDoc(doc(db, 'consultations', item.id), {
      status: 'cancelled',
      cancelledAt: serverTimestamp(),
      cancelledByEmail: staffProfile.email,
      cancelledByName: staffProfile.displayName,
      updatedByUid: staffProfile.uid,
      updatedByEmail: staffProfile.email,
      updatedByName: staffProfile.displayName,
      updatedAt: serverTimestamp(),
    });
    setStatusBanner(`Consultația pentru „${item.patientName}” a fost anulată.`);
  };

  const handleCancelCase = async (item: CaseItem) => {
    if (isDemoPreviewMode) {
      const state = getDemoState();
      const now = Timestamp.now();
      state.cases = state.cases.map((c) =>
        c.id === item.id
          ? {
              ...c,
              status: 'cancelled',
              cancelledAt: now,
              cancelledByEmail: staffProfile.email,
              cancelledByName: staffProfile.displayName,
              updatedByUid: staffProfile.uid,
              updatedByEmail: staffProfile.email,
              updatedByName: staffProfile.displayName,
              updatedAt: now,
            }
          : c
      );
      saveDemoState(state);
      setStatusBanner(`Intervenția pentru „${item.patientName}” a fost anulată.`);
      return;
    }

    await updateDoc(doc(db, 'cases', item.id), {
      status: 'cancelled',
      cancelledAt: serverTimestamp(),
      cancelledByEmail: staffProfile.email,
      cancelledByName: staffProfile.displayName,
      updatedByUid: staffProfile.uid,
      updatedByEmail: staffProfile.email,
      updatedByName: staffProfile.displayName,
      updatedAt: serverTimestamp(),
    });
    setStatusBanner(`Intervenția pentru „${item.patientName}” a fost anulată.`);
  };

  const handleMoveCase = async (caseId: string, direction: 'up' | 'down') => {
    const activeCases = cases.filter((c) => c.status === 'scheduled');
    const currentIdx = activeCases.findIndex((c) => c.id === caseId);
    if (currentIdx === -1) return;

    const targetIdx = direction === 'up' ? currentIdx - 1 : currentIdx + 1;
    if (targetIdx < 0 || targetIdx >= activeCases.length) return;

    const reordered = [...activeCases];
    const [moved] = reordered.splice(currentIdx, 1);
    reordered.splice(targetIdx, 0, moved);

    if (isDemoPreviewMode) {
      const state = getDemoState();
      const orderById = new Map(reordered.map((c, idx) => [c.id, idx + 1]));
      state.cases = state.cases.map((c) =>
        orderById.has(c.id) ? { ...c, orderIndex: orderById.get(c.id)! } : c
      );
      saveDemoState(state);
      return;
    }

    const batch = writeBatch(db);
    reordered.forEach((c, idx) => {
      batch.update(doc(db, 'cases', c.id), {
        orderIndex: idx + 1,
        updatedByUid: staffProfile.uid,
        updatedByEmail: staffProfile.email,
        updatedByName: staffProfile.displayName,
        updatedAt: serverTimestamp(),
      });
    });
    await batch.commit();
  };

  return (
    <>
      <div className="app-shell no-print">
        <Header
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          staffProfile={staffProfile}
          onLogout={logout}
        />

        <main className="app-main">
          {statusBanner && (
            <div
              className="alert alert-success"
              style={{
                marginBottom: 14,
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <span>{statusBanner}</span>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setStatusBanner(null)}
              >
                OK
              </button>
            </div>
          )}

          {activeTab === 'schedule' && (
            <ScheduleView
              selectedDate={selectedDate}
              onChangeDate={(d) => {
                setSelectedDate(d);
                setStatusBanner(null);
              }}
              cases={cases}
              loading={casesLoading}
              notificationRun={notificationRuns[selectedDate]}
              onAddCase={() => {
                setEditingCase(null);
                setTransferringConsultation(null);
                setCaseModalOpen(true);
              }}
              onEditCase={(item) => {
                setEditingCase(item);
                setTransferringConsultation(null);
                setCaseModalOpen(true);
              }}
              onMoveCase={handleMoveCase}
              onOpenPrintPreview={() => setPrintPreviewOpen(true)}
              onOpenSettings={() => setActiveTab('settings')}
            />
          )}

          {activeTab === 'consultations' && (
            <ConsultationsView
              selectedDate={consultationDate}
              onChangeDate={(d) => {
                setConsultationDate(d);
                setStatusBanner(null);
              }}
              consultations={consultations}
              loading={consultationsLoading}
              doctors={doctors}
              onAddConsultation={() => {
                setEditingConsultation(null);
                setConsultationModalOpen(true);
              }}
              onEditConsultation={(item) => {
                setEditingConsultation(item);
                setConsultationModalOpen(true);
              }}
              onMoveToSurgery={(item) => {
                setEditingCase(null);
                setTransferringConsultation(item);
                setCaseModalOpen(true);
              }}
              onOpenSurgeryDate={(surgeryDate) => {
                setSelectedDate(surgeryDate);
                setActiveTab('schedule');
              }}
            />
          )}

          {activeTab === 'doctors' && <DoctorsView doctors={doctors} />}

          {activeTab === 'catalog' && (
            <CatalogView
              procedureTypes={procedureTypes}
              procedures={procedures}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsView
              doctors={doctors}
              notificationSettings={notificationSettings}
              printSettings={printSettings}
              notificationRuns={notificationRuns}
              notificationLogs={notificationLogs}
              onOpenDoctors={() => setActiveTab('doctors')}
            />
          )}

          {activeTab === 'users' && isMasterAdmin && (
            <UsersView users={authorizedUsers} currentUid={staffProfile.uid} />
          )}
        </main>

        <footer className="app-footer no-print">
          All rights reserved Negrea Danut
        </footer>
      </div>

      {caseModalOpen && (
        <CaseModal
          initialDate={selectedDate}
          editingCase={editingCase}
          prefillFromConsultation={transferringConsultation}
          doctors={doctors}
          procedureTypes={procedureTypes}
          procedures={procedures}
          onSave={handleSaveCase}
          onCancelCase={handleCancelCase}
          onClose={() => {
            setCaseModalOpen(false);
            setEditingCase(null);
            setTransferringConsultation(null);
          }}
        />
      )}

      {consultationModalOpen && (
        <ConsultationModal
          initialDate={consultationDate}
          editingConsultation={editingConsultation}
          doctors={doctors}
          onSave={handleSaveConsultation}
          onCancelConsultation={handleCancelConsultation}
          onClose={() => {
            setConsultationModalOpen(false);
            setEditingConsultation(null);
          }}
        />
      )}

      {printPreviewOpen && (
        <PrintSheetModal
          selectedDate={selectedDate}
          cases={cases}
          printSettings={printSettings}
          onClose={() => setPrintPreviewOpen(false)}
        />
      )}

      {/* Foaia A4 dedicată tipăririi din browser (vizibilă exclusiv în @media print) */}
      <div className="print-only-container">
        <PrintableSheet
          selectedDate={selectedDate}
          cases={cases}
          printSettings={printSettings}
        />
      </div>
    </>
  );
}

export default App;
