import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Bell,
  Calendar,
  ChevronDown,
  ChevronRight,
  Edit3,
  Plus,
  Printer,
} from 'lucide-react';
import { CaseItem, NotificationRun } from '../types';
import {
  formatDateDDMMYYYY,
  formatRomanianLongDate,
  formatTimestampRO,
  getTodayBucharest,
  getTomorrowBucharest,
} from '../utils/dates';
import { AuditBreadcrumbs } from './AuditBreadcrumbs';

interface ScheduleViewProps {
  selectedDate: string;
  onChangeDate: (date: string) => void;
  cases: CaseItem[];
  loading: boolean;
  notificationRun?: NotificationRun;
  onAddCase: () => void;
  onEditCase: (item: CaseItem) => void;
  onMoveCase: (caseId: string, direction: 'up' | 'down') => Promise<void>;
  onOpenPrintPreview: () => void;
  onOpenSettings: () => void;
}

export const ScheduleView: React.FC<ScheduleViewProps> = ({
  selectedDate,
  onChangeDate,
  cases,
  loading,
  notificationRun,
  onAddCase,
  onEditCase,
  onMoveCase,
  onOpenPrintPreview,
  onOpenSettings,
}) => {
  const [movingId, setMovingId] = useState<string | null>(null);
  const [showCancelled, setShowCancelled] = useState(false);

  const todayStr = getTodayBucharest();
  const tomorrowStr = getTomorrowBucharest();

  const activeCases = cases.filter((c) => c.status === 'scheduled');
  const cancelledCases = cases.filter((c) => c.status === 'cancelled');

  const handleMove = async (caseId: string, direction: 'up' | 'down') => {
    setMovingId(caseId);
    try {
      await onMoveCase(caseId, direction);
    } finally {
      setMovingId(null);
    }
  };

  return (
    <section aria-label="Programul zilei">
      <div className="panel schedule-toolbar">
        <div className="toolbar-group">
          <div className="date-input-wrap">
            <Calendar size={16} color="var(--primary)" />
            <input
              id="schedule-date-picker"
              type="date"
              value={selectedDate}
              onChange={(e) => {
                if (e.target.value) onChangeDate(e.target.value);
              }}
              aria-label="Selectează data programului"
            />
          </div>

          <button
            type="button"
            id="btn-today"
            className={`btn ${selectedDate === todayStr ? 'btn-active' : ''}`}
            onClick={() => onChangeDate(todayStr)}
          >
            Astăzi
          </button>

          <button
            type="button"
            id="btn-tomorrow"
            className={`btn ${selectedDate === tomorrowStr ? 'btn-active' : ''}`}
            onClick={() => onChangeDate(tomorrowStr)}
          >
            Mâine
          </button>
        </div>

        <div className="toolbar-group">
          <button
            type="button"
            id="btn-add-patient"
            className="btn btn-primary"
            onClick={onAddCase}
          >
            <Plus size={16} />
            Adaugă pacientă
          </button>

          <button
            type="button"
            id="btn-print-schedule"
            className="btn"
            onClick={onOpenPrintPreview}
          >
            <Printer size={16} />
            Tipărește programul
          </button>
        </div>
      </div>

      <div className="schedule-date-heading">
        <h2 className="schedule-date-title">
          {formatRomanianLongDate(selectedDate)}{' '}
          <span style={{ fontWeight: 500, color: 'var(--text-muted)', fontSize: 15 }}>
            ({formatDateDDMMYYYY(selectedDate)})
          </span>
        </h2>

        <div className="schedule-meta">
          <span>
            <strong>{activeCases.length}</strong>{' '}
            {activeCases.length === 1
              ? 'intervenție programată'
              : 'intervenții programate'}
          </span>

          {notificationRun?.initialSentAt && (
            <button
              type="button"
              onClick={onOpenSettings}
              className={`badge ${
                notificationRun.status === 'partial_error'
                  ? 'badge-danger'
                  : 'badge-success'
              }`}
              style={{ border: 'none', cursor: 'pointer' }}
              title="Vezi jurnalul notificărilor"
            >
              <Bell size={12} />
              {notificationRun.status === 'partial_error'
                ? 'Notificări cu erori'
                : `Notificări trimise (${formatTimestampRO(notificationRun.lastRunAt)})`}
            </button>
          )}
        </div>
      </div>

      <div className="panel table-container">
        {loading ? (
          <div className="empty-state">Se încarcă programul zilei...</div>
        ) : activeCases.length === 0 ? (
          <div className="empty-state" id="empty-schedule-state">
            <div className="empty-state-date">
              {formatRomanianLongDate(selectedDate)} ({formatDateDDMMYYYY(selectedDate)})
            </div>
            <h3 className="empty-state-title">Nu există intervenții programate</h3>
            <p style={{ margin: '0 0 18px', fontSize: 13.5 }}>
              Puteți adăuga prima pacientă pentru această dată folosind butonul de mai jos.
            </p>
            <button
              type="button"
              className="btn btn-primary"
              onClick={onAddCase}
            >
              <Plus size={16} />
              Adaugă pacientă
            </button>
          </div>
        ) : (
          <>
            <div className="desktop-table-wrap">
              <table className="schedule-table" id="schedule-table">
                <thead>
                  <tr>
                    <th className="col-nr">Nr. crt.</th>
                    <th className="col-patient">Nume și prenume pacientă</th>
                    <th className="col-age">Vârsta</th>
                    <th className="col-diagnosis">Diagnostic</th>
                    <th className="col-operation">Operație</th>
                    <th className="col-team">Echipa operatorie</th>
                    <th className="col-actions no-print">Acțiuni</th>
                  </tr>
                </thead>
                <tbody>
                  {activeCases.map((item, idx) => {
                    const orderedTeam = [...(item.team || [])].sort(
                      (a, b) => Number(Boolean(b.isPrimary)) - Number(Boolean(a.isPrimary))
                    );
                    const multiProc = (item.procedures?.length || 0) > 1;

                    return (
                      <tr key={item.id} data-case-id={item.id}>
                        <td className="nr-cell">{idx + 1}</td>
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
                        <td>{item.diagnosis}</td>
                        <td>
                          <ul className="procedure-list">
                            {(item.procedures || []).map((proc, pIdx) => (
                              <li
                                key={`${proc.procedureId}-${pIdx}`}
                                className={`procedure-item ${
                                  multiProc ? 'procedure-item-multi' : ''
                                }`}
                              >
                                {proc.name}
                              </li>
                            ))}
                          </ul>
                        </td>
                        <td>
                          <ul className="team-list">
                            {orderedTeam.map((member) => (
                              <li
                                key={member.doctorId}
                                className={
                                  member.isPrimary ? 'team-member-primary' : undefined
                                }
                              >
                                {member.displayTitle}
                                {member.isPrimary && (
                                  <span className="primary-tag">Principal</span>
                                )}
                              </li>
                            ))}
                          </ul>
                        </td>
                        <td className="no-print">
                          <div className="row-actions">
                            <button
                              type="button"
                              className="btn btn-icon"
                              disabled={idx === 0 || movingId !== null}
                              onClick={() => handleMove(item.id, 'up')}
                              title="Mută mai sus"
                              aria-label={`Mută mai sus ${item.patientName}`}
                            >
                              <ArrowUp size={15} />
                            </button>
                            <button
                              type="button"
                              className="btn btn-icon"
                              disabled={
                                idx === activeCases.length - 1 || movingId !== null
                              }
                              onClick={() => handleMove(item.id, 'down')}
                              title="Mută mai jos"
                              aria-label={`Mută mai jos ${item.patientName}`}
                            >
                              <ArrowDown size={15} />
                            </button>
                            <button
                              type="button"
                              className="btn btn-sm"
                              onClick={() => onEditCase(item)}
                              title="Editează, reprogramează sau anulează"
                            >
                              <Edit3 size={14} />
                              Editează
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="mobile-card-list">
              {activeCases.map((item, idx) => {
                const orderedTeam = [...(item.team || [])].sort(
                  (a, b) => Number(Boolean(b.isPrimary)) - Number(Boolean(a.isPrimary))
                );
                return (
                  <article key={item.id} className="mobile-case-card">
                    <div className="mobile-card-top">
                      <span className="mobile-nr-pill">#{idx + 1}</span>
                      <div className="mobile-card-title-wrap">
                        <div className="patient-name">{item.patientName}</div>
                        {item.age != null && (
                          <span className="mobile-card-age">{item.age} ani</span>
                        )}
                      </div>
                    </div>

                    <div className="mobile-card-field">
                      <span className="mobile-field-label">Diagnostic</span>
                      <div>{item.diagnosis}</div>
                    </div>

                    <div className="mobile-card-field">
                      <span className="mobile-field-label">Operație</span>
                      <ul className="procedure-list">
                        {(item.procedures || []).map((proc, pIdx) => (
                          <li key={`${proc.procedureId}-${pIdx}`}>• {proc.name}</li>
                        ))}
                      </ul>
                    </div>

                    <div className="mobile-card-field">
                      <span className="mobile-field-label">Echipa operatorie</span>
                      <ul className="team-list">
                        {orderedTeam.map((member) => (
                          <li
                            key={member.doctorId}
                            className={
                              member.isPrimary ? 'team-member-primary' : undefined
                            }
                          >
                            {member.displayTitle}
                            {member.isPrimary && (
                              <span className="primary-tag">Principal</span>
                            )}
                          </li>
                        ))}
                      </ul>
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
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button
                          type="button"
                          className="btn btn-icon"
                          disabled={idx === 0 || movingId !== null}
                          onClick={() => handleMove(item.id, 'up')}
                          aria-label="Mută mai sus"
                        >
                          <ArrowUp size={15} />
                        </button>
                        <button
                          type="button"
                          className="btn btn-icon"
                          disabled={
                            idx === activeCases.length - 1 || movingId !== null
                          }
                          onClick={() => handleMove(item.id, 'down')}
                          aria-label="Mută mai jos"
                        >
                          <ArrowDown size={15} />
                        </button>
                      </div>
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => onEditCase(item)}
                      >
                        <Edit3 size={14} />
                        Editează
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </>
        )}
      </div>

      {cancelledCases.length > 0 && (
        <div className="cancelled-section no-print">
          <button
            type="button"
            className="cancelled-toggle"
            onClick={() => setShowCancelled((v) => !v)}
          >
            {showCancelled ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
            Intervenții anulate în această zi ({cancelledCases.length})
          </button>

          {showCancelled && (
            <div className="panel table-container" style={{ marginTop: 8 }}>
              <table className="schedule-table">
                <thead>
                  <tr>
                    <th className="col-nr">Stare</th>
                    <th className="col-patient">Nume și prenume pacientă</th>
                    <th className="col-age">Vârsta</th>
                    <th className="col-diagnosis">Diagnostic</th>
                    <th className="col-operation">Operație</th>
                    <th className="col-team">Echipa operatorie</th>
                    <th className="col-actions">Acțiuni</th>
                  </tr>
                </thead>
                <tbody>
                  {cancelledCases.map((item) => (
                    <tr key={item.id} className="cancelled-row">
                      <td style={{ textAlign: 'center' }}>
                        <span className="badge badge-danger">Anulat</span>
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
                          cancelledByName={item.cancelledByName}
                          cancelledByEmail={item.cancelledByEmail}
                          cancelledAt={item.cancelledAt}
                        />
                      </td>
                      <td>{item.age != null ? `${item.age} ani` : '—'}</td>
                      <td>{item.diagnosis}</td>
                      <td>
                        {(item.procedures || []).map((p) => p.name).join('; ')}
                      </td>
                      <td>
                        {(item.team || []).map((m) => m.displayTitle).join(', ')}
                      </td>
                      <td>
                        <div className="row-actions">
                          <button
                            type="button"
                            className="btn btn-sm"
                            onClick={() => onEditCase(item)}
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
