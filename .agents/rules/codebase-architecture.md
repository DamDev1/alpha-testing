# Codebase Architecture & Component Design

## Component Architecture & State
- **Server Components by Default**: All layout and page wrappers should default to React Server Components where feasible.
- **Leaf Client Components**: Isolate `'use client'` directives strictly to interactive leaf components (e.g. form controls, animated widgets, interactive tables) to minimize client bundle overhead.
- **Global State**: Use React Context (`context/AuthContext.tsx`, `context/TradingContext.tsx`) for system-wide state like user authentication, theme, and real-time socket events.

## Reusable UI Design
- **Extract UI Primitives**: Extract repetitive UI structures (buttons, modal dialogs, inputs, form controls, metric cards) into modular, reusable components inside `components/ui/` rather than duplicating markup across views.
- **Consistent Visual Language**: Adhere to theme CSS variables (`surface-base`, `surface-card`, `btn-cta`, `text-theme-primary`, `badge-profit`) for all UI additions.

## Quality & Type Verification
- **Verification Rule**: Always run TypeScript type-checking (`npx tsc --noEmit`) to confirm zero compilation or type regressions before completing tasks.
