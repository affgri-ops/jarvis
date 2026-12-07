/**
 * Evaluador aritmético propio (sin `eval`) con soporte de funciones,
 * constantes y lenguaje natural en español.
 */

type Token =
  | { type: "number"; value: number }
  | { type: "op"; value: string }
  | { type: "ident"; value: string }
  | { type: "paren"; value: "(" | ")" };

const FUNCTIONS: Record<string, (n: number) => number> = {
  sqrt: Math.sqrt,
  raiz: Math.sqrt,
  abs: Math.abs,
  round: Math.round,
  floor: Math.floor,
  ceil: Math.ceil,
  sin: Math.sin,
  cos: Math.cos,
  tan: Math.tan,
  log: Math.log10,
  log10: Math.log10,
  ln: Math.log,
  exp: Math.exp,
};

const CONSTANTS: Record<string, number> = {
  pi: Math.PI,
  e: Math.E,
};

export type MathResult =
  | { ok: true; value: number; expression: string }
  | { ok: false; error: string };

function normalize(raw: string): string {
  let text = ` ${raw.toLowerCase()} `;
  text = text
    .replace(/[¿?¡!]/g, " ")
    .replace(
      /\b(cu[aá]nto|cu[aá]nta|cu[aá]ntos|cu[aá]ntas|es|son|resultado|calcula|calcular|c[aá]lculo|dime|oye|jarvis|hola|buenos|buenas|d[ií]as|tardes|noches|porfavor|por\s+favor|cu[aá]l|cu[aá]les|vale|equals?|igual)\b/g,
      " ",
    )
    .replace(/,/g, ".")
    .replace(/[×✕]/g, "*")
    .replace(/[÷]/g, "/")
    .replace(/−/g, "-")
    .replace(/\bpor\b/g, "*")
    .replace(/\bentre\b/g, "*")
    .replace(/\bmas\b/g, "+")
    .replace(/\bmenos\b/g, "-")
    .replace(/\bdividido(?:\s+entre|\s+por)?\b/g, "/")
    .replace(/\belevado\s+a\s+la\s+/g, "^")
    .replace(/\belevado\s+a\b/g, "^")
    .replace(/\bal\s+cuadrado\b/g, "^2")
    .replace(/\bal\s+cubo\b/g, "^3")
    .replace(/\bra[ií]z\s+cuadrada\s+de\b/g, "sqrt")
    .replace(/\bra[ií]z\s+de\b/g, "sqrt")
    .replace(/\bpor\s+ciento\s+de\b/g, "% de")
    .replace(/\bporcentaje\s+de\b/g, "% de")
    .replace(/(\d)\s*x\s*(\d)/g, "$1*$2")
    .replace(/(\d)\s*\(/g, "$1*(")
    .replace(/\s+/g, " ")
    .trim();
  return text;
}

/** Convierte "15% de 240" en "15/100*240". */
function expandPercentages(text: string): string {
  return text.replace(/(\d+(?:\.\d+)?)\s*%\s*de\s*/g, "($1/100)*");
}

function tokenize(text: string): Token[] {
  const tokens: Token[] = [];
  let index = 0;
  while (index < text.length) {
    const char = text[index];
    if (char === " ") {
      index += 1;
      continue;
    }
    if (/[0-9.]/.test(char)) {
      let raw = "";
      while (index < text.length && /[0-9.]/.test(text[index])) {
        raw += text[index];
        index += 1;
      }
      const value = Number(raw);
      if (Number.isNaN(value)) throw new Error("Número inválido");
      tokens.push({ type: "number", value });
      continue;
    }
    if (/[a-z]/.test(char)) {
      let raw = "";
      while (index < text.length && /[a-z0-9]/.test(text[index])) {
        raw += text[index];
        index += 1;
      }
      tokens.push({ type: "ident", value: raw });
      continue;
    }
    if ("+-*/^%".includes(char)) {
      tokens.push({ type: "op", value: char });
      index += 1;
      continue;
    }
    if (char === "(" || char === ")") {
      tokens.push({ type: "paren", value: char });
      index += 1;
      continue;
    }
    throw new Error(`Carácter no soportado: ${char}`);
  }
  return tokens;
}

class Parser {
  private position = 0;

  constructor(private readonly tokens: Token[]) {}

  parse(): number {
    const value = this.expression();
    if (this.position < this.tokens.length) throw new Error("Expresión incompleta");
    return value;
  }

  private peek(): Token | undefined {
    return this.tokens[this.position];
  }

  private expression(): number {
    let value = this.term();
    for (;;) {
      const token = this.peek();
      if (token?.type === "op" && (token.value === "+" || token.value === "-")) {
        this.position += 1;
        const rhs = this.term();
        value = token.value === "+" ? value + rhs : value - rhs;
        continue;
      }
      return value;
    }
  }

  private term(): number {
    let value = this.unary();
    for (;;) {
      const token = this.peek();
      if (token?.type === "op" && ["*", "/", "%"].includes(token.value)) {
        this.position += 1;
        const rhs = this.unary();
        if (token.value === "*") value *= rhs;
        else if (token.value === "/") {
          if (rhs === 0) throw new Error("División entre cero");
          value /= rhs;
        } else value %= rhs;
        continue;
      }
      return value;
    }
  }

  private unary(): number {
    const token = this.peek();
    if (token?.type === "op" && (token.value === "-" || token.value === "+")) {
      this.position += 1;
      const value = this.unary();
      return token.value === "-" ? -value : value;
    }
    return this.power();
  }

  private power(): number {
    const base = this.primary();
    const token = this.peek();
    if (token?.type === "op" && token.value === "^") {
      this.position += 1;
      return Math.pow(base, this.unary());
    }
    return base;
  }

  private primary(): number {
    const token = this.peek();
    if (!token) throw new Error("Falta un valor");
    if (token.type === "number") {
      this.position += 1;
      return token.value;
    }
    if (token.type === "paren" && token.value === "(") {
      this.position += 1;
      const value = this.expression();
      const closing = this.peek();
      if (closing?.type !== "paren" || closing.value !== ")") throw new Error("Falta cerrar paréntesis");
      this.position += 1;
      return value;
    }
    if (token.type === "ident") {
      this.position += 1;
      const name = token.value;
      if (name in CONSTANTS) return CONSTANTS[name];
      const fn = FUNCTIONS[name];
      if (!fn) throw new Error(`No conozco la función "${name}"`);
      const next = this.peek();
      let arg: number;
      if (next?.type === "paren" && next.value === "(") {
        this.position += 1;
        arg = this.expression();
        const closing = this.peek();
        if (closing?.type !== "paren" || closing.value !== ")") throw new Error("Falta cerrar paréntesis");
        this.position += 1;
      } else {
        arg = this.unary();
      }
      return fn(arg);
    }
    throw new Error("Expresión no válida");
  }
}

export function evaluateExpression(raw: string): MathResult {
  const normalized = expandPercentages(normalize(raw));
  if (!normalized) return { ok: false, error: "No hay ninguna operación que calcular" };
  if (!/[0-9]/.test(normalized)) return { ok: false, error: "Necesito números para calcular" };
  try {
    const tokens = tokenize(normalized);
    if (tokens.length === 0) return { ok: false, error: "Expresión vacía" };
    const value = new Parser(tokens).parse();
    if (!Number.isFinite(value)) return { ok: false, error: "El resultado no es un número finito" };
    return { ok: true, value, expression: normalized };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "No pude interpretar la operación" };
  }
}

export function formatNumber(value: number): string {
  const rounded = Math.round(value * 1e6) / 1e6;
  return new Intl.NumberFormat("es-ES", { maximumFractionDigits: 6 }).format(rounded);
}
