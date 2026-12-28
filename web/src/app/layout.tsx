import type { Metadata } from "next";
import type { ReactNode } from "react";
import { ThemeProvider } from "@/components/theme-provider";
import { ToastProvider } from "@/components/ui/feedback";
import "./globals.css";

export const metadata: Metadata = {
  title: {
        default: "VELTRIX",
        template: "%s · VELTRIX",
      },
  description: "Open-source short-video publishing automation",
};

/** Sets the saved theme before first paint to avoid a flash of the wrong mode. */
const themeBootstrap = `(function(){try{var t=localStorage.getItem("reelflow-theme");var m=window.matchMedia("(prefers-color-scheme: dark)");document.documentElement.dataset.theme=t==="solar"||t==="lunar"?t:(m.matches?"lunar":"solar");}catch(e){document.documentElement.dataset.theme="lunar"}})();`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" data-theme="lunar" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBootstrap }} />
      </head>
      <body className="min-h-dvh font-sans antialiased">
        <ThemeProvider>
          <ToastProvider>
            <div aria-hidden className="aurora">
              <div className="aurora-grid" />
              <div className="aurora-blob" />
            </div>
            {children}
          </ToastProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
