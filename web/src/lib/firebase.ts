/**
 * The one Firebase app instance for the web client.
 * Auth + Firestore are used in both modes. Functions and Storage are only touched by the
 * blaze service implementations (src/services/blaze), via the lazy getters below.
 */
import { initializeApp } from 'firebase/app';
import { connectAuthEmulator, getAuth } from 'firebase/auth';
import { connectFirestoreEmulator, getFirestore } from 'firebase/firestore';
import { connectFunctionsEmulator, getFunctions, type Functions } from 'firebase/functions';
import { connectStorageEmulator, getStorage, type FirebaseStorage } from 'firebase/storage';
import { EMULATOR_HOST, FUNCTIONS_REGION, USE_EMULATOR, firebaseConfig } from './env';

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);

if (USE_EMULATOR) {
  connectAuthEmulator(auth, `http://${EMULATOR_HOST}:9099`, { disableWarnings: true });
  connectFirestoreEmulator(db, EMULATOR_HOST, 8080);
}

let functionsInstance: Functions | undefined;
/** Cloud Functions client (blaze mode only). */
export function functions(): Functions {
  if (!functionsInstance) {
    functionsInstance = getFunctions(app, FUNCTIONS_REGION);
    if (USE_EMULATOR) connectFunctionsEmulator(functionsInstance, EMULATOR_HOST, 5001);
  }
  return functionsInstance;
}

let storageInstance: FirebaseStorage | undefined;
/** Firebase Storage client (blaze mode only — Spark uses Cloudinary). */
export function storage(): FirebaseStorage {
  if (!storageInstance) {
    storageInstance = getStorage(app);
    if (USE_EMULATOR) connectStorageEmulator(storageInstance, EMULATOR_HOST, 9199);
  }
  return storageInstance;
}
