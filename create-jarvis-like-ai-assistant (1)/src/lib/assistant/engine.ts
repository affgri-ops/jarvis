import { db } from "@/db";
import { messages, telemetry } from "@/db/schema";
import {
  getCustomCommands,
  getMemories,
  getMessages,
  getSettings,
  getSkills,
  updateSettings,
  type AssistantSettings,
} from "@/lib/settings";
import { matchSkill, type AssistantContext, type SkillOutcome } from "@/lib/assistant/skills";
import { applyPersona, personaStyle, stripForSpeech } from "@/lib/assistant/persona";

export type AssistantResponse = {
  reply: string;
  spoken: string;
  skillKey: string | null;
  skillName: string | null;
  confidence: number;
  latencyMs: number;
  source: string;
  data: Record<string, unknown> | null;
  suggestions: string[];
  settings: AssistantSettings;
  llmUsed: boolean;
};

function normalizeInput(raw: string, wakeWord: string): string {
  let text = raw.replace(/\s+/g, " ").trim();
  if (!text) return "";
  const wake = wakeWord.trim();
  if (wake) {
    const escaped = wake.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    text = text.replace(new RegExp(`^${escaped}\\s*[,;:]?\\s*`, "i"), "");
  }
  return text.trim();
}

function llmConfigured(): boolean {
  return Boolean(process.env.OPENAI_API_KEY || process.env.GROQ_API_KEY || process.env.ANTHROPIC_API_KEY);
}

function llmModel(): string {
  if (process.env.OPENAI_MODEL) return process.env.OPENAI_MODEL;
  if (process.env.GROQ_API_KEY) return process.env.GROQ_MODEL ?? "llama-3.3-70b-versatile";
  return process.env.OPENAI_MODEL ?? "gpt-4o-mini";
}

async function callLlm(
  input: string,
  settings: AssistantSettings,
  memoryLines: string[],
  history: { role: string; content: string }[],
): Promise<string | null> {
  const style = personaStyle(settings.persona);
  const system = [
    `Eres ${style.label}, un asistente personal de voz estilo Jarvis. Respondes SIEMPRE en ${settings.language}.`,
    `Te diriges al usuario como "${settings.userName}". Tono: ${style.flavor}`,
    `Nivel de detalle: ${settings.verbosity}. Máximo 4 frases. Sin markdown, sin emojis, texto plano para síntesis de voz.`,
    `Fecha y hora actual: ${new Date().toISOString()}.`,
    memoryLines.length ? `Memoria del usuario:\n${memoryLines.map((line) => `- ${line}`).join("\n")}` : "No hay memoria previa.",
    "Si no sabes algo, dilo y ofrece buscarlo o guardarlo como recordatorio.",
  ].join("\n");

  const endpoint = process.env.OPENAI_BASE_URL?.replace(/\/$/, "") ?? "https://api.openai.com/v1";
  const apiKey = process.env.OPENAI_API_KEY ?? process.env.GROQ_API_KEY ?? process.env.ANTHROPIC_API_KEY;

  try {
    const response = await fetch(`${endpoint}/chat/completions`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: llmModel(),
        temperature: 0.7,
        max_tokens: 320,
        messages: [
          { role: "system", content: system },
          ...history.slice(-6).map((message) => ({ role: message.role, content: message.content })),
          { role: "user", content: input },
        ],
      }),
      signal: AbortSignal.timeout(20000),
    });
    if (!response.ok) return null;
    const data = (await response.json()) as { choices?: { message?: { content?: string } }[] };
    return data.choices?.[0]?.message?.content?.trim() || null;
  } catch {
    return null;
  }
}

function buildFallback(text: string, settings: AssistantSettings, ctx: AssistantContext): SkillOutcome {
  const style = personaStyle(settings.persona);
  const name = settings.userName || "Jefe";
  const suggestionList = style.suggestions;
  return {
    reply: style.fallback(name, text),
    suggestions: suggestionList,
    source: "local",
    data: {
      card: {
        title: "Sin coincidencia local",
        lines: [
          `Consulta: ${text}`,
          `Skills activas: ${ctx.enabledSkills.size}`,
          "Puedo buscar en la web, calcular, guardar memoria o crear recordatorios.",
        ],
      },
    },
  };
}

export async function runAssistant(rawInput: string): Promise<AssistantResponse> {
  const started = Date.now();
  const settings = await getSettings();
  const [skillRows, commands, memoryRows, history] = await Promise.all([
    getSkills(),
    getCustomCommands(),
    getMemories(50),
    getMessages(12),
  ]);
  const enabledSkills = new Set(skillRows.filter((row) => row.enabled).map((row) => row.key));

  const text = normalizeInput(rawInput, settings.wakeWord);
  const ctx: AssistantContext = {
    settings,
    memories: memoryRows,
    enabledSkills,
    totalSkills: skillRows.length,
    commands,
    now: new Date(),
  };

  let outcome: SkillOutcome | null = null;
  let skillKey: string | null = null;
  let skillName: string | null = null;
  let confidence = 0.5;
  let source = "local";
  let llmUsed = false;

  if (!text) {
    outcome = {
      reply: "No te he escuchado. Pulsa el micrófono o escribe una orden.",
      suggestions: ["¿Qué puedes hacer?", "¿Qué hora es?"],
    };
  } else {
    const custom = commands.find(
      (command) => command.enabled && text.toLowerCase().includes(command.trigger.toLowerCase()),
    );
    if (custom) {
      skillKey = "comando_personalizado";
      skillName = `Comando: ${custom.trigger}`;
      confidence = 1;
      outcome = {
        reply: custom.response,
        data: { card: { title: "Comando personalizado", lines: [`Disparador: ${custom.trigger}`] } },
      };
    } else {
      const match = matchSkill(text, enabledSkills);
      if (match) {
        skillKey = match.def.key;
        skillName = match.def.key;
        confidence = Math.min(0.99, 0.72 + match.score / 200);
        try {
          outcome = await match.def.handler(ctx, text);
          source = outcome.source ?? "local";
        } catch {
          outcome = {
            reply: "La habilidad falló al ejecutarse. Revisa los registros del sistema.",
            source: "error",
          };
        }
      }
    }

    if (!outcome && settings.llmEnabled && llmConfigured()) {
      const memoryLines = memoryRows.slice(0, 12).map((memory) => memory.content);
      const llmReply = await callLlm(
        text,
        settings,
        memoryLines,
        history.map((message) => ({ role: message.role, content: message.content })),
      );
      if (llmReply) {
        outcome = { reply: llmReply, source: "llm" };
        skillKey = "llm";
        skillName = "Modelo de lenguaje";
        confidence = 0.8;
        source = "llm";
        llmUsed = true;
      }
    }

    if (!outcome) {
      outcome = buildFallback(text, settings, ctx);
    }
  }

  const finalOutcome = outcome ?? buildFallback(text, settings, ctx);

  // Aplicar cambios de configuración solicitados por voz ("modo iron man", "sé más breve"...).
  let effectiveSettings = settings;
  if (finalOutcome.patch) {
    effectiveSettings = await updateSettings(finalOutcome.patch);
  }

  const isList = finalOutcome.reply.includes("\n");
  const reply = isList || finalOutcome.reply.length > 320
    ? finalOutcome.reply
    : applyPersona(finalOutcome.reply, effectiveSettings, text.length + started % 7);

  const latencyMs = Date.now() - started;
  const spoken = stripForSpeech(reply);

  let assistantMessageId: number | null = null;
  try {
    await db.insert(messages).values({
      role: "user",
      content: text || "(entrada vacía)",
      skillKey,
      latencyMs,
    });
    const [inserted] = await db
      .insert(messages)
      .values({
        role: "assistant",
        content: reply,
        skillKey,
        confidence,
        latencyMs,
        meta: { data: finalOutcome.data ?? null, source },
      })
      .returning({ id: messages.id });
    assistantMessageId = inserted?.id ?? null;
    await db.insert(telemetry).values({
      skillKey,
      latencyMs,
      success: source !== "error",
      source,
    });
  } catch {
    // si la persistencia falla, la respuesta sigue siendo válida
  }

  return {
    reply,
    spoken,
    skillKey,
    skillName,
    confidence: Math.round(confidence * 100) / 100,
    latencyMs,
    source,
    data: finalOutcome.data ?? null,
    suggestions: finalOutcome.suggestions ?? personaStyle(effectiveSettings.persona).suggestions,
    settings: effectiveSettings,
    llmUsed,
    ...(assistantMessageId ? {} : {}),
  };
}
