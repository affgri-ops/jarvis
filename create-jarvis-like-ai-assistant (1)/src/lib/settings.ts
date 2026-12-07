import { db } from "@/db";
import { customCommands, memories, messages, settings, skills, telemetry } from "@/db/schema";
import type { CustomCommandRow, MemoryRow, MessageRow, SkillRow } from "@/db/schema";
import { SKILL_CATALOG } from "@/lib/assistant/catalog";
import { DEFAULT_SETTINGS, type AssistantSettings } from "@/lib/options";
import { desc, eq, sql } from "drizzle-orm";

export {
  ACCENTS,
  DEFAULT_SETTINGS,
  LANGUAGES,
  PERSONAS,
  UNITS,
  VERBOSITIES,
  type AssistantSettings,
  type PersonaKey,
} from "@/lib/options";

let seedPromise: Promise<void> | null = null;

async function runSeed(): Promise<void> {
  await db
    .insert(settings)
    .values({ id: 1, ...DEFAULT_SETTINGS })
    .onConflictDoNothing({ target: settings.id });

  const catalogRows = SKILL_CATALOG.map((skill, index) => ({
    key: skill.key,
    name: skill.name,
    description: skill.description,
    category: skill.category,
    icon: skill.icon,
    examples: skill.examples,
    builtIn: true,
    sortOrder: index,
  }));

  await db.insert(skills).values(catalogRows).onConflictDoNothing({ target: skills.key });
}

/** Siembra idempotente de configuración y catálogo de habilidades. */
export async function ensureSeeded(): Promise<void> {
  if (!seedPromise) {
    seedPromise = runSeed().catch((error) => {
      seedPromise = null;
      throw error;
    });
  }
  await seedPromise;
}

export async function getSettings(): Promise<AssistantSettings> {
  try {
    await ensureSeeded();
    const rows = await db.select().from(settings).where(eq(settings.id, 1)).limit(1);
    if (rows.length === 0) return DEFAULT_SETTINGS;
    const { id: _id, updatedAt: _updatedAt, ...rest } = rows[0];
    return rest;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export async function updateSettings(patch: Partial<AssistantSettings>): Promise<AssistantSettings> {
  await ensureSeeded();
  const clean: Record<string, unknown> = { updatedAt: new Date() };
  for (const [key, value] of Object.entries(patch)) {
    if (value !== undefined && key in DEFAULT_SETTINGS) clean[key] = value;
  }
  await db.update(settings).set(clean).where(eq(settings.id, 1));
  return getSettings();
}

export async function getSkills(): Promise<SkillRow[]> {
  try {
    await ensureSeeded();
    return await db.select().from(skills).orderBy(skills.sortOrder);
  } catch {
    return SKILL_CATALOG.map((skill, index) => ({
      key: skill.key,
      name: skill.name,
      description: skill.description,
      category: skill.category,
      icon: skill.icon,
      examples: skill.examples,
      enabled: true,
      builtIn: true,
      sortOrder: index,
      updatedAt: new Date(),
    }));
  }
}

export async function getEnabledSkillKeys(): Promise<Set<string>> {
  const rows = await getSkills();
  return new Set(rows.filter((row) => row.enabled).map((row) => row.key));
}

export async function setSkillEnabled(key: string, enabled: boolean): Promise<void> {
  await ensureSeeded();
  await db.update(skills).set({ enabled, updatedAt: new Date() }).where(eq(skills.key, key));
}

export async function getCustomCommands(): Promise<CustomCommandRow[]> {
  try {
    await ensureSeeded();
    return await db.select().from(customCommands).orderBy(desc(customCommands.createdAt));
  } catch {
    return [];
  }
}

export async function getMemories(limit = 100): Promise<MemoryRow[]> {
  try {
    await ensureSeeded();
    return await db
      .select()
      .from(memories)
      .orderBy(desc(memories.pinned), desc(memories.createdAt))
      .limit(limit);
  } catch {
    return [];
  }
}

export async function getMessages(limit = 40): Promise<MessageRow[]> {
  try {
    await ensureSeeded();
    const rows = await db.select().from(messages).orderBy(desc(messages.id)).limit(limit);
    return rows.reverse();
  } catch {
    return [];
  }
}

export type TelemetrySummary = {
  totalInteractions: number;
  avgLatencyMs: number;
  successRate: number;
  topSkills: { skillKey: string; count: number }[];
  dbLatencyMs: number;
  memoryCount: number;
  commandCount: number;
  activeSkills: number;
  totalSkills: number;
  lastInteractionAt: string | null;
};

export async function getTelemetrySummary(): Promise<TelemetrySummary> {
  const started = Date.now();
  const fallback: TelemetrySummary = {
    totalInteractions: 0,
    avgLatencyMs: 0,
    successRate: 100,
    topSkills: [],
    dbLatencyMs: 0,
    memoryCount: 0,
    commandCount: 0,
    activeSkills: SKILL_CATALOG.length,
    totalSkills: SKILL_CATALOG.length,
    lastInteractionAt: null,
  };

  try {
    await ensureSeeded();
    const [agg] = await db
      .select({
        total: sql<number>`count(*)::int`,
        avgLatency: sql<number>`coalesce(round(avg(${telemetry.latencyMs}))::int, 0)`,
        successes: sql<number>`coalesce(sum(case when ${telemetry.success} then 1 else 0 end), 0)::int`,
      })
      .from(telemetry);

    const top = await db
      .select({ skillKey: telemetry.skillKey, count: sql<number>`count(*)::int` })
      .from(telemetry)
      .where(sql`${telemetry.skillKey} is not null`)
      .groupBy(telemetry.skillKey)
      .orderBy(sql`count(*) desc`)
      .limit(5);

    const [memoryAgg] = await db.select({ count: sql<number>`count(*)::int` }).from(memories);
    const [commandAgg] = await db.select({ count: sql<number>`count(*)::int` }).from(customCommands);
    const skillRows = await db.select({ enabled: skills.enabled }).from(skills);
    const [last] = await db
      .select({ createdAt: telemetry.createdAt })
      .from(telemetry)
      .orderBy(desc(telemetry.createdAt))
      .limit(1);

    const total = agg?.total ?? 0;
    return {
      totalInteractions: total,
      avgLatencyMs: agg?.avgLatency ?? 0,
      successRate: total > 0 ? Math.round(((agg?.successes ?? 0) / total) * 100) : 100,
      topSkills: top.map((row) => ({ skillKey: row.skillKey ?? "desconocida", count: row.count })),
      dbLatencyMs: Date.now() - started,
      memoryCount: memoryAgg?.count ?? 0,
      commandCount: commandAgg?.count ?? 0,
      activeSkills: skillRows.filter((row) => row.enabled).length,
      totalSkills: skillRows.length || SKILL_CATALOG.length,
      lastInteractionAt: last?.createdAt ? new Date(last.createdAt).toISOString() : null,
    };
  } catch {
    return fallback;
  }
}

export async function clearHistory(): Promise<void> {
  await db.delete(messages);
  await db.delete(telemetry);
}
