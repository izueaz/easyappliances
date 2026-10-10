/** Cloud Functions + Firebase Storage clients — blaze mode only (Spark uses Cloudinary and no functions). */
import { connectFunctionsEmulator, getFunctions, type Functions } from 'firebase/functions';
import { connectStorageEmulator, getStorage, type FirebaseStorage } from 'firebase/storage';
import { app } from './firebase';
import { EMULATOR_HOST, FUNCTIONS_REGION, USE_EMULATOR } from './env';

let functionsInstance: Functions | undefined;
export function functions(): Functions {
  if (!functionsInstance) {
    functionsInstance = getFunctions(app, FUNCTIONS_REGION);
    if (USE_EMULATOR) connectFunctionsEmulator(functionsInstance, EMULATOR_HOST, 5001);
  }
  return functionsInstance;
}

let storageInstance: FirebaseStorage | undefined;
export function storage(): FirebaseStorage {
  if (!storageInstance) {
    storageInstance = getStorage(app);
    if (USE_EMULATOR) connectStorageEmulator(storageInstance, EMULATOR_HOST, 9199);
  }
  return storageInstance;
}
