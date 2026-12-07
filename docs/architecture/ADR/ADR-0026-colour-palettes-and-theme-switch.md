# ADR-0026: Colour palettes and theme switch

- **Status:** Accepted (requested by the product owner, 2026-12-07)
- **Date:** 2026-12-07
- **Supersedes:** the "obrador" palette of ADR-0021 (warm cream, paprika red)

## Context
The product owner asked for:
- a new palette based on what this kind of software uses today;
- one palette for light mode and one for dark mode;
- a button for each user to choose.

Research (2026 design roundups for B2B SaaS dashboards, dark-mode
guidelines) agreed on these points:
- **B2B colours:** sober blues and indigos that read as trustworthy,
  usually on warm neutrals so the interface does not feel cold.
- **Accents:** one strong colour for actions and a small warm accent.
- **Dark mode is now expected, done as follows:**
  - no pure black; layers get a little lighter as they rise;
  - off-white text;
  - lighter, less saturated accents, because saturated ones vibrate on
    dark surfaces.

## Decision
1. **Light, «Índigo y piedra»:**
   - background: stone white;
   - text: ink;
   - primary actions: indigo `oklch(0.5 0.2 272)`;
   - header: deep indigo;
   - brand accent: amber (monogram, avatar, the landing page's main button).
2. **Dark, «Pizarra nocturna»:**
   - surfaces: blue slate (`0.17` background, `0.21` cards, `0.23` popovers);
   - text: off-white;
   - primary: a lighter, less saturated indigo `oklch(0.72 0.13 275)`, with
     dark text on it;
   - status colours: lighter versions.
3. **Status colours** (success, warning, info, destructive) stay distinct
   from the primary colour in both themes.
4. **Contrast is tested:** `palette.test.ts` reads both palettes from
   `globals.css`. It checks every text and background pair at 4.5:1 or
   more (WCAG AA).
5. **Theme switch (`ThemeToggle`):** «Sistema» (the default, follows the
   device), «Claro» or «Oscuro». It is in the private header, the sign-in
   and registration pages and the landing page.
6. **Where the choice lives:** in `localStorage`, not in a cookie. Reading
   a cookie on the server would make every page dynamic and lose partial
   prerendering.
7. **No flash of the wrong theme:**
   - a small inline script in `<head>` (`THEME_INIT_SCRIPT`) sets the `dark`
     class and `color-scheme` before the first paint;
   - it never throws, even when storage is blocked;
   - `<html suppressHydrationWarning>` accepts the class it adds.
8. **Dark variants:** `.dark` tokens with Tailwind's `dark` variant, as
   shadcn/ui expects. No new dependency.
9. **Browser bar:** `theme-color` follows the header colour of each theme.

## Consequences
- **Device-specific choice:** the theme is saved per browser, not per
  account.
- **Script Content-Security-Policy:** if one is added (PENDINGS.md), the
  inline theme script needs its hash in `script-src`.
- **Delivery-note PDFs and e-mails** keep their own print-friendly colours.
  They do not follow the screen theme.
