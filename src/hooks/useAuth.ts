import { useEffect, useState } from 'react';
import {
  User,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db, normalizeLoginEmail } from '../firebase';
import {
  authenticateDemoUser,
  getDemoAuthUser,
  isDemoPreviewMode,
  logoutDemoUser,
} from '../demoStore';
import { AuthorizedUser } from '../types';

export interface AuthState {
  firebaseUser: User | null;
  staffProfile: AuthorizedUser | null;
  loading: boolean;
  unauthorizedError: string | null;
  login: (identifier: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

export function useAuth(): AuthState {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [staffProfile, setStaffProfile] = useState<AuthorizedUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [unauthorizedError, setUnauthorizedError] = useState<string | null>(null);

  useEffect(() => {
    if (isDemoPreviewMode) {
      const existing = getDemoAuthUser();
      setStaffProfile(existing);
      setFirebaseUser(
        existing ? ({ uid: existing.uid, email: existing.email } as User) : null
      );
      setLoading(false);
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      setUnauthorizedError(null);

      if (!user) {
        setStaffProfile(null);
        setLoading(false);
        return;
      }

      setLoading(true);
      try {
        const snap = await getDoc(doc(db, 'authorizedUsers', user.uid));
        if (!snap.exists()) {
          setStaffProfile(null);
          setUnauthorizedError(
            'Acest cont nu este autorizat pentru acces în aplicația Program Operator. Contactați administratorul.'
          );
        } else {
          const data = snap.data();
          const role = data.role === 'admin' ? 'admin' : data.role === 'staff' ? 'staff' : null;
          if (data.active !== true || !role) {
            setStaffProfile(null);
            setUnauthorizedError(
              'Accesul pentru acest cont este dezactivat. Contactați administratorul.'
            );
          } else {
            setStaffProfile({
              uid: user.uid,
              username: data.username ? String(data.username) : undefined,
              email: String(data.email || user.email || ''),
              displayName: String(
                data.displayName || user.displayName || user.email || 'Personal autorizat'
              ),
              role,
              staffCategory: data.staffCategory
                ? String(data.staffCategory)
                : role === 'admin'
                  ? 'Master'
                  : 'Personal programare',
              active: true,
            });
          }
        }
      } catch (err) {
        console.error('Eroare la verificarea autorizării:', err);
        setStaffProfile(null);
        setUnauthorizedError(
          'Nu s-a putut verifica autorizarea contului. Verificați conexiunea sau contactați administratorul.'
        );
      } finally {
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, []);

  const login = async (identifier: string, password: string) => {
    setUnauthorizedError(null);
    if (isDemoPreviewMode) {
      const profile = authenticateDemoUser(identifier, password);
      if (profile) {
        setStaffProfile(profile);
        setFirebaseUser({ uid: profile.uid, email: profile.email } as User);
        return;
      }
      const err = new Error('Invalid credentials') as Error & { code?: string };
      err.code = 'auth/invalid-credential';
      throw err;
    }
    const email = normalizeLoginEmail(identifier);
    await signInWithEmailAndPassword(auth, email, password);
  };

  const logout = async () => {
    setUnauthorizedError(null);
    if (isDemoPreviewMode) {
      logoutDemoUser();
      setStaffProfile(null);
      setFirebaseUser(null);
      return;
    }
    await signOut(auth);
  };

  return {
    firebaseUser,
    staffProfile,
    loading,
    unauthorizedError,
    login,
    logout,
  };
}
