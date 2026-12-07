"use client";

import { useMemo, useState } from "react";
import { Icon } from "@/components/Icon";
import type { AssistantSettings } from "@/lib/options";

type Tab = "android" | "ci" | "pwa" | "plugins" | "kit";

function CodeBlock({ code, label }: { code: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="relative overflow-hidden rounded-xl border border-[var(--line)] bg-black/45">
      <div className="flex items-center justify-between border-b border-[var(--line)] px-3 py-1.5">
        <span className="hud-label">{label ?? "shell"}</span>
        <button
          type="button"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(code);
              setCopied(true);
              setTimeout(() => setCopied(false), 1600);
            } catch {
              setCopied(false);
            }
          }}
          className="font-mono text-[0.6rem] uppercase tracking-widest text-[#7d90a8] transition hover:text-[var(--accent)]"
        >
          {copied ? "copiado" : "copiar"}
        </button>
      </div>
      <pre className="overflow-x-auto px-3 py-2.5 font-mono text-[0.7rem] leading-relaxed text-[#c8d8ea]">
        <code>{code}</code>
      </pre>
    </div>
  );
}

function downloadText(filename: string, content: string, type = "text/plain") {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

export function ApkBuilder({ settings }: { settings: AssistantSettings }) {
  const [tab, setTab] = useState<Tab>("android");
  const [serverUrl, setServerUrl] = useState("");

  const appId = "com.jarvis.assistant";
  const appName = "J.A.R.V.I.S.";

  const capacitorConfig = useMemo(
    () => `import type { CapacitorConfig } from '@capacitor/cli';

const serverUrl = process.env.CAP_SERVER_URL?.trim();

const config: CapacitorConfig = {
  appId: '${appId}',
  appName: '${appName}',
  webDir: 'out',
  ...(serverUrl ? { server: { url: serverUrl, cleartext: false } } : {}),
  android: { allowMixedContent: false, backgroundColor: '#04070f' },
  plugins: {
    SplashScreen: {
      launchShowDuration: 900,
      backgroundColor: '#04070f',
      showSpinner: false,
      androidScaleType: 'CENTER_CROP',
    },
  },
};

export default config;`,
    [],
  );

  const syncCommands = `CAP_SERVER_URL=${serverUrl || "https://tu-dominio.com"} npx cap sync android
cd android && ./gradlew assembleDebug
# APK → android/app/build/outputs/apk/debug/app-debug.apk`;

  const androidFacts = [
    { label: "Proyecto", value: "android/ (Capacitor 7)" },
    { label: "appId", value: appId },
    { label: "minSdk / target", value: "24 / 36" },
    { label: "Icono", value: "mipmap ×5 densidades" },
    { label: "Tema", value: "oscuro edge-to-edge" },
    { label: "Salida", value: "app-debug.apk" },
  ];

  const tabs: { key: Tab; label: string }[] = [
    { key: "android", label: "Proyecto Android" },
    { key: "ci", label: "Compilar en la nube" },
    { key: "pwa", label: "Instalar sin APK" },
    { key: "plugins", label: "Plugins nativos" },
    { key: "kit", label: "Kit descargable" },
  ];

  return (
    <div className="space-y-4">
      <header className="hud-panel p-4 sm:p-5">
        <p className="hud-label">Ingeniería de empaquetado</p>
        <h1 className="mt-1 text-xl font-semibold text-white sm:text-2xl">APK de J.A.R.V.I.S. + app para móvil</h1>
        <p className="mt-1 max-w-3xl text-xs leading-relaxed text-[#8ea0b8]">
          El proyecto Android ya está generado en <code className="accent-text">android/</code> con Capacitor, icono propio,
          tema oscuro edge-to-edge y permisos de micrófono. El APK carga tu backend desplegado, así que la voz, la memoria y
          PostgreSQL funcionan igual que en la web. Compílalo con el workflow de GitHub Actions (sin instalar nada) o en local.
        </p>
        <div className="mt-3 flex flex-wrap gap-1.5">
          <span className="hud-chip">Capacitor 7</span>
          <span className="hud-chip">Gradle · AGP</span>
          <span className="hud-chip">RECORD_AUDIO</span>
          <span className="hud-chip">safe areas</span>
          <span className="hud-chip">idioma · {settings.language}</span>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <a href="/downloads/jarvis-apk-kit.zip" download className="accent-btn flex items-center gap-2 px-4 py-2.5 text-sm">
            <Icon name="download" size={16} /> Descargar kit APK
          </a>
          <button
            type="button"
            onClick={() => downloadText("capacitor.config.ts", capacitorConfig)}
            className="ghost-btn flex items-center gap-1.5"
          >
            <Icon name="download" size={14} /> capacitor.config.ts
          </button>
        </div>
      </header>

      <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
        {tabs.map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setTab(item.key)}
            className={`hud-chip shrink-0 ${tab === item.key ? "!border-[rgb(var(--accent-rgb)/0.7)] !bg-[rgb(var(--accent-rgb)/0.16)] !text-white" : ""}`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === "android" ? (
        <section className="grid gap-4 lg:grid-cols-2">
          <div className="hud-panel p-4">
            <p className="hud-label">Estado del proyecto</p>
            <ul className="mt-3 space-y-2 text-xs">
              {androidFacts.map((fact) => (
                <li key={fact.label} className="flex items-center justify-between gap-3 border-b border-[var(--line)] pb-2 last:border-0">
                  <span className="text-[#8ea0b8]">{fact.label}</span>
                  <span className="font-mono text-[0.65rem] uppercase tracking-widest text-[#c3d1e4]">{fact.value}</span>
                </li>
              ))}
            </ul>

            <label className="mt-4 block text-xs text-[#9fb0c6]">
              URL de tu backend (para que el APK cargue el asistente completo)
              <input
                value={serverUrl}
                onChange={(event) => setServerUrl(event.target.value)}
                placeholder="https://jarvis.tudominio.com"
                className="field mt-1"
                inputMode="url"
                autoCapitalize="none"
                autoCorrect="off"
              />
            </label>
            <p className="mt-1 text-[0.65rem] leading-relaxed text-[#6c8098]">
              Sin URL el APK muestra una pantalla de aviso: la interfaz necesita la API y PostgreSQL para responder.
            </p>

            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() =>
                  downloadText(
                    "capacitor.config.ts",
                    capacitorConfig.replace(
                      "const serverUrl = process.env.CAP_SERVER_URL?.trim();",
                      `const serverUrl = "${serverUrl || "https://tu-dominio.com"}";`,
                    ),
                  )
                }
                className="accent-btn flex items-center gap-1.5 px-3 py-2 text-xs"
              >
                <Icon name="download" size={14} /> Generar config con mi URL
              </button>
              <button
                type="button"
                onClick={() => downloadText("build-jarvis-apk.sh", `#!/usr/bin/env bash\nset -euo pipefail\n${syncCommands}\n`, "text/x-shellscript")}
                className="ghost-btn flex items-center gap-1.5 text-xs"
              >
                <Icon name="download" size={14} /> Script de build
              </button>
            </div>
          </div>

          <div className="space-y-3">
            <CodeBlock code={syncCommands} label="compilar el apk" />
            <CodeBlock code={capacitorConfig} label="capacitor.config.ts" />
            <div className="hud-panel p-4 text-xs leading-relaxed text-[#a9bbd0]">
              <p className="hud-label">Ruta del APK</p>
              <p className="mt-2 font-mono text-[0.7rem] break-all text-[#c8d8ea]">
                android/app/build/outputs/apk/debug/app-debug.apk
              </p>
              <p className="mt-2">
                Instala con <code className="accent-text">adb install -r</code> o copiando el archivo al móvil. Para Play Store
                firma la variante release con tu keystore.
              </p>
            </div>
          </div>
        </section>
      ) : null}

      {tab === "ci" ? (
        <section className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-3">
            <CodeBlock
              label=".github/workflows/build-apk.yml"
              code={`name: Build JARVIS APK
on:
  workflow_dispatch:
    inputs:
      server_url: { description: "URL del backend", required: false, default: "" }
  push: { branches: [main] }

jobs:
  apk:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 22, cache: npm }
      - uses: actions/setup-java@v4
        with: { distribution: temurin, java-version: 21 }
      - run: npm ci
      - run: npm run build
        env: { DATABASE_URL: "postgresql://postgres:postgres@127.0.0.1:5432/app_db" }
      - run: npx cap sync android
        env: { CAP_SERVER_URL: "\${{ github.event.inputs.server_url || vars.CAP_SERVER_URL }}" }
      - run: cd android && chmod +x gradlew && ./gradlew assembleDebug --no-daemon
      - uses: actions/upload-artifact@v4
        with:
          name: jarvis-assistant-debug
          path: android/app/build/outputs/apk/debug/app-debug.apk`}
            />
            <CodeBlock
              label="variables de entorno del repo"
              code={`# Settings → Secrets and variables → Actions → Variables
CAP_SERVER_URL = https://jarvis.tudominio.com

# Opcional: APK release firmado (Settings → Secrets)
KEYSTORE_BASE64   = <base64 de tu .keystore>
KEYSTORE_PASSWORD = ••••••••
KEY_ALIAS         = jarvis
KEY_PASSWORD      = ••••••••`}
            />
          </div>
          <div className="hud-panel p-4 text-xs leading-relaxed text-[#a9bbd0]">
            <p className="hud-label">Cómo obtener el .apk</p>
            <ol className="mt-3 space-y-2">
              <li>
                <strong className="text-white">1.</strong> Sube el proyecto a GitHub (el workflow ya está incluido).
              </li>
              <li>
                <strong className="text-white">2.</strong> Crea la variable <code className="accent-text">CAP_SERVER_URL</code> con
                la URL pública de tu backend.
              </li>
              <li>
                <strong className="text-white">3.</strong> Actions → «Build JARVIS APK» → Run workflow.
              </li>
              <li>
                <strong className="text-white">4.</strong> Descarga el artefacto <code className="accent-text">jarvis-assistant-debug</code>{" "}
                y abre <code className="accent-text">app-debug.apk</code> en tu móvil (permite «instalar apps desconocidas»).
              </li>
            </ol>
            <p className="mt-3 rounded-xl border border-[var(--line)] bg-black/25 px-3 py-2 text-[0.68rem] text-[#7d90a8]">
              El runner instala JDK 21 + Android SDK automáticamente. La compilación tarda 3–6 minutos y el APK pesa unos 5 MB.
            </p>
          </div>
        </section>
      ) : null}

      {tab === "pwa" ? (
        <section className="grid gap-4 lg:grid-cols-2">
          <div className="hud-panel p-4">
            <p className="hud-label">Instalación inmediata (sin APK)</p>
            <ol className="mt-3 space-y-2 text-xs leading-relaxed text-[#a9bbd0]">
              <li>
                <strong className="text-white">1.</strong> Abre esta app en Chrome (Android) o Safari (iOS).
              </li>
              <li>
                <strong className="text-white">2.</strong> Pulsa «Instalar aplicación» en el aviso, o menú ⋮ → «Añadir a pantalla de
                inicio» (iOS: Compartir → «Añadir a pantalla de inicio»).
              </li>
              <li>
                <strong className="text-white">3.</strong> Se abre a pantalla completa, con icono propio, safe areas y navegación
                táctil optimizada.
              </li>
              <li>
                <strong className="text-white">4.</strong> Concede el permiso de micrófono cuando el asistente lo pida.
              </li>
            </ol>
            <div className="mt-3 flex flex-wrap gap-2">
              <a href="/manifest.webmanifest" target="_blank" rel="noreferrer" className="ghost-btn flex items-center gap-1.5">
                <Icon name="download" size={14} /> manifest
              </a>
              <a href="/icons/icon-512.png" target="_blank" rel="noreferrer" className="ghost-btn flex items-center gap-1.5">
                <Icon name="download" size={14} /> icono 512
              </a>
            </div>
          </div>
          <div className="space-y-3">
            <CodeBlock
              label="service worker (offline)"
              code={`// public/sw.js — cachea el shell para arrancar sin red
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open('jarvis-v1').then((c) => c.addAll(['/', '/manifest.webmanifest', '/icons/icon-512.png'])));
  self.skipWaiting();
});
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    fetch(event.request)
      .then((response) => {
        const copy = response.clone();
        caches.open('jarvis-v1').then((c) => c.put(event.request, copy));
        return response;
      })
      .catch(() => caches.match(event.request).then((r) => r || caches.match('/')))
  );
});`}
            />
            <CodeBlock
              label="manifest.webmanifest"
              code={`{
  "name": "J.A.R.V.I.S. · Asistente Neural",
  "short_name": "JARVIS",
  "start_url": "/",
  "display": "standalone",
  "orientation": "portrait",
  "background_color": "#04070f",
  "theme_color": "#04070f",
  "icons": [
    { "src": "/icons/icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable" }
  ]
}`}
            />
          </div>
        </section>
      ) : null}

      {tab === "plugins" ? (
        <section className="grid gap-4 lg:grid-cols-2">
          <CodeBlock
            label="npm i"
            code={`@capacitor-community/speech-recognition  # voz nativa (Android/iOS)
@capacitor/local-notifications          # recordatorios del sistema
@capacitor/haptics                      # vibración háptica
@capacitor/status-bar                   # barra de estado inmersiva
@capacitor/app                          # ciclo de vida y atajos
@capacitor/share                        # compartir resultados
@capacitor/preferences                  # ajustes offline
@capacitor-community/sqlite             # base local opcional`}
          />
          <div className="hud-panel p-4 text-xs leading-relaxed text-[#a9bbd0]">
            <p className="hud-label">Voz nativa vs. Web Speech</p>
            <p className="mt-2">
              La consola usa la <strong className="text-white">Web Speech API</strong>, disponible en el WebView de Android y en
              Safari. Con <code className="accent-text">@capacitor-community/speech-recognition</code> obtienes reconocimiento
              offline y la palabra de activación «{settings.wakeWord}» sin conexión.
            </p>
            <p className="mt-2">
              Los recordatorios ya se guardan en PostgreSQL; con{" "}
              <code className="accent-text">@capacitor/local-notifications</code> se disparan aunque la app esté cerrada.
            </p>
            <p className="mt-2">
              Tras instalar un plugin ejecuta <code className="accent-text">npx cap sync android</code> y recompila.
            </p>
          </div>
        </section>
      ) : null}

      {tab === "kit" ? (
        <section className="grid gap-4 lg:grid-cols-2">
          <div className="hud-panel p-4">
            <p className="hud-label">Kit de empaquetado</p>
            <p className="mt-2 text-xs leading-relaxed text-[#a9bbd0]">
              Un ZIP con todo lo necesario para compilar el APK en cualquier máquina o en CI: configuración de Capacitor,
              workflow de GitHub Actions, script de build, manifiesto Android de referencia, tema oscuro y guía paso a paso.
            </p>
            <ul className="mt-3 space-y-1.5 font-mono text-[0.65rem] text-[#8ea0b8]">
              <li>· capacitor.config.ts</li>
              <li>· .github/workflows/build-apk.yml</li>
              <li>· scripts/build-apk.sh</li>
              <li>· android/app/src/main/AndroidManifest.xml</li>
              <li>· android/.../values/styles.xml + colors.xml</li>
              <li>· docs/APK.md</li>
              <li>· icon-512.png</li>
            </ul>
            <a
              href="/downloads/jarvis-apk-kit.zip"
              download
              className="accent-btn mt-4 inline-flex items-center gap-2 px-4 py-2.5 text-sm"
            >
              <Icon name="download" size={16} /> Descargar jarvis-apk-kit.zip
            </a>
          </div>
          <CodeBlock
            label="docs/APK.md (resumen)"
            code={`# APK de J.A.R.V.I.S.

## A · GitHub Actions (recomendado)
1. Sube el repo a GitHub
2. Crea la variable CAP_SERVER_URL con tu URL pública
3. Actions → Build JARVIS APK → Run workflow
4. Descarga el artefacto y abre app-debug.apk en el móvil

## B · Local
CAP_SERVER_URL=https://tu-dominio.com ./scripts/build-apk.sh
adb install -r android/app/build/outputs/apk/debug/app-debug.apk

## C · Android Studio
npx cap open android   →  Run ▶

## Permisos
INTERNET · RECORD_AUDIO · MODIFY_AUDIO_SETTINGS · VIBRATE · POST_NOTIFICATIONS`}
          />
        </section>
      ) : null}
    </div>
  );
}
