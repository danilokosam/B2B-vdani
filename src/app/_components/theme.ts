/**
 * Light / dark theme (ADR-0026). The choice lives in the browser
 * (localStorage), not in a cookie: reading cookies on the server would make
 * every page dynamic and lose partial prerendering. A tiny inline script
 * applies it before the first paint, so the page never flashes the wrong theme.
 */

export const THEME_PREFERENCES = ["system", "light", "dark"] as const;
export type ThemePreference = (typeof THEME_PREFERENCES)[number];
export type Theme = Exclude<ThemePreference, "system">;

export const THEME_STORAGE_KEY = "theme";

/** Browser bar colour: the header colour of each theme (--brand in globals.css). */
export const THEME_COLORS: Readonly<Record<Theme, string>> = { light: "#1c2141", dark: "#121620" };

export const THEME_LABELS: Readonly<Record<ThemePreference, string>> = { system: "Sistema", light: "Claro", dark: "Oscuro" };

export function parseThemePreference(stored: string | null | undefined): ThemePreference {
  return THEME_PREFERENCES.find((preference) => preference === stored) ?? "system";
}

export function resolveTheme(preference: ThemePreference, prefersDark: boolean): Theme {
  if (preference === "system") return prefersDark ? "dark" : "light";
  return preference;
}

/** Same rules as above, as plain ES5 for the inline <script>; it must never throw (blocked storage). */
export const THEME_INIT_SCRIPT = `try{var p=null;try{p=localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)})}catch(e){}var d=p==="dark"||(p!=="light"&&matchMedia("(prefers-color-scheme: dark)").matches);var r=document.documentElement;r.classList.toggle("dark",d);r.style.colorScheme=d?"dark":"light"}catch(e){}`;
