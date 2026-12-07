import { db } from "@/db";
import { customCommands } from "@/db/schema";
import { getCustomCommands } from "@/lib/settings";
import { eq } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function GET() {
  return Response.json({ commands: await getCustomCommands() });
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "JSON inválido" }, { status: 400 });
  }
  const trigger = typeof (body as { trigger?: unknown })?.trigger === "string" ? (body as { trigger: string }).trigger.trim() : "";
  const response =
    typeof (body as { response?: unknown })?.response === "string" ? (body as { response: string }).response.trim() : "";

  if (trigger.length < 2 || response.length < 1) {
    return Response.json({ error: "El disparador y la respuesta son obligatorios" }, { status: 400 });
  }

  try {
    const [created] = await db
      .insert(customCommands)
      .values({ trigger: trigger.slice(0, 120), response: response.slice(0, 500) })
      .returning();
    return Response.json({ command: created, commands: await getCustomCommands() }, { status: 201 });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "No se pudo crear el comando" },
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
  const { id, enabled } = (body ?? {}) as { id?: number; enabled?: boolean };
  if (typeof id !== "number" || typeof enabled !== "boolean") {
    return Response.json({ error: "Se requieren 'id' y 'enabled'" }, { status: 400 });
  }
  await db.update(customCommands).set({ enabled }).where(eq(customCommands.id, id));
  return Response.json({ commands: await getCustomCommands() });
}

export async function DELETE(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "JSON inválido" }, { status: 400 });
  }
  const id = (body as { id?: number })?.id;
  if (typeof id !== "number") {
    return Response.json({ error: "Se requiere 'id'" }, { status: 400 });
  }
  await db.delete(customCommands).where(eq(customCommands.id, id));
  return Response.json({ commands: await getCustomCommands() });
}
