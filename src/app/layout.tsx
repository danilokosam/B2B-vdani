import type { Metadata, Viewport } from "next";
import { Figtree } from "next/font/google";
import "./globals.css";

// Variable name matches the token declared in globals.css (shadcn/ui theme).
// Figtree: friendly and very legible at small sizes, with clear figures for
// prices and quantities; self-hosted by next/font (no request to Google at runtime).
// Only the "latin" subset: it already covers Spanish (á, é, ñ, ü, ¿, ¡) and €,
// and every preloaded subset is one more file before the first paint.
const fontSans = Figtree({ variable: "--font-sans", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "Portal mayorista", template: "%s · Portal mayorista" },
  description: "Pedidos mayoristas y gestión de la distribución.",
  // The portal is private to approved B2B customers.
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#3b2a22",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className={`${fontSans.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
