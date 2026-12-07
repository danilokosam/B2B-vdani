import type { Metadata, Viewport } from "next";
import { Figtree } from "next/font/google";
import { THEME_COLORS, THEME_INIT_SCRIPT } from "./_components/theme";
import "./globals.css";

// Variable name matches the token declared in globals.css (shadcn/ui theme).
// Figtree: friendly and very legible at small sizes, with clear figures for
// prices and quantities; self-hosted by next/font (no request to Google at runtime).
// Only the "latin" subset: it already covers Spanish (á, é, ñ, ü, ¿, ¡) and €,
// and every preloaded subset is one more file before the first paint.
const fontSans = Figtree({ variable: "--font-sans", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "Portal mayorista", template: "%s · Portal mayorista" },
  description: "Del obrador a tu negocio: pedidos mayoristas de producto artesano con tus precios, tu día de entrega y cada pedido seguido hasta tu puerta.",
  // The portal is private to approved B2B customers.
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: THEME_COLORS.light },
    { media: "(prefers-color-scheme: dark)", color: THEME_COLORS.dark },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // suppressHydrationWarning: the theme script sets the "dark" class before React hydrates.
    <html lang="es" className={`${fontSans.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        {/* Applies the saved theme before the first paint (no flash of the wrong theme). */}
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
