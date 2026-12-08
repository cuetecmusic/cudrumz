# Cudrumz Android build

The Android APK is built in GitHub Actions from the same Vite web app using Capacitor.

1. Keep `Cudrumz-Pocket-Drum-Machine-PWA.zip` in the repository root.
2. Add the provided workflow file as `.github/workflows/android.yml` in the repository.
3. Open GitHub Actions and run **Cudrumz Android APK** (or push an updated source ZIP).
4. Download the `Cudrumz-Android-APK` artifact from the completed workflow.
5. Extract the artifact ZIP and install `app-debug.apk` on Android.

The APK is a debug-signed installable build for testing. A release build with a persistent signing key is needed for Play Store distribution and seamless in-place updates.
