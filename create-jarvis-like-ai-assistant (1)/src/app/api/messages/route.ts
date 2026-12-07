import { clearHistory, getMessages } from "@/lib/settings";

export const dynamic = "force-dynamic";

export async function GET() {
  return Response.json({ messages: await getMessages(60) });
}

export async function DELETE() {
  await clearHistory();
  return Response.json({ ok: true, messages: [] });
}
