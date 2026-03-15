## Habit Tracker (React + Tailwind + Capacitor)

Dark-themed habit tracker with a 7‑day checklist per habit, plus an optional **App Lock** feature that encrypts stored habits on-device.

### Local development

```bash
npm install
npm run dev
```

### Production build

```bash
npm run lint
npm test
npm run build
```

### Security model (important)

- **Default storage**: habits are stored locally on the device (browser storage).
- **App Lock**: when enabled, habits are stored **encrypted at rest** using WebCrypto (`AES-GCM` + `PBKDF2`).
- **Threats not solved by encryption**: if a device is compromised (malware), or a user enters their passphrase into a phishing build, data can still be accessed.
- **No “zero vulnerability” guarantee**: this project includes dependency auditing (`npm audit`) and secure defaults, but software can’t be guaranteed vulnerability-free forever. Keep dependencies updated and run audits in CI.

### Android / Play Store (Capacitor)

This project is set up for an Android wrapper via Capacitor.

#### First-time setup
- Install **Android Studio**
- Install an Android **SDK** and accept licenses
- Ensure you have a JDK supported by your Android Gradle Plugin (Android Studio normally handles this)

#### Build + sync web assets into Android

```bash
npm run cap:sync
```

#### Open Android project

```bash
npm run android:open
```

#### Release build (high level)
- Create a Play App Signing key / keystore
- Configure signing in Android Gradle
- Build an `AAB` (Android App Bundle) for Play Store upload

Capacitor docs are the source of truth for publishing steps.
