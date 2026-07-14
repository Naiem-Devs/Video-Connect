# ClassCall – Online Class Platform

A professional video calling platform for online education. Teachers create sections and live classes; students join, attend, and participate in real-time quizzes and discussions.

## Run & Operate

- `pnpm --filter @workspace/classcall run dev` — run the frontend (port auto-assigned)
- `pnpm --filter @workspace/api-server run dev` — run the API server (port 8080)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL`, `SESSION_SECRET`, `ZOOM_SDK_KEY`, `ZOOM_SDK_SECRET`

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Frontend: React + Vite + Tailwind CSS + shadcn/ui + wouter + TanStack Query
- API: Express 5
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- Auth: JWT (stored in localStorage, sent as Bearer token)
- API codegen: Orval (from OpenAPI spec)
- Video: Zoom Meeting SDK Embedded
- AI: OpenRouter / Groq (configurable in admin panel)

## Where things live

- `lib/api-spec/openapi.yaml` — API contract (source of truth)
- `lib/db/src/schema/` — Drizzle DB schema (users, sections, classes, materials, quizzes, attendance, handRaises, chat, aiConfig)
- `artifacts/api-server/src/routes/` — Express route handlers per domain
- `artifacts/api-server/src/lib/auth.ts` — JWT sign/verify
- `artifacts/api-server/src/middlewares/requireAuth.ts` — auth + role middleware
- `artifacts/classcall/src/` — React frontend

## Architecture decisions

- JWT tokens stored in localStorage as `classcall_token`, sent as `Authorization: Bearer <token>`
- File uploads: base64 encoded in JSON body, saved server-side in `uploads/` dir
- AI quiz generation: calls OpenRouter or Groq API based on active config in DB
- Zoom signature: HMAC-SHA256 of SDK key + meeting number + timestamp + role
- Real-time features (chat, hand raises, attendance) poll every 3–10s; WebSocket upgrade planned

## Product

- **Roles**: super_admin, admin, teacher, student
- **Super admin**: ajnasim72@gmail.com (pre-seeded)
- **Sections**: teachers create sections with invite codes; students join by code
- **Classes**: scheduled → live → ended lifecycle; Zoom video SDK integration
- **Attendance**: teacher triggers "Are you here?" checks at configurable intervals
- **Quizzes**: premade (from uploaded materials, AI-generated) + live discussion quizzes
- **Hand raising**: ordered queue, first-in first-out
- **Performance**: cumulative score = (attendance% + quiz%) / 2, shown in-call
- **Admin panel**: user management + AI provider config (OpenRouter/Groq)

## User preferences

- White, blue, minimalistic theme
- No emojis anywhere in the UI
- Mobile responsive

## Gotchas

- After changing the OpenAPI spec, always run codegen before updating routes or frontend
- Zoom SDK key/secret are stored as env vars (ZOOM_SDK_KEY, ZOOM_SDK_SECRET)
- The `lib/api-zod/src/index.ts` must NOT have duplicate exports (was fixed during setup)
- Query params on operations with path params cause TS2308 Orval collisions — avoid combining them
- `format: email` in OpenAPI spec generates `zod.email()` which is Zod v4 only — do not use it

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
