"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Icon, type IconName } from "@/components/Icon";
import { InstallPrompt } from "@/components/InstallPrompt";

type NavItem = { href: string; label: string; icon: IconName; hint: string };

const NAV: NavItem[] = [
  { href: "/", label: "Consola", icon: "console", hint: "Voz y órdenes" },
  { href: "/skills", label: "Habilidades", icon: "skills", hint: "Módulos" },
  { href: "/memory", label: "Memoria", icon: "memory", hint: "Datos y notas" },
  { href: "/settings", label: "Ajustes", icon: "settings", hint: "Configuración" },
  { href: "/build", label: "APK", icon: "build", hint: "Empaquetado" },
];

export function AppShell({
  children,
  persona,
  userName,
  language,
  activeSkills,
  totalSkills,
}: {
  children: ReactNode;
  persona: string;
  userName: string;
  language: string;
  activeSkills: number;
  totalSkills: number;
}) {
  const pathname = usePathname();
  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

  return (
    <div className="relative min-h-dvh">
      <div className="pointer-events-none fixed inset-0 hud-grid opacity-40" aria-hidden />
      <div className="safe-top relative mx-auto flex w-full max-w-[1500px] gap-6 px-3 pb-[calc(6.75rem+env(safe-area-inset-bottom))] pt-3 sm:px-5 sm:pt-4 lg:pb-8 lg:pt-6">
        {/* Sidebar escritorio */}
        <aside className="sticky top-6 hidden h-[calc(100dvh-3rem)] w-[248px] shrink-0 flex-col justify-between rounded-3xl border border-[var(--line)] bg-[var(--panel)] p-5 backdrop-blur-xl lg:flex">
          <div>
            <Link href="/" className="flex items-center gap-3">
              <span className="relative grid h-11 w-11 place-items-center rounded-2xl border border-[rgb(var(--accent-rgb)/0.45)] bg-[rgb(var(--accent-rgb)/0.12)] accent-text">
                <Icon name="spark" size={22} />
                <span className="absolute inset-0 rounded-2xl border border-[rgb(var(--accent-rgb)/0.25)] pulse-ring" />
              </span>
              <span>
                <span className="block font-mono text-[0.7rem] tracking-[0.3em] text-[var(--accent)]">J.A.R.V.I.S.</span>
                <span className="block text-sm font-semibold text-white">Asistente Neural</span>
              </span>
            </Link>

            <nav className="mt-7 space-y-1.5">
              {NAV.map((item) => {
                const active = isActive(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`group flex items-center gap-3 rounded-xl border px-3 py-2.5 text-sm transition-all ${
                      active
                        ? "border-[rgb(var(--accent-rgb)/0.5)] bg-[rgb(var(--accent-rgb)/0.14)] text-white"
                        : "border-transparent text-[#9fb0c6] hover:border-[var(--line)] hover:bg-white/[0.04] hover:text-white"
                    }`}
                  >
                    <span className={active ? "accent-text" : "text-[#7d90a8] group-hover:text-[#cfe0f5]"}>
                      <Icon name={item.icon} size={18} />
                    </span>
                    <span className="flex-1 font-medium">{item.label}</span>
                    <span className="font-mono text-[0.6rem] uppercase tracking-widest text-[#5f7288]">{item.hint}</span>
                  </Link>
                );
              })}
            </nav>

            <div className="mt-7 rounded-2xl border border-[var(--line)] bg-black/25 p-3">
              <p className="hud-label">Estado del núcleo</p>
              <div className="mt-2 space-y-2 text-xs text-[#a9bbd0]">
                <div className="flex items-center justify-between">
                  <span>Personalidad</span>
                  <span className="font-mono uppercase accent-text">{persona}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span>Operador</span>
                  <span className="font-mono text-white">{userName}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span>Idioma</span>
                  <span className="font-mono text-white">{language}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span>Habilidades</span>
                  <span className="font-mono text-white">
                    {activeSkills}/{totalSkills}
                  </span>
                </div>
              </div>
              <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-[var(--accent)] transition-all"
                  style={{ width: `${totalSkills ? Math.round((activeSkills / totalSkills) * 100) : 0}%` }}
                />
              </div>
            </div>
          </div>

          <p className="font-mono text-[0.6rem] leading-relaxed tracking-wider text-[#5f7288]">
            v1.0.0 · ENGINE LOCAL
            <br />
            POSTGRES · DRIZZLE · NEXT
          </p>
        </aside>

        {/* Contenido */}
        <main className="min-w-0 flex-1">
          <header className="mb-4 flex items-center justify-between rounded-2xl border border-[var(--line)] bg-[var(--panel)] px-4 py-3 backdrop-blur-xl lg:hidden">
            <Link href="/" className="flex items-center gap-2">
              <span className="grid h-8 w-8 place-items-center rounded-xl border border-[rgb(var(--accent-rgb)/0.45)] bg-[rgb(var(--accent-rgb)/0.12)] accent-text">
                <Icon name="spark" size={16} />
              </span>
              <span className="font-mono text-xs tracking-[0.25em] accent-text">J.A.R.V.I.S.</span>
            </Link>
            <span className="hud-chip">{activeSkills} skills</span>
          </header>
          {children}
        </main>
      </div>

      <InstallPrompt />

      {/* Navegación móvil */}
      <nav className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-[var(--line)] bg-[rgba(4,7,15,0.94)] px-2 backdrop-blur-xl lg:hidden">
        <div className="mx-auto flex max-w-lg items-stretch justify-between">
          {NAV.map((item) => {
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex flex-1 flex-col items-center gap-1 py-2.5 text-[0.6rem] font-medium transition-colors ${
                  active ? "accent-text" : "text-[#7d90a8]"
                }`}
              >
                <Icon name={item.icon} size={19} />
                {item.label}
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
