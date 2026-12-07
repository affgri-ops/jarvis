import { getTelemetrySummary } from "@/lib/settings";

export const dynamic = "force-dynamic";

export async function GET() {
  const summary = await getTelemetrySummary();
  return Response.json({ ...summary, serverTime: new Date().toISOString() });
}
