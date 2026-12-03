import React, { useState } from 'react';
import { AlertCircle, ClipboardList, LogIn, LogOut } from 'lucide-react';
import { isEmulatorMode } from '../firebase';
import { isDemoPreviewMode } from '../demoStore';

interface LoginViewProps {
  onLogin: (email: string, password: string) => Promise<void>;
  onLogout: () => Promise<void>;
  isSignedInUnauthorized: boolean;
  unauthorizedError: string | null;
}

export const LoginView: React.FC<LoginViewProps> = ({
  onLogin,
  onLogout,
  isSignedInUnauthorized,
  unauthorizedError,
}) => {
  const showDemoHint = isEmulatorMode || isDemoPreviewMode;
  const [email, setEmail] = useState(showDemoHint ? 'programare@exemplu.ro' : '');
  const [password, setPassword] = useState(showDemoHint ? 'ParolaDemo2026!' : '');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await onLogin(email, password);
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (
        code === 'auth/invalid-credential' ||
        code === 'auth/wrong-password' ||
        code === 'auth/user-not-found'
      ) {
        setError('Adresa de e-mail sau parola este incorectă.');
      } else if (code === 'auth/too-many-requests') {
        setError('Prea multe încercări eșuate. Încercați din nou peste câteva minute.');
      } else {
        setError('Nu s-a putut realiza autentificarea. Verificați datele introduse.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="login-page">
      <div className="login-card">
        <div className="login-header">
          <div className="brand-mark">
            <ClipboardList size={20} />
          </div>
          <div>
            <h1 className="login-title">Program operator – Obstetrică și Ginecologie</h1>
            <p className="login-subtitle">
              Autentificare pentru personalul autorizat al blocului operator
            </p>
          </div>
        </div>

        {(unauthorizedError || error) && (
          <div className="alert alert-error" style={{ marginBottom: 16 }}>
            <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 1 }} />
            <div>{unauthorizedError || error}</div>
          </div>
        )}

        {isSignedInUnauthorized ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <button
              type="button"
              className="btn btn-primary"
              onClick={onLogout}
              id="btn-logout-unauthorized"
            >
              <LogOut size={16} />
              Deconectare și revenire la autentificare
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="field">
              <label htmlFor="login-email">Adresă de e-mail</label>
              <input
                id="login-email"
                type="email"
                className="input"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nume@spital.ro"
                autoComplete="email"
                required
              />
            </div>

            <div className="field">
              <label htmlFor="login-password">Parolă</label>
              <input
                id="login-password"
                type="password"
                className="input"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Introduceți parola"
                autoComplete="current-password"
                required
              />
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              disabled={submitting}
              style={{ marginTop: 4, width: '100%', padding: '10px 14px' }}
              id="btn-login-submit"
            >
              <LogIn size={16} />
              {submitting ? 'Se verifică...' : 'Autentificare'}
            </button>
          </form>
        )}

        {showDemoHint && (
          <div className="alert alert-info" style={{ marginTop: 18, fontSize: 12.5 }}>
            <div>
              <strong>
                {isDemoPreviewMode
                  ? 'Previzualizare interactivă (Mod Demo GitHub Pages)'
                  : 'Mediu local de testare (Emulator Firebase)'}
              </strong>
              <br />
              Cont demonstrativ precompletat: <code>programare@exemplu.ro</code> /{' '}
              <code>ParolaDemo2026!</code>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
