# Deployment

One Vercel project (see `vercel.json`) serves the frontend and the FastAPI backend. The database is Neon.

1. Create a Neon project and run `cd backend && uv run python -m app.db .env.production` with its
   `DATABASE_URL` in `backend/.env.production`.
2. In Vercel set `GROQ_API_KEY`, `GROQ_MODEL` (optional), `DATABASE_URL`, `SIGNING_SECRET` (any long random
   string) and `TRUST_PROXY=1`.
3. Deploy from the repo root. `GET /api/ready` answers yes or no per setting and is the first thing to check.

Limits to watch on the free plans: the AI allows 200K tokens a day (about 26 games) and 8K tokens a minute;
the app enforces both with counters in Postgres, shared with any other project on the same AI account.
