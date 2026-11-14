# Prepwise

**AI-powered interview prep, tailored to the job.**

Prepwise analyzes any job description and generates a personalized 1–4 week interview prep plan — covering DSA topics, frontend concepts, and a daily study schedule matched to the role.

---

## How it works

1. Choose your experience, study time, and preparation timeline
2. Enter the target role and paste a job description
3. Hit **Generate prep plan**
4. Get a saved prep plan with DSA problems, frontend focus areas, and a daily breakdown

Successful plans have a URL such as `/?plan=123`. Refresh or bookmark that URL
to retrieve the saved plan from PostgreSQL without generating it again.

---

## Built with

- [Next.js](https://nextjs.org/) — App Router
- [Vercel AI SDK](https://sdk.vercel.ai/) — structured AI responses
- [Anthropic Claude](https://anthropic.com/) — plan generation
- [Tailwind CSS](https://tailwindcss.com/) — styling
- PostgreSQL and Drizzle ORM — job and prep plan persistence

---

## Running locally

```bash
git clone https://github.com/KsyushaM/prepwise.git
cd prepwise
npm install
```

Create a `.env.local` file:

```
ANTHROPIC_API_KEY=your_key_here
DATABASE_URL=postgresql://user:password@localhost:5432/prepwise
```

Create the PostgreSQL database named in `DATABASE_URL`, then apply the existing
migrations before starting the app:

```bash
npm run db:migrate
```

The migration creates `jobs` and `prep_plans`. Each prep plan references a job
through `job_id`, and its structured content is stored as PostgreSQL JSONB.
`DATABASE_URL` is a server-side secret; keep `.env.local` out of version control.
For hosted PostgreSQL, use the connection URL and SSL settings supplied by your
provider. Set `DATABASE_URL` in the deployment environment as well, and apply
migrations to that database before using persistence.

After changing the database schema, generate and review a migration with
`npm run db:generate`, then apply it with `npm run db:migrate`.

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

---

## Persistence behavior

`POST /api/prep` validates the request, creates the submitted job, generates and
validates the plan, then saves the plan linked to that job. Success returns HTTP
201 with `{ id, jobId, plan }`. Invalid AI output is never saved as a plan.

If generation or plan saving fails, the submitted job remains saved. The UI
keeps the form values and displays an error. Retrying makes a new submission
and may create another job record.

`GET /api/prep/[id]` returns `{ id, jobId, plan }` for a saved plan, without
response caching. Invalid IDs return 400, missing plans return 404, and database
failures return 503. Retrieval failures offer a retry or a new plan.

## Verification

```bash
npm test -- --run
npm run lint
npx tsc --noEmit
npm run build
```

Automated tests mock database and AI calls and cover request validation,
persistence ordering, invalid output rejection, database failures, retrieval,
and client response handling. They do not require database or AI credentials.

For a full check with real credentials, run the production server with
`npm run start`, generate a one-week plan, and refresh its saved URL. Confirm
that the same plan appears and that PostgreSQL contains one linked job and plan
for that submission. Opening an unknown plan URL should show a recoverable error.

---

## Live

[prepwise-io.vercel.app](https://prepwise-io.vercel.app)
