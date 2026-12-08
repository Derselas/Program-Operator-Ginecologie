import React, { useMemo, useState } from 'react';
import {
  ArrowRightCircle,
  Calendar,
  ChevronDown,
  ChevronRight,
  Edit3,
  ExternalLink,
  Plus,
  Search,
} from 'lucide-react';
import { ConsultationItem, DoctorProfile } from '../types';
import {
  formatDateDDMMYYYY,
  formatRomanianLongDate,
  getTodayBucharest,
  getTomorrowBucharest,
} from '../utils/dates';
import { AuditBreadcrumbs } from './AuditBreadcrumbs';

interface ConsultationsViewProps {
  selectedDate: string;
  onChangeDate: (date: string) => void;
  consultations: ConsultationItem[];
  loading: boolean;
  doctors: DoctorProfile[];
  onAddConsultation: () => void;
  onEditConsultation: (item: ConsultationItem) => void;
  onMoveToSurgery: (item: ConsultationItem) => void;
  onOpenSurgeryDate: (surgeryDate: string) => void;
}

export const ConsultationsView: React.FC<ConsultationsViewProps> = ({
  selectedDate,
  onChangeDate,
  consultations,
  loading,
  doctors,
  onAddConsultation,
  onEditConsultation,
  onMoveToSurgery,
  onOpenSurgeryDate,
}) => {
  const [doctorFilter, setDoctorFilter] = useState<string>('ALL');
  const [search, setSearch] = useState('');
  const [showCancelled, setShowCancelled] = useState(false);

  const todayStr = getTodayBucharest();
  const tomorrowStr = getTomorrowBucharest();

  const matchesFilters = (item: ConsultationItem) => {
    if (doctorFilter !== 'ALL' && item.doctorId !== doctorFilter) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      item.patientName.toLowerCase().includes(q) ||
      (item.phone || '').toLowerCase().includes(q) ||
      item.reason.toLowerCase().includes(q) ||
      item.doctorDisplayTitle.toLowerCase().includes(q)
    );
  };

  const activeConsultations = useMemo(
    () =>
      consultations.filter(
        (c) => c.status !== 'cancelled' && matchesFilters(c)
      ),
    [consultations, doctorFilter, search]
  );

  const cancelledConsultations = useMemo(
    () =>
      consultations.filter(
        (c) => c.status === 'cancelled' && matchesFilters(c)
      ),
    [consultations, doctorFilter, search]
  );

  const renderStatusBadge = (item: ConsultationItem) => {
    if (item.status === 'moved_to_surgery') {
      return (
        <span className="badge badge-primary">
          Operație{' '}
          {item.linkedSurgeryDate
            ? `(${formatDateDDMMYYYY(item.linkedSurgeryDate)})`
            : ''}
        </span>
      );
    }
    if (item.status === 'completed') {
      return <span className="badge badge-success">Consultată</span>;
    }
    return <span className="badge badge-neutral">Programată</span>;
  };

  return (
    <section aria-label="Caiet programări consultații">
      <div className="panel schedule-toolbar">
        <div className="toolbar-group">
          <div className="date-input-wrap">
            <Calendar size={16} color="var(--primary)" />
            <input
              id="consult-date-picker"
              type="date"
              value={selectedDate}
              onChange={(e) => {
                if (e.target.value) onChangeDate(e.target.value);
              }}
              aria-label="Selectează data consultațiilor"
            />
          </div>

          <button
            type="button"
            className={`btn ${selectedDate === todayStr ? 'btn-active' : ''}`}
            onClick={() => onChangeDate(todayStr)}
          >
            Astăzi
          </button>

          <button
            type="button"
            className={`btn ${selectedDate === tomorrowStr ? 'btn-active' : ''}`}
            onClick={() => onChangeDate(tomorrowStr)}
          >
            Mâine
          </button>

          <select
            className="select"
            style={{ width: 200 }}
            value={doctorFilter}
            onChange={(e) => setDoctorFilter(e.target.value)}
            aria-label="Filtrează după medic"
          >
            <option value="ALL">Toți medicii</option>
            {doctors
              .filter((d) => d.active !== false)
              .map((d) => (
                <option key={d.id} value={d.id}>
                  {d.displayTitle}
                </option>
              ))}
          </select>

          <div style={{ position: 'relative', width: 220 }}>
            <Search
              size={14}
              style={{
                position: 'absolute',
                left: 10,
                top: '50%',
                transform: 'translateY(-50%)',
                color: 'var(--text-muted)',
              }}
            />
            <input
              type="text"
              className="input"
              style={{ paddingLeft: 30 }}
              placeholder="Caută pacientă..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        <div className="toolbar-group">
          <button
            type="button"
            id="btn-add-consultation"
            className="btn btn-primary"
            onClick={onAddConsultation}
          >
            <Plus size={16} />
            Adaugă consultație
          </button>
        </div>
      </div>

      <div className="schedule-date-heading">
        <h2 className="schedule-date-title">
          Caiet consultații – {formatRomanianLongDate(selectedDate)}{' '}
          <span
            style={{ fontWeight: 500, color: 'var(--text-muted)', fontSize: 15 }}
          >
            ({formatDateDDMMYYYY(selectedDate)})
          </span>
        </h2>

        <div className="schedule-meta">
          <span>
            <strong>{activeConsultations.length}</strong>{' '}
            {activeConsultations.length === 1
              ? 'consultație programată'
              : 'consultații programate'}
          </span>
        </div>
      </div>

      <div className="panel table-container">
        {loading ? (
          <div className="empty-state">Se încarcă caietul de consultații...</div>
        ) : activeConsultations.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-date">
              {formatRomanianLongDate(selectedDate)} (
              {formatDateDDMMYYYY(selectedDate)})
            </div>
            <h3 className="empty-state-title">
              Nu există consultații programate
            </h3>
            <p style={{ margin: '0 0 18px', fontSize: 13.5 }}>
              Adăugați o consultație nouă sau mutați o pacientă consultată direct în
              Caietul de operații.
            </p>
            <button
              type="button"
              className="btn btn-primary"
              onClick={onAddConsultation}
            >
              <Plus size={16} />
              Adaugă consultație
            </button>
          </div>
        ) : (
          <>
            <div className="desktop-table-wrap">
              <table className="schedule-table" id="consultations-table">
                <thead>
                  <tr>
                    <th style={{ width: 74, textAlign: 'center' }}>Ora</th>
                    <th style={{ width: '18%' }}>Nume și prenume pacientă</th>
                    <th style={{ width: 78 }}>Vârsta</th>
                    <th style={{ width: 125 }}>Telefon</th>
                    <th style={{ width: '15%' }}>Medic</th>
                    <th style={{ width: '24%' }}>Motiv / Diagnostic prezumtiv</th>
                    <th style={{ width: 145 }}>Stare</th>
                    <th style={{ width: 230, textAlign: 'right' }}>Acțiuni</th>
                  </tr>
                </thead>
                <tbody>
                  {activeConsultations.map((item) => (
                    <tr key={item.id}>
                      <td className="nr-cell" style={{ fontSize: 14 }}>
                        {item.time || '—'}
                      </td>
                      <td>
                        <div className="patient-name">{item.patientName}</div>
                        <AuditBreadcrumbs
                          createdByName={item.createdByName}
                          createdByEmail={item.createdByEmail}
                          createdAt={item.createdAt}
                          updatedByName={item.updatedByName}
                          updatedByEmail={item.updatedByEmail}
                          updatedAt={item.updatedAt}
                        />
                      </td>
                      <td>{item.age != null ? `${item.age} ani` : '—'}</td>
                      <td>{item.phone || '—'}</td>
                      <td style={{ fontWeight: 500 }}>{item.doctorDisplayTitle}</td>
                      <td>{item.reason}</td>
                      <td>{renderStatusBadge(item)}</td>
                      <td>
                        <div className="row-actions" style={{ flexWrap: 'wrap' }}>
                          {item.status === 'moved_to_surgery' &&
                          item.linkedSurgeryDate ? (
                            <button
                              type="button"
                              className="btn btn-sm btn-active"
                              onClick={() =>
                                onOpenSurgeryDate(item.linkedSurgeryDate!)
                              }
                              title="Deschide ziua operației în Caiet operații"
                            >
                              <ExternalLink size={14} />
                              Vezi operația
                            </button>
                          ) : (
                            <button
                              type="button"
                              className="btn btn-sm btn-primary"
                              onClick={() => onMoveToSurgery(item)}
                              title="Mută pacienta în Caietul de operații cu datele precompletate"
                            >
                              <ArrowRightCircle size={14} />
                              Programează operație
                            </button>
                          )}

                          <button
                            type="button"
                            className="btn btn-sm"
                            onClick={() => onEditConsultation(item)}
                          >
                            <Edit3 size={14} />
                            Editează
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mobile-card-list">
              {activeConsultations.map((item) => (
                <article key={item.id} className="mobile-case-card">
                  <div className="mobile-card-top">
                    <span className="mobile-nr-pill">{item.time || '—'}</span>
                    <div className="mobile-card-title-wrap">
                      <div className="patient-name">{item.patientName}</div>
                      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginTop: 2 }}>
                        {item.age != null && (
                          <span className="mobile-card-age">{item.age} ani</span>
                        )}
                        {renderStatusBadge(item)}
                      </div>
                    </div>
                  </div>

                  <div className="mobile-card-field">
                    <span className="mobile-field-label">Medic</span>
                    <div style={{ fontWeight: 500 }}>{item.doctorDisplayTitle}</div>
                  </div>

                  {item.phone && (
                    <div className="mobile-card-field">
                      <span className="mobile-field-label">Telefon</span>
                      <div>{item.phone}</div>
                    </div>
                  )}

                  <div className="mobile-card-field">
                    <span className="mobile-field-label">Motiv / Diagnostic prezumtiv</span>
                    <div>{item.reason}</div>
                  </div>

                  <AuditBreadcrumbs
                    createdByName={item.createdByName}
                    createdByEmail={item.createdByEmail}
                    createdAt={item.createdAt}
                    updatedByName={item.updatedByName}
                    updatedByEmail={item.updatedByEmail}
                    updatedAt={item.updatedAt}
                  />

                  <div className="mobile-card-actions">
                    {item.status === 'moved_to_surgery' &&
                    item.linkedSurgeryDate ? (
                      <button
                        type="button"
                        className="btn btn-sm btn-active"
                        style={{ flex: 1 }}
                        onClick={() => onOpenSurgeryDate(item.linkedSurgeryDate!)}
                      >
                        <ExternalLink size={14} />
                        Vezi operația
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="btn btn-sm btn-primary"
                        style={{ flex: 1 }}
                        onClick={() => onMoveToSurgery(item)}
                      >
                        <ArrowRightCircle size={14} />
                        Programează operație
                      </button>
                    )}

                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => onEditConsultation(item)}
                    >
                      <Edit3 size={14} />
                      Editează
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </>
        )}
      </div>

      {cancelledConsultations.length > 0 && (
        <div className="cancelled-section">
          <button
            type="button"
            className="cancelled-toggle"
            onClick={() => setShowCancelled((v) => !v)}
          >
            {showCancelled ? (
              <ChevronDown size={16} />
            ) : (
              <ChevronRight size={16} />
            )}
            Consultații anulate în această zi ({cancelledConsultations.length})
          </button>

          {showCancelled && (
            <div className="panel table-container" style={{ marginTop: 8 }}>
              <table className="schedule-table">
                <thead>
                  <tr>
                    <th style={{ width: 85, textAlign: 'center' }}>Ora</th>
                    <th>Nume și prenume pacientă</th>
                    <th>Medic</th>
                    <th>Motiv / Observații</th>
                    <th style={{ textAlign: 'right' }}>Acțiuni</th>
                  </tr>
                </thead>
                <tbody>
                  {cancelledConsultations.map((item) => (
                    <tr key={item.id} className="cancelled-row">
                      <td style={{ textAlign: 'center' }}>{item.time}</td>
                      <td>
                        <div className="patient-name">{item.patientName}</div>
                        <AuditBreadcrumbs
                          createdByName={item.createdByName}
                          createdByEmail={item.createdByEmail}
                          createdAt={item.createdAt}
                          updatedByName={item.updatedByName}
                          updatedByEmail={item.updatedByEmail}
                          updatedAt={item.updatedAt}
                          cancelledByName={item.cancelledByName}
                          cancelledByEmail={item.cancelledByEmail}
                          cancelledAt={item.cancelledAt}
                        />
                      </td>
                      <td>{item.doctorDisplayTitle}</td>
                      <td>{item.reason}</td>
                      <td>
                        <div className="row-actions">
                          <button
                            type="button"
                            className="btn btn-sm"
                            onClick={() => onEditConsultation(item)}
                          >
                            Redeschide
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </section>
  );
};
