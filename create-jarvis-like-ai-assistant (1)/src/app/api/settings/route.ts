import { getSettings, updateSettings, type AssistantSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

export async function GET() {
  const settings = await getSettings();
  return Response.json({ settings });
}

export async function PATCH(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "JSON inválido" }, { status: 400 });
  }
  const patch = (body as { settings?: Partial<AssistantSettings> })?.settings;
  if (!patch || typeof patch !== "object") {
    return Response.json({ error: "Falta el objeto 'settings'" }, { status: 400 });
  }
  try {
    const settings = await updateSettings(patch);
    return Response.json({ settings });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "No se pudo guardar la configuración" },
      { status: 500 },
    );
  }
}
