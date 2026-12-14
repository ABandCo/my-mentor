# "App not installed" on the owner's OnePlus (OxygenOS 16): diagnosis plan

Facts (from HANDOFF.md, 14 Dec 2026): the 1.8.0 APK is valid (v2 signature verifies, minSdk 24, targetSdk 34, 16 KB aligned, arm64-v8a) and installs on Android 15 and 16 emulators in CI, but the phone says "App not installed". The earlier error on the 1.4.0 build was "problem parsing the package", so the file is now being parsed: the refusal happens later in the install.

Most likely causes for "App not installed" after a successful parse (none confirmed):
1. A hidden copy of the same package with a different signature in another profile (Parallel Apps, second space, Private Space, work profile). Uninstalling in the main profile does not remove it.
2. Play Protect / an OxygenOS security scan blocking this file silently.
3. Not enough free storage, or installing from a folder the installer cannot read (zip viewer, another app's private folder).
4. Something in the manifest the phone dislikes (usage-access permission, `<queries>`, widget receivers). The pause accessibility service was already removed in build 101.

How the "Diagnose install" workflow separates these (Actions -> Diagnose install -> Install-Tests):
- 1-hello-newid (tiny app, new package name) and 2-hello-realid (tiny app, real package name), both signed with the same key.
  - 1 fails -> phone/installer/signing/Play Protect, independent of the app.
  - 1 installs, 2 fails -> hidden old copy of com.arpanbohra.mymentor (cause 1).
  - both install -> the app's own contents are the problem: go on to 3-6.
- 3-lite removes usage access, `<queries>` and the widgets.
- 4/5/6 are the full app finished three ways (current pipeline, with a v3 signature, and exactly as Gradle signed it).
- 7-expo-cloud (needs the repository secret EXPO_TOKEN) is built by Expo's cloud, the route that produced the last APKs that installed on this phone.

For real error text a computer is needed: USB debugging, then `adb install -r My-Mentor.apk` and
`adb logcat | grep -iE "PackageManager|PackageInstaller|INSTALL_"`. A Claude session in the cloud cannot do this; a Claude Code session on the owner's own computer can.
