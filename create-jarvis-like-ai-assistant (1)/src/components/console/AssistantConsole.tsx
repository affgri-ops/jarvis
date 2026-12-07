"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/Icon";
import { TelemetryRail, type Telemetry } from "@/components/console/TelemetryRail";
import type { AssistantSettings } from "@/lib/settings";

export type ChatMessage = {
  id: number | string;
  role: "user" | "assistant" | "system";
  content: string;
  skillKey?: string | null;
  latencyMs?: number | null;
  confidence?: number | null;
  source?: string | null;
  createdAt?: string;
};

type Status = "idle" | "listening" | "thinking" | "speaking";

type TimerState = { endAt: string; label: string; totalSeconds: number };

const SKILL_LABELS: Record<string, string> = {
  identidad: "Identidad",
  apertura: "Saludo",
  hora: "Reloj",
  temporizador: "Temporizador",
  matematicas: "Cálculo",
  clima: "Clima",
  conocimiento: "Enciclopedia",
  conversion: "Unidades",
  memoria: "Memoria",
  notas: "Notas",
  recordatorios: "Recordatorios",
  azar: "Azar",
  contrasena: "Seguridad",
  broma: "Humor",
  traducción: "Traducción",
  busqueda: "Búsqueda",
  sistema: "Diagnóstico",
  modo: "Modos",
  cortesia: "Cortesía",
  comando_personalizado: "Comando propio",
  llm: "Modelo IA",
};

function Waveform({ active }: { active: boolean }) {
  return (
    <div className="flex h-8 items-center justify-center gap-[3px]">
      {Array.from({ length: 22 }).map((_, index) => (
        <span
          key={index}
          className={`w-[3px] rounded-full ${active ? "wave-bar bg-[var(--accent)]" : "bg-white/15"}`}
          style={{
            height: `${10 + ((index * 7) % 22)}px`,
            animationDelay: `${(index % 11) * 90}ms`,
            animationDuration: `${900 + (index % 5) * 130}ms`,
          }}
        />
      ))}
    </div>
  );
}

export function AssistantConsole({
  settings,
  initialMessages,
  suggestions,
  commands,
  telemetry,
}: {
  settings: AssistantSettings;
  initialMessages: ChatMessage[];
  suggestions: string[];
  commands: { trigger: string; response: string }[];
  telemetry: Telemetry;
}) {
  const router = useRouter();
  const [messages, setMessages] = useState<ChatMessage[]>(initialMessages);
  const [input, setInput] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [interim, setInterim] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [lastMeta, setLastMeta] = useState<{ skill: string; latency: number; confidence: number; source: string } | null>(null);
  const [timer, setTimer] = useState<TimerState | null>(null);
  const [remaining, setRemaining] = useState(0);
  const [voiceReady, setVoiceReady] = useState(false);

  const recognitionRef = useRef<SpeechRecognition | null>(null);
  const busyRef = useRef(false);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);

  const quickChips = useMemo(() => {
    const base = suggestions.slice(0, 8);
    const custom = commands.slice(0, 3).map((command) => command.trigger);
    return Array.from(new Set([...base, ...custom])).slice(0, 9);
  }, [suggestions, commands]);

  const proactiveHint = useMemo(() => {
    const hour = new Date().getHours();
    if (hour < 12) return "¿Qué tiempo hace en Madrid?";
    if (hour < 20) return "Diagnóstico del sistema";
    return "Recuérdame algo para mañana";
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const synth = window.speechSynthesis;
    if (!synth) return;
    const update = () => setVoiceReady(synth.getVoices().length > 0);
    update();
    synth.addEventListener?.("voiceschanged", update);
    return () => synth.removeEventListener?.("voiceschanged", update);
  }, []);

  useEffect(() => {
    const node = scrollRef.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [messages, status]);

  useEffect(() => {
    if (!timer) return;
    const tick = () => {
      const diff = Math.floor((new Date(timer.endAt).getTime() - Date.now()) / 1000);
      setRemaining(diff);
      if (diff <= 0) {
        setTimer(null);
        setNotice("⏱ Temporizador completado.");
        if (settings.soundEffects) beep(880, 0.35);
        if (settings.autoSpeak) speak("Tiempo completado.");
      }
    };
    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timer, settings.autoSpeak, settings.soundEffects]);

  const beep = useCallback(
    (frequency: number, duration = 0.12) => {
      if (!settings.soundEffects || typeof window === "undefined") return;
      try {
        const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!Ctor) return;
        const ctx = audioCtxRef.current ?? new Ctor();
        audioCtxRef.current = ctx;
        const oscillator = ctx.createOscillator();
        const gain = ctx.createGain();
        oscillator.type = "sine";
        oscillator.frequency.value = frequency;
        gain.gain.setValueAtTime(0.0001, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.09, ctx.currentTime + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
        oscillator.connect(gain).connect(ctx.destination);
        oscillator.start();
        oscillator.stop(ctx.currentTime + duration + 0.02);
      } catch {
        /* audio no disponible */
      }
    },
    [settings.soundEffects],
  );

  const speak = useCallback(
    (text: string) => {
      if (!settings.autoSpeak || typeof window === "undefined" || !("speechSynthesis" in window)) return;
      const synth = window.speechSynthesis;
      synth.cancel();
      const utterance = new SpeechSynthesisUtterance(text.slice(0, 700));
      utterance.lang = settings.language;
      utterance.rate = Math.min(Math.max(settings.voiceRate, 0.5), 2);
      utterance.pitch = Math.min(Math.max(settings.voicePitch, 0), 2);
      const voices = synth.getVoices();
      const voice =
        voices.find((item) => item.voiceURI === settings.voiceUri) ??
        voices.find((item) => item.lang === settings.language) ??
        voices.find((item) => item.lang.startsWith(settings.language.slice(0, 2)));
      if (voice) utterance.voice = voice;
      utterance.onstart = () => setStatus("speaking");
      utterance.onend = () => setStatus("idle");
      utterance.onerror = () => setStatus("idle");
      synth.speak(utterance);
    },
    [settings.autoSpeak, settings.language, settings.voicePitch, settings.voiceRate, settings.voiceUri],
  );

  const sendMessage = useCallback(
    async (raw: string) => {
      const text = raw.trim();
      if (!text || busyRef.current) return;
      busyRef.current = true;
      setInput("");
      setInterim("");
      setNotice(null);
      setMessages((prev) => [...prev, { id: `u-${Date.now()}`, role: "user", content: text }]);
      setStatus("thinking");
      if (settings.haptics && typeof navigator !== "undefined" && "vibrate" in navigator) {
        navigator.vibrate?.(12);
      }

      try {
        const response = await fetch("/api/assistant", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ text }),
        });
        const json = (await response.json()) as {
          reply?: string;
          spoken?: string;
          skillKey?: string | null;
          latencyMs?: number;
          confidence?: number;
          source?: string;
          data?: { timer?: TimerState } | null;
          settings?: AssistantSettings;
          error?: string;
        };
        if (!response.ok || !json.reply) throw new Error(json.error ?? "El asistente no respondió");

        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: "assistant",
            content: json.reply as string,
            skillKey: json.skillKey ?? null,
            latencyMs: json.latencyMs ?? null,
            confidence: json.confidence ?? null,
            source: json.source ?? null,
          },
        ]);
        setLastMeta({
          skill: SKILL_LABELS[json.skillKey ?? ""] ?? json.skillKey ?? "General",
          latency: json.latencyMs ?? 0,
          confidence: json.confidence ?? 0,
          source: json.source ?? "local",
        });
        if (json.data?.timer?.endAt) {
          setTimer(json.data.timer);
          setRemaining(json.data.timer.totalSeconds);
        }
        if (json.settings && json.settings.accent !== settings.accent) router.refresh();
        speak(json.spoken ?? (json.reply as string));
        beep(660, 0.08);
      } catch (error) {
        setNotice(error instanceof Error ? error.message : "Error de conexión con el núcleo");
      } finally {
        busyRef.current = false;
        if (typeof window !== "undefined" && !window.speechSynthesis?.speaking) setStatus("idle");
      }
    },
    [beep, router, settings.accent, settings.haptics, speak],
  );

  const toggleListening = useCallback(() => {
    if (status === "listening") {
      recognitionRef.current?.stop();
      setStatus("idle");
      return;
    }
    const Ctor = window.SpeechRecognition ?? window.webkitSpeechRecognition;
    if (!Ctor) {
      setNotice("Este navegador no soporta reconocimiento de voz. Usa Chrome, Edge o Safari, o escribe la orden.");
      return;
    }
    try {
      const recognition = new Ctor();
      recognition.lang = settings.language;
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;
      recognition.onstart = () => {
        setStatus("listening");
        setInterim("");
        beep(520, 0.1);
      };
      recognition.onresult = (event) => {
        let finalText = "";
        let interimText = "";
        for (let index = event.resultIndex; index < event.results.length; index += 1) {
          const result = event.results[index];
          const transcript = result[0]?.transcript ?? "";
          if (result.isFinal) finalText += transcript;
          else interimText += transcript;
        }
        setInterim(interimText);
        if (finalText.trim()) {
          recognition.stop();
          void sendMessage(finalText.trim());
        }
      };
      recognition.onerror = (event) => {
        const messages: Record<string, string> = {
          "not-allowed": "Permiso de micrófono denegado. Actívalo en los ajustes del navegador.",
          "no-speech": "No detecté voz. Inténtalo de nuevo.",
          network: "El servicio de reconocimiento de voz no está disponible sin conexión.",
          aborted: "",
        };
        const message = messages[event.error] ?? `Error de micrófono: ${event.error}`;
        if (message) setNotice(message);
        setStatus("idle");
      };
      recognition.onend = () => {
        setStatus((prev) => (prev === "listening" ? "idle" : prev));
        setInterim("");
      };
      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      setNotice("No se pudo iniciar el micrófono.");
    }
  }, [beep, sendMessage, settings.language, status]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.abort();
      if (typeof window !== "undefined") window.speechSynthesis?.cancel();
    };
  }, []);

  const clearHistory = async () => {
    await fetch("/api/messages", { method: "DELETE" });
    setMessages([]);
    setNotice("Historial y telemetría reiniciados.");
    router.refresh();
  };

  const isBusy = status === "thinking";
  const timerProgress = timer ? Math.max(0, Math.min(100, (remaining / timer.totalSeconds) * 100)) : 0;

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_336px]">
      <div className="space-y-4">
        {/* Núcleo de voz */}
        <section className="hud-panel scanline relative overflow-hidden p-5 sm:p-7">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="hud-label">Consola de voz · núcleo neural</p>
              <h1 className="mt-1 text-xl font-semibold text-white sm:text-2xl">
                Hola, {settings.userName}. <span className="accent-text">Estoy escuchando.</span>
              </h1>
              <p className="mt-1 text-xs text-[#8ea0b8]">
                Palabra de activación: <span className="font-mono accent-text">«{settings.wakeWord}»</span> · Personalidad{" "}
                <span className="font-mono uppercase text-[#c3d1e4]">{settings.persona}</span> ·{" "}
                {voiceReady ? "voces del sistema detectadas" : "cargando voces…"}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span
                className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[0.6rem] uppercase tracking-widest ${
                  status === "idle"
                    ? "border-[var(--line)] text-[#8ea0b8]"
                    : "border-[rgb(var(--accent-rgb)/0.6)] text-[var(--accent)]"
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    status === "idle" ? "bg-[#5f7288]" : "bg-[var(--accent)] animate-pulse"
                  }`}
                />
                {status === "idle" ? "en espera" : status === "listening" ? "escuchando" : status === "thinking" ? "procesando" : "hablando"}
              </span>
              <button type="button" onClick={clearHistory} className="ghost-btn flex items-center gap-1.5 !px-2.5 !py-1.5 text-[0.7rem]">
                <Icon name="trash" size={13} /> Limpiar
              </button>
            </div>
          </div>

          {settings.proactive ? (
            <div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl border border-[rgb(var(--accent-rgb)/0.35)] bg-[rgb(var(--accent-rgb)/0.08)] px-3 py-2 text-[0.7rem] text-[#d6e6f7]">
              <span className="accent-text">
                <Icon name="spark" size={13} />
              </span>
              <span className="flex-1">
                Sugerencia proactiva: <span className="text-white">{proactiveHint}</span>
              </span>
              <button type="button" onClick={() => void sendMessage(proactiveHint)} className="hud-chip">
                Ejecutar
              </button>
            </div>
          ) : null}

          <div className="mt-6 flex flex-col items-center gap-4">
            <div className="relative grid h-36 w-36 place-items-center min-[400px]:h-44 min-[400px]:w-44 sm:h-52 sm:w-52">
              <div className="absolute inset-0 rounded-full border border-[rgb(var(--accent-rgb)/0.25)]" />
              <div className="absolute inset-3 rounded-full border border-dashed border-[rgb(var(--accent-rgb)/0.3)] animate-spin-slow" />
              <div className="absolute inset-7 rounded-full border border-[rgb(var(--accent-rgb)/0.2)] animate-spin-reverse" />
              <div className="absolute inset-10 rounded-full bg-[radial-gradient(circle_at_50%_35%,rgb(var(--accent-rgb)/0.4),transparent_70%)] blur-md" />
              {status !== "idle" ? (
                <span className="absolute inset-6 rounded-full border border-[rgb(var(--accent-rgb)/0.5)] pulse-ring" />
              ) : null}
              <button
                type="button"
                onClick={toggleListening}
                aria-label={status === "listening" ? "Detener micrófono" : "Activar micrófono"}
                className={`relative grid h-20 w-20 place-items-center rounded-full border transition-all min-[400px]:h-24 min-[400px]:w-24 sm:h-28 sm:w-28 ${
                  status === "listening"
                    ? "border-[rgb(var(--accent-rgb)/0.9)] bg-[rgb(var(--accent-rgb)/0.22)] accent-glow"
                    : "border-[rgb(var(--accent-rgb)/0.5)] bg-[rgba(6,12,22,0.85)] hover:bg-[rgb(var(--accent-rgb)/0.14)]"
                }`}
              >
                <span className={status === "listening" ? "accent-text animate-pulse" : "accent-text"}>
                  <Icon name="mic" size={32} />
                </span>
              </button>
            </div>

            <Waveform active={status === "listening" || status === "speaking"} />

            <p className="min-h-[1.25rem] text-center text-sm text-[#a9bbd0]">
              {status === "listening"
                ? interim || "Habla ahora…"
                : status === "thinking"
                  ? "Procesando la orden en el núcleo…"
                  : status === "speaking"
                    ? "Respondiendo por voz…"
                    : `Pulsa el micrófono o escribe una orden. Di «${settings.wakeWord}, ¿qué hora es?»`}
            </p>
          </div>

          <form
            className="mt-4 flex items-center gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              void sendMessage(input);
            }}
          >
            <input
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder="Escribe una orden: «¿qué tiempo hace en Madrid?»"
              className="field flex-1"
              maxLength={500}
              aria-label="Orden de texto"
            />
            <button type="submit" disabled={isBusy || !input.trim()} className="accent-btn flex items-center gap-2 px-4 py-2.5 text-sm disabled:opacity-40">
              <Icon name="send" size={16} />
              <span className="hidden sm:inline">Enviar</span>
            </button>
          </form>

          <div className="no-scrollbar -mx-1 mt-3 flex gap-1.5 overflow-x-auto px-1 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
            {quickChips.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => void sendMessage(chip)}
                className="hud-chip shrink-0 whitespace-nowrap"
              >
                {chip}
              </button>
            ))}
          </div>

          {notice ? (
            <div className="mt-3 flex items-start gap-2 rounded-xl border border-[rgb(var(--accent-rgb)/0.35)] bg-[rgb(var(--accent-rgb)/0.08)] px-3 py-2 text-xs text-[#d6e6f7]">
              <span className="accent-text">
                <Icon name="bolt" size={14} />
              </span>
              <span className="flex-1">{notice}</span>
              <button type="button" onClick={() => setNotice(null)} aria-label="Cerrar aviso">
                <Icon name="close" size={13} />
              </button>
            </div>
          ) : null}
        </section>

        {/* Temporizador activo */}
        {timer ? (
          <section className="hud-panel flex items-center gap-4 p-4">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-[rgb(var(--accent-rgb)/0.4)] bg-[rgb(var(--accent-rgb)/0.12)] accent-text">
              <Icon name="bolt" size={20} />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between text-xs">
                <span className="hud-label">Temporizador · {timer.label}</span>
                <span className="font-mono text-sm text-white">
                  {String(Math.floor(Math.max(remaining, 0) / 60)).padStart(2, "0")}:
                  {String(Math.max(remaining, 0) % 60).padStart(2, "0")}
                </span>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
                <div className="h-full rounded-full bg-[var(--accent)] transition-all duration-1000" style={{ width: `${timerProgress}%` }} />
              </div>
            </div>
            <button type="button" onClick={() => setTimer(null)} className="ghost-btn !px-2.5 !py-1.5 text-[0.7rem]">
              Cancelar
            </button>
          </section>
        ) : null}

        {/* Historial */}
        <section className="hud-panel flex h-[52vh] min-h-[300px] flex-col overflow-hidden sm:h-[420px]">
          <div className="flex items-center justify-between border-b border-[var(--line)] px-4 py-3">
            <p className="hud-label">Transcripción de la sesión</p>
            {lastMeta ? (
              <p className="font-mono text-[0.6rem] uppercase tracking-widest text-[#5f7288]">
                {lastMeta.skill} · {lastMeta.latency} ms · {Math.round(lastMeta.confidence * 100)}% · {lastMeta.source}
              </p>
            ) : null}
          </div>
          <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
            {messages.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center gap-2 text-center">
                <span className="accent-text animate-float-soft">
                  <Icon name="spark" size={30} />
                </span>
                <p className="text-sm text-[#9fb0c6]">Todavía no hay órdenes en esta sesión.</p>
                <p className="max-w-sm text-xs text-[#6c8098]">
                  Prueba: «¿qué puedes hacer?», «pon un temporizador de 5 minutos», «recuerda que mi cumpleaños es el 5 de mayo»
                  o «diagnóstico del sistema».
                </p>
              </div>
            ) : (
              messages.map((message) => (
                <div
                  key={message.id}
                  className={`animate-fade-up flex ${message.role === "user" ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`max-w-[86%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed whitespace-pre-line ${
                      message.role === "user"
                        ? "border border-[rgb(var(--accent-rgb)/0.35)] bg-[rgb(var(--accent-rgb)/0.12)] text-[#eaf3ff]"
                        : "border border-[var(--line)] bg-black/30 text-[#d7e3f2]"
                    }`}
                  >
                    {message.content}
                    {message.role === "assistant" && message.skillKey ? (
                      <p className="mt-1.5 font-mono text-[0.58rem] uppercase tracking-widest text-[#6c8098]">
                        {SKILL_LABELS[message.skillKey] ?? message.skillKey}
                        {message.latencyMs ? ` · ${message.latencyMs} ms` : ""}
                        {message.source ? ` · ${message.source}` : ""}
                      </p>
                    ) : null}
                  </div>
                </div>
              ))
            )}
            {status === "thinking" ? (
              <div className="flex justify-start">
                <div className="flex items-center gap-1.5 rounded-2xl border border-[var(--line)] bg-black/30 px-3 py-2.5">
                  {[0, 1, 2].map((dot) => (
                    <span
                      key={dot}
                      className="h-1.5 w-1.5 rounded-full bg-[var(--accent)] animate-pulse"
                      style={{ animationDelay: `${dot * 160}ms` }}
                    />
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        </section>
      </div>

      <div className="space-y-3">
        <TelemetryRail initial={telemetry} />

        <section className="hud-panel p-4">
          <p className="hud-label">Atajos rápidos</p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {[
              { label: "Diagnóstico", text: "diagnóstico del sistema" },
              { label: "Clima", text: "¿qué tiempo hace en Madrid?" },
              { label: "Cálculo", text: "¿cuánto es 15% de 240?" },
              { label: "Enciclopedia", text: "¿quién fue Alan Turing?" },
              { label: "Recordatorio", text: "recuérdame beber agua en 20 minutos" },
              { label: "Contraseña", text: "genera una contraseña de 24 caracteres" },
            ].map((shortcut) => (
              <button
                key={shortcut.label}
                type="button"
                onClick={() => void sendMessage(shortcut.text)}
                className="rounded-xl border border-[var(--line)] bg-black/25 px-2.5 py-2 text-left text-[0.7rem] text-[#b7c6da] transition hover:border-[rgb(var(--accent-rgb)/0.5)] hover:text-white"
              >
                {shortcut.label}
              </button>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
