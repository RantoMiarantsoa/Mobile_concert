import { initializeApp } from 'firebase/app';
import { connectAuthEmulator, getAuth } from 'firebase/auth';
import {
  connectFirestoreEmulator,
  enableIndexedDbPersistence,
  getFirestore,
} from 'firebase/firestore';
import { connectFunctionsEmulator, getFunctions } from 'firebase/functions';
import { connectStorageEmulator, getStorage } from 'firebase/storage';

const useEmulators = import.meta.env.VITE_USE_FIREBASE_EMULATORS === 'true';
import { getAnalytics, isSupported } from 'firebase/analytics'
import { initializeApp } from 'firebase/app'
import { getAuth } from 'firebase/auth'
import { getFirestore } from 'firebase/firestore'
import { getFunctions } from 'firebase/functions'
import { getStorage } from 'firebase/storage'

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

const requiredConfig = ['apiKey', 'authDomain', 'projectId', 'appId'] as const;
const missingConfig = requiredConfig.filter((key) => !firebaseConfig[key]);
if (missingConfig.length > 0 && !useEmulators) {
  throw new Error(`Missing Firebase configuration: ${missingConfig.join(', ')}`);
}

// Valeurs factices limitées au mode émulateur; elles ne pointent vers aucun projet réel.
const localConfig = useEmulators
  ? {
      ...firebaseConfig,
      apiKey: firebaseConfig.apiKey || 'demo-api-key',
      authDomain: firebaseConfig.authDomain || 'localhost',
      projectId: firebaseConfig.projectId || 'demo-mobile-concert',
      storageBucket: firebaseConfig.storageBucket || 'demo-mobile-concert.appspot.com',
      appId: firebaseConfig.appId || '1:000000000000:web:demo',
    }
  : firebaseConfig;

export const app = initializeApp(localConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export const functions = getFunctions(app);
export const storage = getStorage(app);

if (useEmulators) {
  const host = import.meta.env.VITE_FIREBASE_EMULATOR_HOST || '127.0.0.1';
  connectAuthEmulator(auth, `http://${host}:9099`, { disableWarnings: true });
  connectFirestoreEmulator(db, host, 8080);
  connectFunctionsEmulator(functions, host, 5001);
  connectStorageEmulator(storage, host, 9199);
}

// Les billets déjà synchronisés peuvent être affichés hors connexion.
if (typeof window !== 'undefined') {
  void enableIndexedDbPersistence(db).catch((error: unknown) => {
    console.info('Firestore persistence unavailable; continuing online.', error);
  });
}
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID,
}

const requiredConfig = [
  'apiKey',
  'authDomain',
  'projectId',
  'appId',
] as const

const missingConfig = requiredConfig.filter((key) => !firebaseConfig[key])

if (missingConfig.length > 0) {
  throw new Error(`Missing Firebase configuration: ${missingConfig.join(', ')}`)
}

export const firebaseApp = initializeApp(firebaseConfig)
export const auth = getAuth(firebaseApp)
export const db = getFirestore(firebaseApp)
export const functions = getFunctions(firebaseApp)
export const storage = getStorage(firebaseApp)

export const analytics = firebaseConfig.measurementId
  ? isSupported().then((supported) =>
      supported ? getAnalytics(firebaseApp) : null,
    )
  : Promise.resolve(null)
