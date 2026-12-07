import type { SettingsRow } from "@/db/schema";

/** Opciones compartidas entre servidor y cliente (sin dependencias de base de datos). */

export type AssistantSettings = Omit<SettingsRow, "id" | "updatedAt">;

export const DEFAULT_SETTINGS: AssistantSettings = {
  userName: "Jefe",
  persona: "jarvis",
  language: "es-ES",
  voiceUri: null,
  voiceRate: 1,
  voicePitch: 1,
  wakeWord: "Jarvis",
  verbosity: "equilibrado",
  accent: "cyan",
  units: "metric",
  autoSpeak: true,
  soundEffects: true,
  haptics: true,
  proactive: false,
  llmEnabled: true,
};

export const PERSONAS = [
  {
    key: "jarvis",
    name: "Jarvis",
    tagline: "Mayordomo de IA, formal y preciso",
    description: "Trato respetuoso, frases cortas y datos exactos. El clásico.",
  },
  {
    key: "ironman",
    name: "Iron Man",
    tagline: "Ingenioso, directo y con sarcasmo fino",
    description: "Respuestas con chispa, referencias de ingeniería y cero rodeos.",
  },
  {
    key: "siri",
    name: "Siri",
    tagline: "Amable, cercano y conversacional",
    description: "Tono cálido, explicaciones sencillas y preguntas de seguimiento.",
  },
  {
    key: "hacker",
    name: "Hacker",
    tagline: "Técnico, conciso y con jerga de sistemas",
    description: "Respuestas tipo terminal, métricas y comandos sugeridos.",
  },
  {
    key: "mentor",
    name: "Mentor",
    tagline: "Coach que empuja a la acción",
    description: "Convierte cada respuesta en un siguiente paso concreto.",
  },
] as const;

export type PersonaKey = (typeof PERSONAS)[number]["key"];

export const ACCENTS = [
  { key: "cyan", name: "Cian Arc", hex: "#22d3ee" },
  { key: "gold", name: "Oro Mark", hex: "#f5b642" },
  { key: "emerald", name: "Esmeralda", hex: "#34d399" },
  { key: "violet", name: "Violeta", hex: "#a78bfa" },
  { key: "rose", name: "Rosa Neón", hex: "#fb7185" },
] as const;

export const LANGUAGES = [
  { key: "es-ES", name: "Español (España)" },
  { key: "es-MX", name: "Español (México)" },
  { key: "es-AR", name: "Español (Argentina)" },
  { key: "en-US", name: "English (US)" },
  { key: "pt-BR", name: "Português (Brasil)" },
  { key: "fr-FR", name: "Français" },
] as const;

export const VERBOSITIES = [
  { key: "breve", name: "Breve", hint: "Solo lo esencial" },
  { key: "equilibrado", name: "Equilibrado", hint: "Respuesta + contexto" },
  { key: "detallado", name: "Detallado", hint: "Datos y pasos extra" },
] as const;

export const UNITS = [
  { key: "metric", name: "Métrico (km, °C)" },
  { key: "imperial", name: "Imperial (mi, °F)" },
] as const;
