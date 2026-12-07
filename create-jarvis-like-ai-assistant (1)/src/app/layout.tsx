import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { AppShell } from "@/components/AppShell";
import { getEnabledSkillKeys, getSettings } from "@/lib/settings";
import "./globals.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "J.A.R.V.I.S. · Asistente Neural",
  description:
    "Asistente de voz estilo Jarvis: configurable, con memoria persistente, 19 habilidades y empaquetado APK/PWA.",
  manifest: "/manifest.webmanifest",
  applicationName: "J.A.R.V.I.S.",
  appleWebApp: { capable: true, statusBarStyle: "black-translucent", title: "J.A.R.V.I.S." },
  icons: {
    icon: [{ url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" }],
    apple: [{ url: "/icons/icon-512.png", sizes: "512x512" }],
  },
};

export const viewport: Viewport = {
  themeColor: "#04070f",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const [settings, enabledSkills] = await Promise.all([getSettings(), getEnabledSkillKeys()]);

  return (
    <html lang="es" data-accent={settings.accent}>
      <body className="antialiased">
        <AppShell
          persona={settings.persona}
          userName={settings.userName}
          language={settings.language}
          activeSkills={enabledSkills.size}
          totalSkills={19}
        >
          {children}
        </AppShell>
      </body>
    </html>
  );
}
