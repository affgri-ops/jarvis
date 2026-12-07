import type { CapacitorConfig } from "@capacitor/cli";

/**
 * Configuración del APK de J.A.R.V.I.S.
 *
 * El asistente es fullstack (Next.js + PostgreSQL), por lo que el APK funciona
 * como envoltorio nativo del backend desplegado: define CAP_SERVER_URL al
 * compilar para apuntar a tu dominio.
 *
 *   CAP_SERVER_URL=https://tu-dominio.com npx cap sync android
 *
 * Si no se define, el APK carga la interfaz empaquetada (modo demo/offline).
 */
const serverUrl = process.env.CAP_SERVER_URL?.trim();

const config: CapacitorConfig = {
  appId: "com.jarvis.assistant",
  appName: "J.A.R.V.I.S.",
  webDir: "out",
  ...(serverUrl ? { server: { url: serverUrl, cleartext: false } } : {}),
  android: {
    allowMixedContent: false,
    backgroundColor: "#04070f",
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 900,
      backgroundColor: "#04070f",
      showSpinner: false,
      androidScaleType: "CENTER_CROP",
    },
  },
};

export default config;
