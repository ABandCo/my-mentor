#!/bin/bash
# Installs the APK on an Android emulator like a phone would, opens the app, and reports what happened as notes
# on the run page (install result, launch result, any crash lines).
set +e
APK="$1"
note() { printf '%s' "$2" | tr '\n' '|' | cut -c1-6000 | sed 's/^/::notice title='"$1"'::/'; echo; }
adb wait-for-device
note device "$(adb shell getprop ro.build.version.release) / SDK $(adb shell getprop ro.build.version.sdk) / ABIs $(adb shell getprop ro.product.cpu.abilist) / page $(adb shell getconf PAGE_SIZE)"
note file "$(ls -l "$APK") sha256 $(sha256sum "$APK" | cut -c1-16)"
OUT=$(adb install "$APK" 2>&1)
note install "$OUT"
adb push "$APK" /data/local/tmp/mm.apk >/dev/null
note pm-install "$(adb shell pm install -r /data/local/tmp/mm.apk 2>&1)"
note installed "$(adb shell dumpsys package com.arpanbohra.mymentor | grep -E 'versionCode|versionName|primaryCpuAbi|pkgFlags|signatures' | head -8)"
adb logcat -c
adb shell monkey -p com.arpanbohra.mymentor -c android.intent.category.LAUNCHER 1 >/dev/null 2>&1
sleep 25
note running "$(adb shell pidof com.arpanbohra.mymentor || echo NOT RUNNING)"
note crash "$(adb logcat -d | grep -E 'FATAL EXCEPTION|AndroidRuntime|E ReactNative|SoLoader|UnsatisfiedLink|Error: ' | head -40)"
note pkg-errors "$(adb logcat -d -b all | grep -iE 'PackageManager|PackageInstaller|INSTALL_' | grep -iE 'fail|error|reject' | head -20)"
exit 0
