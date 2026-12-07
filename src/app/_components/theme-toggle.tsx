"use client";

import { Popover } from "@base-ui/react/popover";
import { Check, Monitor, Moon, Sun, SunMoon, type LucideIcon } from "lucide-react";
import { useEffect, useState, useSyncExternalStore } from "react";
import { cn } from "@/shared/ui/lib/utils";
import { THEME_COLORS, THEME_LABELS, THEME_PREFERENCES, THEME_STORAGE_KEY, parseThemePreference, resolveTheme, type ThemePreference } from "./theme";

const ICONS: Readonly<Record<ThemePreference, LucideIcon>> = { system: Monitor, light: Sun, dark: Moon };
const DARK_QUERY = "(prefers-color-scheme: dark)";
const CHANGED = "theme-change";

function readPreference(): ThemePreference {
  try {
    return parseThemePreference(localStorage.getItem(THEME_STORAGE_KEY));
  } catch {
    return "system";
  }
}

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGED, onChange);
  window.addEventListener("storage", onChange); // another tab changed it
  return () => {
    window.removeEventListener(CHANGED, onChange);
    window.removeEventListener("storage", onChange);
  };
}

function apply(preference: ThemePreference) {
  const theme = resolveTheme(preference, matchMedia(DARK_QUERY).matches);
  const root = document.documentElement;
  root.classList.toggle("dark", theme === "dark");
  root.style.colorScheme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", THEME_COLORS[theme]);
}

function choose(preference: ThemePreference) {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, preference);
  } catch {
    // Storage blocked: the theme still changes for this page.
  }
  apply(preference);
  window.dispatchEvent(new Event(CHANGED));
}

interface ThemeToggleProps {
  /** "header" on the dark header bar; "page" on the page background. */
  readonly tone?: "header" | "page";
}

/** Button that opens the three choices: light, dark, or follow the device. */
export function ThemeToggle({ tone = "header" }: ThemeToggleProps) {
  // null on the server and during hydration: the stored choice is only known in the browser.
  const preference = useSyncExternalStore(subscribe, readPreference, () => null);
  const [open, setOpen] = useState(false);

  // While on «Sistema», follow the device when it switches (e.g. at sunset).
  useEffect(() => {
    if (preference !== "system") return;
    const media = matchMedia(DARK_QUERY);
    const follow = () => apply("system");
    media.addEventListener("change", follow);
    return () => media.removeEventListener("change", follow);
  }, [preference]);

  const Icon = preference ? ICONS[preference] : SunMoon;
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger
        aria-label="Tema de color"
        className={cn(
          "grid size-10 place-items-center rounded-full outline-none focus-visible:ring-2",
          tone === "header"
            ? "text-brand-foreground focus-visible:ring-brand-accent data-[popup-open]:bg-white/10 hover:bg-white/10"
            : "text-foreground focus-visible:ring-ring/50 hover:bg-muted data-[popup-open]:bg-muted",
        )}
      >
        <Icon className="size-5" aria-hidden />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner sideOffset={8} align="end" collisionPadding={12} className="z-50">
          <Popover.Popup className="bg-popover text-popover-foreground grid w-48 gap-1 rounded-xl border p-1.5 shadow-lg transition-opacity data-[ending-style]:opacity-0 data-[starting-style]:opacity-0">
            <Popover.Title className="text-muted-foreground px-2.5 pt-1 pb-0.5 text-xs font-semibold">Tema</Popover.Title>
            {THEME_PREFERENCES.map((option) => {
              const OptionIcon = ICONS[option];
              const selected = option === preference;
              return (
                <button
                  key={option}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => {
                    choose(option);
                    // One choice is all there is to do here: close and return focus to the button.
                    setOpen(false);
                  }}
                  className={cn(
                    "focus-visible:ring-ring/50 flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm outline-none focus-visible:ring-3",
                    selected ? "bg-primary/10 text-primary font-semibold" : "hover:bg-muted",
                  )}
                >
                  <OptionIcon className="size-4" aria-hidden />
                  <span className="flex-1 text-left">{THEME_LABELS[option]}</span>
                  {selected ? <Check className="size-4" aria-hidden /> : null}
                </button>
              );
            })}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
