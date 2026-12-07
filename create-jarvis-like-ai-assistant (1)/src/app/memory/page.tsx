import { MemoryManager } from "@/components/memory/MemoryManager";
import { getMemories, getMessages } from "@/lib/settings";

export const dynamic = "force-dynamic";

export default async function MemoryPage() {
  const [memories, history] = await Promise.all([getMemories(200), getMessages(80)]);

  return (
    <MemoryManager
      memories={memories.map((memory) => ({
        id: memory.id,
        kind: memory.kind,
        content: memory.content,
        dueAt: memory.dueAt ? new Date(memory.dueAt).toISOString() : null,
        pinned: memory.pinned,
        createdAt: new Date(memory.createdAt).toISOString(),
      }))}
      history={history.map((message) => ({
        id: message.id,
        role: message.role,
        content: message.content,
        skillKey: message.skillKey,
        createdAt: new Date(message.createdAt).toISOString(),
      }))}
    />
  );
}
