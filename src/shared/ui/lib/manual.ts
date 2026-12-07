/**
 * A page manual (ADR-0034): a detailed guide to one screen, written once as
 * data and shown both in a window inside the app and as a downloadable PDF,
 * so the two can never disagree.
 */

export interface ManualTerm {
  /** A status, a button or a field, as the screen names it. */
  readonly term: string;
  readonly text: string;
}

export interface ManualQuestion {
  readonly question: string;
  /** The short answer and why. */
  readonly answer: string;
  /** Cases or options, as a list. */
  readonly points?: readonly string[];
  /** What to do, as numbered steps. */
  readonly steps?: readonly string[];
}

export type ManualBlock =
  | { readonly kind: "text"; readonly text: string }
  /** Numbered steps to do something. */
  | { readonly kind: "steps"; readonly items: readonly string[] }
  | { readonly kind: "list"; readonly items: readonly string[] }
  /** Names and what they mean: statuses, buttons, fields. */
  | { readonly kind: "terms"; readonly items: readonly ManualTerm[] }
  /** A screenshot from /public; width and height are its real size in pixels. */
  | { readonly kind: "image"; readonly src: string; readonly alt: string; readonly caption: string; readonly width: number; readonly height: number }
  /** Something worth remembering, shown highlighted. */
  | { readonly kind: "tip"; readonly text: string }
  | { readonly kind: "faq"; readonly items: readonly ManualQuestion[] };

export type ManualImage = Extract<ManualBlock, { kind: "image" }>;

export interface ManualSection {
  readonly id: string;
  readonly title: string;
  readonly blocks: readonly ManualBlock[];
}

export interface Manual {
  /** Also the PDF address and file name: lowercase words and hyphens. */
  readonly id: string;
  readonly title: string;
  /** Who may download it; an admin manual describes screens customers do not have. */
  readonly audience: "CUSTOMER" | "ADMIN";
  readonly summary: string;
  readonly sections: readonly ManualSection[];
}

export const manualPdfHref = (manual: Pick<Manual, "id">): string => `/manuales/${manual.id}`;

function blockTexts(block: ManualBlock): string[] {
  switch (block.kind) {
    case "text":
    case "tip":
      return [block.text];
    case "steps":
    case "list":
      return [...block.items];
    case "terms":
      return block.items.flatMap((item) => [item.term, item.text]);
    case "image":
      return [block.alt, block.caption];
    case "faq":
      return block.items.flatMap((item) => [item.question, item.answer, ...(item.points ?? []), ...(item.steps ?? [])]);
  }
}

/** Every text a reader sees, in reading order. */
export function manualTexts(manual: Manual): string[] {
  return [manual.title, manual.summary, ...manual.sections.flatMap((section) => [section.title, ...section.blocks.flatMap(blockTexts)])];
}

export function manualImages(manual: Manual): ManualImage[] {
  return manual.sections.flatMap((section) => section.blocks.filter((block): block is ManualImage => block.kind === "image"));
}

// The PDF uses the built-in Helvetica, which prints Windows-1252 only: Latin-1 plus these signs.
const WIN_ANSI_EXTRAS = new Set("€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ");

/** Characters the PDF font cannot print (they would come out as blanks or garbage). */
export function unsupportedPdfCharacters(text: string): string[] {
  return [...text].filter((char) => {
    const code = char.codePointAt(0) ?? 0;
    const latin1 = (code >= 0x20 && code <= 0x7e) || (code >= 0xa0 && code <= 0xff);
    return !latin1 && !WIN_ANSI_EXTRAS.has(char);
  });
}

/**
 * The section being read: the last one whose heading has reached the top of
 * the reading area. At the very end it is the last section, whose heading
 * may never reach the top when the section is shorter than the window.
 */
export function sectionBeingRead(headings: readonly { readonly id: string; readonly top: number }[], viewTop: number, atBottom: boolean): string {
  if (atBottom) return headings.at(-1)?.id ?? "";
  let reading = headings[0]?.id ?? "";
  for (const heading of headings) if (heading.top <= viewTop) reading = heading.id;
  return reading;
}

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

/** Width and height from a PNG header, or null if the bytes are not a PNG. */
export function pngSize(bytes: Uint8Array): { width: number; height: number } | null {
  if (bytes.length < 24 || PNG_SIGNATURE.some((value, index) => bytes[index] !== value)) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return { width: view.getUint32(16), height: view.getUint32(20) };
}
