import type { Metadata, Viewport } from "next";
import { Analytics } from "@vercel/analytics/react";
import { SpeedInsights } from "@vercel/speed-insights/next";

export const metadata: Metadata = {
  title: "moody.mx",
  description:
    "Blake Moody's personal website and portfolio: research, experience, projects, music, manga and photography.",
};

export const viewport: Viewport = { themeColor: "#0b0a0c", viewportFit: "cover" };

// apply the saved or system theme before first paint
const themeScript = `(function(){var m='system';try{m=localStorage.getItem('moody-theme')||'system'}catch(e){}var d=m==='dark'||(m!=='light'&&matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.dataset.theme=d?'dark':'light'})()`;

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body suppressHydrationWarning>
        {children}
        <SpeedInsights />
        <Analytics />
      </body>
    </html>
  );
}
