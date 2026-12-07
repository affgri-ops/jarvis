import { getSkills, setSkillEnabled } from "@/lib/settings";

export const dynamic = "force-dynamic";

export async function GET() {
  const rows = await getSkills();
  return Response.json({ skills: rows });
}

export async function PATCH(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "JSON inválido" }, { status: 400 });
  }
  const { key, enabled } = (body ?? {}) as { key?: string; enabled?: boolean };
  if (!key || typeof enabled !== "boolean") {
    return Response.json({ error: "Se requieren 'key' y 'enabled'" }, { status: 400 });
  }
  try {
    await setSkillEnabled(key, enabled);
    const rows = await getSkills();
    return Response.json({ skills: rows });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "No se pudo actualizar la habilidad" },
      { status: 500 },
    );
  }
}
