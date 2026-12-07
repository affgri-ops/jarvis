"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/Icon";

export type Telemetry = {
  totalInteractions: number;
  avgLatencyMs: number;
  successRate: number;
  topSkills: { skillKey: string; count: number }[];
  dbLatencyMs: number;
  memoryCount: number;
  commandCount: number;
  activeSkills: number;
  totalSkills: number;
  lastInteractionAt: string | null;
};

function Metric({ label, value, unit }: { label: string; value: string | number; unit?: string }) {
  return (
    <div className="rounded-xl border border-[var(--line)] bg-black/25 px-3 py-2">
      <p className="hud-label">{label}</p>
      <p className="mt-1 font-mono text-lg leading-none text-white">
        {value}
        {unit ? <span className="ml-1 text-[0.65rem] text-[#7d90a8]">{unit}</span> : null}
      </p>
    </div>
  );
}

export function TelemetryRail({ initial }: { initial: Telemetry }) {
  const [data, setData] = useState<Telemetry>(initial);
  const [live, setLive] = useState(true);

  useEffect(() => {
    if (!live) return;
    let cancelled = false;
    const load = async () => {
      try {
        const response = await fetch("/api/telemetry", { cache: "no-store" });
        if (!response.ok) return;
        const json = (await response.json()) as Telemetry;
        if (!cancelled) setData(json);
      } catch {
        /* silencio: la telemetría no debe romper la UI */
      }
    };
    const interval = setInterval(load, 7000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [live]);

  const maxCount = Math.max(1, ...data.topSkills.map((skill) => skill.count));

  return (
    <div className="space-y-3">
      <section className="hud-panel scanline relative overflow-hidden p-4">
        <div className="flex items-center justify-between">
          <p className="hud-label">Telemetría en vivo</p>
          <button
            type="button"
            onClick={() => setLive((value) => !value)}
            className={`flex items-center gap-1.5 rounded-full border px-2 py-0.5 font-mono text-[0.6rem] uppercase tracking-widest transition ${
              live
                ? "border-[rgb(var(--accent-rgb)/0.5)] text-[var(--accent)]"
                : "border-[var(--line)] text-[#7d90a8]"
            }`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${live ? "bg-[var(--accent)]" : "bg-[#5f7288]"}`} />
            {live ? "live" : "pausa"}
          </button>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2">
          <Metric label="Latencia media" value={data.avgLatencyMs} unit="ms" />
          <Metric label="DB" value={data.dbLatencyMs} unit="ms" />
          <Metric label="Interacciones" value={data.totalInteractions} />
          <Metric label="Éxito" value={data.successRate} unit="%" />
        </div>

        <div className="mt-3 space-y-2">
          <div className="flex items-center justify-between text-[0.7rem] text-[#9fb0c6]">
            <span>Habilidades activas</span>
            <span className="font-mono text-white">
              {data.activeSkills}/{data.totalSkills}
            </span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-[var(--accent)] transition-all duration-500"
              style={{ width: `${data.totalSkills ? (data.activeSkills / data.totalSkills) * 100 : 0}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-[0.7rem] text-[#9fb0c6]">
            <span>Memoria persistente</span>
            <span className="font-mono text-white">{data.memoryCount}</span>
          </div>
          <div className="flex items-center justify-between text-[0.7rem] text-[#9fb0c6]">
            <span>Comandos propios</span>
            <span className="font-mono text-white">{data.commandCount}</span>
          </div>
        </div>
      </section>

      <section className="hud-panel p-4">
        <p className="hud-label">Habilidades más usadas</p>
        {data.topSkills.length === 0 ? (
          <p className="mt-3 text-xs leading-relaxed text-[#7d90a8]">
            Sin datos todavía. Envía tu primera orden y aquí verás el ranking de módulos.
          </p>
        ) : (
          <ul className="mt-3 space-y-2.5">
            {data.topSkills.map((skill) => (
              <li key={skill.skillKey}>
                <div className="flex items-center justify-between text-[0.7rem]">
                  <span className="font-mono uppercase tracking-wider text-[#b7c6da]">{skill.skillKey}</span>
                  <span className="font-mono text-[#7d90a8]">{skill.count}</span>
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full bg-[linear-gradient(90deg,var(--accent),rgba(245,182,66,0.85))]"
                    style={{ width: `${(skill.count / maxCount) * 100}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="hud-panel p-4">
        <p className="hud-label">Canales de datos</p>
        <ul className="mt-3 space-y-2 text-xs text-[#9fb0c6]">
          {[
            { name: "PostgreSQL / Drizzle", icon: "shield" as const, state: "conectado" },
            { name: "Open-Meteo · clima", icon: "globe" as const, state: "externo" },
            { name: "Wikipedia ES", icon: "globe" as const, state: "externo" },
            { name: "Web Speech API", icon: "mic" as const, state: "navegador" },
            { name: "Síntesis de voz", icon: "bolt" as const, state: "navegador" },
          ].map((channel) => (
            <li key={channel.name} className="flex items-center gap-2">
              <span className="accent-text">
                <Icon name={channel.icon} size={14} />
              </span>
              <span className="flex-1">{channel.name}</span>
              <span className="font-mono text-[0.6rem] uppercase tracking-widest text-[#5f7288]">{channel.state}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
