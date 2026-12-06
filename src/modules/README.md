# Business modules

Each business capability lives in its own folder. Modules are created in the
milestone that implements them (see ROADMAP.md); none exist yet in Milestone 0.

```
src/modules/<module>/
  domain/          Entities, value objects, business rules. Pure TypeScript.
  application/     Use cases and the ports (interfaces) they need.
  infrastructure/  Adapters implementing ports (Drizzle repositories, Resend, PDF...).
    persistence/   <name>.schema.ts files picked up by drizzle-kit.
  presentation/    Server Actions, view models, module-specific React components.
  index.ts         Public API. The ONLY file other modules or routes may import.
```

Planned modules: `identity`, `customers`, `catalog`, `pricing`, `orders`,
`preparation`, `delivery`, `notifications`.

The allowed imports are enforced by `eslint-plugin-boundaries`
(`eslint.config.mjs`) and verified by `tests/architecture/boundaries.test.ts`.
See ARCHITECTURE.md for the full rules.
