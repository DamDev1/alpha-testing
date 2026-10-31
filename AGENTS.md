<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Project Agent Rules

Modular rule guidelines for this workspace are organized in `.agents/rules/`:
- [coding-standards.md](file:///c:/Users/HomePC/Documents/trading/.agents/rules/coding-standards.md): Strict TypeScript types, interface contracts, and route stability.
- [codebase-architecture.md](file:///c:/Users/HomePC/Documents/trading/.agents/rules/codebase-architecture.md): Server Components, modular UI primitives, and type verification.
- [security-and-credentials.md](file:///c:/Users/HomePC/Documents/trading/.agents/rules/security-and-credentials.md): Protection of MT5 credentials, MongoDB URIs, and environment variable enforcement.
- [trading-safety.md](file:///c:/Users/HomePC/Documents/trading/.agents/rules/trading-safety.md): MT5 worker error handling, order parameter validation, and fail-safe recovery.
