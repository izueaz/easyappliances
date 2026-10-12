# mobile/ — Easy Appliances Android app

Technician and customer app (Expo + the same Firebase project, rules and `shared/types.ts` as the website, Spark plan).
Everything you need — structure, screens, running against the emulators, building the APK, gotchas — is in
[`docs/mobile-integration.md`](../docs/mobile-integration.md).

```powershell
npm install            # inside mobile/
npx expo start         # against the emulators (.env.development)
npx tsc --noEmit; npx expo lint
npx eas-cli@latest build --platform android --profile preview   # live APK (see the doc first)
```
