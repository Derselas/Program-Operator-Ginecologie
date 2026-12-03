import { useEffect, useState } from 'react';
import {
  User,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db } from '../firebase';
import {
  DEMO_STAFF_PROFILE,
  getDemoAuthUser,
  isDemoPreviewMode,
  setDemoAuthLoggedIn,
} from '../demoStore';
import { AuthorizedUser } from '../types';

export interface AuthState {
  firebaseUser: User | null;
  staffProfile: AuthorizedUser | null;
  loading: boolean;
  unauthorizedError: string | null;
  login: (email: string, password: string) => Promise<void>;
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
      setFirebaseUser(existing ? ({ uid: existing.uid, email: existing.email } as User) : null);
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
          if (data.active !== true || data.role !== 'staff') {
            setStaffProfile(null);
            setUnauthorizedError(
              'Accesul pentru acest cont este dezactivat. Contactați administratorul.'
            );
          } else {
            setStaffProfile({
              uid: user.uid,
              email: String(data.email || user.email || ''),
              displayName: String(
                data.displayName || user.displayName || user.email || 'Personal autorizat'
              ),
              role: 'staff',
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

  const login = async (email: string, password: string) => {
    setUnauthorizedError(null);
    if (isDemoPreviewMode) {
      if (email.trim() === 'programare@exemplu.ro' && password === 'ParolaDemo2026!') {
        setDemoAuthLoggedIn(true);
        setStaffProfile(DEMO_STAFF_PROFILE);
        setFirebaseUser({ uid: DEMO_STAFF_PROFILE.uid, email: DEMO_STAFF_PROFILE.email } as User);
        return;
      }
      const err = new Error('Invalid credentials') as Error & { code?: string };
      err.code = 'auth/invalid-credential';
      throw err;
    }
    await signInWithEmailAndPassword(auth, email.trim(), password);
  };

  const logout = async () => {
    setUnauthorizedError(null);
    if (isDemoPreviewMode) {
      setDemoAuthLoggedIn(false);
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
