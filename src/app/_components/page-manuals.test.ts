import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { manualImages, manualTexts, pngSize, unsupportedPdfCharacters } from "@/shared/ui/lib/manual";
import { renderManualPdf } from "@/shared/ui/manual/manual-pdf";
import { helpFor } from "./page-help";
import { MANUALS, manualById } from "./page-manuals";

const publicFile = (src: string) => path.join(process.cwd(), "public", src);

/** The app's own source, where every button, status and field the manuals name must exist. */
function appSource(dir = path.join(process.cwd(), "src")): string {
  return readdirSync(dir, { withFileTypes: true })
    .flatMap((entry) => {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) return [appSource(full)];
      const isCode = /\.tsx?$/.test(entry.name) && !entry.name.endsWith(".test.ts") && entry.name !== "page-manuals.ts";
      return isCode ? [readFileSync(full, "utf8")] : [];
    })
    .join("\n");
}

describe("page manuals", () => {
  it("are offered on the order screens, the same manual on the list and on each order", () => {
    expect(helpFor("/pedidos").manual?.id).toBe("pedidos-cliente");
    expect(helpFor("/pedidos/[id]").manual?.id).toBe("pedidos-cliente");
    expect(helpFor("/admin/pedidos").manual?.id).toBe("pedidos-administracion");
    expect(helpFor("/admin/pedidos/[id]").manual?.id).toBe("pedidos-administracion");
    expect(helpFor("/catalogo").manual).toBeUndefined();
  });

  it("are written for the people who see each screen", () => {
    expect(manualById("pedidos-cliente")?.audience).toBe("CUSTOMER");
    expect(manualById("pedidos-administracion")?.audience).toBe("ADMIN");
    expect(manualById("no-existe")).toBeUndefined();
  });

  it("have unique ids that work as an address and a file name", () => {
    const ids = MANUALS.map((manual) => manual.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const manual of MANUALS) {
      expect(manual.id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
      const sections = manual.sections.map((section) => section.id);
      expect(new Set(sections).size, manual.id).toBe(sections.length);
    }
  });

  it("go into detail and end with frequent questions", () => {
    for (const manual of MANUALS) {
      expect(manual.sections.length, manual.id).toBeGreaterThanOrEqual(6);
      expect(manualImages(manual).length, manual.id).toBeGreaterThanOrEqual(4);
      expect(manual.sections.at(-1)?.blocks.some((block) => block.kind === "faq"), manual.id).toBe(true);
    }
  });

  it("only use characters the PDF can print, and no empty texts", () => {
    for (const manual of MANUALS) {
      for (const text of manualTexts(manual)) {
        expect(text.trim(), manual.id).not.toBe("");
        expect(unsupportedPdfCharacters(text), text).toEqual([]);
      }
    }
  });

  it("show screenshots that exist, at their real size, with a description", () => {
    for (const manual of MANUALS) {
      for (const image of manualImages(manual)) {
        expect(image.src).toMatch(/^\/manuales\/[a-z0-9-/]+\.png$/);
        expect(image.alt.length, image.src).toBeGreaterThan(10);
        expect(pngSize(readFileSync(publicFile(image.src))), image.src).toEqual({ width: image.width, height: image.height });
      }
    }
  });

  it("name buttons, statuses and fields exactly as the screens do", () => {
    const source = appSource();
    for (const manual of MANUALS) {
      const quoted = manualTexts(manual).flatMap((text) => [...text.matchAll(/«([^»]+)»/g)].map((match) => match[1] ?? ""));
      expect(quoted.length, manual.id).toBeGreaterThan(10);
      // A «name» may also point to another section of the same manual.
      const sections = new Set(manual.sections.map((section) => section.title));
      expect(quoted.filter((name) => !source.includes(name) && !sections.has(name)), manual.id).toEqual([]);
    }
  });

  it("render as a PDF with their screenshots", async () => {
    for (const manual of MANUALS) {
      const bytes = await renderManualPdf(manual, async (src) => readFileSync(publicFile(src)));
      expect(Buffer.from(bytes.subarray(0, 5)).toString("latin1"), manual.id).toBe("%PDF-");
      expect(bytes.length, manual.id).toBeGreaterThan(50_000);
    }
  }, 60_000);
});
