# Connecting the Expo mobile app to the same Firebase project

The mobile app (customer tracking + technician field app) talks to the **same** Firestore, Auth, Storage and Cloud
Functions as the web app. Nothing about the back end changes for mobile.

## 1. Register the apps in Firebase
Firebase console → Project settings → *Add app*:
- **iOS** — bundle id `nz.easyappliances.app` → download `GoogleService-Info.plist`
- **Android** — package `nz.easyappliances.app` → download `google-services.json` (add your SHA-1 for Google sign-in)

Put both files in `mobile/` and reference them in `app.json`:
```json
{ "expo": {
  "ios": { "bundleIdentifier": "nz.easyappliances.app", "googleServicesFile": "./GoogleService-Info.plist" },
  "android": { "package": "nz.easyappliances.app", "googleServicesFile": "./google-services.json" },
  "plugins": ["@react-native-firebase/app", "@react-native-firebase/auth", "@react-native-firebase/messaging",
              ["expo-build-properties", { "ios": { "useFrameworks": "static" } }], "expo-camera"]
} }
```

## 2. Install
```bash
npx expo install @react-native-firebase/app @react-native-firebase/auth @react-native-firebase/firestore \
  @react-native-firebase/storage @react-native-firebase/functions @react-native-firebase/messaging \
  expo-dev-client expo-build-properties expo-camera expo-image-picker
npx expo prebuild && npx expo run:ios   # React Native Firebase needs a dev build, not Expo Go
```

## 3. Use the shared types
Copy or symlink `shared/` into `mobile/src/shared/` (the functions build does the same) so screens use the same
`Job`, `Customer`, `Message` types and the same `STATUS_LABEL`, `TEMPLATES`.

## 4. Point at the emulator in development
```ts
import firestore from '@react-native-firebase/firestore';
import auth from '@react-native-firebase/auth';
import functions from '@react-native-firebase/functions';
if (__DEV__) {
  const host = '10.0.2.2'; // Android emulator → your computer. Use your LAN IP on a real phone.
  firestore().useEmulator(host, 8080);
  auth().useEmulator(`http://${host}:9099`);
  functions().useEmulator(host, 5001);
}
```

## 5. Push notifications
On sign-in, request permission and save the token so `notify()` can reach the phone:
```ts
const token = await messaging().getToken();
await firestore().doc(`customers/${uid}`).update({ fcmTokens: firestore.FieldValue.arrayUnion(token) });
// technicians: technicians/{uid}.fcmTokens
```
Upload your APNs key in Firebase console → Cloud Messaging for iOS.

## 6. Screens and the data they use
| Mobile screen (Figma) | Reads | Writes / calls |
|---|---|---|
| Technician – Today’s jobs | `jobs` where `technicianId == uid` and `confirmedSlot.date == today` | `technicians/{uid}.status` |
| Technician – Job detail | `jobs/{id}`, `customers/{customerId}` | `jobs/{id}` status, notes, parts (rules restrict fields) |
| QR scan | — | opens `https://<domain>/qr` → `qr` function redirects to the right store |
| Customer – Track my job | `jobs` where `customerId == uid`, `messages` where `customerId == uid` | — |
| Customer – Book a repair | — | `jobs` create (status `new`), photos to Storage `jobs/{id}/photos/*` |
