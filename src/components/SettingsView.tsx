import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Bell,
  Check,
  CheckCircle2,
  MessageCircle,
  Printer,
  Send,
} from 'lucide-react';
import { collection, doc, onSnapshot, query, setDoc, where } from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { db, functions } from '../firebase';
import {
  demoTriggerNotifications,
  getDemoState,
  isDemoPreviewMode,
  saveDemoState,
  subscribeDemoState,
} from '../demoStore';
import {
  CaseItem,
  DoctorProfile,
  NotificationLog,
  NotificationRun,
  NotificationSettings,
  PrintSettings,
} from '../types';
import {
  formatDateDDMMYYYY,
  formatTimestampRO,
  getTomorrowBucharest,
} from '../utils/dates';
import { buildWhatsAppMessage, buildWhatsAppUrl } from '../utils/whatsapp';

interface SettingsViewProps {
  doctors: DoctorProfile[];
  notificationSettings: NotificationSettings;
  printSettings: PrintSettings;
  notificationRuns: Record<string, NotificationRun>;
  notificationLogs: NotificationLog[];
  onOpenDoctors: () => void;
}

interface TriggerResponse {
  targetDate: string;
  mode: 'initial' | 'update';
  testMode: boolean;
  sentCount: number;
  simulatedCount: number;
  skippedCount: number;
  errorCount: number;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  doctors,
  notificationSettings,
  printSettings,
  notificationRuns,
  notificationLogs,
  onOpenDoctors,
}) => {
  const [notifForm, setNotifForm] =
    useState<NotificationSettings>(notificationSettings);
  const [printForm, setPrintForm] = useState<PrintSettings>(printSettings);

  const [savingNotif, setSavingNotif] = useState(false);
  const [savingPrint, setSavingPrint] = useState(false);
  const [notifSavedMsg, setNotifSavedMsg] = useState<string | null>(null);
  const [printSavedMsg, setPrintSavedMsg] = useState<string | null>(null);

  const [triggerDate, setTriggerDate] = useState(getTomorrowBucharest());
  const [targetCases, setTargetCases] = useState<CaseItem[]>([]);
  const [triggering, setTriggering] = useState(false);
  const [triggerResult, setTriggerResult] = useState<string | null>(null);
  const [triggerError, setTriggerError] = useState<string | null>(null);

  useEffect(() => {
    setNotifForm(notificationSettings);
  }, [notificationSettings]);

  useEffect(() => {
    setPrintForm(printSettings);
  }, [printSettings]);

  useEffect(() => {
    if (isDemoPreviewMode) {
      const sync = () => {
        const s = getDemoState();
        setTargetCases(
          s.cases.filter(
            (c) => c.date === triggerDate && c.status === 'scheduled'
          )
        );
      };
      sync();
      return subscribeDemoState(sync);
    }

    const q = query(
      collection(db, 'cases'),
      where('date', '==', triggerDate)
    );
    const unsub = onSnapshot(q, (snap) => {
      const list = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<CaseItem, 'id'>) }))
        .filter((c) => c.status === 'scheduled');
      setTargetCases(list);
    });
    return () => unsub();
  }, [triggerDate]);

  const whatsappRecipients = useMemo(() => {
    const doctorsById = new Map(doctors.map((d) => [d.id, d]));
    const counts = new Map<
      string,
      { doctorId: string; displayTitle: string; phone?: string; count: number }
    >();

    for (const c of targetCases) {
      const seen = new Set<string>();
      for (const m of c.team || []) {
        if (seen.has(m.doctorId)) continue;
        seen.add(m.doctorId);
        const liveDoc = doctorsById.get(m.doctorId);
        const existing = counts.get(m.doctorId);
        if (existing) {
          existing.count += 1;
        } else {
          counts.set(m.doctorId, {
            doctorId: m.doctorId,
            displayTitle: liveDoc?.displayTitle || m.displayTitle,
            phone: liveDoc?.phone,
            count: 1,
          });
        }
      }
    }

    return Array.from(counts.values()).sort((a, b) =>
      a.displayTitle.localeCompare(b.displayTitle, 'ro')
    );
  }, [targetCases, doctors]);

  const handleSaveNotif = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingNotif(true);
    setNotifSavedMsg(null);
    try {
      const payload: NotificationSettings = {
        enabled: notifForm.enabled,
        sendTime: notifForm.sendTime,
        timezone: 'Europe/Bucharest',
        testMode: notifForm.testMode,
        testRecipientEmail: notifForm.testRecipientEmail.trim(),
      };
      if (isDemoPreviewMode) {
        const state = getDemoState();
        state.notificationSettings = payload;
        saveDemoState(state);
      } else {
        await setDoc(doc(db, 'settings', 'notifications'), payload);
      }
      setNotifSavedMsg('Setările de notificare au fost salvate.');
    } finally {
      setSavingNotif(false);
    }
  };

  const handleSavePrint = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPrint(true);
    setPrintSavedMsg(null);
    try {
      const payload: PrintSettings = {
        leftRoleTitle: printForm.leftRoleTitle.trim(),
        leftSignatoryName: printForm.leftSignatoryName.trim(),
        rightRoleTitle: printForm.rightRoleTitle.trim(),
        rightSignatoryName: printForm.rightSignatoryName.trim(),
      };
      if (isDemoPreviewMode) {
        const state = getDemoState();
        state.printSettings = payload;
        saveDemoState(state);
      } else {
        await setDoc(doc(db, 'settings', 'print'), payload);
      }
      setPrintSavedMsg('Setările pentru semnăturile de pe foaia tipărită au fost salvate.');
    } finally {
      setSavingPrint(false);
    }
  };

  const handleTriggerNow = async () => {
    setTriggering(true);
    setTriggerResult(null);
    setTriggerError(null);
    try {
      let data: TriggerResponse;
      if (isDemoPreviewMode) {
        data = demoTriggerNotifications(triggerDate);
      } else {
        const callable = httpsCallable<{ targetDate: string }, TriggerResponse>(
          functions,
          'triggerNotificationsNow'
        );
        const res = await callable({ targetDate: triggerDate });
        data = res.data;
      }
      const delivered = data.sentCount + data.simulatedCount;
      setTriggerResult(
        `Procesare finalizată pentru ${formatDateDDMMYYYY(data.targetDate)} (${
          data.mode === 'initial' ? 'notificare inițială' : 'actualizare'
        }): ${delivered} mesaje procesate${
          data.simulatedCount > 0 ? ' (simulare locală fără SMTP)' : ''
        }, ${data.skippedCount} nemodificate/sărite, ${data.errorCount} erori.`
      );
    } catch (err) {
      console.error(err);
      setTriggerError(
        err instanceof Error
          ? err.message
          : 'Nu s-a putut apela funcția de notificare. Verificați că emulatorul Functions rulează.'
      );
    } finally {
      setTriggering(false);
    }
  };

  const tomorrowRun = notificationRuns[getTomorrowBucharest()];

  return (
    <section aria-label="Setări și notificări">
      <div className="page-header">
        <div>
          <h2 className="page-title">Setări și notificări</h2>
          <p className="page-subtitle">
            Configurarea notificărilor automate prin e-mail (pe server, fus orar
            Europe/Bucharest) și a semnăturilor de pe foaia A4.
          </p>
        </div>
      </div>

      <div className="two-col-grid" style={{ marginBottom: 20 }}>
        {/* Setări notificări e-mail */}
        <div className="panel" style={{ padding: 20 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
            <Bell size={18} color="var(--primary)" />
            <h3 style={{ margin: 0, fontSize: 16 }}>Notificare automată prin e-mail</h3>
          </div>

          <form
            onSubmit={handleSaveNotif}
            style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
          >
            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <input
                type="checkbox"
                checked={notifForm.enabled}
                onChange={(e) =>
                  setNotifForm((prev) => ({ ...prev, enabled: e.target.checked }))
                }
              />
              Activează trimiterea automată în ziua anterioară intervenției
            </label>

            <div className="form-grid">
              <div className="field col-span-6">
                <label htmlFor="notif-send-time">Ora trimiterii (Europe/Bucharest)</label>
                <input
                  id="notif-send-time"
                  type="time"
                  className="input"
                  value={notifForm.sendTime}
                  onChange={(e) =>
                    setNotifForm((prev) => ({ ...prev, sendTime: e.target.value }))
                  }
                  required
                />
                <span className="field-hint">Valoare inițială recomandată: 16:00.</span>
              </div>

              <div className="field col-span-6">
                <label>Fus orar server</label>
                <input
                  type="text"
                  className="input"
                  value="Europe/Bucharest"
                  disabled
                />
              </div>
            </div>

            <div className="section-box">
              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  fontWeight: 600,
                  cursor: 'pointer',
                  marginBottom: 10,
                }}
              >
                <input
                  id="notif-test-mode"
                  type="checkbox"
                  checked={notifForm.testMode}
                  onChange={(e) =>
                    setNotifForm((prev) => ({ ...prev, testMode: e.target.checked }))
                  }
                />
                Mod de test (trimite mesajele exclusiv la adresa de test de mai jos)
              </label>

              <div className="field">
                <label htmlFor="notif-test-email">Adresă e-mail de test</label>
                <input
                  id="notif-test-email"
                  type="email"
                  className="input"
                  value={notifForm.testRecipientEmail}
                  onChange={(e) =>
                    setNotifForm((prev) => ({
                      ...prev,
                      testRecipientEmail: e.target.value,
                    }))
                  }
                  placeholder="test-notificari@exemplu.ro"
                />
                <span className="field-hint">
                  Când modul de test este activ, niciun medic real nu primește e-mailuri.
                </span>
              </div>
            </div>

            {notifSavedMsg && (
              <div className="alert alert-success">
                <CheckCircle2 size={16} />
                <span>{notifSavedMsg}</span>
              </div>
            )}

            <div>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={savingNotif}
                id="btn-save-notif-settings"
              >
                <Check size={15} />
                {savingNotif ? 'Se salvează...' : 'Salvează setările de notificare'}
              </button>
            </div>
          </form>
        </div>

        {/* Setări tipărire A4 */}
        <div className="panel" style={{ padding: 20 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
            <Printer size={18} color="var(--primary)" />
            <h3 style={{ margin: 0, fontSize: 16 }}>
              Semnături și parafe (foaia tipărită A4)
            </h3>
          </div>

          <form
            onSubmit={handleSavePrint}
            style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
          >
            <div className="section-box">
              <div className="section-box-title" style={{ marginBottom: 10 }}>
                Semnatar stânga
              </div>
              <div className="form-grid">
                <div className="field col-span-6">
                  <label htmlFor="print-left-role">Denumire funcție</label>
                  <input
                    id="print-left-role"
                    type="text"
                    className="input"
                    value={printForm.leftRoleTitle}
                    onChange={(e) =>
                      setPrintForm((prev) => ({
                        ...prev,
                        leftRoleTitle: e.target.value,
                      }))
                    }
                  />
                </div>
                <div className="field col-span-6">
                  <label htmlFor="print-left-name">Nume și titulatură</label>
                  <input
                    id="print-left-name"
                    type="text"
                    className="input"
                    value={printForm.leftSignatoryName}
                    onChange={(e) =>
                      setPrintForm((prev) => ({
                        ...prev,
                        leftSignatoryName: e.target.value,
                      }))
                    }
                  />
                </div>
              </div>
            </div>

            <div className="section-box">
              <div className="section-box-title" style={{ marginBottom: 10 }}>
                Semnatar dreapta
              </div>
              <div className="form-grid">
                <div className="field col-span-6">
                  <label htmlFor="print-right-role">Denumire funcție</label>
                  <input
                    id="print-right-role"
                    type="text"
                    className="input"
                    value={printForm.rightRoleTitle}
                    onChange={(e) =>
                      setPrintForm((prev) => ({
                        ...prev,
                        rightRoleTitle: e.target.value,
                      }))
                    }
                  />
                </div>
                <div className="field col-span-6">
                  <label htmlFor="print-right-name">Nume și titulatură</label>
                  <input
                    id="print-right-name"
                    type="text"
                    className="input"
                    value={printForm.rightSignatoryName}
                    onChange={(e) =>
                      setPrintForm((prev) => ({
                        ...prev,
                        rightSignatoryName: e.target.value,
                      }))
                    }
                  />
                </div>
              </div>
            </div>

            {printSavedMsg && (
              <div className="alert alert-success">
                <CheckCircle2 size={16} />
                <span>{printSavedMsg}</span>
              </div>
            )}

            <div>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={savingPrint}
                id="btn-save-print-settings"
              >
                <Check size={15} />
                {savingPrint ? 'Se salvează...' : 'Salvează semnăturile'}
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Notificare rapidă pe WhatsApp (1 click, gratuit) */}
      <div className="panel" style={{ padding: 20, marginBottom: 20 }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 14,
            flexWrap: 'wrap',
            marginBottom: 14,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <MessageCircle size={18} color="#15803d" />
            <div>
              <h3 style={{ margin: 0, fontSize: 16 }}>
                Notificare rapidă pe WhatsApp (1 click, gratuit)
              </h3>
              <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                Deschide WhatsApp cu mesajul pregătit (fără date despre paciente) pentru
                medicii programați pe <strong>{formatDateDDMMYYYY(triggerDate)}</strong>.
              </div>
            </div>
          </div>

          <input
            type="date"
            className="input"
            style={{ width: 165 }}
            value={triggerDate}
            onChange={(e) => setTriggerDate(e.target.value)}
            aria-label="Data pentru notificări WhatsApp și e-mail"
          />
        </div>

        {whatsappRecipients.length === 0 ? (
          <div style={{ fontSize: 13.5, color: 'var(--text-muted)', padding: '8px 0' }}>
            Nu există medici programați pentru data de {formatDateDDMMYYYY(triggerDate)}.
          </div>
        ) : (
          <div className="table-container">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Medic</th>
                  <th>Telefon</th>
                  <th>Intervenții</th>
                  <th>Mesaj pregătit</th>
                  <th style={{ textAlign: 'right' }}>WhatsApp</th>
                </tr>
              </thead>
              <tbody>
                {whatsappRecipients.map((r) => {
                  const waUrl = buildWhatsAppUrl({
                    phone: r.phone,
                    doctorDisplayTitle: r.displayTitle,
                    targetDate: triggerDate,
                    count: r.count,
                  });
                  const previewMsg = buildWhatsAppMessage({
                    doctorDisplayTitle: r.displayTitle,
                    targetDate: triggerDate,
                    count: r.count,
                  });

                  return (
                    <tr key={r.doctorId}>
                      <td style={{ fontWeight: 600 }}>{r.displayTitle}</td>
                      <td>{r.phone || <span style={{ color: 'var(--text-muted)' }}>Lipsă</span>}</td>
                      <td style={{ fontWeight: 700 }}>{r.count}</td>
                      <td style={{ fontSize: 12.5, color: 'var(--text-secondary)', maxWidth: 400 }}>
                        {previewMsg}
                      </td>
                      <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                        {waUrl ? (
                          <a
                            href={waUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn btn-sm btn-whatsapp"
                          >
                            <MessageCircle size={14} />
                            Trimite pe WhatsApp
                          </a>
                        ) : (
                          <button
                            type="button"
                            className="btn btn-sm"
                            onClick={onOpenDoctors}
                          >
                            Adaugă telefon
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Declanșare manuală / test + Jurnal notificări */}
      <div className="panel" style={{ padding: 20 }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 14,
            flexWrap: 'wrap',
            marginBottom: 16,
          }}
        >
          <div>
            <h3 style={{ margin: 0, fontSize: 16 }}>
              Starea trimiterii și jurnalul notificărilor
            </h3>
            <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 3 }}>
              Program mâine ({formatDateDDMMYYYY(getTomorrowBucharest())}):{' '}
              {tomorrowRun?.initialSentAt ? (
                <strong style={{ color: 'var(--success)' }}>
                  Notificare inițială trimisă la {formatTimestampRO(tomorrowRun.initialSentAt)}
                </strong>
              ) : (
                <span>În așteptare (programată la ora {notificationSettings.sendTime})</span>
              )}
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <input
              id="trigger-notif-date"
              type="date"
              className="input"
              style={{ width: 165 }}
              value={triggerDate}
              onChange={(e) => setTriggerDate(e.target.value)}
            />
            <button
              type="button"
              id="btn-trigger-notifications"
              className="btn btn-primary"
              disabled={triggering}
              onClick={handleTriggerNow}
            >
              <Send size={15} />
              {triggering
                ? 'Se trimit notificările...'
                : 'Trimite / testează notificările acum'}
            </button>
          </div>
        </div>

        {triggerResult && (
          <div className="alert alert-info" style={{ marginBottom: 14 }} id="trigger-result-banner">
            <CheckCircle2 size={17} style={{ flexShrink: 0, marginTop: 1 }} />
            <div>{triggerResult}</div>
          </div>
        )}

        {triggerError && (
          <div className="alert alert-error" style={{ marginBottom: 14 }}>
            <AlertCircle size={17} style={{ flexShrink: 0, marginTop: 1 }} />
            <div>{triggerError}</div>
          </div>
        )}

        <div className="table-container">
          <table className="data-table" id="notification-logs-table">
            <thead>
              <tr>
                <th>Dată program</th>
                <th>Medic</th>
                <th>Trimis către</th>
                <th>Tip</th>
                <th>Nr. intervenții</th>
                <th>Stare</th>
                <th>Conținut / Eroare</th>
                <th>Ora trimiterii</th>
              </tr>
            </thead>
            <tbody>
              {notificationLogs.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    style={{
                      textAlign: 'center',
                      padding: 28,
                      color: 'var(--text-muted)',
                    }}
                  >
                    Nu există încă notificări trimise.
                  </td>
                </tr>
              ) : (
                notificationLogs.map((log) => (
                  <tr key={log.id}>
                    <td style={{ whiteSpace: 'nowrap', fontWeight: 600 }}>
                      {formatDateDDMMYYYY(log.targetDate)}
                    </td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{log.doctorName}</div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                        {log.doctorEmail}
                      </div>
                    </td>
                    <td>
                      <div>{log.deliveredTo || '—'}</div>
                      {log.testMode && (
                        <span className="badge badge-warning" style={{ marginTop: 2 }}>
                          Mod test
                        </span>
                      )}
                    </td>
                    <td>
                      <span className="badge badge-neutral">
                        {log.kind === 'initial' ? 'Inițială' : 'Actualizare'}
                      </span>
                    </td>
                    <td style={{ textAlign: 'center', fontWeight: 700 }}>
                      {log.count}
                    </td>
                    <td>
                      {log.status === 'sent' && (
                        <span className="badge badge-success">Trimis</span>
                      )}
                      {log.status === 'simulated' && (
                        <span className="badge badge-warning">Simulat local</span>
                      )}
                      {log.status === 'error' && (
                        <span className="badge badge-danger">Eroare</span>
                      )}
                    </td>
                    <td style={{ maxWidth: 340, fontSize: 12.5 }}>
                      {log.error ? (
                        <span style={{ color: 'var(--danger)' }}>{log.error}</span>
                      ) : (
                        <div>
                          <div style={{ fontWeight: 600 }}>{log.subject}</div>
                          <div
                            style={{
                              color: 'var(--text-secondary)',
                              whiteSpace: 'pre-line',
                              marginTop: 2,
                            }}
                          >
                            {log.bodyPreview}
                          </div>
                        </div>
                      )}
                    </td>
                    <td style={{ whiteSpace: 'nowrap', fontSize: 12.5 }}>
                      {formatTimestampRO(log.createdAt)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
};
