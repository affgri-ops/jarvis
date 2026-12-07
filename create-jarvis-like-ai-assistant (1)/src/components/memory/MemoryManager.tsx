"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/Icon";

export type MemoryItem = {
  id: number;
  kind: string;
  content: string;
  dueAt: string | null;
  pinned: boolean;
  createdAt: string;
};

export type HistoryItem = {
  id: number;
  role: string;
  content: string;
  skillKey: string | null;
  createdAt: string;
};

const KIND_META: Record<string, { label: string; icon: string }> = {
  fact: { label: "Hecho", icon: "◈" },
  preference: { label: "Preferencia", icon: "♡" },
  note: { label: "Nota", icon: "✎" },
  reminder: { label: "Recordatorio", icon: "⚑" },
};

export function MemoryManager({ memories, history }: { memories: MemoryItem[]; history: HistoryItem[] }) {
  const router = useRouter();
  const [items, setItems] = useState<MemoryItem[]>(memories);
  const [tab, setTab] = useState<"memoria" | "historial">("memoria");
  const [kind, setKind] = useState("fact");
  const [content, setContent] = useState("");
  const [dueAt, setDueAt] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [, startTransition] = useTransition();

  const create = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!content.trim()) return;
    setBusy(true);
    setError(null);
    const res = await fetch("/api/memory", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ content, kind, dueAt: kind === "reminder" && dueAt ? new Date(dueAt).toISOString() : undefined }),
    });
    const json = (await res.json()) as { memories?: MemoryItem[]; error?: string };
    setBusy(false);
    if (!res.ok) {
      setError(json.error ?? "No se pudo guardar");
      return;
    }
    setItems(json.memories ?? []);
    setContent("");
    setDueAt("");
    startTransition(() => router.refresh());
  };

  const togglePin = async (id: number, pinned: boolean) => {
    setItems((prev) => prev.map((item) => (item.id === id ? { ...item, pinned } : item)));
    const res = await fetch("/api/memory", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ id, pinned }),
    });
    if (res.ok) {
      const json = (await res.json()) as { memories?: MemoryItem[] };
      setItems(json.memories ?? []);
      startTransition(() => router.refresh());
    }
  };

  const remove = async (id: number) => {
    const res = await fetch("/api/memory", {
      method: "DELETE",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ id }),
    });
    if (res.ok) {
      const json = (await res.json()) as { memories?: MemoryItem[] };
      setItems(json.memories ?? []);
      startTransition(() => router.refresh());
    }
  };

  const clearHistory = async () => {
    await fetch("/api/messages", { method: "DELETE" });
    startTransition(() => router.refresh());
  };

  return (
    <div className="space-y-4">
      <header className="hud-panel flex flex-wrap items-center justify-between gap-3 p-5">
        <div>
          <p className="hud-label">Almacén cognitivo</p>
          <h1 className="mt-1 text-xl font-semibold text-white sm:text-2xl">Memoria y contexto</h1>
          <p className="mt-1 text-xs text-[#8ea0b8]">
            {items.length} entradas persistentes · {history.length} mensajes en el historial de la sesión.
          </p>
        </div>
        <div className="flex gap-1.5">
          {(["memoria", "historial"] as const).map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setTab(value)}
              className={`hud-chip capitalize ${tab === value ? "!border-[rgb(var(--accent-rgb)/0.7)] !bg-[rgb(var(--accent-rgb)/0.16)] !text-white" : ""}`}
            >
              {value}
            </button>
          ))}
        </div>
      </header>

      {tab === "memoria" ? (
        <>
          <section className="hud-panel p-4">
            <p className="hud-label">Nueva entrada</p>
            <form onSubmit={create} className="mt-3 grid gap-2 sm:grid-cols-[150px_minmax(0,1fr)_auto]">
              <select value={kind} onChange={(event) => setKind(event.target.value)} className="field">
                <option value="fact">Hecho</option>
                <option value="preference">Preferencia</option>
                <option value="note">Nota</option>
                <option value="reminder">Recordatorio</option>
              </select>
              <input
                value={content}
                onChange={(event) => setContent(event.target.value)}
                placeholder={kind === "reminder" ? "Qué debo recordarte" : "Qué quieres que recuerde"}
                className="field"
                maxLength={500}
                required
              />
              <button type="submit" disabled={busy} className="accent-btn flex items-center justify-center gap-1.5 px-4 py-2.5 text-sm disabled:opacity-50">
                <Icon name="plus" size={15} /> Guardar
              </button>
            </form>
            {kind === "reminder" ? (
              <input
                type="datetime-local"
                value={dueAt}
                onChange={(event) => setDueAt(event.target.value)}
                className="field mt-2 sm:max-w-xs"
                aria-label="Fecha del recordatorio"
              />
            ) : null}
            {error ? <p className="mt-2 text-xs text-rose-300">{error}</p> : null}
          </section>

          <section className="grid gap-2.5 md:grid-cols-2">
            {items.length === 0 ? (
              <p className="hud-panel col-span-full p-6 text-center text-sm text-[#8ea0b8]">
                Memoria vacía. Di «recuerda que mi cumpleaños es el 5 de mayo» o crea una entrada aquí.
              </p>
            ) : (
              items.map((item) => {
                const meta = KIND_META[item.kind] ?? KIND_META.fact;
                return (
                  <article key={item.id} className="hud-panel p-3.5">
                    <div className="flex items-start gap-3">
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-[rgb(var(--accent-rgb)/0.4)] bg-[rgb(var(--accent-rgb)/0.12)] text-sm accent-text">
                        {meta.icon}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm leading-relaxed text-[#e2ecf8]">{item.content}</p>
                        <p className="mt-1 font-mono text-[0.58rem] uppercase tracking-widest text-[#5f7288]">
                          {meta.label}
                          {item.dueAt ? ` · ${new Date(item.dueAt).toLocaleString("es-ES")}` : ""} ·{" "}
                          {new Date(item.createdAt).toLocaleDateString("es-ES")}
                        </p>
                      </div>
                      <div className="flex flex-col items-center gap-1">
                        <button
                          type="button"
                          onClick={() => void togglePin(item.id, !item.pinned)}
                          aria-label="Fijar memoria"
                          className={item.pinned ? "accent-text" : "text-[#5f7288] hover:text-[#b7c6da]"}
                        >
                          <Icon name="pin" size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => void remove(item.id)}
                          aria-label="Eliminar memoria"
                          className="text-[#5f7288] transition hover:text-rose-300"
                        >
                          <Icon name="trash" size={14} />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })
            )}
          </section>
        </>
      ) : (
        <section className="hud-panel overflow-hidden">
          <div className="flex items-center justify-between border-b border-[var(--line)] px-4 py-3">
            <p className="hud-label">Historial de conversación</p>
            <button type="button" onClick={() => void clearHistory()} className="ghost-btn flex items-center gap-1.5 !px-2.5 !py-1.5 text-[0.7rem]">
              <Icon name="trash" size={13} /> Vaciar
            </button>
          </div>
          <div className="max-h-[560px] space-y-2 overflow-y-auto p-4">
            {history.length === 0 ? (
              <p className="py-8 text-center text-sm text-[#8ea0b8]">Sin historial. Inicia una conversación en la consola.</p>
            ) : (
              history.map((message) => (
                <div
                  key={message.id}
                  className={`rounded-xl border px-3 py-2 text-sm ${
                    message.role === "user"
                      ? "border-[rgb(var(--accent-rgb)/0.3)] bg-[rgb(var(--accent-rgb)/0.08)] text-[#e6f1ff]"
                      : "border-[var(--line)] bg-black/25 text-[#cfdded]"
                  }`}
                >
                  <p className="whitespace-pre-line leading-relaxed">{message.content}</p>
                  <p className="mt-1 font-mono text-[0.55rem] uppercase tracking-widest text-[#5f7288]">
                    {message.role === "user" ? "usuario" : message.skillKey ?? "asistente"} ·{" "}
                    {new Date(message.createdAt).toLocaleString("es-ES")}
                  </p>
                </div>
              ))
            )}
          </div>
        </section>
      )}
    </div>
  );
}
