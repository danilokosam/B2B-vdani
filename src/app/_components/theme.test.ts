import { describe, expect, it } from "vitest";
import { THEME_COLORS, THEME_INIT_SCRIPT, THEME_STORAGE_KEY, parseThemePreference, resolveTheme } from "./theme";

describe("parseThemePreference", () => {
  it("accepts the three choices and falls back to the system setting", () => {
    expect(parseThemePreference("light")).toBe("light");
    expect(parseThemePreference("dark")).toBe("dark");
    expect(parseThemePreference("system")).toBe("system");
    for (const stored of [null, "", "blue", "DARK"]) expect(parseThemePreference(stored)).toBe("system");
  });
});

describe("resolveTheme", () => {
  it("follows the device only when the user chose «Sistema»", () => {
    expect(resolveTheme("system", true)).toBe("dark");
    expect(resolveTheme("system", false)).toBe("light");
    expect(resolveTheme("light", true)).toBe("light");
    expect(resolveTheme("dark", false)).toBe("dark");
  });
});

describe("THEME_INIT_SCRIPT", () => {
  // The script runs before the first paint, outside React: run it against a fake document.
  function run(stored: string | null, prefersDark: boolean) {
    const classes = new Set<string>();
    const root = { classList: { toggle: (name: string, on: boolean) => (on ? classes.add(name) : classes.delete(name)) }, style: { colorScheme: "" } };
    const storage = { getItem: (key: string) => (key === THEME_STORAGE_KEY ? stored : null) };
    const matchMedia = () => ({ matches: prefersDark });
    new Function("document", "localStorage", "matchMedia", THEME_INIT_SCRIPT)({ documentElement: root }, storage, matchMedia);
    return { dark: classes.has("dark"), colorScheme: root.style.colorScheme };
  }

  it("applies the saved theme, or the device's, before the page is painted", () => {
    expect(run("dark", false)).toEqual({ dark: true, colorScheme: "dark" });
    expect(run("light", true)).toEqual({ dark: false, colorScheme: "light" });
    expect(run(null, true)).toEqual({ dark: true, colorScheme: "dark" });
    expect(run("nonsense", false)).toEqual({ dark: false, colorScheme: "light" });
  });

  it("never breaks the page when storage is blocked", () => {
    const root = { classList: { toggle: () => undefined }, style: { colorScheme: "" } };
    const blocked = {
      getItem: () => {
        throw new Error("SecurityError");
      },
    };
    expect(() => new Function("document", "localStorage", "matchMedia", THEME_INIT_SCRIPT)({ documentElement: root }, blocked, () => ({ matches: false }))).not.toThrow();
  });
});

describe("THEME_COLORS", () => {
  it("gives the browser bar a colour for each theme", () => {
    expect(THEME_COLORS.light).toMatch(/^#[0-9a-f]{6}$/);
    expect(THEME_COLORS.dark).toMatch(/^#[0-9a-f]{6}$/);
  });
});
