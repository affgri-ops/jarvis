import { SettingsPanel } from "@/components/settings/SettingsPanel";
import { getSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const settings = await getSettings();
  const llmConfigured = Boolean(process.env.OPENAI_API_KEY || process.env.GROQ_API_KEY || process.env.ANTHROPIC_API_KEY);

  return <SettingsPanel settings={settings} llmConfigured={llmConfigured} />;
}
