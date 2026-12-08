import { deleteApp, initializeApp } from 'firebase/app';
import {
  connectAuthEmulator,
  createUserWithEmailAndPassword,
  getAuth,
  signOut,
} from 'firebase/auth';
import {
  connectFirestoreEmulator,
  getFirestore,
  initializeFirestore,
} from 'firebase/firestore';
import { connectFunctionsEmulator, getFunctions } from 'firebase/functions';

const useEmulators =
  import.meta.env.VITE_USE_EMULATORS === 'true' ||
  (!import.meta.env.VITE_FIREBASE_API_KEY &&
    (window.location.hostname === 'localhost' ||
      window.location.hostname === '127.0.0.1'));

export const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'demo-api-key',
  authDomain:
    import.meta.env.VITE_FIREBASE_AUTH_DOMAIN ||
    'demo-program-operator.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'demo-program-operator',
  storageBucket:
    import.meta.env.VITE_FIREBASE_STORAGE_BUCKET ||
    'demo-program-operator.appspot.com',
  messagingSenderId:
    import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '123456789012',
  appId:
    import.meta.env.VITE_FIREBASE_APP_ID ||
    '1:123456789012:web:abcdef123456',
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = useEmulators
  ? initializeFirestore(app, {
      experimentalForceLongPolling: true,
    })
  : getFirestore(app);
export const functions = getFunctions(app, 'europe-west1');
export const isEmulatorMode = useEmulators;

if (useEmulators) {
  const host = '127.0.0.1';
  connectAuthEmulator(auth, `http://${host}:9099`, { disableWarnings: true });
  connectFirestoreEmulator(db, host, 8080);
  connectFunctionsEmulator(functions, host, 5001);
}

/**
 * Normalizează un nume de utilizator simplu (ex. "Derselas" sau "dr.popescu") într-o adresă
 * compatibilă cu Firebase Auth. Dacă utilizatorul introduce deja un e-mail, îl păstrează ca atare.
 */
export function normalizeLoginEmail(identifier: string): string {
  const trimmed = identifier.trim();
  if (trimmed.includes('@')) return trimmed.toLowerCase();
  const slug = trimmed.toLowerCase().replace(/\s+/g, '.');
  return `${slug}@program-operator.ro`;
}

/**
 * Creează un utilizator nou în Firebase Authentication folosind o instanță secundară temporară,
 * astfel încât Contul Master să rămână autentificat (funcționează 100% gratuit pe planul Spark).
 */
export async function createStaffFirebaseAuthAccount(
  email: string,
  password: string
): Promise<string> {
  const secondaryApp = initializeApp(
    firebaseConfig,
    `user-creator-${Date.now()}`
  );
  try {
    const secondaryAuth = getAuth(secondaryApp);
    if (useEmulators) {
      connectAuthEmulator(secondaryAuth, 'http://127.0.0.1:9099', {
        disableWarnings: true,
      });
    }
    const cred = await createUserWithEmailAndPassword(
      secondaryAuth,
      email,
      password
    );
    const uid = cred.user.uid;
    await signOut(secondaryAuth);
    return uid;
  } finally {
    await deleteApp(secondaryApp);
  }
}
