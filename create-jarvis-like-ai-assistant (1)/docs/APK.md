# APK de J.A.R.V.I.S. — guía de compilación

El asistente es fullstack (Next.js + PostgreSQL), así que el APK funciona como
**envoltorio nativo** del backend desplegado. El proyecto Android ya está
generado en `android/` (Capacitor 7, Gradle, `appId com.jarvis.assistant`).

## Opción A · Compilar en GitHub Actions (recomendada, sin instalar nada)

1. Sube el repositorio a GitHub.
2. Ve a **Settings → Secrets and variables → Actions → Variables** y crea
   `CAP_SERVER_URL` con la URL pública de tu backend (ej. `https://jarvis.tudominio.com`).
3. Abre **Actions → Build JARVIS APK → Run workflow**.
4. Al terminar, descarga el artefacto `jarvis-assistant-debug` con
   `app-debug.apk` y cópialo al móvil (o instálalo con `adb install -r`).

Opcional: para un APK release firmado, añade los secrets `KEYSTORE_BASE64`,
`KEYSTORE_PASSWORD`, `KEY_ALIAS` y `KEY_PASSWORD`.

## Opción B · Compilar en local

Requisitos: Node 20+, JDK 17+, Android SDK (`ANDROID_HOME`) con
`platforms;android-36` y `build-tools;36.0.0`.

```bash
CAP_SERVER_URL=https://tu-dominio.com ./scripts/build-apk.sh
# APK: android/app/build/outputs/apk/debug/app-debug.apk
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
```

O manualmente:

```bash
npm ci
npm run build
CAP_SERVER_URL=https://tu-dominio.com npx cap sync android
cd android && ./gradlew assembleDebug
```

## Opción C · Android Studio

```bash
npx cap open android
```
Pulsa **Run** para instalar en un dispositivo/emulador o
**Build → Build Bundle(s)/APK(s) → Build APK(s)**.

## Permisos incluidos

`INTERNET`, `ACCESS_NETWORK_STATE`, `RECORD_AUDIO`, `MODIFY_AUDIO_SETTINGS`,
`VIBRATE`, `POST_NOTIFICATIONS`.

## Notas

- El APK es un WebView a pantalla completa con tema oscuro edge-to-edge,
  `windowSoftInputMode=adjustResize` y safe areas.
- Si no defines `CAP_SERVER_URL`, el APK carga `out/index.html` (pantalla de
  aviso) porque la interfaz necesita la API y PostgreSQL.
- Para distribución en Google Play: genera un keystore, firma la variante
  release y sube un AAB (`./gradlew bundleRelease`).
