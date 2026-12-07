import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PAGE_SKELETON_VARIANTS, PageSkeleton } from "./page-skeleton";

const render = (variant?: (typeof PAGE_SKELETON_VARIANTS)[number]) => renderToStaticMarkup(createElement(PageSkeleton, variant ? { variant } : {}));

describe("PageSkeleton", () => {
  it("keeps the header bar while the page loads, so navigation never loses it", () => {
    const html = render();
    expect(html).toMatch(/<header[^>]*bg-brand/);
    expect(html).toContain("Portal mayorista");
    expect(html).toContain("view-transition-name:site-header");
  });

  it("keeps the side menu column still, at the same width as the real one", () => {
    const html = render();
    expect(html).toContain("view-transition-name:site-sidebar");
    expect(html).toMatch(/<aside[^>]*lg:w-16[^>]*xl:w-60/);
  });

  it("announces loading to screen readers and offers nothing to click", () => {
    const html = render("list");
    expect(html).toContain('role="status"');
    expect(html).toContain("Cargando");
    expect(html).not.toMatch(/<a |<button/);
  });

  it("draws the shape of each kind of page", () => {
    const shapes = PAGE_SKELETON_VARIANTS.map((variant) => render(variant).match(/data-skeleton="([a-z]+)"/)?.[1]);
    expect(shapes).toEqual([...PAGE_SKELETON_VARIANTS]);
  });
});
