import React, { useMemo, useState } from 'react';
import { Check, Edit3, Plus, Search, X } from 'lucide-react';
import {
  addDoc,
  collection,
  doc,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';
import { db } from '../firebase';
import {
  getDemoState,
  isDemoPreviewMode,
  makeId,
  saveDemoState,
} from '../demoStore';
import { DoctorProfile } from '../types';

interface DoctorsViewProps {
  doctors: DoctorProfile[];
}

export const DoctorsView: React.FC<DoctorsViewProps> = ({ doctors }) => {
  const [search, setSearch] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);

  const [lastName, setLastName] = useState('');
  const [firstName, setFirstName] = useState('');
  const [displayTitle, setDisplayTitle] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [active, setActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return doctors;
    return doctors.filter(
      (d) =>
        d.lastName.toLowerCase().includes(q) ||
        d.firstName.toLowerCase().includes(q) ||
        d.displayTitle.toLowerCase().includes(q) ||
        d.email.toLowerCase().includes(q) ||
        (d.phone || '').toLowerCase().includes(q)
    );
  }, [doctors, search]);

  const openAdd = () => {
    setEditingId(null);
    setLastName('');
    setFirstName('');
    setDisplayTitle('');
    setEmail('');
    setPhone('');
    setActive(true);
    setError(null);
    setShowForm(true);
  };

  const openEdit = (d: DoctorProfile) => {
    setEditingId(d.id);
    setLastName(d.lastName);
    setFirstName(d.firstName);
    setDisplayTitle(d.displayTitle);
    setEmail(d.email);
    setPhone(d.phone || '');
    setActive(d.active !== false);
    setError(null);
    setShowForm(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const ln = lastName.trim();
    const fn = firstName.trim();
    const em = email.trim();
    const ph = phone.trim();
    const dt = displayTitle.trim() || `Dr. ${ln} ${fn}`.trim();

    if (!ln || !fn || !em) {
      setError('Completați numele, prenumele și adresa profesională de e-mail.');
      return;
    }

    setSaving(true);
    try {
      if (isDemoPreviewMode) {
        const state = getDemoState();
        if (editingId) {
          state.doctors = state.doctors.map((d) =>
            d.id === editingId
              ? {
                  ...d,
                  lastName: ln,
                  firstName: fn,
                  displayTitle: dt,
                  email: em,
                  phone: ph,
                  active,
                }
              : d
          );
        } else {
          state.doctors.push({
            id: makeId('doc'),
            lastName: ln,
            firstName: fn,
            displayTitle: dt,
            email: em,
            phone: ph,
            active: true,
          });
        }
        saveDemoState(state);
      } else if (editingId) {
        await updateDoc(doc(db, 'doctors', editingId), {
          lastName: ln,
          firstName: fn,
          displayTitle: dt,
          email: em,
          phone: ph,
          active,
          updatedAt: serverTimestamp(),
        });
      } else {
        await addDoc(collection(db, 'doctors'), {
          lastName: ln,
          firstName: fn,
          displayTitle: dt,
          email: em,
          phone: ph,
          active: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      setShowForm(false);
      setEditingId(null);
    } catch (err) {
      console.error(err);
      setError('Nu s-a putut salva profilul medicului.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section aria-label="Profilurile medicilor">
      <div className="page-header">
        <div>
          <h2 className="page-title">Medici</h2>
          <p className="page-subtitle">
            Profilurile medicilor pentru selectarea echipei operatorii și notificările
            prin e-mail. Medicii nu au nevoie de cont de acces în aplicație.
          </p>
        </div>

        <button
          type="button"
          id="btn-new-doctor"
          className="btn btn-primary"
          onClick={openAdd}
        >
          <Plus size={16} />
          Adaugă medic
        </button>
      </div>

      {showForm && (
        <div className="panel" style={{ padding: 18, marginBottom: 18 }}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: 14,
            }}
          >
            <h3 style={{ margin: 0, fontSize: 16 }}>
              {editingId ? 'Editare profil medic' : 'Adăugare profil medic'}
            </h3>
            <button
              type="button"
              className="btn btn-icon"
              onClick={() => setShowForm(false)}
            >
              <X size={16} />
            </button>
          </div>

          {error && (
            <div className="alert alert-error" style={{ marginBottom: 12 }}>
              {error}
            </div>
          )}

          <form onSubmit={handleSave}>
            <div className="form-grid">
              <div className="field col-span-3">
                <label htmlFor="doc-last-name">Nume</label>
                <input
                  id="doc-last-name"
                  type="text"
                  className="input"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  placeholder="Ex.: Ionescu"
                  required
                />
              </div>

              <div className="field col-span-3">
                <label htmlFor="doc-first-name">Prenume</label>
                <input
                  id="doc-first-name"
                  type="text"
                  className="input"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  placeholder="Ex.: Maria"
                  required
                />
              </div>

              <div className="field col-span-3">
                <label htmlFor="doc-display-title">Titulatura afișată</label>
                <input
                  id="doc-display-title"
                  type="text"
                  className="input"
                  value={displayTitle}
                  onChange={(e) => setDisplayTitle(e.target.value)}
                  placeholder="Ex.: Conf. Dr. Ionescu Maria"
                />
                <span className="field-hint">
                  Dacă rămâne gol, se completează automat „Dr. Nume Prenume”.
                </span>
              </div>

              <div className="field col-span-4">
                <label htmlFor="doc-email">Adresă profesională de e-mail</label>
                <input
                  id="doc-email"
                  type="email"
                  className="input"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="medic@spital.ro"
                  required
                />
              </div>

              <div className="field col-span-4">
                <label htmlFor="doc-phone">Telefon WhatsApp (opțional)</label>
                <input
                  id="doc-phone"
                  type="tel"
                  className="input"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Ex.: 0722 123 456"
                />
                <span className="field-hint">
                  Folosit pentru butonul gratuit „Trimite pe WhatsApp” (1 click).
                </span>
              </div>
            </div>

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginTop: 14,
                gap: 12,
                flexWrap: 'wrap',
              }}
            >
              {editingId ? (
                <label
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 8,
                    fontSize: 13.5,
                    cursor: 'pointer',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={active}
                    onChange={(e) => setActive(e.target.checked)}
                  />
                  Medic activ (disponibil în selectorul echipei)
                </label>
              ) : (
                <span />
              )}

              <div style={{ display: 'flex', gap: 10 }}>
                <button
                  type="button"
                  className="btn"
                  onClick={() => setShowForm(false)}
                >
                  Renunță
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={saving}
                  id="btn-save-doctor"
                >
                  <Check size={15} />
                  {saving ? 'Se salvează...' : 'Salvează medicul'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      <div className="panel">
        <div
          style={{
            padding: '12px 16px',
            borderBottom: '1px solid var(--border-color)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            flexWrap: 'wrap',
          }}
        >
          <div style={{ position: 'relative', width: 340, maxWidth: '100%' }}>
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
              type="text"
              className="input"
              style={{ paddingLeft: 32 }}
              placeholder="Caută după nume, titulatură, telefon sau e-mail..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
            Total: <strong>{filtered.length}</strong> medici
          </span>
        </div>

        <div className="table-container">
          <table className="data-table">
            <thead>
              <tr>
                <th>Titulatură afișată</th>
                <th>Nume și prenume</th>
                <th>Adresă de e-mail</th>
                <th>Telefon (WhatsApp)</th>
                <th>Stare</th>
                <th style={{ textAlign: 'right' }}>Acțiuni</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    style={{
                      textAlign: 'center',
                      padding: 32,
                      color: 'var(--text-muted)',
                    }}
                  >
                    Nu există medici înregistrați pentru căutarea curentă.
                  </td>
                </tr>
              ) : (
                filtered.map((d) => (
                  <tr key={d.id}>
                    <td style={{ fontWeight: 600 }}>{d.displayTitle}</td>
                    <td>
                      {d.lastName} {d.firstName}
                    </td>
                    <td>{d.email}</td>
                    <td>{d.phone || <span style={{ color: 'var(--text-muted)' }}>—</span>}</td>
                    <td>
                      <span
                        className={`badge ${
                          d.active !== false ? 'badge-success' : 'badge-neutral'
                        }`}
                      >
                        {d.active !== false ? 'Activ' : 'Inactiv'}
                      </span>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => openEdit(d)}
                      >
                        <Edit3 size={14} />
                        Editează
                      </button>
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
