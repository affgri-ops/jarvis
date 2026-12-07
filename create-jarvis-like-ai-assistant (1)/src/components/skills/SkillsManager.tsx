"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/Icon";

export type SkillItem = {
  key: string;
  name: string;
  description: string;
  category: string;
  icon: string;
  examples: string[];
  enabled: boolean;
};

export type CommandItem = {
  id: number;
  trigger: string;
  response: string;
  enabled: boolean;
};

const CATEGORY_LABELS: Record<string, string> = {
  sistema: "Sistema",
  productividad: "Productividad",
  conocimiento: "Conocimiento",
  utilidades: "Utilidades",
  tiempo: "Tiempo",
  entretenimiento: "Entretenimiento",
};

export function SkillsManager({ skills, commands }: { skills: SkillItem[]; commands: CommandItem[] }) {
  const router = useRouter();
  const [items, setItems] = useState<SkillItem[]>(skills);
  const [commandList, setCommandList] = useState<CommandItem[]>(commands);
  const [filter, setFilter] = useState<string>("todas");
  const [query, setQuery] = useState("");
  const [trigger, setTrigger] = useState("");
  const [response, setResponse] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const categories = useMemo(() => ["todas", ...Array.from(new Set(items.map((item) => item.category)))], [items]);
  const activeCount = items.filter((item) => item.enabled).length;

  const visible = items.filter((item) => {
    const matchesCategory = filter === "todas" || item.category === filter;
    const matchesQuery =
      !query.trim() ||
      `${item.name} ${item.description} ${item.examples.join(" ")}`.toLowerCase().includes(query.toLowerCase());
    return matchesCategory && matchesQuery;
  });

  const toggleSkill = async (key: string, enabled: boolean) => {
    setItems((prev) => prev.map((item) => (item.key === key ? { ...item, enabled } : item)));
    const res = await fetch("/api/skills", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ key, enabled }),
    });
    if (!res.ok) {
      setItems((prev) => prev.map((item) => (item.key === key ? { ...item, enabled: !enabled } : item)));
      setError("No se pudo actualizar la habilidad");
      return;
    }
    startTransition(() => router.refresh());
  };

  const createCommand = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    const res = await fetch("/api/commands", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ trigger, response }),
    });
    const json = (await res.json()) as { commands?: CommandItem[]; error?: string };
    if (!res.ok) {
      setError(json.error ?? "No se pudo crear el comando");
      return;
    }
    setCommandList(json.commands ?? []);
    setTrigger("");
    setResponse("");
    startTransition(() => router.refresh());
  };

  const toggleCommand = async (id: number, enabled: boolean) => {
    setCommandList((prev) => prev.map((command) => (command.id === id ? { ...command, enabled } : command)));
    const res = await fetch("/api/commands", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ id, enabled }),
    });
    if (res.ok) {
      const json = (await res.json()) as { commands?: CommandItem[] };
      setCommandList(json.commands ?? []);
      startTransition(() => router.refresh());
    }
  };

  const deleteCommand = async (id: number) => {
    const res = await fetch("/api/commands", {
      method: "DELETE",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ id }),
    });
    if (res.ok) {
      const json = (await res.json()) as { commands?: CommandItem[] };
      setCommandList(json.commands ?? []);
      startTransition(() => router.refresh());
    }
  };

  return (
    <div className="space-y-4">
      <header className="hud-panel flex flex-wrap items-center justify-between gap-3 p-5">
        <div>
          <p className="hud-label">Registro de módulos</p>
          <h1 className="mt-1 text-xl font-semibold text-white sm:text-2xl">Habilidades del asistente</h1>
          <p className="mt-1 text-xs text-[#8ea0b8]">
            {activeCount} de {items.length} módulos activos. Desactiva lo que no necesites para acelerar el enrutado de órdenes.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="rounded-xl border border-[var(--line)] bg-black/30 px-3 py-2 text-center">
            <p className="hud-label">Activas</p>
            <p className="font-mono text-lg accent-text">{activeCount}</p>
          </div>
          <div className="rounded-xl border border-[var(--line)] bg-black/30 px-3 py-2 text-center">
            <p className="hud-label">Comandos</p>
            <p className="font-mono text-lg text-white">{commandList.length}</p>
          </div>
        </div>
      </header>

      <section className="hud-panel p-4">
        <div className="flex flex-wrap items-center gap-2">
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Buscar habilidad…"
            className="field max-w-xs flex-1"
          />
          <div className="flex flex-wrap gap-1.5">
            {categories.map((category) => (
              <button
                key={category}
                type="button"
                onClick={() => setFilter(category)}
                className={`hud-chip ${filter === category ? "!border-[rgb(var(--accent-rgb)/0.7)] !text-white !bg-[rgb(var(--accent-rgb)/0.16)]" : ""}`}
              >
                {category === "todas" ? "Todas" : CATEGORY_LABELS[category] ?? category}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 grid gap-2.5 md:grid-cols-2">
          {visible.map((skill) => (
            <article
              key={skill.key}
              className={`rounded-2xl border p-3.5 transition ${
                skill.enabled
                  ? "border-[rgb(var(--accent-rgb)/0.35)] bg-[rgb(var(--accent-rgb)/0.06)]"
                  : "border-[var(--line)] bg-black/25 opacity-75"
              }`}
            >
              <div className="flex items-start gap-3">
                <span
                  className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl border text-base ${
                    skill.enabled
                      ? "border-[rgb(var(--accent-rgb)/0.5)] bg-[rgb(var(--accent-rgb)/0.14)] accent-text"
                      : "border-[var(--line)] bg-white/5 text-[#7d90a8]"
                  }`}
                >
                  {skill.icon}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="truncate text-sm font-semibold text-white">{skill.name}</h3>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={skill.enabled}
                      aria-label={`Activar ${skill.name}`}
                      onClick={() => void toggleSkill(skill.key, !skill.enabled)}
                      className={`relative h-5 w-9 shrink-0 rounded-full border transition ${
                        skill.enabled
                          ? "border-[rgb(var(--accent-rgb)/0.7)] bg-[rgb(var(--accent-rgb)/0.35)]"
                          : "border-[var(--line-strong)] bg-white/10"
                      }`}
                    >
                      <span
                        className={`absolute top-0.5 h-3.5 w-3.5 rounded-full transition-all ${
                          skill.enabled ? "left-[1.15rem] bg-[var(--accent)]" : "left-0.5 bg-[#8ea0b8]"
                        }`}
                      />
                    </button>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-[#9fb0c6]">{skill.description}</p>
                  <p className="mt-1.5 font-mono text-[0.6rem] uppercase tracking-widest text-[#5f7288]">
                    {CATEGORY_LABELS[skill.category] ?? skill.category}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1">
                    {skill.examples.slice(0, 2).map((example) => (
                      <span key={example} className="hud-chip !text-[0.6rem] !py-0.5">
                        {example}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
        {visible.length === 0 ? (
          <p className="mt-4 text-sm text-[#8ea0b8]">Ningún módulo coincide con el filtro.</p>
        ) : null}
      </section>

      <section className="hud-panel p-4">
        <div className="flex items-center gap-2">
          <span className="accent-text">
            <Icon name="bolt" size={16} />
          </span>
          <h2 className="text-sm font-semibold text-white">Comandos personalizados</h2>
        </div>
        <p className="mt-1 text-xs text-[#8ea0b8]">
          Crea tus propias macros: si el texto contiene el disparador, el asistente responde exactamente lo que definas.
        </p>

        <form onSubmit={createCommand} className="mt-3 grid gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_auto]">
          <input
            value={trigger}
            onChange={(event) => setTrigger(event.target.value)}
            placeholder="Disparador (ej. modo sigilo)"
            className="field"
            maxLength={120}
            required
          />
          <input
            value={response}
            onChange={(event) => setResponse(event.target.value)}
            placeholder="Respuesta del asistente"
            className="field"
            maxLength={500}
            required
          />
          <button type="submit" className="accent-btn flex items-center justify-center gap-1.5 px-4 py-2.5 text-sm">
            <Icon name="plus" size={15} /> Añadir
          </button>
        </form>

        {error ? <p className="mt-2 text-xs text-rose-300">{error}</p> : null}

        <ul className="mt-3 space-y-2">
          {commandList.length === 0 ? (
            <li className="rounded-xl border border-dashed border-[var(--line)] px-3 py-4 text-center text-xs text-[#6c8098]">
              Sin comandos propios. Prueba con «modo sigilo» → «Protocolo de sigilo activado. Silenciando alertas.»
            </li>
          ) : (
            commandList.map((command) => (
              <li
                key={command.id}
                className="flex flex-wrap items-center gap-2 rounded-xl border border-[var(--line)] bg-black/25 px-3 py-2"
              >
                <code className="rounded-md bg-[rgb(var(--accent-rgb)/0.14)] px-1.5 py-0.5 font-mono text-[0.7rem] accent-text">
                  {command.trigger}
                </code>
                <span className="min-w-0 flex-1 truncate text-xs text-[#b7c6da]">{command.response}</span>
                <button
                  type="button"
                  onClick={() => void toggleCommand(command.id, !command.enabled)}
                  className={`hud-chip !text-[0.6rem] ${command.enabled ? "!border-[rgb(var(--accent-rgb)/0.6)] !text-[var(--accent)]" : ""}`}
                >
                  {command.enabled ? "activo" : "pausado"}
                </button>
                <button
                  type="button"
                  onClick={() => void deleteCommand(command.id)}
                  aria-label="Eliminar comando"
                  className="text-[#7d90a8] transition hover:text-rose-300"
                >
                  <Icon name="trash" size={14} />
                </button>
              </li>
            ))
          )}
        </ul>
        {pending ? <p className="mt-2 font-mono text-[0.6rem] uppercase tracking-widest text-[#5f7288]">sincronizando…</p> : null}
      </section>
    </div>
  );
}
