import { initializeApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';

const firebaseConfig = { /* vos configurations */ };
export const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
