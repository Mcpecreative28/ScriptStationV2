import { getFirestore } from 'firebase/firestore';
import { app, firebaseConfigured } from './firebase-app';
import { auth, googleProvider } from './firebase-auth';

export { app, auth, firebaseConfigured, googleProvider };

export const db = app ? getFirestore(app) : null;
