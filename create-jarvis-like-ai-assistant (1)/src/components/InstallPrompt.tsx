"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/Icon";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

export function InstallPrompt() {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [visible, setVisible] = useState(false);
  const [iosHelp, setIosHelp] = useState(false);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    }

    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    if (standalone) {
      setInstalled(true);
      return;
    }

    const isIos = /iphone|ipad|ipod/i.test(window.navigator.userAgent);
    const dismissed = window.localStorage.getItem("jarvis-install-dismissed") === "1";
    if (dismissed) return;

    const onPrompt = (event: Event) => {
      event.preventDefault();
      setDeferred(event as BeforeInstallPromptEvent);
      setVisible(true);
    };
    const onInstalled = () => {
      setInstalled(true);
      setVisible(false);
      setDeferred(null);
    };

    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);

    if (isIos) {
      setIosHelp(true);
      setVisible(true);
    }

    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const dismiss = () => {
    setVisible(false);
    setIosHelp(false);
    if (typeof window !== "undefined") window.localStorage.setItem("jarvis-install-dismissed", "1");
  };

  const install = async () => {
    if (!deferred) {
      setIosHelp(true);
      return;
    }
    await deferred.prompt();
    const choice = await deferred.userChoice;
    if (choice.outcome === "accepted") {
      setInstalled(true);
      setVisible(false);
    }
    setDeferred(null);
  };

  if (installed || !visible) return null;

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(4.25rem+env(safe-area-inset-bottom))] z-50 flex justify-center px-3 lg:bottom-4 lg:justify-end lg:pr-6">
      <div className="pointer-events-auto w-full max-w-sm rounded-2xl border border-[rgb(var(--accent-rgb)/0.45)] bg-[rgba(6,12,22,0.96)] p-3 shadow-[0_18px_50px_rgba(2,6,16,0.7)] backdrop-blur-xl">
        <div className="flex items-start gap-2.5">
          <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-[rgb(var(--accent-rgb)/0.45)] bg-[rgb(var(--accent-rgb)/0.12)] accent-text">
            <Icon name="download" size={16} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-white">Instalar J.A.R.V.I.S.</p>
            <p className="mt-0.5 text-[0.7rem] leading-relaxed text-[#9fb0c6]">
              {iosHelp
                ? "En iPhone: toca Compartir (□↑) y elige «Añadir a pantalla de inicio»."
                : "Añádelo a tu pantalla de inicio: se abre a pantalla completa, con icono y micrófono."}
            </p>
            <div className="mt-2 flex gap-2">
              <button type="button" onClick={() => void install()} className="accent-btn px-3 py-1.5 text-xs">
                Instalar
              </button>
              <button type="button" onClick={dismiss} className="ghost-btn !px-3 !py-1.5 text-xs">
                Ahora no
              </button>
            </div>
          </div>
          <button type="button" onClick={dismiss} aria-label="Cerrar" className="text-[#5f7288] transition hover:text-white">
            <Icon name="close" size={14} />
          </button>
        </div>
      </div>
    </div>
  );
}
