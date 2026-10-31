# TypeScript & Architecture Standards

## Strict Typing & Safety
- **No Unchecked `any`**: Always define explicit TypeScript interfaces or types for API request/response payloads, database models, and React component props.
- **Null & Undefined Guards**: Handle optional fields explicitly, especially when reading from MongoDB or external APIs.
- **Preserve Existing Signatures**: Avoid changing existing exported function signatures, context hooks, or interface definitions unless required and coordinated across all consumers.

## Route & Component Stability
- **Preserve Existing Routes**: Do not rename, remove, or modify existing App Router routes (`app/*`) or API endpoints (`app/api/*`) without explicit confirmation.
- **Non-Breaking Refactors**: When fixing bugs or optimizing logic, preserve the existing UI behavior, form submissions, and state flow.
- **Server vs. Client Components**: Keep Server Components default where possible; use `'use client'` only when state, effects, or browser event listeners are strictly necessary.
