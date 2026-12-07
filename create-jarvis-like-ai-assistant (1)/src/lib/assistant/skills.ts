import { db } from "@/db";
import { memories } from "@/db/schema";
import type { CustomCommandRow, MemoryRow } from "@/db/schema";
import type { AssistantSettings } from "@/lib/settings";
import { evaluateExpression, formatNumber } from "@/lib/assistant/math";
import { getWebSearch, getWeather, getWikiSummary, translateText } from "@/lib/assistant/external";
import { greetingFor } from "@/lib/assistant/persona";

export type AssistantContext = {
  settings: AssistantSettings;
  memories: MemoryRow[];
  enabledSkills: Set<string>;
  totalSkills: number;
  commands: CustomCommandRow[];
  now: Date;
};

export type SkillOutcome = {
  reply: string;
  data?: Record<string, unknown>;
  suggestions?: string[];
  patch?: Partial<AssistantSettings>;
  source?: string;
};

export type SkillHandler = (ctx: AssistantContext, raw: string) => Promise<SkillOutcome> | SkillOutcome;

export type SkillDef = {
  key: string;
  patterns: RegExp[];
  handler: SkillHandler;
};

/* ------------------------------------------------------------------ utils */

const NUMBER_WORDS: Record<string, number> = {
  un: 1,
  una: 1,
  uno: 1,
  dos: 2,
  tres: 3,
  cuatro: 4,
  cinco: 5,
  seis: 6,
  siete: 7,
  ocho: 8,
  nueve: 9,
  diez: 10,
  quince: 15,
  veinte: 20,
  treinta: 30,
  cuarenta: 40,
  cincuenta: 50,
  sesenta: 60,
  media: 0.5,
};

function toNumber(raw: string | undefined): number | null {
  if (!raw) return null;
  const cleaned = raw.toLowerCase().trim();
  if (/^\d+(?:[.,]\d+)?$/.test(cleaned)) return Number(cleaned.replace(",", "."));
  return NUMBER_WORDS[cleaned] ?? null;
}

function parseDuration(text: string): { seconds: number; label: string } | null {
  const match = text.match(/(\d+(?:[.,]\d+)?|un|una|uno|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|quince|veinte|treinta|media)\s*(segundos?|minutos?|horas?|d[ií]as?)/);
  if (!match) return null;
  const amount = toNumber(match[1]);
  if (amount === null) return null;
  const unit = match[2];
  const factor = unit.startsWith("seg") ? 1 : unit.startsWith("min") ? 60 : unit.startsWith("hora") ? 3600 : 86400;
  const seconds = Math.round(amount * factor);
  if (seconds <= 0) return null;
  const label =
    seconds < 60
      ? `${seconds} segundos`
      : seconds < 3600
        ? `${Math.round(seconds / 60)} minutos`
        : seconds < 86400
          ? `${Math.round(seconds / 3600)} horas`
          : `${Math.round(seconds / 86400)} días`;
  return { seconds, label };
}

function stripAccents(text: string): string {
  return text.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function cleanQuery(raw: string, stopWords: RegExp): string {
  return raw
    .replace(stopWords, " ")
    .replace(/\s+/g, " ")
    .replace(/[¿?¡!.,]/g, "")
    .replace(/^[\s:;,\-–—]+/, "")
    .trim();
}

function pick<T>(items: readonly T[], seed: number): T {
  return items[Math.abs(seed) % items.length];
}

/* --------------------------------------------------------------- unidades */

type UnitDef = { base: number; family: string; label: string };

const UNITS: Record<string, UnitDef> = {
  km: { base: 1000, family: "longitud", label: "km" },
  kilometros: { base: 1000, family: "longitud", label: "km" },
  m: { base: 1, family: "longitud", label: "m" },
  metros: { base: 1, family: "longitud", label: "m" },
  cm: { base: 0.01, family: "longitud", label: "cm" },
  mm: { base: 0.001, family: "longitud", label: "mm" },
  mi: { base: 1609.344, family: "longitud", label: "mi" },
  millas: { base: 1609.344, family: "longitud", label: "mi" },
  milla: { base: 1609.344, family: "longitud", label: "mi" },
  yd: { base: 0.9144, family: "longitud", label: "yd" },
  yardas: { base: 0.9144, family: "longitud", label: "yd" },
  ft: { base: 0.3048, family: "longitud", label: "ft" },
  pies: { base: 0.3048, family: "longitud", label: "ft" },
  pie: { base: 0.3048, family: "longitud", label: "ft" },
  in: { base: 0.0254, family: "longitud", label: "in" },
  pulgadas: { base: 0.0254, family: "longitud", label: "in" },
  kg: { base: 1, family: "masa", label: "kg" },
  kilos: { base: 1, family: "masa", label: "kg" },
  g: { base: 0.001, family: "masa", label: "g" },
  gramos: { base: 0.001, family: "masa", label: "g" },
  mg: { base: 0.000001, family: "masa", label: "mg" },
  t: { base: 1000, family: "masa", label: "t" },
  toneladas: { base: 1000, family: "masa", label: "t" },
  lb: { base: 0.45359237, family: "masa", label: "lb" },
  libras: { base: 0.45359237, family: "masa", label: "lb" },
  oz: { base: 0.028349523, family: "masa", label: "oz" },
  onzas: { base: 0.028349523, family: "masa", label: "oz" },
  b: { base: 1, family: "datos", label: "B" },
  kb: { base: 1024, family: "datos", label: "KB" },
  mb: { base: 1024 ** 2, family: "datos", label: "MB" },
  gb: { base: 1024 ** 3, family: "datos", label: "GB" },
  tb: { base: 1024 ** 4, family: "datos", label: "TB" },
  s: { base: 1, family: "tiempo", label: "s" },
  segundos: { base: 1, family: "tiempo", label: "s" },
  min: { base: 60, family: "tiempo", label: "min" },
  minutos: { base: 60, family: "tiempo", label: "min" },
  h: { base: 3600, family: "tiempo", label: "h" },
  horas: { base: 3600, family: "tiempo", label: "h" },
  dias: { base: 86400, family: "tiempo", label: "días" },
  dia: { base: 86400, family: "tiempo", label: "días" },
  kph: { base: 0.277778, family: "velocidad", label: "km/h" },
  kmh: { base: 0.277778, family: "velocidad", label: "km/h" },
  mph: { base: 0.44704, family: "velocidad", label: "mph" },
  ms: { base: 1, family: "velocidad", label: "m/s" },
  nudos: { base: 0.514444, family: "velocidad", label: "kn" },
};

function normalizeUnit(raw: string): string | null {
  const key = stripAccents(raw.toLowerCase()).replace(/[^a-z]/g, "");
  if (key in UNITS) return key;
  if (key === "millas" || key === "milla") return "mi";
  if (key === "celsius" || key === "centigrados" || key === "grados") return "c";
  if (key === "fahrenheit") return "f";
  if (key === "kelvin") return "k";
  return null;
}

function convertTemperature(value: number, from: string, to: string): number {
  const toCelsius = from === "c" ? value : from === "f" ? ((value - 32) * 5) / 9 : value - 273.15;
  return to === "c" ? toCelsius : to === "f" ? (toCelsius * 9) / 5 + 32 : toCelsius + 273.15;
}

/* -------------------------------------------------------------- handlers */

const identidad: SkillHandler = (ctx) => {
  const active = ctx.enabledSkills.size;
  return {
    reply:
      `Soy ${ctx.settings.persona === "jarvis" ? "Jarvis" : "tu asistente"}, un asistente personal con ${active} habilidades activas, ` +
      `memoria persistente y control por voz. Puedo calcular, consultar el clima real, buscar en la enciclopedia, ` +
      `traducir, crear recordatorios y notas, generar contraseñas y diagnosticar mi propio sistema. ` +
      `Configúrame en Ajustes: personalidad, voz, idioma, palabra de activación y nivel de detalle.`,
    suggestions: ["¿Qué puedes hacer?", "Diagnóstico del sistema", "¿Qué tiempo hace en Madrid?"],
    data: { card: { title: "Capacidades", lines: [`Habilidades activas: ${active}`, `Memorias: ${ctx.memories.length}`, `Comandos propios: ${ctx.commands.length}`] } },
  };
};

const apertura: SkillHandler = (ctx) => ({
  reply: greetingFor(ctx.now.getHours(), ctx.settings),
  suggestions: ["¿Qué hora es?", "¿Qué puedes hacer?", "Recuérdame beber agua en 20 minutos"],
});

const hora: SkillHandler = (ctx) => {
  const time = new Intl.DateTimeFormat(ctx.settings.language, {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).format(ctx.now);
  const date = new Intl.DateTimeFormat(ctx.settings.language, {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(ctx.now);
  return {
    reply: `Son las ${time} del ${date}. Zona horaria ${Intl.DateTimeFormat().resolvedOptions().timeZone}.`,
    data: { card: { title: "Reloj del sistema", lines: [time, date] } },
  };
};

const temporizador: SkillHandler = async (ctx, raw) => {
  const duration = parseDuration(raw);
  if (!duration) {
    return {
      reply: "Dime la duración, por ejemplo: «pon un temporizador de 5 minutos» o «avísame en 30 segundos».",
      suggestions: ["Temporizador de 5 minutos", "Temporizador de 1 hora"],
    };
  }
  const endAt = new Date(ctx.now.getTime() + duration.seconds * 1000);
  const endLabel = new Intl.DateTimeFormat(ctx.settings.language, { hour: "2-digit", minute: "2-digit", second: "2-digit" }).format(endAt);
  try {
    await db.insert(memories).values({
      kind: "reminder",
      content: `Temporizador de ${duration.label}`,
      tags: ["temporizador"],
      dueAt: endAt,
    });
  } catch {
    // la cuenta atrás sigue funcionando en el cliente aunque falle el guardado
  }
  return {
    reply: `Temporizador de ${duration.label} iniciado. Termina a las ${endLabel}.`,
    data: {
      timer: { endAt: endAt.toISOString(), label: duration.label, totalSeconds: duration.seconds },
      card: { title: "Temporizador", lines: [`Duración: ${duration.label}`, `Fin: ${endLabel}`] },
    },
    suggestions: ["Cancela el temporizador", "¿Qué hora es?"],
  };
};

const matematicas: SkillHandler = (_ctx, raw) => {
  const cleaned = cleanQuery(
    raw,
    /^(oye\s+)?(jarvis,?\s*)?(cu[aá]nto es|cu[aá]nto son|calcula|calcular|resultado de|cu[aá]l es el resultado de|dime)\s*/i,
  );
  const result = evaluateExpression(cleaned || raw);
  if (!result.ok) {
    return {
      reply: `No pude calcular eso: ${result.error}. Prueba con algo como «12 * 8 + 3» o «15% de 240».`,
      suggestions: ["15% de 240", "raíz cuadrada de 144", "2^16"],
    };
  }
  const shown = (cleaned || raw).replace(/[¿?¡!]/g, "").trim();
  return {
    reply: `${shown} = ${formatNumber(result.value)}`,
    data: { card: { title: "Resultado", lines: [shown, `= ${formatNumber(result.value)}`] } },
  };
};

const clima: SkillHandler = async (ctx, raw) => {
  const withoutTime = raw.replace(/\b(hoy|mañana|manana|ahora|ahora mismo|por favor)\b/gi, " ");
  const match = withoutTime.match(/\b(?:en|de|para)\s+([a-záéíóúñü\s]{2,40})$/i) ?? withoutTime.match(/\b([A-ZÁÉÍÓÚÑ][\wáéíóúñü\s]{2,30})$/);
  const city = cleanQuery(match?.[1] ?? "Madrid", /^(el tiempo|clima|temperatura|pron[oó]stico|tiempo)$/i);
  try {
    const weather = await getWeather(city || "Madrid", ctx.settings.units === "imperial" ? "imperial" : "metric");
    return {
      reply:
        `En ${weather.city}${weather.country ? `, ${weather.country}` : ""} hay ${weather.description} ${weather.icon}. ` +
        `${weather.temperature}${weather.unit}, sensación de ${weather.apparent}${weather.unit}, humedad ${weather.humidity}% ` +
        `y viento de ${weather.wind} km/h. Máxima ${weather.max}${weather.unit}, mínima ${weather.min}${weather.unit}.`,
      data: {
        source: "open-meteo",
        card: {
          title: `${weather.icon} ${weather.city}`,
          lines: [
            `${weather.temperature}${weather.unit} · ${weather.description}`,
            `Sensación ${weather.apparent}${weather.unit} · Humedad ${weather.humidity}%`,
            `Máx ${weather.max}${weather.unit} / Mín ${weather.min}${weather.unit} · Viento ${weather.wind} km/h`,
          ],
        },
      },
      source: "open-meteo",
      suggestions: ["¿Qué tiempo hace en Tokio?", "¿Qué hora es?"],
    };
  } catch {
    return {
      reply: `No pude consultar el clima de ${city}. Puede que no haya conexión o que la ciudad no exista. Prueba con otra ciudad.`,
      suggestions: ["Clima en Madrid", "Clima en Buenos Aires"],
      source: "offline",
    };
  }
};

const conocimiento: SkillHandler = async (_ctx, raw) => {
  const query = cleanQuery(
    raw,
    /^(oye\s+)?(jarvis,?\s*)?(qui[eé]n (?:fue|es)|qu[eé] es|qu[eé] significa|expl[ií]came|explica|definici[oó]n de|cu[aá]ndo naci[oó]|biograf[ií]a de|dime)\s*/i,
  );
  if (!query) {
    return { reply: "¿Sobre qué tema quieres que consulte la enciclopedia?" };
  }
  try {
    const wiki = await getWikiSummary(query);
    const extract = wiki.extract.length > 420 ? `${wiki.extract.slice(0, 417)}…` : wiki.extract;
    return {
      reply: `${wiki.title}: ${extract}`,
      data: {
        source: "wikipedia",
        card: { title: `❖ ${wiki.title}`, lines: [extract, wiki.url] },
      },
      source: "wikipedia",
      suggestions: ["Búsqueda web: " + query, "¿Qué puedes hacer?"],
    };
  } catch {
    return {
      reply: `No encontré "${query}" en la enciclopedia. Puedo buscarlo en la web si quieres.`,
      suggestions: [`Busca ${query}`],
      source: "offline",
    };
  }
};

const conversion: SkillHandler = (_ctx, raw) => {
  const match = raw.match(/(\d+(?:[.,]\d+)?)\s*([a-záéíóúñ°]+)\s*(?:a|en|to)\s*([a-záéíóúñ°]+)/i);
  if (!match) {
    return {
      reply: "Dime qué convertir, por ejemplo: «convierte 100 km a millas» o «20 celsius a fahrenheit».",
      suggestions: ["Convierte 100 km a millas", "20 celsius a fahrenheit", "5 gb a mb"],
    };
  }
  const value = Number(match[1].replace(",", "."));
  const fromRaw = normalizeUnit(match[2]);
  const toRaw = normalizeUnit(match[3]);
  if (!fromRaw || !toRaw) {
    return { reply: "No reconozco esas unidades. Prueba con km, millas, kg, libras, celsius, fahrenheit, gb o mb." };
  }
  if (["c", "f", "k"].includes(fromRaw) && ["c", "f", "k"].includes(toRaw)) {
    const converted = convertTemperature(value, fromRaw, toRaw);
    return {
      reply: `${formatNumber(value)}° ${fromRaw.toUpperCase()} son ${formatNumber(converted)}° ${toRaw.toUpperCase()}.`,
      data: { card: { title: "Conversión", lines: [`${formatNumber(value)}°${fromRaw.toUpperCase()} = ${formatNumber(converted)}°${toRaw.toUpperCase()}`] } },
    };
  }
  const from = UNITS[fromRaw];
  const to = UNITS[toRaw];
  if (!from || !to || from.family !== to.family) {
    return { reply: `No puedo convertir ${match[2]} a ${match[3]}: son magnitudes distintas.` };
  }
  const converted = (value * from.base) / to.base;
  return {
    reply: `${formatNumber(value)} ${from.label} son ${formatNumber(converted)} ${to.label}.`,
    data: { card: { title: "Conversión", lines: [`${formatNumber(value)} ${from.label} = ${formatNumber(converted)} ${to.label}`] } },
  };
};

const memoria: SkillHandler = async (ctx, raw) => {
  const wantsList = /(qu[eé] (?:sabes|recuerdas)|mi memoria|mis datos|qu[eé] tengo guardado|lista de memorias)/i.test(raw);
  if (wantsList) {
    if (ctx.memories.length === 0) {
      return { reply: "Todavía no tengo nada guardado. Dime «recuerda que mi cumpleaños es el 5 de mayo» y lo apunto." };
    }
    const lines = ctx.memories.slice(0, 8).map((memory) => `• ${memory.content}`);
    return {
      reply: `Esto es lo que recuerdo de ti:\n${lines.join("\n")}`,
      data: { card: { title: "Memoria a largo plazo", lines } },
    };
  }

  const content = cleanQuery(raw, /^(oye\s+)?(jarvis,?\s*)?(recuerda que|recuerda|apunta en tu memoria|no olvides que|guarda que|ten en cuenta que)\s*/i);
  if (!content) return { reply: "¿Qué quieres que recuerde?" };
  const isPreference = /(me gusta|prefiero|mi favorito|mi nombre es|me llamo|soy|trabajo en|vivo en)/i.test(content);
  try {
    await db.insert(memories).values({
      kind: isPreference ? "preference" : "fact",
      content,
      tags: ["memoria"],
    });
    return {
      reply: `Anotado: «${content}». Lo guardé en mi memoria a largo plazo.`,
      data: { card: { title: "Memoria guardada", lines: [content] } },
    };
  } catch {
    return { reply: "No pude guardar el recuerdo ahora mismo, pero lo tengo en pantalla." };
  }
};

const notas: SkillHandler = async (_ctx, raw) => {
  const content = cleanQuery(raw, /^(oye\s+)?(jarvis,?\s*)?(apunta|toma nota de|anota|nota:|gu[aá]rdame)\s*/i);
  if (!content) return { reply: "¿Qué quieres que apunte?" };
  try {
    await db.insert(memories).values({ kind: "note", content, tags: ["nota"] });
    return { reply: `Nota guardada: «${content}». La verás en la sección Memoria.`, data: { card: { title: "Nota", lines: [content] } } };
  } catch {
    return { reply: "No pude guardar la nota. Revisa la conexión con la base de datos." };
  }
};

const recordatorios: SkillHandler = async (ctx, raw) => {
  const wantsList = /(qu[eé] recordatorios|mis recordatorios|tengo pendiente|lista de recordatorios)/i.test(raw);
  if (wantsList) {
    const pending = ctx.memories.filter((memory) => memory.kind === "reminder");
    if (pending.length === 0) return { reply: "No tienes recordatorios pendientes." };
    const lines = pending.slice(0, 8).map((memory) => {
      const due = memory.dueAt ? new Intl.DateTimeFormat(ctx.settings.language, { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(memory.dueAt)) : "sin fecha";
      return `• ${memory.content} — ${due}`;
    });
    return { reply: `Tus recordatorios:\n${lines.join("\n")}`, data: { card: { title: "Recordatorios", lines } } };
  }

  const content = cleanQuery(
    raw,
    /^(oye\s+)?(jarvis,?\s*)?(recu[eé]rdame|recu[eé]rdame que|av[ií]same|recu[eé]rdalo|crea un recordatorio de)\s*/i,
  );
  const duration = parseDuration(raw);
  const dueAt = duration ? new Date(ctx.now.getTime() + duration.seconds * 1000) : null;
  const label =
    content
      .replace(/\s+(?:en|dentro de)\s+\d+(?:[.,]\d+)?\s*(?:segundos?|minutos?|horas?|d[ií]as?)\s*$/i, "")
      .replace(/^(?:que|de)\s+/i, "")
      .trim() || "Recordatorio";
  try {
    await db.insert(memories).values({ kind: "reminder", content: label, tags: ["recordatorio"], dueAt });
    const when = dueAt
      ? ` el ${new Intl.DateTimeFormat(ctx.settings.language, { day: "2-digit", month: "long", hour: "2-digit", minute: "2-digit" }).format(dueAt)}`
      : " sin fecha concreta";
    return {
      reply: `Recordatorio creado: «${label}»${when}.`,
      data: { card: { title: "Recordatorio", lines: [label, dueAt ? new Date(dueAt).toLocaleString(ctx.settings.language) : "Sin fecha"] } },
    };
  } catch {
    return { reply: "No pude crear el recordatorio. Inténtalo de nuevo." };
  }
};

const azar: SkillHandler = (_ctx, raw) => {
  const random = Math.random();
  if (/dado/i.test(raw)) {
    const sides = Number(raw.match(/(\d+)\s*caras/)?.[1] ?? 6);
    const value = Math.floor(random * sides) + 1;
    return { reply: `🎲 ${value} en un dado de ${sides} caras.`, data: { card: { title: "Dado", lines: [`Resultado: ${value}`] } } };
  }
  if (/moneda|cara o cruz/i.test(raw)) {
    return { reply: random < 0.5 ? "🪙 Cara." : "🪙 Cruz.", data: { card: { title: "Moneda", lines: [random < 0.5 ? "Cara" : "Cruz"] } } };
  }
  const range = raw.match(/(\d+)\s*(?:y|a|-)\s*(\d+)/);
  if (range) {
    const min = Number(range[1]);
    const max = Number(range[2]);
    const value = Math.floor(Math.random() * (max - min + 1)) + min;
    return { reply: `Número aleatorio entre ${min} y ${max}: ${value}.`, data: { card: { title: "Aleatorio", lines: [`${min} – ${max} → ${value}`] } } };
  }
  const value = Math.floor(random * 100) + 1;
  return { reply: `Número aleatorio del 1 al 100: ${value}.`, data: { card: { title: "Aleatorio", lines: [`1 – 100 → ${value}`] } } };
};

const contrasena: SkillHandler = (_ctx, raw) => {
  const length = Number(raw.match(/(\d{1,2})\s*(?:caracteres|chars)?/)?.[1] ?? 20);
  const size = Math.min(Math.max(length || 20, 8), 64);
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%&*+-=";
  const bytes = new Uint32Array(size);
  crypto.getRandomValues(bytes);
  const password = Array.from(bytes, (byte) => alphabet[byte % alphabet.length]).join("");
  return {
    reply: `Contraseña de ${size} caracteres generada con entropía criptográfica:\n${password}`,
    data: { card: { title: "Contraseña segura", lines: [password, `${size} caracteres · ${Math.round(size * Math.log2(alphabet.length))} bits`], secret: password } },
  };
};

const JOKES = [
  "¿Por qué los programadores confunden Halloween con Navidad? Porque OCT 31 = DEC 25.",
  "Un byte entra en un bar y pide una cerveza. El camarero le dice: «lo siento, no servimos a menores de 8 bits».",
  "¿Cómo se llama el campeón de natación japonés? Tokyofredo.",
  "Hay dos tipos de personas: las que entienden la recursividad y las que entienden la recursividad.",
  "¿Qué hace una abeja en el gimnasio? Zum-ba.",
  "Mi vecino es tan lento que su módem todavía está marcando.",
];

const QUOTES = [
  "«La mejor manera de predecir el futuro es inventarlo.» — Alan Kay",
  "«La simplicidad es la máxima sofisticación.» — Leonardo da Vinci",
  "«No es que sea muy inteligente, es que me quedo con los problemas más tiempo.» — Albert Einstein",
  "«Primero resuelve el problema, después escribe el código.» — John Johnson",
  "«La disciplina es elegir entre lo que quieres ahora y lo que más quieres.» — Abraham Lincoln",
];

const CURIOSITIES = [
  "El primer «bug» informático documentado fue una polilla real encontrada en el Harvard Mark II en 1947.",
  "El corazón humano late unas 100.000 veces al día; en una vida media, más de 2.500 millones de veces.",
  "Un día en Venus dura más que su año: 243 días terrestres frente a 225.",
  "El Wi-Fi no significa «Wireless Fidelity»: es un nombre comercial inventado por una agencia de branding.",
];

const broma: SkillHandler = (_ctx, raw) => {
  const seed = Math.floor(Math.random() * 1000);
  if (/motiv|frase|inspir/i.test(raw)) {
    return { reply: pick(QUOTES, seed), data: { card: { title: "Frase", lines: [pick(QUOTES, seed)] } } };
  }
  if (/curios|dato/i.test(raw)) {
    return { reply: `Dato curioso: ${pick(CURIOSITIES, seed)}` };
  }
  return { reply: pick(JOKES, seed), data: { card: { title: "Humor", lines: [pick(JOKES, seed)] } } };
};

const LANG_CODES: { pattern: RegExp; code: string; label: string }[] = [
  { pattern: /\bingl[eé]s|english\b/i, code: "en", label: "inglés" },
  { pattern: /\bfranc[eé]s|fran[cç]ais\b/i, code: "fr", label: "francés" },
  { pattern: /\balem[aá]n|deutsch\b/i, code: "de", label: "alemán" },
  { pattern: /\bitaliano|italiano\b/i, code: "it", label: "italiano" },
  { pattern: /\bportugu[eé]s\b/i, code: "pt", label: "portugués" },
  { pattern: /\b[jj]apon[eé]s\b/i, code: "ja", label: "japonés" },
];

const traduccion: SkillHandler = async (ctx, raw) => {
  const target = LANG_CODES.find((lang) => lang.pattern.test(raw));
  if (!target) {
    return { reply: "¿A qué idioma traduzco? Puedo con inglés, francés, alemán, italiano, portugués o japonés." };
  }
  const text = cleanQuery(
    raw,
    /^(oye\s+)?(jarvis,?\s*)?(traduce|traducir|c[oó]mo se dice|qu[eé] significa)\s*/i,
  ).replace(/\b(al|en|para)\s+(ingl[eé]s|franc[eé]s|alem[aá]n|italiano|portugu[eé]s|japon[eé]s)\b/gi, "").trim();
  if (!text) return { reply: "Dime qué frase quieres traducir." };
  try {
    const result = await translateText(text, ctx.settings.language.slice(0, 2), target.code);
    return {
      reply: `En ${target.label}: «${result.translated}»`,
      data: { source: "mymemory", card: { title: `Traducción → ${target.label}`, lines: [text, result.translated] } },
      source: "mymemory",
    };
  } catch {
    return { reply: `No pude traducir ahora mismo. Servicio externo no disponible; inténtalo en unos segundos.` };
  }
};

const busqueda: SkillHandler = async (_ctx, raw) => {
  const query = cleanQuery(raw, /^(oye\s+)?(jarvis,?\s*)?(busca|buscar|googlea|investiga|dime sobre)\s*/i);
  if (!query) return { reply: "¿Qué quieres que busque?" };
  const result = await getWebSearch(query);
  if (result.abstract) {
    return {
      reply: `${result.source ? `${result.source}: ` : ""}${result.abstract}`,
      data: { source: "duckduckgo", card: { title: `⌕ ${query}`, lines: [result.abstract, result.url] } },
      source: "duckduckgo",
    };
  }
  return {
    reply: `No obtuve una respuesta instantánea para «${query}», pero aquí tienes la búsqueda completa: ${result.url}`,
    data: { card: { title: `⌕ ${query}`, lines: [result.url] } },
    source: "duckduckgo",
  };
};

const sistema: SkillHandler = async (ctx) => {
  const started = Date.now();
  let memoryCount = ctx.memories.length;
  let dbOk = true;
  try {
    const rows = await db.select({ id: memories.id }).from(memories).limit(500);
    memoryCount = rows.length;
  } catch {
    dbOk = false;
  }
  const latency = Date.now() - started;
  const uptimeMinutes = Math.floor(process.uptime() / 60);
  return {
    reply:
      `Diagnóstico completo. Base de datos ${dbOk ? "operativa" : "sin conexión"} (${latency} ms). ` +
      `${ctx.enabledSkills.size} habilidades activas de ${ctx.totalSkills}, ${memoryCount} memorias almacenadas, ` +
      `${ctx.commands.length} comandos personalizados. Proceso en marcha desde hace ${uptimeMinutes} minutos. ` +
      `Idioma ${ctx.settings.language}, personalidad ${ctx.settings.persona}, voz ${ctx.settings.autoSpeak ? "activa" : "silenciada"}.`,
    data: {
      card: {
        title: "⚙ Diagnóstico",
        lines: [
          `DB: ${dbOk ? "OK" : "ERROR"} · ${latency} ms`,
          `Skills: ${ctx.enabledSkills.size} · Memorias: ${memoryCount}`,
          `Idioma: ${ctx.settings.language} · Persona: ${ctx.settings.persona}`,
          `Uptime proceso: ${uptimeMinutes} min`,
        ],
      },
    },
    source: "local",
  };
};

const modo: SkillHandler = (_ctx, raw) => {
  const lower = raw.toLowerCase();
  const personaMatch = lower.match(/modo\s+(jarvis|iron\s*man|siri|hacker|mentor)/);
  if (personaMatch) {
    const key = personaMatch[1].replace(/\s+/g, "");
    const patch: Partial<AssistantSettings> = { persona: key };
    return {
      reply: `Modo ${key} activado. Ajusto tono y vocabulario.`,
      patch,
      data: { card: { title: "Personalidad", lines: [`Nueva persona: ${key}`] } },
    };
  }
  if (/(m[aá]s breve|s[eé] breve|resumen corto|corto)/.test(lower)) {
    return { reply: "Nivel de detalle reducido a breve.", patch: { verbosity: "breve" } };
  }
  if (/(m[aá]s detallado|detallado|explica m[aá]s)/.test(lower)) {
    return { reply: "Nivel de detalle ampliado: te daré datos y pasos extra.", patch: { verbosity: "detallado" } };
  }
  const accentMatch = lower.match(/acento\s+(cian|cyan|dorado|oro|gold|esmeralda|verde|violeta|morado|rosa)/);
  if (accentMatch) {
    const map: Record<string, string> = {
      cian: "cyan",
      cyan: "cyan",
      dorado: "gold",
      oro: "gold",
      gold: "gold",
      esmeralda: "emerald",
      verde: "emerald",
      violeta: "violet",
      morado: "violet",
      rosa: "rose",
    };
    const accent = map[accentMatch[1]];
    return { reply: `Acento visual cambiado a ${accent}.`, patch: { accent } };
  }
  if (/(silencia|no hables|modo mudo)/.test(lower)) {
    return { reply: "Voz silenciada. Seguiré respondiendo en pantalla.", patch: { autoSpeak: false } };
  }
  if (/(habla|activa la voz|voz activada)/.test(lower)) {
    return { reply: "Voz activada.", patch: { autoSpeak: true } };
  }
  return {
    reply: "Puedo cambiar la personalidad (modo jarvis, iron man, siri, hacker, mentor), el nivel de detalle, el acento visual o silenciar la voz.",
    suggestions: ["Activa el modo iron man", "Sé más breve", "Cambia el acento a dorado"],
  };
};

const gracias: SkillHandler = (ctx) => ({
  reply: pick(
    [
      `Un placer, ${ctx.settings.userName}.`,
      "Siempre a tu servicio.",
      "Para eso estoy.",
      "Cuando quieras.",
    ],
    ctx.now.getSeconds(),
  ),
});

export const SKILL_HANDLERS: SkillDef[] = [
  { key: "identidad", patterns: [/qui[eé]n eres/i, /c[oó]mo te llamas/i, /qu[eé] puedes hacer/i, /qu[eé] sabes hacer/i, /\bayuda\b/i, /capacidades/i, /funciones/i], handler: identidad },
  { key: "apertura", patterns: [/^(hola|buenas|buenos d[ií]as|buenas tardes|buenas noches|hey|qu[eé] tal|saludos|qu[eé] onda)\b/i, /^gracias\b/i, /^muchas gracias/i], handler: apertura },
  { key: "hora", patterns: [/qu[eé] hora/i, /qu[eé] d[ií]a es/i, /qu[eé] fecha/i, /d[ií]a de la semana/i, /\bhoy es\b/i, /dime la hora/i, /hora actual/i], handler: hora },
  { key: "temporizador", patterns: [/temporizador/i, /cron[oó]metro/i, /av[ií]same en/i, /recu[eé]rdame en/i, /cuenta (?:atr[aá]s|regresiva)/i], handler: temporizador },
  { key: "matematicas", patterns: [/cu[aá]nto es/i, /cu[aá]nto son/i, /\bcalcula\b/i, /\bcalcula\b/i, /ra[ií]z cuadrada/i, /\d+\s*%\s*de\b/i, /\d+\s*[+\-*/^x×÷]\s*\d+/i], handler: matematicas },
  { key: "clima", patterns: [/tiempo hace/i, /\bclima\b/i, /temperatura (?:en|de|actual)/i, /\bllueve\b/i, /pron[oó]stico/i, /tiempo en/i], handler: clima },
  { key: "conocimiento", patterns: [/qui[eé]n (?:fue|es)\b/i, /qu[eé] es\b/i, /qu[eé] significa/i, /expl[ií]came/i, /\bexplica\b/i, /definici[oó]n de/i, /cu[aá]ndo naci[oó]/i, /biograf[ií]a de/i], handler: conocimiento },
  { key: "conversion", patterns: [/convierte/i, /convertir/i, /cu[aá]ntos? (?:son|hay) \d/i, /\b\d+\s*(?:km|mi|kg|lb|gb|mb|c|f)\b.*\b(?:a|en)\b/i], handler: conversion },
  { key: "memoria", patterns: [/recuerda que/i, /recuerda\b/i, /no olvides/i, /guarda que/i, /qu[eé] sabes de m[ií]/i, /qu[eé] recuerdas/i, /mi memoria/i, /mis datos/i], handler: memoria },
  { key: "notas", patterns: [/apunta\b/i, /toma nota/i, /\banota\b/i, /^nota:/i, /gu[aá]rdame/i], handler: notas },
  { key: "recordatorios", patterns: [/recordatorio/i, /recu[eé]rdame\b/i, /av[ií]same\b/i, /tengo pendiente/i], handler: recordatorios },
  { key: "azar", patterns: [/\bdado\b/i, /\bdados\b/i, /moneda/i, /cara o cruz/i, /n[uú]mero aleatorio/i, /\bsortea\b/i, /elige entre/i], handler: azar },
  { key: "contrasena", patterns: [/contrase[nñ]a/i, /\bpassword\b/i, /clave segura/i], handler: contrasena },
  { key: "broma", patterns: [/chiste/i, /broma/i, /frase motiv/i, /motivaci[oó]n/i, /dato curioso/i, /curiosidad/i], handler: broma },
  { key: "traducción", patterns: [/traduce/i, /traducir/i, /c[oó]mo se dice/i, /qu[eé] significa en/i], handler: traduccion },
  { key: "busqueda", patterns: [/\bbusca\b/i, /\bbuscar\b/i, /googlea/i, /investiga/i, /dime sobre/i], handler: busqueda },
  { key: "sistema", patterns: [/diagn[oó]stico/i, /estado del (?:sistema|asistente)/i, /estad[ií]sticas/i, /telemetr[ií]a/i, /rendimiento/i, /estado del sistema/i], handler: sistema },
  { key: "modo", patterns: [/modo\s+(jarvis|iron|siri|hacker|mentor)/i, /m[aá]s breve/i, /s[eé] breve/i, /m[aá]s detallado/i, /acento\s+(cian|dorado|oro|esmeralda|violeta|rosa)/i, /silencia/i, /activa la voz/i], handler: modo },
  { key: "cortesia", patterns: [/^gracias\b/i, /^muchas gracias/i, /^te lo agradezco/i, /^perfecto, gracias/i], handler: gracias },
];

/** Devuelve la habilidad que mejor encaja con el texto, o null. */
export function matchSkill(text: string, enabledSkills: Set<string>): { def: SkillDef; score: number } | null {
  let best: { def: SkillDef; score: number } | null = null;
  for (const def of SKILL_HANDLERS) {
    if (!enabledSkills.has(def.key)) continue;
    let score = 0;
    for (const pattern of def.patterns) {
      if (pattern.test(text)) score += 10 + Math.min(pattern.source.length, 30);
    }
    if (score > 0 && (!best || score > best.score)) best = { def, score };
  }
  return best;
}
