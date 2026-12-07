import { AssistantConsole, type ChatMessage } from "@/components/console/AssistantConsole";
import { getCustomCommands, getMessages, getSettings, getSkills, getTelemetrySummary } from "@/lib/settings";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [settings, skills, commands, history, telemetry] = await Promise.all([
    getSettings(),
    getSkills(),
    getCustomCommands(),
    getMessages(30),
    getTelemetrySummary(),
  ]);

  const enabledSkills = skills.filter((skill) => skill.enabled);
  const suggestions = enabledSkills.flatMap((skill) => skill.examples).slice(0, 16);

  const initialMessages: ChatMessage[] = history.map((message) => ({
    id: message.id,
    role: message.role === "user" ? "user" : "assistant",
    content: message.content,
    skillKey: message.skillKey,
    latencyMs: message.latencyMs,
    confidence: message.confidence,
    source: (message.meta as { source?: string } | null)?.source ?? null,
    createdAt: message.createdAt.toISOString(),
  }));

  return (
    <AssistantConsole
      settings={settings}
      initialMessages={initialMessages}
      suggestions={suggestions}
      commands={commands.filter((command) => command.enabled).map((command) => ({ trigger: command.trigger, response: command.response }))}
      telemetry={telemetry}
    />
  );
}
