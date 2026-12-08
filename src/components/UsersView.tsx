import React, { useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Shield,
  UserCheck,
  UserPlus,
  UserX,
} from 'lucide-react';
import {
  Timestamp,
  doc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  createStaffFirebaseAuthAccount,
  db,
  normalizeLoginEmail,
} from '../firebase';
import {
  getDemoState,
  isDemoPreviewMode,
  makeId,
  saveDemoState,
} from '../demoStore';
import { AuthorizedUser, StaffCategory } from '../types';
import { formatTimestampRO } from '../utils/dates';

interface UsersViewProps {
  users: AuthorizedUser[];
  currentUid: string;
}

const STAFF_CATEGORIES: StaffCategory[] = [
  'Medic',
  'Medic rezident',
  'Asistent',
  'Personal programare',
];

export const UsersView: React.FC<UsersViewProps> = ({ users, currentUid }) => {
  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [staffCategory, setStaffCategory] = useState<StaffCategory>('Medic rezident');
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [togglingUid, setTogglingUid] = useState<string | null>(null);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    const nameTrimmed = displayName.trim();
    const userTrimmed = username.trim();

    if (!nameTrimmed || !userTrimmed || password.length < 6) {
      setError(
        'Completați numele, utilizatorul (sau e-mailul) și o parolă de minimum 6 caractere.'
      );
      return;
    }

    const email = normalizeLoginEmail(userTrimmed);
    const shortUsername = userTrimmed.includes('@')
      ? userTrimmed.split('@')[0]
      : userTrimmed;

    setCreating(true);
    try {
      if (isDemoPreviewMode) {
        const state = getDemoState();
        const exists = (state.users || []).some(
          (u) =>
            u.email.toLowerCase() === email.toLowerCase() ||
            (u.username || '').toLowerCase() === shortUsername.toLowerCase()
        );
        if (exists) {
          setError('Există deja un cont cu acest utilizator sau e-mail.');
          return;
        }
        state.users.push({
          uid: makeId('staff'),
          username: shortUsername,
          email,
          password,
          displayName: nameTrimmed,
          role: 'staff',
          staffCategory,
          active: true,
          createdAt: Timestamp.now(),
        });
        saveDemoState(state);
      } else {
        const newUid = await createStaffFirebaseAuthAccount(email, password);
        await setDoc(doc(db, 'authorizedUsers', newUid), {
          username: shortUsername,
          email,
          displayName: nameTrimmed,
          role: 'staff',
          staffCategory,
          active: true,
          createdAt: serverTimestamp(),
        });
      }

      setSuccessMsg(
        `Contul pentru „${nameTrimmed}” (${staffCategory}) a fost creat. Se poate autentifica cu utilizatorul „${userTrimmed}”.`
      );
      setDisplayName('');
      setUsername('');
      setPassword('');
    } catch (err: unknown) {
      console.error(err);
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/email-already-in-use') {
        setError('Există deja un cont înregistrat cu acest utilizator / e-mail.');
      } else if (code === 'auth/weak-password') {
        setError('Parola este prea slabă. Folosiți minimum 6 caractere.');
      } else {
        setError('Nu s-a putut crea contul. Verificați datele și încercați din nou.');
      }
    } finally {
      setCreating(false);
    }
  };

  const handleToggleActive = async (target: AuthorizedUser) => {
    if (target.uid === currentUid) return;
    setTogglingUid(target.uid);
    try {
      if (isDemoPreviewMode) {
        const state = getDemoState();
        state.users = state.users.map((u) =>
          u.uid === target.uid ? { ...u, active: !u.active } : u
        );
        saveDemoState(state);
      } else {
        await updateDoc(doc(db, 'authorizedUsers', target.uid), {
          active: !target.active,
        });
      }
    } finally {
      setTogglingUid(null);
    }
  };

  return (
    <section aria-label="Administrare utilizatori">
      <div className="page-header">
        <div>
          <h2 className="page-title">Utilizatori (Cont Master)</h2>
          <p className="page-subtitle">
            Creați conturi simple pentru medici, medici rezidenți și asistenți. Aceștia
            pot face programări în Caietul de consultații și Caietul de operații, iar
            fiecare acțiune le este înregistrată automat.
          </p>
        </div>
      </div>

      <div className="panel" style={{ padding: 20, marginBottom: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
          <UserPlus size={18} color="var(--primary)" />
          <h3 style={{ margin: 0, fontSize: 16 }}>Creează cont nou de utilizator</h3>
        </div>

        {error && (
          <div className="alert alert-error" style={{ marginBottom: 14 }}>
            <AlertCircle size={17} style={{ flexShrink: 0, marginTop: 1 }} />
            <div>{error}</div>
          </div>
        )}

        {successMsg && (
          <div className="alert alert-success" style={{ marginBottom: 14 }}>
            <CheckCircle2 size={17} style={{ flexShrink: 0, marginTop: 1 }} />
            <div>{successMsg}</div>
          </div>
        )}

        <form onSubmit={handleCreateUser}>
          <div className="form-grid">
            <div className="field col-span-3">
              <label htmlFor="new-user-name">Nume și prenume afișat</label>
              <input
                id="new-user-name"
                type="text"
                className="input"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Ex.: Dr. Popescu Maria"
                required
              />
            </div>

            <div className="field col-span-3">
              <label htmlFor="new-user-category">Categorie / Funcție</label>
              <select
                id="new-user-category"
                className="select"
                value={staffCategory}
                onChange={(e) =>
                  setStaffCategory(e.target.value as StaffCategory)
                }
              >
                {STAFF_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="field col-span-3">
              <label htmlFor="new-user-login">Utilizator sau e-mail</label>
              <input
                id="new-user-login"
                type="text"
                className="input"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Ex.: dr.popescu sau nume@spital.ro"
                required
              />
            </div>

            <div className="field col-span-3">
              <label htmlFor="new-user-pass">Parolă</label>
              <input
                id="new-user-pass"
                type="password"
                className="input"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Min. 6 caractere"
                minLength={6}
                required
              />
            </div>
          </div>

          <div style={{ marginTop: 14 }}>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={creating}
              id="btn-create-user"
            >
              <Check size={15} />
              {creating ? 'Se creează contul...' : 'Creează utilizator'}
            </button>
          </div>
        </form>
      </div>

      <div className="panel">
        <div className="table-container">
          <table className="data-table">
            <thead>
              <tr>
                <th>Nume afișat</th>
                <th>Categorie</th>
                <th>Utilizator / E-mail autentificare</th>
                <th>Tip acces</th>
                <th>Stare</th>
                <th>Creat la</th>
                <th style={{ textAlign: 'right' }}>Acțiuni</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.uid}>
                  <td style={{ fontWeight: 600 }}>{u.displayName}</td>
                  <td>
                    <span
                      className={`badge ${
                        u.role === 'admin' ? 'badge-primary' : 'badge-neutral'
                      }`}
                    >
                      {u.role === 'admin' && <Shield size={12} />}
                      {u.staffCategory || (u.role === 'admin' ? 'Master' : 'Personal')}
                    </span>
                  </td>
                  <td>
                    <div>
                      <strong>{u.username || u.email}</strong>
                    </div>
                    {u.username && (
                      <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                        {u.email}
                      </div>
                    )}
                  </td>
                  <td>
                    {u.role === 'admin'
                      ? 'Master (administrare conturi + programări)'
                      : 'Utilizator simplu (consultații & operații)'}
                  </td>
                  <td>
                    <span
                      className={`badge ${
                        u.active ? 'badge-success' : 'badge-danger'
                      }`}
                    >
                      {u.active ? 'Activ' : 'Dezactivat'}
                    </span>
                  </td>
                  <td style={{ fontSize: 12.5, whiteSpace: 'nowrap' }}>
                    {formatTimestampRO(u.createdAt)}
                  </td>
                  <td style={{ textAlign: 'right' }}>
                    {u.uid === currentUid ? (
                      <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                        Cont curent
                      </span>
                    ) : (
                      <button
                        type="button"
                        className="btn btn-sm"
                        disabled={togglingUid === u.uid}
                        onClick={() => handleToggleActive(u)}
                      >
                        {u.active ? (
                          <>
                            <UserX size={14} />
                            Dezactivează
                          </>
                        ) : (
                          <>
                            <UserCheck size={14} />
                            Reactivează
                          </>
                        )}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
};
