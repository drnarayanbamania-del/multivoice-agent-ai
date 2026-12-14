import { initializeApp, getApps } from 'firebase/app';
import { getAuth, connectAuthEmulator } from 'firebase/auth';
import { getFirestore, connectFirestoreEmulator } from 'firebase/firestore';

const required = ['apiKey', 'authDomain', 'projectId', 'appId'];
const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};
export const firebaseConfigured = required.every((key) => Boolean(config[key]));
export const firebaseApp = firebaseConfigured ? (getApps()[0] || initializeApp(config)) : null;
export const auth = firebaseApp ? getAuth(firebaseApp) : null;
export const db = firebaseApp ? getFirestore(firebaseApp) : null;

if (firebaseApp && import.meta.env.VITE_USE_FIREBASE_EMULATORS === 'true') {
  // Guard against duplicate emulator connections during Vite hot reload.
  if (!auth.emulatorConfig) connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  if (!db._settings?.host) connectFirestoreEmulator(db, '127.0.0.1', 8080);
}
