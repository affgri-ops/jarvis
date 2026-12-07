#!/usr/bin/env bash
# Compila el APK de J.A.R.V.I.S. en local.
# Requiere: Node 20+, JDK 17+ y Android SDK (ANDROID_HOME) con platform-tools,
# platforms;android-36 y build-tools;36.0.0
set -euo pipefail

: "${CAP_SERVER_URL:=}"
export CAP_SERVER_URL

echo "==> Instalando dependencias"
npm ci

echo "==> Compilando interfaz Next.js"
DATABASE_URL="${DATABASE_URL:-postgresql://postgres:postgres@127.0.0.1:5432/app_db}" npm run build

echo "==> Sincronizando Capacitor"
npx cap sync android

echo "==> Ensamblando APK debug"
cd android
chmod +x gradlew
./gradlew assembleDebug --no-daemon

APK="app/build/outputs/apk/debug/app-debug.apk"
if [[ -f "$APK" ]]; then
  echo "APK listo: android/$APK"
  echo "Instala en tu móvil: adb install -r android/$APK"
else
  echo "No se encontró el APK" >&2
  exit 1
fi
