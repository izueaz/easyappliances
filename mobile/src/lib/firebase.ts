/**
 * The one Firebase app for the Android app — same project and same Firebase JS library as the website.
 * Auth keeps people signed in between app restarts (AsyncStorage persistence, per Expo's Firebase guide).
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getApp, getApps, initializeApp } from 'firebase/app';
import * as FirebaseAuth from 'firebase/auth';
import { connectAuthEmulator, getAuth, initializeAuth, type Auth, type Persistence } from 'firebase/auth';
import { connectFirestoreEmulator, getFirestore } from 'firebase/firestore';
import { EMULATOR_HOST, USE_EMULATOR, firebaseConfig } from './env';

// getReactNativePersistence is exported only in Firebase's React Native build, so the web type definitions don't list it.
const getReactNativePersistence = (FirebaseAuth as unknown as {
  getReactNativePersistence: (storage: typeof AsyncStorage) => Persistence;
}).getReactNativePersistence;

const firstStart = getApps().length === 0;
export const app = firstStart ? initializeApp(firebaseConfig) : getApp();

// initializeAuth may only run once per app (a fast refresh would otherwise throw).
export const auth: Auth = firstStart
  ? initializeAuth(app, { persistence: getReactNativePersistence(AsyncStorage) })
  : getAuth(app);
export const db = getFirestore(app);

if (USE_EMULATOR && firstStart) {
  connectAuthEmulator(auth, `http://${EMULATOR_HOST}:9099`, { disableWarnings: true });
  connectFirestoreEmulator(db, EMULATOR_HOST, 8080);
}
