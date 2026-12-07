import { runAssistant } from "@/lib/assistant/engine";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "JSON inválido" }, { status: 400 });
  }

  const text = typeof (body as { text?: unknown })?.text === "string" ? (body as { text: string }).text : "";
  if (!text.trim()) {
    return Response.json({ error: "El campo 'text' es obligatorio" }, { status: 400 });
  }

  try {
    const result = await runAssistant(text.slice(0, 500));
    return Response.json(result);
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Error interno del asistente" },
      { status: 500 },
    );
  }
}
