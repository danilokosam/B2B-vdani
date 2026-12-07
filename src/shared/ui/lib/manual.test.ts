import { describe, expect, it } from "vitest";
import { manualImages, manualPdfHref, manualTexts, pngSize, sectionBeingRead, unsupportedPdfCharacters, type Manual } from "./manual";

const manual: Manual = {
  id: "pedidos-prueba",
  title: "Pedidos",
  audience: "CUSTOMER",
  summary: "Resumen.",
  sections: [
    {
      id: "uno",
      title: "Primera parte",
      blocks: [
        { kind: "text", text: "Un párrafo." },
        { kind: "steps", items: ["Abre el pedido.", "Pulsa «Repetir pedido»."] },
        { kind: "terms", items: [{ term: "Pendiente", text: "Aún no lo hemos confirmado." }] },
        { kind: "image", src: "/manuales/a.png", alt: "La lista", caption: "Así se ve.", width: 10, height: 5 },
        { kind: "tip", text: "Un consejo." },
        { kind: "faq", items: [{ question: "¿Puedo?", answer: "Sí.", points: ["Un caso."], steps: ["Un paso."] }] },
      ],
    },
  ],
};

describe("manual", () => {
  it("downloads from its own address", () => {
    expect(manualPdfHref(manual)).toBe("/manuales/pedidos-prueba");
  });

  it("lists every text a reader sees, in order", () => {
    expect(manualTexts(manual)).toEqual([
      "Pedidos",
      "Resumen.",
      "Primera parte",
      "Un párrafo.",
      "Abre el pedido.",
      "Pulsa «Repetir pedido».",
      "Pendiente",
      "Aún no lo hemos confirmado.",
      "La lista",
      "Así se ve.",
      "Un consejo.",
      "¿Puedo?",
      "Sí.",
      "Un caso.",
      "Un paso.",
    ]);
  });

  it("lists its images", () => {
    expect(manualImages(manual).map((image) => image.src)).toEqual(["/manuales/a.png"]);
  });

  it("accepts Spanish text and typographic signs the PDF font can print", () => {
    expect(unsupportedPdfCharacters("¿Qué pasa? «Sí» — 1,5 € · ñÑáéíóúü “ok” …")).toEqual([]);
  });

  it("finds characters the PDF font cannot print", () => {
    expect(unsupportedPdfCharacters("Pedidos → Reparto ≈ 2 kg ✓")).toEqual(["→", "≈", "✓"]);
  });

  describe("the section being read", () => {
    const headings = [
      { id: "uno", top: -300 },
      { id: "dos", top: 40 },
      { id: "tres", top: 500 },
    ];

    it("is the last one whose heading reached the top of the reading area", () => {
      expect(sectionBeingRead(headings, 60, false)).toBe("dos");
      expect(sectionBeingRead(headings, 20, false)).toBe("uno");
    });

    it("is the first one before any heading reaches the top", () => {
      expect(sectionBeingRead([{ id: "uno", top: 100 }, { id: "dos", top: 400 }], 60, false)).toBe("uno");
    });

    it("is the last one at the end, even if its heading cannot reach the top", () => {
      expect(sectionBeingRead(headings, 60, true)).toBe("tres");
    });

    it("is empty without sections", () => {
      expect(sectionBeingRead([], 60, true)).toBe("");
    });
  });

  it("reads the size of a PNG image", () => {
    // 8-byte signature, IHDR length and type, then width 640 and height 360 (big-endian).
    const header = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52, 0, 0, 2, 128, 0, 0, 1, 104]);
    expect(pngSize(header)).toEqual({ width: 640, height: 360 });
    expect(pngSize(Buffer.from("not a png"))).toBeNull();
  });
});
