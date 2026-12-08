import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  Plus,
  RotateCcw,
  Search,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import {
  addDoc,
  collection,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from '../firebase';
import {
  getDemoState,
  isDemoPreviewMode,
  makeId,
  saveDemoState,
} from '../demoStore';
import {
  CaseItem,
  CaseProcedureSnapshot,
  CaseTeamMember,
  ConsultationItem,
  DoctorProfile,
  ProcedureItem,
  ProcedureType,
} from '../types';
import { addDays, formatDateDDMMYYYY, formatTimestampRO, getTomorrowBucharest } from '../utils/dates';

export interface CaseFormPayload {
  date: string;
  patientName: string;
  age: number | null;
  diagnosis: string;
  procedures: CaseProcedureSnapshot[];
  team: CaseTeamMember[];
  status: 'scheduled' | 'cancelled';
  sourceConsultationId?: string | null;
}

interface CaseModalProps {
  initialDate: string;
  editingCase: CaseItem | null;
  prefillFromConsultation?: ConsultationItem | null;
  doctors: DoctorProfile[];
  procedureTypes: ProcedureType[];
  procedures: ProcedureItem[];
  onSave: (payload: CaseFormPayload, existingCase?: CaseItem | null) => Promise<void>;
  onCancelCase: (item: CaseItem) => Promise<void>;
  onClose: () => void;
}

export const CaseModal: React.FC<CaseModalProps> = ({
  initialDate,
  editingCase,
  prefillFromConsultation,
  doctors,
  procedureTypes,
  procedures,
  onSave,
  onCancelCase,
  onClose,
}) => {
  const defaultTransferDate = prefillFromConsultation
    ? prefillFromConsultation.date >= getTomorrowBucharest()
      ? addDays(prefillFromConsultation.date, 1)
      : getTomorrowBucharest()
    : initialDate;

  const initialTeamFromConsult: CaseTeamMember[] =
    !editingCase && prefillFromConsultation?.doctorId
      ? [
          {
            doctorId: prefillFromConsultation.doctorId,
            displayTitle: prefillFromConsultation.doctorDisplayTitle,
            email: prefillFromConsultation.doctorEmail,
            isPrimary: true,
          },
        ]
      : [];

  const [date, setDate] = useState(editingCase?.date || defaultTransferDate);
  const [patientName, setPatientName] = useState(
    editingCase?.patientName || prefillFromConsultation?.patientName || ''
  );
  const [ageInput, setAgeInput] = useState(
    editingCase?.age != null
      ? String(editingCase.age)
      : prefillFromConsultation?.age != null
        ? String(prefillFromConsultation.age)
        : ''
  );
  const [diagnosis, setDiagnosis] = useState(
    editingCase?.diagnosis || prefillFromConsultation?.reason || ''
  );
  const [selectedProcedures, setSelectedProcedures] = useState<CaseProcedureSnapshot[]>(
    editingCase?.procedures || []
  );
  const [selectedTeam, setSelectedTeam] = useState<CaseTeamMember[]>(
    editingCase?.team || initialTeamFromConsult
  );

  // Filtrare catalog operații
  const [selectedTypeFilter, setSelectedTypeFilter] = useState<string>('ALL');
  const [procSearch, setProcSearch] = useState('');

  // Creare inline tip / procedură
  const [showNewTypeForm, setShowNewTypeForm] = useState(false);
  const [newTypeName, setNewTypeName] = useState('');
  const [showNewProcForm, setShowNewProcForm] = useState(false);
  const [newProcTypeId, setNewProcTypeId] = useState('');
  const [newProcName, setNewProcName] = useState('');
  const [creatingCatalog, setCreatingCatalog] = useState(false);

  // Filtrare și creare inline medici
  const [doctorSearch, setDoctorSearch] = useState('');
  const [showNewDoctorForm, setShowNewDoctorForm] = useState(false);
  const [newDocLastName, setNewDocLastName] = useState('');
  const [newDocFirstName, setNewDocFirstName] = useState('');
  const [newDocTitle, setNewDocTitle] = useState('');
  const [newDocEmail, setNewDocEmail] = useState('');
  const [creatingDoctor, setCreatingDoctor] = useState(false);

  // Stări salvare / anulare
  const [saving, setSaving] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeTypes = useMemo(
    () => procedureTypes.filter((t) => t.active !== false),
    [procedureTypes]
  );

  const typesById = useMemo(() => {
    const map = new Map<string, ProcedureType>();
    procedureTypes.forEach((t) => map.set(t.id, t));
    return map;
  }, [procedureTypes]);

  const filteredProcedures = useMemo(() => {
    const q = procSearch.trim().toLowerCase();
    return procedures.filter((p) => {
      if (p.active === false) return false;
      if (selectedTypeFilter !== 'ALL' && p.typeId !== selectedTypeFilter) {
        return false;
      }
      if (q && !p.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [procedures, selectedTypeFilter, procSearch]);

  const filteredDoctors = useMemo(() => {
    const q = doctorSearch.trim().toLowerCase();
    return doctors.filter((d) => {
      if (d.active === false) return false;
      if (!q) return true;
      return (
        d.lastName.toLowerCase().includes(q) ||
        d.firstName.toLowerCase().includes(q) ||
        d.displayTitle.toLowerCase().includes(q) ||
        d.email.toLowerCase().includes(q)
      );
    });
  }, [doctors, doctorSearch]);

  const toggleProcedure = (proc: ProcedureItem) => {
    setSelectedProcedures((prev) => {
      const exists = prev.some((item) => item.procedureId === proc.id);
      if (exists) {
        return prev.filter((item) => item.procedureId !== proc.id);
      }
      const typeName = typesById.get(proc.typeId)?.name || '';
      return [
        ...prev,
        {
          procedureId: proc.id,
          typeId: proc.typeId,
          typeName,
          name: proc.name,
        },
      ];
    });
  };

  const removeSelectedProcedure = (procedureId: string) => {
    setSelectedProcedures((prev) =>
      prev.filter((item) => item.procedureId !== procedureId)
    );
  };

  const handleCreateTypeInline = async () => {
    const trimmed = newTypeName.trim();
    if (!trimmed) return;
    setCreatingCatalog(true);
    setError(null);
    try {
      let newId: string;
      if (isDemoPreviewMode) {
        const state = getDemoState();
        newId = makeId('type');
        state.procedureTypes.push({ id: newId, name: trimmed, active: true });
        saveDemoState(state);
      } else {
        const ref = await addDoc(collection(db, 'procedureTypes'), {
          name: trimmed,
          active: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        newId = ref.id;
      }
      setSelectedTypeFilter(newId);
      setNewProcTypeId(newId);
      setNewTypeName('');
      setShowNewTypeForm(false);
    } catch (err) {
      console.error(err);
      setError('Nu s-a putut adăuga tipul de operație.');
    } finally {
      setCreatingCatalog(false);
    }
  };

  const handleCreateProcInline = async () => {
    const trimmed = newProcName.trim();
    const targetTypeId =
      newProcTypeId ||
      (selectedTypeFilter !== 'ALL' ? selectedTypeFilter : activeTypes[0]?.id || '');

    if (!trimmed || !targetTypeId) {
      setError('Selectați un tip de operație și introduceți denumirea procedurii.');
      return;
    }

    setCreatingCatalog(true);
    setError(null);
    try {
      let newId: string;
      if (isDemoPreviewMode) {
        const state = getDemoState();
        newId = makeId('proc');
        state.procedures.push({
          id: newId,
          typeId: targetTypeId,
          name: trimmed,
          active: true,
        });
        saveDemoState(state);
      } else {
        const ref = await addDoc(collection(db, 'procedures'), {
          typeId: targetTypeId,
          name: trimmed,
          active: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        newId = ref.id;
      }
      const typeName = typesById.get(targetTypeId)?.name || '';
      setSelectedProcedures((prev) => [
        ...prev,
        {
          procedureId: newId,
          typeId: targetTypeId,
          typeName,
          name: trimmed,
        },
      ]);
      setSelectedTypeFilter(targetTypeId);
      setNewProcName('');
      setShowNewProcForm(false);
    } catch (err) {
      console.error(err);
      setError('Nu s-a putut adăuga procedura în catalog.');
    } finally {
      setCreatingCatalog(false);
    }
  };

  const toggleDoctor = (docItem: DoctorProfile) => {
    setSelectedTeam((prev) => {
      const exists = prev.some((m) => m.doctorId === docItem.id);
      if (exists) {
        const remaining = prev.filter((m) => m.doctorId !== docItem.id);
        if (remaining.length > 0 && !remaining.some((m) => m.isPrimary)) {
          remaining[0] = { ...remaining[0], isPrimary: true };
        }
        return remaining;
      }
      const isPrimary = prev.length === 0;
      return [
        ...prev,
        {
          doctorId: docItem.id,
          displayTitle: docItem.displayTitle,
          email: docItem.email,
          isPrimary,
        },
      ];
    });
  };

  const setPrimaryDoctor = (doctorId: string) => {
    setSelectedTeam((prev) => {
      const updated = prev.map((m) => ({
        ...m,
        isPrimary: m.doctorId === doctorId,
      }));
      return updated.sort(
        (a, b) => Number(Boolean(b.isPrimary)) - Number(Boolean(a.isPrimary))
      );
    });
  };

  const handleCreateDoctorInline = async () => {
    const lastName = newDocLastName.trim();
    const firstName = newDocFirstName.trim();
    const email = newDocEmail.trim();
    const displayTitle =
      newDocTitle.trim() || `Dr. ${lastName} ${firstName}`.trim();

    if (!lastName || !firstName || !email) {
      setError('Completați numele, prenumele și adresa de e-mail a medicului.');
      return;
    }

    setCreatingDoctor(true);
    setError(null);
    try {
      let newId: string;
      if (isDemoPreviewMode) {
        const state = getDemoState();
        newId = makeId('doc');
        state.doctors.push({
          id: newId,
          lastName,
          firstName,
          displayTitle,
          email,
          active: true,
        });
        saveDemoState(state);
      } else {
        const ref = await addDoc(collection(db, 'doctors'), {
          lastName,
          firstName,
          displayTitle,
          email,
          active: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        newId = ref.id;
      }

      setSelectedTeam((prev) => [
        ...prev,
        {
          doctorId: newId,
          displayTitle,
          email,
          isPrimary: prev.length === 0,
        },
      ]);

      setNewDocLastName('');
      setNewDocFirstName('');
      setNewDocTitle('');
      setNewDocEmail('');
      setShowNewDoctorForm(false);
    } catch (err) {
      console.error(err);
      setError('Nu s-a putut adăuga medicul.');
    } finally {
      setCreatingDoctor(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!date) {
      setError('Selectați data intervenției.');
      return;
    }
    if (!patientName.trim()) {
      setError('Introduceți numele și prenumele pacientei.');
      return;
    }
    if (!diagnosis.trim()) {
      setError('Introduceți diagnosticul.');
      return;
    }
    if (selectedProcedures.length === 0) {
      setError('Selectați cel puțin o procedură operatorie.');
      return;
    }
    if (selectedTeam.length === 0) {
      setError('Selectați cel puțin un medic în echipa operatorie.');
      return;
    }

    let parsedAge: number | null = null;
    if (ageInput.trim() !== '') {
      const n = Number(ageInput);
      if (Number.isNaN(n) || n < 0 || n > 120) {
        setError('Vârsta trebuie să fie un număr valid între 0 și 120.');
        return;
      }
      parsedAge = Math.round(n);
    }

    // Ne asigurăm că operatorul principal este întotdeauna primul în listă.
    const normalizedTeam = [...selectedTeam];
    if (!normalizedTeam.some((m) => m.isPrimary) && normalizedTeam.length > 0) {
      normalizedTeam[0] = { ...normalizedTeam[0], isPrimary: true };
    }
    normalizedTeam.sort(
      (a, b) => Number(Boolean(b.isPrimary)) - Number(Boolean(a.isPrimary))
    );

    setSaving(true);
    try {
      await onSave(
        {
          date,
          patientName: patientName.trim(),
          age: parsedAge,
          diagnosis: diagnosis.trim(),
          procedures: selectedProcedures,
          team: normalizedTeam,
          status: 'scheduled',
          sourceConsultationId:
            editingCase?.sourceConsultationId ?? prefillFromConsultation?.id ?? null,
        },
        editingCase
      );
      onClose();
    } catch (err) {
      console.error(err);
      setError('A apărut o eroare la salvarea programării. Încercați din nou.');
    } finally {
      setSaving(false);
    }
  };

  const handleCancelConfirm = async () => {
    if (!editingCase) return;
    setSaving(true);
    setError(null);
    try {
      await onCancelCase(editingCase);
      onClose();
    } catch (err) {
      console.error(err);
      setError('Nu s-a putut anula cazul.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-backdrop no-print" role="dialog" aria-modal="true">
      <div className="modal-card">
        <div className="modal-header">
          <h2 className="modal-title">
            {editingCase
              ? editingCase.status === 'cancelled'
                ? 'Redeschidere caz anulat'
                : 'Editare programare pacientă'
              : prefillFromConsultation
                ? 'Programare la operație (din Caiet consultații)'
                : 'Adăugare pacientă în program'}
          </h2>
          <button
            type="button"
            className="btn btn-icon"
            onClick={onClose}
            aria-label="Închide"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            {prefillFromConsultation && !editingCase && (
              <div className="alert alert-info" style={{ marginBottom: 16 }}>
                <div>
                  <strong>Transfer din Caiet consultații</strong> (consultația din{' '}
                  {formatDateDDMMYYYY(prefillFromConsultation.date)}, ora{' '}
                  {prefillFromConsultation.time}). Datele pacientei și medicul curant
                  au fost precompletate — alegeți data operației, procedurile și
                  echipa operatorie.
                </div>
              </div>
            )}

            {error && (
              <div className="alert alert-error" style={{ marginBottom: 16 }}>
                <AlertCircle size={17} style={{ flexShrink: 0, marginTop: 1 }} />
                <div>{error}</div>
              </div>
            )}

            <div className="form-grid">
              <div className="field col-span-4">
                <label htmlFor="case-date">Data intervenției</label>
                <input
                  id="case-date"
                  type="date"
                  className="input"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  required
                />
                {editingCase && date !== editingCase.date && (
                  <span className="field-hint" style={{ color: 'var(--primary)' }}>
                    Cazul va fi reprogramat pe data aleasă la salvare.
                  </span>
                )}
              </div>

              <div className="field col-span-6">
                <label htmlFor="case-patient-name">Nume și prenume pacientă</label>
                <input
                  id="case-patient-name"
                  type="text"
                  className="input"
                  value={patientName}
                  onChange={(e) => setPatientName(e.target.value)}
                  placeholder="Ex.: Popescu Elena"
                  required
                />
              </div>

              <div className="field col-span-2" style={{ gridColumn: 'span 2' }}>
                <label htmlFor="case-age">Vârsta (opțional)</label>
                <input
                  id="case-age"
                  type="number"
                  min={0}
                  max={120}
                  className="input"
                  value={ageInput}
                  onChange={(e) => setAgeInput(e.target.value)}
                  placeholder="ani"
                />
              </div>

              <div className="field col-span-12">
                <label htmlFor="case-diagnosis">Diagnostic</label>
                <textarea
                  id="case-diagnosis"
                  className="textarea"
                  value={diagnosis}
                  onChange={(e) => setDiagnosis(e.target.value)}
                  placeholder="Introduceți diagnosticul complet..."
                  required
                />
              </div>

              {/* ==================== Intervenții / Operații ==================== */}
              <div className="col-span-12 section-box">
                <div className="section-box-header">
                  <h3 className="section-box-title">
                    Operație / Proceduri selectate ({selectedProcedures.length})
                  </h3>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => {
                        setShowNewTypeForm((v) => !v);
                        setShowNewProcForm(false);
                      }}
                    >
                      <Plus size={14} />
                      Tip nou
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => {
                        setShowNewProcForm((v) => !v);
                        setShowNewTypeForm(false);
                        if (!newProcTypeId) {
                          setNewProcTypeId(
                            selectedTypeFilter !== 'ALL'
                              ? selectedTypeFilter
                              : activeTypes[0]?.id || ''
                          );
                        }
                      }}
                    >
                      <Plus size={14} />
                      Procedură nouă
                    </button>
                  </div>
                </div>

                {showNewTypeForm && (
                  <div className="inline-add-box" style={{ marginBottom: 10 }}>
                    <div
                      style={{
                        display: 'flex',
                        gap: 8,
                        alignItems: 'center',
                        flexWrap: 'wrap',
                      }}
                    >
                      <input
                        type="text"
                        className="input"
                        style={{ flex: 1, minWidth: 200 }}
                        placeholder="Denumire tip nou (ex.: Laparoscopie)"
                        value={newTypeName}
                        onChange={(e) => setNewTypeName(e.target.value)}
                      />
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        disabled={creatingCatalog || !newTypeName.trim()}
                        onClick={handleCreateTypeInline}
                      >
                        <Check size={14} />
                        Salvează tipul
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => setShowNewTypeForm(false)}
                      >
                        Renunță
                      </button>
                    </div>
                  </div>
                )}

                {showNewProcForm && (
                  <div className="inline-add-box" style={{ marginBottom: 10 }}>
                    <div
                      style={{
                        display: 'flex',
                        gap: 8,
                        alignItems: 'center',
                        flexWrap: 'wrap',
                      }}
                    >
                      <select
                        className="select"
                        style={{ width: 210 }}
                        value={newProcTypeId}
                        onChange={(e) => setNewProcTypeId(e.target.value)}
                      >
                        <option value="">Selectați tipul...</option>
                        {activeTypes.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.name}
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        className="input"
                        style={{ flex: 1, minWidth: 220 }}
                        placeholder="Denumirea completă a procedurii..."
                        value={newProcName}
                        onChange={(e) => setNewProcName(e.target.value)}
                      />
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        disabled={creatingCatalog || !newProcName.trim()}
                        onClick={handleCreateProcInline}
                      >
                        <Check size={14} />
                        Adaugă și selectează
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => setShowNewProcForm(false)}
                      >
                        Renunță
                      </button>
                    </div>
                  </div>
                )}

                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '220px 1fr',
                    gap: 10,
                    marginBottom: 10,
                  }}
                >
                  <select
                    id="procedure-type-filter"
                    className="select"
                    value={selectedTypeFilter}
                    onChange={(e) => setSelectedTypeFilter(e.target.value)}
                    aria-label="Filtrează după tipul operației"
                  >
                    <option value="ALL">Toate tipurile de operații</option>
                    {activeTypes.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>

                  <div style={{ position: 'relative' }}>
                    <input
                      type="text"
                      className="input"
                      placeholder="Caută procedură după denumire..."
                      value={procSearch}
                      onChange={(e) => setProcSearch(e.target.value)}
                    />
                  </div>
                </div>

                <div className="checklist-box" id="procedures-checklist">
                  {filteredProcedures.length === 0 ? (
                    <div
                      style={{
                        padding: 12,
                        textAlign: 'center',
                        color: 'var(--text-muted)',
                        fontSize: 13,
                      }}
                    >
                      Nu există proceduri pentru filtrul selectat. Puteți adăuga o
                      procedură nouă mai sus.
                    </div>
                  ) : (
                    filteredProcedures.map((proc) => {
                      const checked = selectedProcedures.some(
                        (s) => s.procedureId === proc.id
                      );
                      const typeName = typesById.get(proc.typeId)?.name;
                      return (
                        <div key={proc.id} className="checklist-item">
                          <label className="checklist-label">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleProcedure(proc)}
                            />
                            <span>
                              <strong>{proc.name}</strong>
                              {selectedTypeFilter === 'ALL' && typeName && (
                                <span
                                  style={{
                                    marginLeft: 8,
                                    fontSize: 12,
                                    color: 'var(--text-muted)',
                                  }}
                                >
                                  ({typeName})
                                </span>
                              )}
                            </span>
                          </label>
                        </div>
                      );
                    })
                  )}
                </div>

                {selectedProcedures.length > 0 && (
                  <div className="selected-chips">
                    {selectedProcedures.map((proc) => (
                      <span key={proc.procedureId} className="chip">
                        {proc.name}
                        <button
                          type="button"
                          onClick={() => removeSelectedProcedure(proc.procedureId)}
                          aria-label={`Elimină ${proc.name}`}
                        >
                          <X size={13} />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* ==================== Echipa operatorie ==================== */}
              <div className="col-span-12 section-box">
                <div className="section-box-header">
                  <h3 className="section-box-title">
                    Echipa operatorie ({selectedTeam.length} selectați)
                  </h3>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => setShowNewDoctorForm((v) => !v)}
                  >
                    <Plus size={14} />
                    Adaugă medic pe loc
                  </button>
                </div>

                {showNewDoctorForm && (
                  <div className="inline-add-box" style={{ marginBottom: 10 }}>
                    <div className="form-grid">
                      <div className="field col-span-3">
                        <label>Nume</label>
                        <input
                          type="text"
                          className="input"
                          placeholder="Ex.: Popescu"
                          value={newDocLastName}
                          onChange={(e) => setNewDocLastName(e.target.value)}
                        />
                      </div>
                      <div className="field col-span-3">
                        <label>Prenume</label>
                        <input
                          type="text"
                          className="input"
                          placeholder="Ex.: Andrei"
                          value={newDocFirstName}
                          onChange={(e) => setNewDocFirstName(e.target.value)}
                        />
                      </div>
                      <div className="field col-span-3">
                        <label>Titulatură afișată</label>
                        <input
                          type="text"
                          className="input"
                          placeholder="Ex.: Dr. Popescu Andrei"
                          value={newDocTitle}
                          onChange={(e) => setNewDocTitle(e.target.value)}
                        />
                      </div>
                      <div className="field col-span-3">
                        <label>E-mail profesional</label>
                        <input
                          type="email"
                          className="input"
                          placeholder="medic@spital.ro"
                          value={newDocEmail}
                          onChange={(e) => setNewDocEmail(e.target.value)}
                        />
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        disabled={creatingDoctor}
                        onClick={handleCreateDoctorInline}
                      >
                        <Check size={14} />
                        Salvează și adaugă în echipă
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => setShowNewDoctorForm(false)}
                      >
                        Renunță
                      </button>
                    </div>
                  </div>
                )}

                <div style={{ position: 'relative', marginBottom: 10 }}>
                  <Search
                    size={15}
                    style={{
                      position: 'absolute',
                      left: 10,
                      top: '50%',
                      transform: 'translateY(-50%)',
                      color: 'var(--text-muted)',
                    }}
                  />
                  <input
                    id="doctor-search-input"
                    type="text"
                    className="input"
                    style={{ paddingLeft: 32 }}
                    placeholder="Caută medic după nume, prenume sau titulatură..."
                    value={doctorSearch}
                    onChange={(e) => setDoctorSearch(e.target.value)}
                  />
                </div>

                <div className="checklist-box" id="doctors-checklist">
                  {filteredDoctors.length === 0 ? (
                    <div
                      style={{
                        padding: 12,
                        textAlign: 'center',
                        color: 'var(--text-muted)',
                        fontSize: 13,
                      }}
                    >
                      Nu s-au găsit medici. Puteți adăuga un medic nou folosind butonul
                      de mai sus.
                    </div>
                  ) : (
                    filteredDoctors.map((docItem) => {
                      const selectedMember = selectedTeam.find(
                        (m) => m.doctorId === docItem.id
                      );
                      const checked = Boolean(selectedMember);

                      return (
                        <div key={docItem.id} className="checklist-item">
                          <label className="checklist-label">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleDoctor(docItem)}
                            />
                            <span>
                              <strong>{docItem.displayTitle}</strong>
                              <span
                                style={{
                                  marginLeft: 8,
                                  fontSize: 12,
                                  color: 'var(--text-muted)',
                                }}
                              >
                                {docItem.email}
                              </span>
                            </span>
                          </label>

                          {checked && (
                            <button
                              type="button"
                              className={`btn btn-sm ${
                                selectedMember?.isPrimary ? 'btn-active' : ''
                              }`}
                              onClick={() => setPrimaryDoctor(docItem.id)}
                              title="Desemnează operator principal"
                            >
                              <Star
                                size={13}
                                fill={
                                  selectedMember?.isPrimary
                                    ? 'currentColor'
                                    : 'none'
                                }
                              />
                              {selectedMember?.isPrimary
                                ? 'Operator principal'
                                : 'Fă principal'}
                            </button>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>

                {selectedTeam.length > 0 && (
                  <div className="field-hint" style={{ marginTop: 8 }}>
                    Ordinea afișării în tabel și la tipărire:{' '}
                    <strong>
                      {[...selectedTeam]
                        .sort(
                          (a, b) =>
                            Number(Boolean(b.isPrimary)) -
                            Number(Boolean(a.isPrimary))
                        )
                        .map((m) =>
                          m.isPrimary ? `${m.displayTitle} (principal)` : m.displayTitle
                        )
                        .join(' → ')}
                    </strong>
                  </div>
                )}
              </div>
            </div>

            {editingCase && (
              <div className="audit-bar">
                <span>
                  Creat de: <strong>{editingCase.createdByName || editingCase.createdByEmail}</strong>{' '}
                  ({formatTimestampRO(editingCase.createdAt)})
                </span>
                <span>
                  Ultima modificare:{' '}
                  <strong>{editingCase.updatedByName || editingCase.updatedByEmail}</strong>{' '}
                  ({formatTimestampRO(editingCase.updatedAt)})
                </span>
              </div>
            )}
          </div>

          <div className="modal-footer">
            <div>
              {editingCase && editingCase.status === 'scheduled' && (
                <>
                  {!confirmCancel ? (
                    <button
                      type="button"
                      className="btn btn-danger-outline"
                      onClick={() => setConfirmCancel(true)}
                      disabled={saving}
                      id="btn-cancel-case-trigger"
                    >
                      <Trash2 size={15} />
                      Anulează cazul
                    </button>
                  ) : (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span style={{ fontSize: 13, color: 'var(--danger)', fontWeight: 600 }}>
                        Confirmați anularea?
                      </span>
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        onClick={handleCancelConfirm}
                        disabled={saving}
                        id="btn-cancel-case-confirm"
                      >
                        Da, anulează
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => setConfirmCancel(false)}
                        disabled={saving}
                      >
                        Nu
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>

            <div style={{ display: 'flex', gap: 10 }}>
              <button
                type="button"
                className="btn"
                onClick={onClose}
                disabled={saving}
              >
                Închide
              </button>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={saving}
                id="btn-save-case"
              >
                {editingCase?.status === 'cancelled' ? (
                  <>
                    <RotateCcw size={15} />
                    {saving ? 'Se salvează...' : 'Reactivează și salvează'}
                  </>
                ) : (
                  <>{saving ? 'Se salvează...' : 'Salvează programarea'}</>
                )}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
