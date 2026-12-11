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

const THEME_BOOT_SCRIPT = `(function(){try{var r=document.documentElement;if(window.localStorage.getItem("cimenta_pos_theme")==="dark"){r.classList.add("dark");r.style.colorScheme="dark";}if(!window.cimentaDesktop){var z=parseFloat(window.localStorage.getItem("cimenta_pos_zoom")||"1");if(!isNaN(z)&&z>=0.65&&z<=1.3&&z!==1){r.style.zoom=String(z);}}}catch(e){}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
      </head>
      <body className="min-h-screen bg-[#F8F9FA] text-slate-900 dark:bg-[#0B1120] dark:text-slate-100 selection:bg-blue-700 selection:text-white transition-colors duration-200">
        <ModalScrollController />
        {children}
      </body>
    </html>
  );
}
