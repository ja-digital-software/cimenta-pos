import type { Metadata } from "next";
import "./globals.css";
import { APP_CONFIG } from "@/config/app.config";

export const metadata: Metadata = {
  title: `${APP_CONFIG.nombreSoftware} | ${APP_CONFIG.subtituloSoftware} — ${APP_CONFIG.firmaDesarrolladora}`,
  description: `${APP_CONFIG.esloganSoftware}. ${APP_CONFIG.subtituloSoftware} desarrollado por ${APP_CONFIG.firmaDesarrolladora}.`,
  applicationName: APP_CONFIG.nombreCompletoSoftware,
  authors: [{ name: APP_CONFIG.firmaDesarrolladora }],
  manifest: "/manifest.json",
  icons: {
    icon: "/icon-192.svg",
    apple: "/icon-192.svg",
  },
};

import ModalScrollController from "@/components/ModalScrollController";

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es">
      <body className="min-h-screen bg-[#F8F9FA] text-slate-900 selection:bg-blue-700 selection:text-white">
        <ModalScrollController />
        {children}
      </body>
    </html>
  );
}
