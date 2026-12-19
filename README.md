# FootballIQ

A single university squad workspace. Next.js App Router, TypeScript, Tailwind, a local shadcn-style Button built with Radix Slot and CVA, Lucide, and Recharts sit behind the same origin as the FastAPI routes. Supabase Auth verifies the user and Supabase PostgreSQL holds the official records. No sample data is loaded.

## Local setup on Windows

Use Node 22, npm, Python 3.12, and PowerShell. In the project root run

```powershell
npm.cmd ci
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\start-local.cmd
```

The startup script asks for a local captain password. In another terminal run `npm.cmd run dev -- -H 127.0.0.1`. Open http://127.0.0.1:3000 and sign in as `captain@local.test` with the password you entered. Restarting the API with a different password changes the captain login. Local accounts and matches persist in footballiq.db. Use only on a trusted development machine. The local adapter uses SQLite and expiring bearer tokens and is separate from Supabase. Sign out clears the browser token. Local tokens expire after 12 hours.

1. Add a season. Open Squad to add players or approve requests. A player uses Register, signs in if prompted, completes their profile, then checks status after approval. Manual players and self-registered accounts are separate. Avoid creating two records for the same person.
2. Add a tournament or leave Competition set to Friendly. Enter the final place when known. Use 1 for champions.
3. Schedule a fixture under Matches. Players mark themselves in or out. Edit the fixture and check Record result, or use Add result directly. Select every participant including non-scorers, allocate all team goals and choose one MOTM. Own goals without a credited player are currently unsupported.
4. Edit a result to correct it. Writes refresh the current session. Other devices use Refresh. Squad names open history. Statistics includes leaderboards, comparisons and historical groupings. Training is season-scoped. Lineup is an in-memory planning board. Save the formation on the match separately.

## Verification

```powershell
.\.venv\Scripts\python.exe -m pytest -q
npm.cmd run build
npm.cmd test
```

The browser suite needs Chrome, ports 3311 and 8010 free, and a build without Supabase variables or a custom API_ORIGIN. Stop the local API before testing. Tests create isolated temporary databases. Chrome uses a desktop captain and mobile-width player. Authentication traces and video are disabled to avoid recording credentials. Failure screenshots stay in test-results.

## Guest access

Visitors open the season overview without signing in. The header's Sign in button opens login and player registration. Signing out returns to public browsing. The read-only `GET /public/state` endpoint publishes active and archived player names, numbers and positions, seasons, tournaments, fixtures including dates and venues, match results, and appearances. Personal photo links, account identifiers, pending registrations, availability, and training data are excluded. Existing static club photographs under `public/` remain public.

Deploy the updated FastAPI service before the frontend. Verify that `/api/public/state` returns the guest view without credentials and that `/api/state` still requires authentication. No changes to database permissions are needed.

## Deployment

### Hosted development on this Windows machine

The Supabase CLI project is IBA united season tracker (`avsuqfbaeedjfqtdvifz`). The installed CLI 3.6.0 uses `supabase/config.jsonc`. The first migration is a connection check only. Do not deploy the schema manually alongside CLI migrations. Review the remote dry run and obtain approval before applying hosted changes.

Ordinary `npm.cmd run dev` stays on SQLite with `NEXT_PUBLIC_FOOTBALLIQ_CLOUD=0` in the ignored .env.local file. Stop that Next.js process before switching modes. For the temporary test only, use `npm.cmd run dev:cloud` and open http://127.0.0.1:3000/connection after the test migration is applied. This page uses the Supabase browser client directly.

After the team schema, storage policies, and Realtime triggers are deployed, put the raw database password and captain Auth UUID in the ignored api/.env.cloud file as SUPABASE_DB_PASSWORD and CAPTAIN_ID. Keep credentials out of source control. Run `.\start-cloud.cmd` for FastAPI on port 8011 and `npm.cmd run dev:cloud` in a second terminal. Only the public URL and publishable key belong in the browser. Existing SQLite records stay local until separately imported.

### Independent production deployment

1. Create a dedicated Supabase project. Run [schema.sql](schema.sql) once in the SQL editor as the database owner. Review [database notes and ER diagram](DATABASE.md). Enable email/password authentication, configure the production site URL and confirmation redirects, create and verify the captain account, and copy its Auth user UUID.
2. Deploy the repository to a Python 3.12 web service. Install with `pip install -r requirements.txt` and start with `uvicorn backend.main:app --host 0.0.0.0 --port $PORT`. Set DATABASE_URL to the TLS PostgreSQL direct or session pooler connection string (postgresql:// with URL-encoded password and sslmode=require). Use a backend-only owner connection capable of accessing RLS-protected tables. Set SUPABASE_URL to the project URL, SUPABASE_KEY to its publishable key, and CAPTAIN_ID to the UUID. Leave LOCAL_AUTH and LOCAL_PASSWORD unset. Test /docs over HTTPS.
3. Deploy the root as a Next.js app on Vercel or a Node host. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_KEY to the same URL and publishable key, and API_ORIGIN to the HTTPS API origin without a trailing slash. Set these before building. Run npm ci, npm run build, then npm start on a Node host. Keep database credentials server-side. Rebuild when changing the proxy destination.
4. Verify with two separate accounts, confirm pending accounts cannot read the squad, approve a player, record a result and reload. Configure backups and appropriate access logging before storing real student data. Use trusted HTTPS photo links as images load directly from their host.

## Architecture

- backend/auth.py verifies bearer tokens with Supabase Auth on each request and resolves captain privileges from server configuration. The browser never assigns roles.
- backend/main.py owns validation, authorization and transactional writes. backend/db.py defines the relational model. backend/schema.py generates the initial PostgreSQL DDL.
- app/data.ts calculates statistics from the approved user's snapshot. app/editor.tsx handles record forms, app/overview.tsx the dashboard, and app/tools.tsx comparisons and tactics. The snapshot approach is intended for one university team. For larger deployments move aggregations and pagination into SQL.



## IBA UNITED visual themes

Select a theme from the palette control on the sign-in page or in the dashboard header. The choice is stored in this browser under `iba.theme`. If browser storage is blocked, switching still works for the current page. The default is Floodlights.

- In `app/experience.tsx`, add a stable ID and display name to `themes`, for example `terrace: "Terrace"`.
- In `app/themes.css`, copy the top-level paper or plan token block to `:root[data-theme="terrace"]`. Set color-scheme and the surface, text, chart, stadium, radius, and typography variables. Use the same selector to customize panel borders, pitch texture or progress marks. The base layout remains in `app/style.css`.
- Check the sign-in view, compact menu, form fields, focus rings and chart labels on light and dark surfaces. Check reduced motion with the OS setting enabled. The startup script in `app/layout.tsx` restores the stored theme before paint.

### Vercel production

Deploy the repository root as Next.js. Vercel routes /api requests to api/index.py, which mounts backend.main. Leave API_ORIGIN unset. Set DATABASE_URL (Supabase session pooler with SSL), CAPTAIN_ID, SUPABASE_URL and SUPABASE_KEY on the server. Use only the publishable key for SUPABASE_KEY and NEXT_PUBLIC_SUPABASE_KEY. Set NEXT_PUBLIC_SUPABASE_URL to the same project URL. Redeploy after changes and verify GET /api/public/state returns JSON and GET /api/state requires authentication. Local scripts still read api/.env.cloud.
