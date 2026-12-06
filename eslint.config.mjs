import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import boundaries from "eslint-plugin-boundaries";

/**
 * Architecture boundaries (see ARCHITECTURE.md and ADR-0001).
 *
 * Element types map folders to architectural layers. The dependency policy is
 * "disallow unless explicitly allowed", so a new kind of import has to be a
 * conscious, reviewed decision in this file.
 */
const architectureElements = [
  { type: "app", pattern: "src/app", partialMatch: false },
  { type: "server", pattern: "src/server", partialMatch: false },
  { type: "kernel", pattern: "src/shared/kernel", partialMatch: false },
  { type: "config", pattern: "src/shared/config", partialMatch: false },
  { type: "shared-infrastructure", pattern: "src/shared/infrastructure", partialMatch: false },
  { type: "ui", pattern: "src/shared/ui", partialMatch: false },
  { type: "domain", pattern: "src/modules/*/domain", partialMatch: false, capture: ["module"] },
  { type: "application", pattern: "src/modules/*/application", partialMatch: false, capture: ["module"] },
  // Table definitions: listed before "infrastructure" so they match first. Other modules may
  // import them only to declare foreign keys (see ADR-0015).
  { type: "persistence-schema", pattern: "src/modules/*/infrastructure/persistence", partialMatch: false, capture: ["module"] },
  { type: "infrastructure", pattern: "src/modules/*/infrastructure", partialMatch: false, capture: ["module"] },
  { type: "presentation", pattern: "src/modules/*/presentation", partialMatch: false, capture: ["module"] },
  // A module's public API (src/modules/<name>/index.ts): the only entry point other
  // modules and routes may import. Listed last so the layer folders above match first.
  { type: "module-api", pattern: "src/modules/*", partialMatch: false, capture: ["module"] },
];

const sameModule = (...types) =>
  types.map((type) => ({ element: { type, captured: { module: "{{ from.element.captured.module }}" } } }));

const local = (...types) => types.map((type) => ({ element: { type } }));

const external = (...sources) => sources.map((source) => ({ module: { origin: "external", source } }));

// Frameworks and libraries that must never reach the domain or the kernel.
const LAYER_POLICIES = [
  // ---- Inner layers: pure TypeScript, no third-party code -------------------
  { from: { element: { type: "kernel" } }, allow: { to: local("kernel") } },
  {
    from: { element: { type: "domain" } },
    allow: { to: [...local("kernel"), ...sameModule("domain")] },
  },
  {
    from: { element: { type: "application" } },
    allow: {
      to: [
        ...local("kernel", "module-api"),
        ...sameModule("domain", "application"),
        // Input schemas are part of the use-case contract.
        ...external("zod"),
      ],
    },
  },
  // ---- Adapters ---------------------------------------------------------------
  {
    from: { element: { type: "infrastructure" } },
    allow: {
      to: [
        ...local("kernel", "config", "shared-infrastructure", "module-api"),
        ...sameModule("domain", "application", "infrastructure"),
        ...local("persistence-schema"),
        { module: { origin: "external" } },
      ],
    },
  },
  {
    from: { element: { type: "persistence-schema" } },
    allow: { to: [...local("kernel", "persistence-schema"), ...external("drizzle-orm")] },
  },
  {
    from: { element: { type: "presentation" } },
    allow: {
      to: [
        ...local("kernel", "ui", "module-api"),
        ...sameModule("domain", "application", "presentation"),
        { module: { origin: "external" } },
      ],
    },
  },
  {
    from: { element: { type: "module-api" } },
    allow: {
      to: [
        ...local("kernel"),
        ...sameModule("domain", "application", "infrastructure", "persistence-schema", "presentation"),
      ],
    },
  },
  // ---- Shared technical layers ----------------------------------------------
  { from: { element: { type: "config" } }, allow: { to: [...local("kernel", "config"), ...external("zod", "server-only")] } },
  {
    from: { element: { type: "shared-infrastructure" } },
    allow: { to: [...local("kernel", "config", "shared-infrastructure"), { module: { origin: "external" } }] },
  },
  {
    from: { element: { type: "ui" } },
    allow: { to: [...local("kernel", "ui"), { module: { origin: "external" } }] },
  },
  // ---- Composition root and delivery mechanism -------------------------------
  {
    from: { element: { type: "server" } },
    allow: {
      to: [
        // The composition root chooses concrete adapters, so it may import them directly.
        ...local("kernel", "config", "shared-infrastructure", "server", "module-api", "infrastructure", "application"),
        { module: { origin: "external" } },
      ],
    },
  },
  {
    // Routes reach business logic only through the composition root and public module APIs,
    // and render module UI components (presentation). Server Actions live in src/app.
    from: { element: { type: "app" } },
    allow: {
      to: [
        ...local("app", "server", "module-api", "presentation", "ui", "kernel", "config"),
        { module: { origin: "external" } },
      ],
    },
  },
  // Node.js built-ins are fine outside the pure layers.
  {
    from: { element: { types: ["infrastructure", "persistence-schema", "shared-infrastructure", "server", "app", "config"] } },
    allow: { to: { module: { origin: "core" } } },
  },
];

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    files: ["src/**/*.{ts,tsx}"],
    plugins: { boundaries },
    settings: {
      "boundaries/elements": architectureElements,
      "import/resolver": { typescript: { alwaysTryTypes: true, project: "./tsconfig.json" } },
    },
    rules: {
      "boundaries/dependencies": [
        "error",
        {
          default: "disallow",
          checkAllOrigins: true,
          policies: LAYER_POLICIES,
          message:
            "Architecture violation: '{{ from.element.types.[0] }}' may not import '{{ dependency.source }}'. See ARCHITECTURE.md (dependency rules).",
        },
      ],
      "boundaries/no-unknown-files": "error",
    },
  },
  {
    // src/proxy.ts is a Next.js entry point outside src/app; it may only delegate to the server layer.
    files: ["src/proxy.ts"],
    rules: {
      "boundaries/no-unknown-files": "off",
      "no-restricted-imports": ["error", { patterns: [{ regex: "^@/(?!server/)", message: "proxy.ts may only import from @/server." }] }],
    },
  },
  {
    files: ["**/*.{ts,tsx,mts}"],
    rules: {
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }],
      "@typescript-eslint/consistent-type-imports": ["error", { prefer: "type-imports" }],
      eqeqeq: ["error", "always"],
      "no-console": ["warn", { allow: ["warn", "error"] }],
    },
  },
  {
    // Tests colocated with source code are allowed to import test tooling.
    files: ["src/**/*.test.ts"],
    rules: { "boundaries/dependencies": "off", "boundaries/no-unknown-files": "off" },
  },
  globalIgnores([".next/**", "out/**", "build/**", "coverage/**", "next-env.d.ts", "supabase/**", "playwright-report/**", "test-results/**"]),
]);

export default eslintConfig;
