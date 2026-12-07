/**
 * Response headers for every page (next.config.ts). Kept free of framework
 * imports so they are unit tested.
 *
 * The Content-Security-Policy restricts framing, plugins, `<base>` and form
 * targets. It does not restrict scripts yet: a nonce-based `script-src` makes
 * every page dynamic and conflicts with partial prerendering; it is recorded
 * as pending work (PENDINGS.md). React escapes output and no user HTML is
 * rendered, which is the main XSS defence today.
 */
export const SECURITY_HEADERS: readonly { readonly key: string; readonly value: string }[] = [
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()" },
  // Two years. Browsers ignore it over plain HTTP, so local development is unaffected.
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
];
