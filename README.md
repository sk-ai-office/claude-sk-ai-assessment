# Childcare Connect

AI Solutions Architect assessment · Zaid Soomro

**Live:** https://assessment-claude-v2.zaidsoomro.me · **Video (under 5 min):** [`public/packet/Childcare-Connect-demo.mp4`](public/packet/Childcare-Connect-demo.mp4) · **Build record (2 pages):** [`public/packet/Build-record.pdf`](public/packet/Build-record.pdf)

| Part | For | Open |
| --- | --- | --- |
| 1 · Problem discovery | Ministry staff | `/problem-discovery/` |
| 2 · Childcare Connect | Providers, families, ministry staff | `/walkthrough`, `/provider`, `/family`, `/ministry` |

The guided walkthrough follows the provider through two stages, before approval and operating. Each step loads its own fictional example and highlights what it describes.

## Run it

Needs Node.js 22 or newer. No accounts, keys or paid services.

```sh
npm ci
npm run build
node server/local.js
```

Open http://127.0.0.1:4185. Records are fictional and kept in memory until you stop the server.

```sh
npm test   # 90+ automated tests
```

## What's where

| Folder | Contents |
| --- | --- |
| `src/` | The three apps, the walkthrough and the submission page (React) |
| `server/` | API, role checks, rules (licensing, applications, grants, concerns, safety) and walkthrough scenes |
| `shared/` | Rules used by both browser and server (concern topics, safety screening) |
| `public/problem-discovery/` | Part 1 dashboard and its 28 evidence briefs (static) |
| `public/packet/` | Demo video, transcript and build record |
| `tests/` | Automated tests (`node --test`) |
| `research/` | Public sources behind the family and provider journeys |

## Hosting (optional)

Deploys to Vercel as is. Set `DATABASE_URL` (Postgres, e.g. Neon) so demo sessions persist between requests; run `npm run db:setup` once. Optional AI help stays off unless `AI_HELP_ENABLED=true` and `OPENAI_API_KEY` are set. No secrets are in this repository.

## Boundaries

Public research and fictional records only. Simulated: sign-in (the fictional role is chosen by the app), email/SMS, licence issuance, grant payments and delivery to real ministry offices. Real provider listings come from the public directory and are not live. See the build record for safeguards, test cases and pilot steps.

Original dated submission: https://assessment.zaidsoomro.me
