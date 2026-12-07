"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/Icon";
import { ACCENTS, DEFAULT_SETTINGS, LANGUAGES, PERSONAS, UNITS, VERBOSITIES, type AssistantSettings } from "@/lib/options";

function Toggle({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string;
  hint: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="flex w-full items-center justify-between gap-3 rounded-xl border border-[var(--line)] bg-black/25 px-3 py-2.5 text-left transition hover:border-[rgb(var(--accent-rgb)/0.4)]"
    >
      <span>
        <span className="block text-sm text-[#e2ecf8]">{label}</span>
        <span className="block text-[0.7rem] text-[#7d90a8]">{hint}</span>
      </span>
      <span
        className={`relative h-5 w-9 shrink-0 rounded-full border transition ${
          checked ? "border-[rgb(var(--accent-rgb)/0.7)] bg-[rgb(var(--accent-rgb)/0.35)]" : "border-[var(--line-strong)] bg-white/10"
        }`}
      >
        <span
          className={`absolute top-0.5 h-3.5 w-3.5 rounded-full transition-all ${
            checked ? "left-[1.15rem] bg-[var(--accent)]" : "left-0.5 bg-[#8ea0b8]"
          }`}
        />
      </span>
    </button>
  );
}

export function SettingsPanel({
  settings,
  llmConfigured,
}: {
  settings: AssistantSettings;
  llmConfigured: boolean;
}) {
  const router = useRouter();
  const [draft, setDraft] = useState<AssistantSettings>(settings);
  const [voices, setVoices] = useState<{ name: string; lang: string; uri: string }[]>([]);
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const dirty = useMemo(() => JSON.stringify(draft) !== JSON.stringify(settings), [draft, settings]);

  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const synth = window.speechSynthesis;
    const load = () => {
      const list = synth.getVoices().map((voice) => ({ name: voice.name, lang: voice.lang, uri: voice.voiceURI }));
      setVoices(list);
    };
    load();
    synth.addEventListener?.("voiceschanged", load);
    return () => synth.removeEventListener?.("voiceschanged", load);
  }, []);

  const patch = (values: Partial<AssistantSettings>) => setDraft((prev) => ({ ...prev, ...values }));

  const save = async () => {
    setSaving(true);
    setError(null);
    const res = await fetch("/api/settings", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ settings: draft }),
    });
    const json = (await res.json()) as { settings?: AssistantSettings; error?: string };
    setSaving(false);
    if (!res.ok || !json.settings) {
      setError(json.error ?? "No se pudo guardar");
      return;
    }
    setDraft(json.settings);
    setSavedAt(new Date().toLocaleTimeString("es-ES"));
    router.refresh();
  };

  const testVoice = () => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      setError("Tu navegador no soporta síntesis de voz.");
      return;
    }
    const synth = window.speechSynthesis;
    synth.cancel();
    const utterance = new SpeechSynthesisUtterance(
      `Hola ${draft.userName}, soy tu asistente configurado en modo ${draft.persona}. Sistemas operativos.`,
    );
    utterance.lang = draft.language;
    utterance.rate = draft.voiceRate;
    utterance.pitch = draft.voicePitch;
    const voice = synth.getVoices().find((item) => item.voiceURI === draft.voiceUri);
    if (voice) utterance.voice = voice;
    synth.speak(utterance);
  };

  const relevantVoices = voices.filter((voice) => voice.lang.toLowerCase().startsWith(draft.language.slice(0, 2).toLowerCase()));

  return (
    <div className="space-y-4">
      <header className="hud-panel flex flex-wrap items-center justify-between gap-3 p-5">
        <div>
          <p className="hud-label">Panel de configuración</p>
          <h1 className="mt-1 text-xl font-semibold text-white sm:text-2xl">Ajustes del asistente</h1>
          <p className="mt-1 text-xs text-[#8ea0b8]">
            Todo se guarda en PostgreSQL y se aplica al instante en la consola, la voz y la interfaz.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setDraft(DEFAULT_SETTINGS);
              setError(null);
            }}
            className="ghost-btn flex items-center gap-1.5"
          >
            <Icon name="refresh" size={14} /> Restablecer
          </button>
          <button
            type="button"
            onClick={() => void save()}
            disabled={saving || !dirty}
            className="accent-btn flex items-center gap-1.5 px-4 py-2.5 text-sm disabled:opacity-40"
          >
            <Icon name="check" size={15} /> {saving ? "Guardando…" : "Guardar cambios"}
          </button>
        </div>
      </header>

      {error ? (
        <p className="rounded-xl border border-rose-400/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">{error}</p>
      ) : null}
      {savedAt && !dirty ? (
        <p className="rounded-xl border border-[rgb(var(--accent-rgb)/0.4)] bg-[rgb(var(--accent-rgb)/0.08)] px-3 py-2 text-xs text-[#d6e6f7]">
          Configuración guardada a las {savedAt}.
        </p>
      ) : null}
      {dirty ? (
        <p className="rounded-xl border border-amber-300/40 bg-amber-400/10 px-3 py-2 text-xs text-amber-200">
          Hay cambios sin guardar.
        </p>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="hud-panel p-4">
          <p className="hud-label">Identidad</p>
          <label className="mt-3 block text-xs text-[#9fb0c6]">
            Cómo te llamas
            <input
              value={draft.userName}
              onChange={(event) => patch({ userName: event.target.value.slice(0, 40) })}
              className="field mt-1"
              placeholder="Jefe"
            />
          </label>
          <label className="mt-3 block text-xs text-[#9fb0c6]">
            Palabra de activación
            <input
              value={draft.wakeWord}
              onChange={(event) => patch({ wakeWord: event.target.value.slice(0, 24) })}
              className="field mt-1"
              placeholder="Jarvis"
            />
          </label>
          <label className="mt-3 block text-xs text-[#9fb0c6]">
            Idioma de voz y respuestas
            <select value={draft.language} onChange={(event) => patch({ language: event.target.value })} className="field mt-1">
              {LANGUAGES.map((language) => (
                <option key={language.key} value={language.key}>
                  {language.name}
                </option>
              ))}
            </select>
          </label>

          <p className="mt-4 text-xs text-[#9fb0c6]">Personalidad</p>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {PERSONAS.map((persona) => (
              <button
                key={persona.key}
                type="button"
                onClick={() => patch({ persona: persona.key })}
                className={`rounded-xl border px-3 py-2 text-left transition ${
                  draft.persona === persona.key
                    ? "border-[rgb(var(--accent-rgb)/0.65)] bg-[rgb(var(--accent-rgb)/0.14)]"
                    : "border-[var(--line)] bg-black/25 hover:border-[rgb(var(--accent-rgb)/0.35)]"
                }`}
              >
                <span className="block text-sm font-semibold text-white">{persona.name}</span>
                <span className="block text-[0.68rem] leading-snug text-[#8ea0b8]">{persona.tagline}</span>
              </button>
            ))}
          </div>
        </section>

        <section className="hud-panel p-4">
          <p className="hud-label">Voz</p>
          <label className="mt-3 block text-xs text-[#9fb0c6]">
            Voz del sistema
            <select
              value={draft.voiceUri ?? ""}
              onChange={(event) => patch({ voiceUri: event.target.value || null })}
              className="field mt-1"
            >
              <option value="">Automática ({relevantVoices.length} voces detectadas)</option>
              {relevantVoices.map((voice) => (
                <option key={voice.uri} value={voice.uri}>
                  {voice.name} · {voice.lang}
                </option>
              ))}
            </select>
          </label>
          <p className="mt-1 text-[0.65rem] text-[#6c8098]">
            {voices.length === 0
              ? "El navegador aún no ha cargado las voces. Recarga la página si la lista está vacía."
              : `${voices.length} voces disponibles en este dispositivo.`}
          </p>

          <label className="mt-3 block text-xs text-[#9fb0c6]">
            Velocidad · {draft.voiceRate.toFixed(2)}×
            <input
              type="range"
              min={0.5}
              max={2}
              step={0.05}
              value={draft.voiceRate}
              onChange={(event) => patch({ voiceRate: Number(event.target.value) })}
              className="mt-1 w-full accent-[var(--accent)]"
            />
          </label>
          <label className="mt-2 block text-xs text-[#9fb0c6]">
            Tono · {draft.voicePitch.toFixed(2)}
            <input
              type="range"
              min={0}
              max={2}
              step={0.05}
              value={draft.voicePitch}
              onChange={(event) => patch({ voicePitch: Number(event.target.value) })}
              className="mt-1 w-full accent-[var(--accent)]"
            />
          </label>

          <div className="mt-3 flex gap-2">
            <button type="button" onClick={testVoice} className="ghost-btn flex items-center gap-1.5">
              <Icon name="bolt" size={14} /> Probar voz
            </button>
            <button
              type="button"
              onClick={() => {
                if (typeof window !== "undefined") window.speechSynthesis?.cancel();
              }}
              className="ghost-btn"
            >
              Silenciar
            </button>
          </div>

          <div className="mt-3">
            <Toggle
              label="Respuesta hablada"
              hint="Lee en voz alta cada respuesta"
              checked={draft.autoSpeak}
              onChange={(value) => patch({ autoSpeak: value })}
            />
          </div>
        </section>

        <section className="hud-panel p-4">
          <p className="hud-label">Comportamiento</p>
          <p className="mt-3 text-xs text-[#9fb0c6]">Nivel de detalle</p>
          <div className="mt-1.5 grid grid-cols-3 gap-1.5">
            {VERBOSITIES.map((verbosity) => (
              <button
                key={verbosity.key}
                type="button"
                onClick={() => patch({ verbosity: verbosity.key })}
                className={`rounded-xl border px-2 py-2 text-center transition ${
                  draft.verbosity === verbosity.key
                    ? "border-[rgb(var(--accent-rgb)/0.65)] bg-[rgb(var(--accent-rgb)/0.14)] text-white"
                    : "border-[var(--line)] bg-black/25 text-[#9fb0c6]"
                }`}
              >
                <span className="block text-xs font-semibold">{verbosity.name}</span>
                <span className="block text-[0.6rem] leading-tight text-[#7d90a8]">{verbosity.hint}</span>
              </button>
            ))}
          </div>

          <label className="mt-3 block text-xs text-[#9fb0c6]">
            Sistema de unidades
            <select value={draft.units} onChange={(event) => patch({ units: event.target.value })} className="field mt-1">
              {UNITS.map((unit) => (
                <option key={unit.key} value={unit.key}>
                  {unit.name}
                </option>
              ))}
            </select>
          </label>

          <p className="mt-4 text-xs text-[#9fb0c6]">Acento visual</p>
          <div className="mt-1.5 flex flex-wrap gap-2">
            {ACCENTS.map((accent) => (
              <button
                key={accent.key}
                type="button"
                onClick={() => patch({ accent: accent.key })}
                aria-label={accent.name}
                className={`h-9 w-9 rounded-full border-2 transition ${
                  draft.accent === accent.key ? "border-white scale-110" : "border-white/20"
                }`}
                style={{ background: accent.hex }}
              />
            ))}
          </div>

          <div className="mt-4 space-y-2">
            <Toggle
              label="Efectos de sonido"
              hint="Pitidos HUD al escuchar y responder"
              checked={draft.soundEffects}
              onChange={(value) => patch({ soundEffects: value })}
            />
            <Toggle
              label="Vibración háptica"
              hint="Vibra al enviar una orden (móvil)"
              checked={draft.haptics}
              onChange={(value) => patch({ haptics: value })}
            />
            <Toggle
              label="Sugerencias proactivas"
              hint="Propone acciones según la hora y el contexto"
              checked={draft.proactive}
              onChange={(value) => patch({ proactive: value })}
            />
            <Toggle
              label="Modelo de lenguaje externo"
              hint={
                llmConfigured
                  ? "Clave detectada: se usará IA para preguntas abiertas"
                  : "Sin clave configurada: usa el motor local + APIs gratuitas"
              }
              checked={draft.llmEnabled}
              onChange={(value) => patch({ llmEnabled: value })}
            />
          </div>
        </section>

        <section className="hud-panel p-4">
          <p className="hud-label">Estado del núcleo</p>
          <ul className="mt-3 space-y-2 text-xs text-[#9fb0c6]">
            {[
              { label: "Motor de enrutado", value: "local · 19 módulos" },
              { label: "Memoria", value: "PostgreSQL + Drizzle" },
              { label: "Reconocimiento de voz", value: "Web Speech API" },
              { label: "Clima", value: "Open-Meteo (sin clave)" },
              { label: "Enciclopedia", value: "Wikipedia ES" },
              { label: "Traducción", value: "MyMemory" },
              { label: "LLM externo", value: llmConfigured ? "configurado" : "no configurado" },
            ].map((row) => (
              <li key={row.label} className="flex items-center justify-between gap-3 border-b border-[var(--line)] pb-2 last:border-0">
                <span>{row.label}</span>
                <span className="font-mono text-[0.65rem] uppercase tracking-widest text-[#c3d1e4]">{row.value}</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 rounded-xl border border-[var(--line)] bg-black/25 px-3 py-2 text-[0.68rem] leading-relaxed text-[#7d90a8]">
            Para respuestas conversacionales ilimitadas añade <code className="accent-text">OPENAI_API_KEY</code> (o{" "}
            <code className="accent-text">GROQ_API_KEY</code>) en las variables de entorno. Sin clave, el asistente sigue
            funcionando con su motor determinista y las APIs gratuitas.
          </p>
        </section>
      </div>
    </div>
  );
}
