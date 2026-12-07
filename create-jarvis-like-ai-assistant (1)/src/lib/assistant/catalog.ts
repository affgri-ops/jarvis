export type SkillCategory =
  | "tiempo"
  | "productividad"
  | "conocimiento"
  | "utilidades"
  | "sistema"
  | "entretenimiento";

export type SkillMeta = {
  key: string;
  name: string;
  description: string;
  category: SkillCategory;
  icon: string;
  examples: string[];
};

/**
 * Catálogo declarativo de habilidades. Los handlers viven en `skills.ts`
 * y se emparejan por `key`.
 */
export const SKILL_CATALOG: SkillMeta[] = [
  {
    key: "identidad",
    name: "Identidad y ayuda",
    description: "Se presenta, explica sus capacidades y responde quién es.",
    category: "sistema",
    icon: "◈",
    examples: ["¿quién eres?", "¿qué puedes hacer?", "ayuda"],
  },
  {
    key: "hora",
    name: "Hora y fecha",
    description: "Hora actual, fecha, día de la semana y zona horaria.",
    category: "tiempo",
    icon: "◷",
    examples: ["¿qué hora es?", "¿qué día es hoy?", "dime la fecha"],
  },
  {
    key: "temporizador",
    name: "Temporizador",
    description: "Crea cuentas atrás y calcula la hora de finalización.",
    category: "productividad",
    icon: "⏱",
    examples: ["pon un temporizador de 5 minutos", "recuérdame en 30 segundos"],
  },
  {
    key: "matematicas",
    name: "Cálculo y matemáticas",
    description: "Parser aritmético seguro con porcentajes, potencias y funciones.",
    category: "utilidades",
    icon: "∑",
    examples: ["¿cuánto es 12 * 8 + 3?", "15% de 240", "raíz cuadrada de 144"],
  },
  {
    key: "clima",
    name: "Clima en vivo",
    description: "Temperatura, sensación térmica y pronóstico vía Open-Meteo.",
    category: "conocimiento",
    icon: "☁",
    examples: ["¿qué tiempo hace en Madrid?", "clima en Buenos Aires mañana"],
  },
  {
    key: "conocimiento",
    name: "Enciclopedia",
    description: "Resúmenes enciclopédicos desde Wikipedia en español.",
    category: "conocimiento",
    icon: "❖",
    examples: ["¿quién fue Alan Turing?", "qué es la fotosíntesis"],
  },
  {
    key: "conversion",
    name: "Conversión de unidades",
    description: "Longitud, masa, temperatura, velocidad, datos y tiempo.",
    category: "utilidades",
    icon: "⇄",
    examples: ["convierte 100 km a millas", "20 celsius a fahrenheit", "5 gb a mb"],
  },
  {
    key: "memoria",
    name: "Memoria a largo plazo",
    description: "Recuerda hechos y preferencias, y los recupera cuando los pides.",
    category: "productividad",
    icon: "❉",
    examples: ["recuerda que mi cumpleaños es el 5 de mayo", "¿qué sabes de mí?"],
  },
  {
    key: "notas",
    name: "Notas rápidas",
    description: "Guarda notas y listas en la base de datos.",
    category: "productividad",
    icon: "✎",
    examples: ["apunta: comprar leche", "toma nota de la reunión del lunes"],
  },
  {
    key: "recordatorios",
    name: "Recordatorios",
    description: "Crea recordatorios con fecha y hora, y lista los pendientes.",
    category: "productividad",
    icon: "⚑",
    examples: ["recuérdame llamar a mamá en 10 minutos", "¿qué recordatorios tengo?"],
  },
  {
    key: "azar",
    name: "Azar y dados",
    description: "Dados, monedas, números aleatorios y sorteos.",
    category: "entretenimiento",
    icon: "⚄",
    examples: ["tira un dado", "lanza una moneda", "número aleatorio entre 1 y 100"],
  },
  {
    key: "contrasena",
    name: "Generador de contraseñas",
    description: "Contraseñas seguras con longitud configurable.",
    category: "utilidades",
    icon: "⚿",
    examples: ["genera una contraseña de 20 caracteres", "contraseña segura"],
  },
  {
    key: "broma",
    name: "Humor",
    description: "Bromas, frases motivacionales y datos curiosos.",
    category: "entretenimiento",
    icon: "☺",
    examples: ["cuéntame un chiste", "dame una frase motivadora"],
  },
  {
    key: "traducción",
    name: "Traducción",
    description: "Traduce frases cortas entre idiomas vía MyMemory.",
    category: "conocimiento",
    icon: "文",
    examples: ["traduce buenos días al inglés", "cómo se dice gracias en francés"],
  },
  {
    key: "busqueda",
    name: "Búsqueda web",
    description: "Respuestas instantáneas y enlaces de búsqueda.",
    category: "conocimiento",
    icon: "⌕",
    examples: ["busca inteligencia artificial", "busca noticias de espacio"],
  },
  {
    key: "sistema",
    name: "Diagnóstico del sistema",
    description: "Telemetría del asistente, base de datos y habilidades activas.",
    category: "sistema",
    icon: "⚙",
    examples: ["diagnóstico del sistema", "estado del asistente", "estadísticas"],
  },
  {
    key: "modo",
    name: "Modos y personalidad",
    description: "Cambia el tono, el acento visual o el nivel de detalle.",
    category: "sistema",
    icon: "◐",
    examples: ["activa el modo iron man", "sé más breve", "cambia el acento a dorado"],
  },
  {
    key: "apertura",
    name: "Apertura de sesión",
    description: "Saludos contextuales según la hora del día.",
    category: "sistema",
    icon: "✦",
    examples: ["buenos días", "hola jarvis", "buenas noches"],
  },
  {
    key: "cortesia",
    name: "Cortesía",
    description: "Respuestas sociales breves y agradecimientos.",
    category: "entretenimiento",
    icon: "♡",
    examples: ["gracias", "muchas gracias"],
  },
];

export const SKILL_CATEGORIES: SkillCategory[] = [
  "sistema",
  "productividad",
  "conocimiento",
  "utilidades",
  "tiempo",
  "entretenimiento",
];

export function getSkillMeta(key: string): SkillMeta | undefined {
  return SKILL_CATALOG.find((skill) => skill.key === key);
}
