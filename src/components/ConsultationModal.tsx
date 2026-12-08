import React, { useState } from 'react';
import { AlertCircle, Check, Trash2, X } from 'lucide-react';
import {
  ConsultationItem,
  ConsultationStatus,
  DoctorProfile,
} from '../types';
import { formatTimestampRO } from '../utils/dates';

export interface ConsultationFormPayload {
  date: string;
  time: string;
  patientName: string;
  age: number | null;
  phone: string;
  doctorId: string;
  doctorDisplayTitle: string;
  doctorEmail: string;
  reason: string;
  status: ConsultationStatus;
}

interface ConsultationModalProps {
  initialDate: string;
  editingConsultation: ConsultationItem | null;
  doctors: DoctorProfile[];
  onSave: (
    payload: ConsultationFormPayload,
    existing?: ConsultationItem | null
  ) => Promise<void>;
  onCancelConsultation: (item: ConsultationItem) => Promise<void>;
  onClose: () => void;
}

export const ConsultationModal: React.FC<ConsultationModalProps> = ({
  initialDate,
  editingConsultation,
  doctors,
  onSave,
  onCancelConsultation,
  onClose,
}) => {
  const activeDoctors = doctors.filter((d) => d.active !== false);

  const [date, setDate] = useState(editingConsultation?.date || initialDate);
  const [time, setTime] = useState(editingConsultation?.time || '09:00');
  const [patientName, setPatientName] = useState(
    editingConsultation?.patientName || ''
  );
  const [ageInput, setAgeInput] = useState(
    editingConsultation?.age != null ? String(editingConsultation.age) : ''
  );
  const [phone, setPhone] = useState(editingConsultation?.phone || '');
  const [doctorId, setDoctorId] = useState(
    editingConsultation?.doctorId || activeDoctors[0]?.id || ''
  );
  const [reason, setReason] = useState(editingConsultation?.reason || '');
  const [status, setStatus] = useState<ConsultationStatus>(
    editingConsultation?.status || 'scheduled'
  );

  const [saving, setSaving] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!date) {
      setError('Selectați data consultației.');
      return;
    }
    if (!patientName.trim()) {
      setError('Introduceți numele și prenumele pacientei.');
      return;
    }
    const chosenDoctor = doctors.find((d) => d.id === doctorId);
    if (!chosenDoctor) {
      setError('Selectați medicul pentru consultație.');
      return;
    }
    if (!reason.trim()) {
      setError('Introduceți motivul consultației sau diagnosticul prezumtiv.');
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

    setSaving(true);
    try {
      await onSave(
        {
          date,
          time: time || '09:00',
          patientName: patientName.trim(),
          age: parsedAge,
          phone: phone.trim(),
          doctorId: chosenDoctor.id,
          doctorDisplayTitle: chosenDoctor.displayTitle,
          doctorEmail: chosenDoctor.email,
          reason: reason.trim(),
          status: status === 'cancelled' ? 'scheduled' : status,
        },
        editingConsultation
      );
      onClose();
    } catch (err) {
      console.error(err);
      setError('A apărut o eroare la salvarea consultației.');
    } finally {
      setSaving(false);
    }
  };

  const handleCancelConfirm = async () => {
    if (!editingConsultation) return;
    setSaving(true);
    try {
      await onCancelConsultation(editingConsultation);
      onClose();
    } catch (err) {
      console.error(err);
      setError('Nu s-a putut anula consultația.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-backdrop no-print" role="dialog" aria-modal="true">
      <div className="modal-card">
        <div className="modal-header">
          <h2 className="modal-title">
            {editingConsultation
              ? 'Editare programare consultație'
              : 'Adăugare consultație în caiet'}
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
            {error && (
              <div className="alert alert-error" style={{ marginBottom: 14 }}>
                <AlertCircle size={17} style={{ flexShrink: 0, marginTop: 1 }} />
                <div>{error}</div>
              </div>
            )}

            <div className="form-grid">
              <div className="field col-span-4">
                <label htmlFor="consult-date">Data consultației</label>
                <input
                  id="consult-date"
                  type="date"
                  className="input"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  required
                />
              </div>

              <div className="field col-span-4">
                <label htmlFor="consult-time">Ora</label>
                <input
                  id="consult-time"
                  type="time"
                  className="input"
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                  required
                />
              </div>

              <div className="field col-span-4">
                <label htmlFor="consult-status">Stare</label>
                <select
                  id="consult-status"
                  className="select"
                  value={status}
                  onChange={(e) =>
                    setStatus(e.target.value as ConsultationStatus)
                  }
                  disabled={status === 'moved_to_surgery'}
                >
                  <option value="scheduled">Programată</option>
                  <option value="completed">Consultată</option>
                  {status === 'moved_to_surgery' && (
                    <option value="moved_to_surgery">Programată la operație</option>
                  )}
                </select>
              </div>

              <div className="field col-span-6">
                <label htmlFor="consult-patient">Nume și prenume pacientă</label>
                <input
                  id="consult-patient"
                  type="text"
                  className="input"
                  value={patientName}
                  onChange={(e) => setPatientName(e.target.value)}
                  placeholder="Ex.: Popescu Elena"
                  required
                />
              </div>

              <div className="field col-span-3">
                <label htmlFor="consult-age">Vârsta (opțional)</label>
                <input
                  id="consult-age"
                  type="number"
                  min={0}
                  max={120}
                  className="input"
                  value={ageInput}
                  onChange={(e) => setAgeInput(e.target.value)}
                  placeholder="ani"
                />
              </div>

              <div className="field col-span-3">
                <label htmlFor="consult-phone">Telefon (opțional)</label>
                <input
                  id="consult-phone"
                  type="tel"
                  className="input"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="07XX XXX XXX"
                />
              </div>

              <div className="field col-span-12">
                <label htmlFor="consult-doctor">Medic</label>
                <select
                  id="consult-doctor"
                  className="select"
                  value={doctorId}
                  onChange={(e) => setDoctorId(e.target.value)}
                  required
                >
                  <option value="">Selectați medicul...</option>
                  {activeDoctors.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.displayTitle} ({d.email})
                    </option>
                  ))}
                </select>
              </div>

              <div className="field col-span-12">
                <label htmlFor="consult-reason">
                  Motiv consultație / Diagnostic prezumtiv / Observații
                </label>
                <textarea
                  id="consult-reason"
                  className="textarea"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Ex.: Control ecografic, suspiciune polip endometrial – evaluare indicație operatorie..."
                  required
                />
                <span className="field-hint">
                  La transferul în Caietul de operații, acest text este preluat automat
                  ca diagnostic inițial (editabil).
                </span>
              </div>
            </div>

            {editingConsultation && (
              <div className="audit-bar">
                <span>
                  Creat de:{' '}
                  <strong>
                    {editingConsultation.createdByName ||
                      editingConsultation.createdByEmail}
                  </strong>{' '}
                  ({formatTimestampRO(editingConsultation.createdAt)})
                </span>
                <span>
                  Ultima modificare:{' '}
                  <strong>
                    {editingConsultation.updatedByName ||
                      editingConsultation.updatedByEmail}
                  </strong>{' '}
                  ({formatTimestampRO(editingConsultation.updatedAt)})
                </span>
              </div>
            )}
          </div>

          <div className="modal-footer">
            <div>
              {editingConsultation &&
                editingConsultation.status !== 'cancelled' && (
                  <>
                    {!confirmCancel ? (
                      <button
                        type="button"
                        className="btn btn-danger-outline"
                        onClick={() => setConfirmCancel(true)}
                        disabled={saving}
                      >
                        <Trash2 size={15} />
                        Anulează consultația
                      </button>
                    ) : (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span
                          style={{
                            fontSize: 13,
                            color: 'var(--danger)',
                            fontWeight: 600,
                          }}
                        >
                          Confirmați anularea?
                        </span>
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          onClick={handleCancelConfirm}
                          disabled={saving}
                        >
                          Da, anulează
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() => setConfirmCancel(false)}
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
                id="btn-save-consultation"
              >
                <Check size={15} />
                {saving ? 'Se salvează...' : 'Salvează consultația'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
