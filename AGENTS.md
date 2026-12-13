# Code Labs agent instructions

## How we work
- This is a learning-first project. Discuss meaningful architecture, behavior, security and tradeoffs with the owner before implementing them. Explain what changed and why; offer the owner a chance to implement feature logic manually. AI may scaffold repetitive UI and boilerplate.
- Work in small, reviewable milestones. Do not claim placeholder features work. Preserve existing user changes and ask before materially changing agreed product decisions.
- Use TypeScript and the Next.js App Router. Use Tailwind CSS utilities first for layout, spacing, typography, color and responsive styling. Use plain CSS or CSS Modules where custom styles are needed. Do not add Sass or SCSS. Prefer server components and introduce client components only for browser interactivity. Respect accessibility, keyboard navigation, reduced motion and responsive layouts.
- Never commit secrets, real child data, or credentials. Validate all input on the server and enforce authorization server-side; hiding a button is not authorization.
- Follow established industry practices and DRY (Don't Repeat Yourself): look for existing components, styles, utilities and domain logic before adding another implementation. Extract repeated behavior or markup into focused, reusable pieces; use data-driven rendering for repeated content. Keep a single source of truth for shared rules and values. Avoid premature abstractions that make unrelated code harder to understand.
- Every phone number input must use the shared `PhoneField` with a country-code selector, including optional fields. Validate the number against the selected calling code on the server and store it in E.164 format.
- Build accessible semantic elements: use links for navigation and buttons for actions. Prefer shared primitives and design tokens, and extend them consistently. Use shadcn/ui or other Tailwind-based components when appropriate; review their code, dependencies, accessibility and fit before adoption. Never claim a library is installed until it is actually configured.

## Structure
- `src/app`: routes, layouts, route handlers and route-specific UI. Keep handlers thin.
- Use the Next.js route groups `(landing)` for public landing and discovery pages, `(auth)` for login, signup, MFA, account recovery, invite and join pages, `(account)` for account settings and security, and `(dashboard)` for workspace dashboards. Group names stay out of URLs. Preserve existing URLs when moving routes.
- Keep global styles, providers and document markup in `src/app/layout.tsx`. Give each group a shared `layout.tsx` for its page frame, and use nested layouts for dashboard role navigation. Put reusable UI in `src/components` and cross-route feature logic in `src/features`. Keep access checks close to protected data and server actions.
- Place HTTP Route Handlers in `src/app/api/<domain>`. Auth forms and authenticator requests use `src/app/api/auth`. Validate the origin of browser form posts, verify the session and permission in protected operations, and use a 303 redirect after a form POST.
- Keep issued auth links working when files move. The existing `/auth/callback` URL rewrites to `/api/auth/callback`, and `/onboarding` redirects to `/signup`. Change Supabase redirect settings before changing the callback URL sent to Supabase.
- Use the standalone `/mfa` page for roles that require verification at login. Check the shared MFA policy on the server before rendering dashboard content and keep privileged data access enforced in the database.
- Use the role-scoped `/invite/[id]` flow for teachers, school staff and guardian-issued student invitations. Reuse the shared invitation flow when adding supported roles.
- Keep reusable auth UI in `src/components/auth` and server-only auth operations in domain-specific `actions.ts` files under `src/features/auth`. Route Handlers call these operations directly. School workspace creation belongs to the school API. Keep other existing Server Actions close to their features and share domain logic when a Route Handler also needs it.
- `src/components/ui`: shared reusable primitives and adopted library components. Keep custom wrappers/compositions outside library-owned primitives where practical.
- `src/components/landing`: landing-page sections and components. Place dashboard-specific components in `src/components/dashboard` when that feature is built; use similar page/domain folders for other areas. Promote components to shared locations when genuinely reused across areas.
- `src/features/<domain>`: domain-specific components, validation, server operations and types as the application grows. Avoid speculative empty folders.
- `src/lib`: shared infrastructure and utilities. Keep server-only credentials and database code on the server.
- `src/db`: future Drizzle schema, database connection and version-controlled migrations. Review generated SQL; do not modify applied migrations. Use foreign keys, constraints and indexes deliberately.
- `public`: static assets; `docs`: architecture decisions and learning notes. Add files when needed, not in advance.

## Responsive experience
- Design and verify at mobile, tablet, laptop and desktop widths, including intermediate sizes, touch targets, overflow and readable text. Tablet, laptop and desktop should generally preserve the same layout while adapting spacing and columns as needed.
- On mobile, aim for a native-app-like experience: choose a side drawer or bottom navigation when appropriate to the feature and screen. Keep controls reachable, accessible and unobscured by safe areas. Do not force one navigation pattern onto every page; verify keyboard and touch behavior.
- Maintain light, dark and system theme support in new UI, including contrast and visible focus states. Never rely on color alone to communicate state.

## Planned integrations
- PostgreSQL via Supabase, Drizzle ORM with SQL migrations, Supabase Auth and private Supabase Storage. These are planned, not implemented. Discuss schema, sessions, authorization, RLS and storage policies before use; test cross-user access. A privileged database connection can bypass RLS and requires explicit authorization.
- Model courses, batches, enrollment and workspace access explicitly. Children, parents, teachers and admins have distinct permissions. Avoid assuming children need their own login.
- Project file metadata belongs in Postgres; project files belong in private object storage. Validate file types and size; use scoped access and plan for storage migration.
- Zustand is for shared client UI state, not the source of truth for server data. Use local component state when sufficient. Forms may use React Hook Form and Zod when needed.
- Scratch/ScratchJr integration feasibility, licenses and isolation must be investigated before committing. Browser workers alone are not a complete security sandbox for untrusted code.

## Quality
- Run lint and a production build for relevant changes. Add meaningful tests for business rules and authorization when those features are introduced. Explain verification and limitations in the handoff.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
