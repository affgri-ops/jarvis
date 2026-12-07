import { db } from "@/db";
import { memories } from "@/db/schema";
import { getMemories } from "@/lib/settings";
import { eq } from "drizzle-orm";

export const dynamic = "force-dynamic";

const KINDS = new Set(["fact", "preference", "note", "reminder"]);

export async function GET() {
  return Response.json({ memories: await getMemories() });
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "JSON inválido" }, { status: 400 });
  }
  const content = typeof (body as { content?: unknown })?.content === "string" ? (body as { content: string }).content.trim() : "";
  const rawKind = typeof (body as { kind?: unknown })?.kind === "string" ? (body as { kind: string }).kind : "fact";
  const kind = KINDS.has(rawKind) ? rawKind : "fact";
  const dueAtRaw = (body as { dueAt?: unknown })?.dueAt;

  if (!content) return Response.json({ error: "El contenido es obligatorio" }, { status: 400 });

  let dueAt: Date | null = null;
  if (typeof dueAtRaw === "string" && dueAtRaw) {
    const parsed = new Date(dueAtRaw);
    if (!Number.isNaN(parsed.getTime())) dueAt = parsed;
  }

  try {
    const [created] = await db
      .insert(memories)
      .values({ content: content.slice(0, 500), kind, dueAt, tags: [kind] })
      .returning();
    return Response.json({ memory: created, memories: await getMemories() }, { status: 201 });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "No se pudo guardar la memoria" },
      { status: 500 },
    );
  }
}

export async function PATCH(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "JSON inválido" }, { status: 400 });
  }
  const { id, pinned } = (body ?? {}) as { id?: number; pinned?: boolean };
  if (typeof id !== "number" || typeof pinned !== "boolean") {
    return Response.json({ error: "Se requieren 'id' y 'pinned'" }, { status: 400 });
  }
  await db.update(memories).set({ pinned }).where(eq(memories.id, id));
  return Response.json({ memories: await getMemories() });
}

export async function DELETE(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "JSON inválido" }, { status: 400 });
  }
  const id = (body as { id?: number })?.id;
  if (typeof id !== "number") return Response.json({ error: "Se requiere 'id'" }, { status: 400 });
  await db.delete(memories).where(eq(memories.id, id));
  return Response.json({ memories: await getMemories() });
}
