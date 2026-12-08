<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Scope & Guardrails: UI/UX Redesign

When modifying UI, layout, styles, or components in this repository:
- Restrict changes to visual presentation, layout, navigation, typography, color, spacing, component consistency, and responsive behavior.
- Keep all business logic, loss/depreciation formulas (`src/lib/calc/`), database schema/migrations/RLS, auth/role separation, offline storage/sync (Dexie/outbox), and core user workflows intact.
- Before editing any page or shared UI component, read [docs/redesign-guidelines.md](docs/redesign-guidelines.md) for the page-specific checklist, the 10 standardized UI components, and post-redesign verification criteria.
