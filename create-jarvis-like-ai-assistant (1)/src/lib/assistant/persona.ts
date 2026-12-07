import type { AssistantSettings } from "@/lib/settings";
import type { PersonaKey } from "@/lib/settings";

type PersonaStyle = {
  label: string;
  address: (name: string) => string;
  openers: string[];
  closers: string[];
  fallback: (name: string, query: string) => string;
  suggestions: string[];
  flavor: string;
};

export const PERSONA_STYLES: Record<PersonaKey, PersonaStyle> = {
  jarvis: {
    label: "Jarvis",
    address: (name) => `Señor ${name}`,
    openers: ["Por supuesto", "Enseguida", "Como desee", "A la orden"],
    closers: ["¿Necesita algo más?", "Quedo a su disposición.", "Todo listo."],
    fallback: (name, query) =>
      `No tengo "${query}" en mi base local, ${name}. Puedo buscarlo en la web, consultar la enciclopedia o guardar un recordatorio. ¿Cómo prefiere proceder?`,
    suggestions: ["¿Qué puedes hacer?", "Diagnóstico del sistema", "¿Qué tiempo hace en Madrid?", "Recuérdame algo"],
    flavor: "Sistemas en línea. Protocolo Jarvis activo.",
  },
  ironman: {
    label: "Iron Man",
    address: (name) => name,
    openers: ["Hecho", "Marchando", "Ya está", "Fácil"],
    closers: ["Y eso es todo, jefe.", "Si necesitas fuegos artificiales, avisa.", "Trabajo terminado."],
    fallback: (name, query) =>
      `No tengo "${query}" en mis circuitos, ${name}. Puedo buscarlo, calcularlo o programar un recordatorio: dime por dónde tiro.`,
    suggestions: ["Modo iron man", "¿Cuánto es 2^16?", "Tira un dado", "Cuéntame un chiste"],
    flavor: "Mark VII operativo. Sarcasmo calibrado.",
  },
  siri: {
    label: "Siri",
    address: (name) => name,
    openers: ["Vale", "Claro", "Perfecto", "Genial"],
    closers: ["¿Te ayudo con algo más?", "Aquí estoy si me necesitas.", "¡Listo!"],
    fallback: (name, query) =>
      `Mmm, no tengo "${query}" guardado, ${name}. Puedo buscarlo en internet, explicártelo desde la enciclopedia o crear una nota. ¿Qué prefieres?`,
    suggestions: ["Hola", "¿Qué hora es?", "Apunta: comprar café", "Traduce gracias al inglés"],
    flavor: "Asistente personal listo.",
  },
  hacker: {
    label: "Hacker",
    address: (name) => `root@${name.toLowerCase().replace(/\s+/g, "")}`,
    openers: ["OK", "Ejecutando", "Procesado", "Ack"],
    closers: ["fin de la ejecución", "0 errores", "listo para el siguiente comando"],
    fallback: (name, query) =>
      `404: "${query}" no está en el índice local, ${name}. Opciones: web search, wikipedia lookup o crear recordatorio.`,
    suggestions: ["Estado del asistente", "Genera una contraseña de 24", "¿Cuánto es 1024*1024?", "Busca quantum computing"],
    flavor: "shell: /jarvis --verbose",
  },
  mentor: {
    label: "Mentor",
    address: (name) => name,
    openers: ["Vamos allá", "Perfecto", "Buen punto", "Adelante"],
    closers: ["¿Cuál es tu siguiente paso?", "Dime cómo seguimos.", "Tú marcas el ritmo."],
    fallback: (name, query) =>
      `No tengo datos de "${query}", ${name}, pero podemos resolverlo: búscalo conmigo, anótalo como tarea o defínelo como recordatorio. ¿Qué te frena?`,
    suggestions: ["¿Qué puedes hacer?", "Recuérdame beber agua en 20 minutos", "Dame una frase motivadora", "Diagnóstico"],
    flavor: "Coach de productividad.",
  },
};

export function personaStyle(persona: string): PersonaStyle {
  return PERSONA_STYLES[(persona as PersonaKey) in PERSONA_STYLES ? (persona as PersonaKey) : "jarvis"];
}

function splitSentences(text: string): string[] {
  return text
    .replace(/\s+/g, " ")
    .split(/(?<=[.!?])\s+/)
    .map((sentence) => sentence.trim())
    .filter(Boolean);
}

/** Ajusta la longitud de la respuesta según el nivel de detalle configurado. */
export function applyVerbosity(text: string, verbosity: string): string {
  if (verbosity === "breve") {
    const first = splitSentences(text)[0] ?? text;
    return first.length > 160 ? `${first.slice(0, 157)}…` : first;
  }
  if (verbosity === "detallado") return text;
  const sentences = splitSentences(text);
  return sentences.slice(0, 3).join(" ");
}

/** Añade el toque de personalidad sin romper la información útil. */
export function applyPersona(text: string, settings: AssistantSettings, seed = 0): string {
  const style = personaStyle(settings.persona);
  const name = settings.userName || "Jefe";
  const opener = style.openers[Math.abs(seed) % style.openers.length];
  const closer = style.closers[Math.abs(seed + 1) % style.closers.length];
  const body = applyVerbosity(text, settings.verbosity);
  const withOpener = /^(hola|buenos|buenas|hey|qué|que)\b/i.test(body) ? body : `${opener}. ${body}`;
  return `${withOpener} ${closer}`.replace(/\s+/g, " ").trim();
}

/** Elimina emojis y marcas para que la síntesis de voz suene natural. */
export function stripForSpeech(text: string): string {
  return text
    .replace(/[*_`#>]/g, "")
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, "")
    .replace(/https?:\/\/\S+/g, " enlace en pantalla ")
    .replace(/\s+/g, " ")
    .trim();
}

export function greetingFor(hour: number, settings: AssistantSettings): string {
  const name = settings.userName || "Jefe";
  if (hour < 6) return `Buenas noches, ${name}. Sigo en línea toda la madrugada.`;
  if (hour < 12) return `Buenos días, ${name}. Sistemas al 100%.`;
  if (hour < 20) return `Buenas tardes, ${name}. ¿En qué trabajamos?`;
  return `Buenas noches, ${name}. Modo nocturno activado.`;
}
