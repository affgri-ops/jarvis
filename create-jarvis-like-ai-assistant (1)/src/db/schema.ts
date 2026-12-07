import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  real,
  serial,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

/**
 * Configuración global del asistente (fila única, id = 1).
 */
export const settings = pgTable("settings", {
  id: integer("id").primaryKey().default(1),
  userName: text("user_name").notNull().default("Jefe"),
  persona: text("persona").notNull().default("jarvis"),
  language: text("language").notNull().default("es-ES"),
  voiceUri: text("voice_uri"),
  voiceRate: real("voice_rate").notNull().default(1),
  voicePitch: real("voice_pitch").notNull().default(1),
  wakeWord: text("wake_word").notNull().default("Jarvis"),
  verbosity: text("verbosity").notNull().default("equilibrado"),
  accent: text("accent").notNull().default("cyan"),
  units: text("units").notNull().default("metric"),
  autoSpeak: boolean("auto_speak").notNull().default(true),
  soundEffects: boolean("sound_effects").notNull().default(true),
  haptics: boolean("haptics").notNull().default(true),
  proactive: boolean("proactive").notNull().default(false),
  llmEnabled: boolean("llm_enabled").notNull().default(true),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * Registro de habilidades (skills) del asistente.
 */
export const skills = pgTable("skills", {
  key: text("key").primaryKey(),
  name: text("name").notNull(),
  description: text("description").notNull(),
  category: text("category").notNull(),
  icon: text("icon").notNull(),
  examples: jsonb("examples").$type<string[]>().notNull().default([]),
  enabled: boolean("enabled").notNull().default(true),
  builtIn: boolean("built_in").notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * Comandos personalizados creados por el usuario.
 */
export const customCommands = pgTable("custom_commands", {
  id: serial("id").primaryKey(),
  trigger: text("trigger").notNull(),
  response: text("response").notNull(),
  enabled: boolean("enabled").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * Historial de conversación (memoria a corto plazo).
 */
export const messages = pgTable(
  "messages",
  {
    id: serial("id").primaryKey(),
    role: text("role").notNull(),
    content: text("content").notNull(),
    skillKey: text("skill_key"),
    confidence: real("confidence"),
    latencyMs: integer("latency_ms"),
    meta: jsonb("meta").$type<Record<string, unknown>>(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("messages_created_at_idx").on(table.createdAt)],
);

/**
 * Memoria a largo plazo: hechos, preferencias, notas y recordatorios.
 */
export const memories = pgTable(
  "memories",
  {
    id: serial("id").primaryKey(),
    kind: text("kind").notNull().default("fact"),
    content: text("content").notNull(),
    tags: jsonb("tags").$type<string[]>().notNull().default([]),
    dueAt: timestamp("due_at", { withTimezone: true }),
    pinned: boolean("pinned").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("memories_created_at_idx").on(table.createdAt)],
);

/**
 * Telemetría de interacciones (latencia, habilidad usada, éxito).
 */
export const telemetry = pgTable(
  "telemetry",
  {
    id: serial("id").primaryKey(),
    skillKey: text("skill_key"),
    latencyMs: integer("latency_ms").notNull().default(0),
    success: boolean("success").notNull().default(true),
    source: text("source").notNull().default("local"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("telemetry_created_at_idx").on(table.createdAt)],
);

export type SettingsRow = typeof settings.$inferSelect;
export type SkillRow = typeof skills.$inferSelect;
export type CustomCommandRow = typeof customCommands.$inferSelect;
export type MessageRow = typeof messages.$inferSelect;
export type MemoryRow = typeof memories.$inferSelect;
export type TelemetryRow = typeof telemetry.$inferSelect;
