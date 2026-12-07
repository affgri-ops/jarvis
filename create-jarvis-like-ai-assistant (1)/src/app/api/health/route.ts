import { db } from "@/db";
import { getEnabledSkillKeys, getSettings, getTelemetrySummary } from "@/lib/settings";
import { sql } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const started = Date.now();
    await db.execute(sql`select 1`);
    const dbLatencyMs = Date.now() - started;
    const [settings, enabledSkills, telemetry] = await Promise.all([
      getSettings(),
      getEnabledSkillKeys(),
      getTelemetrySummary(),
    ]);
    return Response.json({
      ok: true,
      service: "jarvis-assistant",
      version: "1.0.0",
      dbLatencyMs,
      persona: settings.persona,
      language: settings.language,
      activeSkills: enabledSkills.size,
      interactions: telemetry.totalInteractions,
      time: new Date().toISOString(),
    });
  } catch {
    return Response.json({ ok: false }, { status: 500 });
  }
}
