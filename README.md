# linkedin-posts-automation

Pipeline serverless a **costo zero** per: leggere newsletter via RSS → generare draft per LinkedIn con AI (Gemini) → revisionare e pubblicare dalla dashboard → tracciare la crescita organica nel tempo via scraping di sessione (GitHub Actions + Playwright).

## Stack

| Layer | Tech | Tier |
|---|---|---|
| App + dashboard | Next.js 15 (App Router) su Vercel | Hobby |
| DB + Auth | Supabase Postgres | Free |
| LLM | Gemini API (`gemini-2.5-flash`) | Free |
| Ingestion | RSS via Vercel Cron | Free |
| Scraper analytics | Playwright via GitHub Actions | Free (2000 min/mese) |

## Setup

### 1. Supabase

1. Crea un progetto su [supabase.com](https://supabase.com) (free tier).
2. SQL Editor → incolla [`supabase/schema.sql`](./supabase/schema.sql) → Run.
3. Settings → API → copia:
   - `Project URL` → `NEXT_PUBLIC_SUPABASE_URL`
   - `anon public` → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `service_role` → `SUPABASE_SERVICE_ROLE_KEY` (⚠ segreto, mai client-side)

### 2. Gemini API

1. [aistudio.google.com/apikey](https://aistudio.google.com/apikey) → crea API key.
2. Copia in `GEMINI_API_KEY`.

### 3. CRON_SECRET

```bash
openssl rand -hex 32
```

Salva in `CRON_SECRET`.

### 4. Locale

```bash
cp .env.example .env.local   # poi compila i valori
npm install
npm run dev
```

Apri http://localhost:3000.

### 5. Deploy Vercel

1. Push del repo su GitHub.
2. Importa il repo su [vercel.com](https://vercel.com/new) (piano Hobby).
3. Project Settings → Environment Variables: incolla tutto da `.env.local`.
4. Deploy. Il cron `/api/cron/fetch-rss` parte automaticamente alle 07:00 UTC ogni giorno.

## Architettura

```
┌───────────────────┐
│ Vercel Cron 07:00 │  ── GET /api/cron/fetch-rss ──┐
└───────────────────┘                                │
                                                     ▼
                                          ┌──────────────────────┐
                                          │  fetch RSS feeds     │
                                          │  insert posts:pending│
                                          └──────────┬───────────┘
                                                     │
              ┌──────────────────────────────────────┘
              ▼
   ┌─────────────────────┐    click "Genera"     ┌─────────────┐
   │  Dashboard /drafts  │ ─────────────────────▶│ Gemini LLM  │
   │                     │  POST /generate       └──────┬──────┘
   │                     │◀────────────────────────────┘
   │                     │
   │                     │    click "Pubblica"   ┌─────────────┐
   │                     │ ─────────────────────▶│ LinkedIn API│
   │                     │  POST /publish        └─────────────┘
   └─────────────────────┘
              ▲
              │
   ┌──────────┴───────────┐
   │  GitHub Actions      │  cron giornaliero (TODO fase 2)
   │  Playwright scraper  │  POST /api/webhooks/scraper
   └──────────────────────┘
```

## Stato delle fasi

- [x] **Fase 1 — Scaffold:** Next.js + Supabase + Gemini + dashboard base
- [x] **Fase 2 — Ingestion RSS:** cron + dedup + drafts UI
- [ ] **Fase 3 — LinkedIn publish:** richiede approvazione "Share on LinkedIn" sull'app LinkedIn Developer
- [ ] **Fase 4 — Scraper analytics:** GitHub Actions workflow + Playwright per follower/like/commenti
- [ ] **Fase 5 — Auth Supabase:** chiudere la dashboard dietro login

## Note importanti

### LinkedIn API
`/api/posts/[id]/publish` chiama `https://api.linkedin.com/v2/ugcPosts` con scope `w_member_social`. Per usarla devi:
1. Creare app su [linkedin.com/developers](https://www.linkedin.com/developers/apps).
2. Aggiungere prodotto "Share on LinkedIn" (review LinkedIn può rifiutare/approvare in giorni).
3. Fare OAuth2 flow una volta per ottenere `LINKEDIN_ACCESS_TOKEN` (scade ogni 60gg, va rinnovato).
4. Recuperare `LINKEDIN_PERSON_URN` da `GET /v2/userinfo` post-auth.

Se la review LinkedIn viene rifiutata, fase 3 si ripiega su pubblicazione via Playwright (stesso runner dello scraper).

### Scraper (Fase 4)
Non eseguibile su Vercel (Playwright + chromium troppo grandi, timeout 10s su Hobby). Userà GitHub Actions che POSTa a `/api/webhooks/scraper` con `Authorization: Bearer $CRON_SECRET`.

Lo scraping del proprio profilo LinkedIn con cookie di sessione `li_at` è **grey area** rispetto ai ToS. Mitigazione: 1 run/giorno, jitter casuale, no parallelismo. Rischio sospensione account: basso ma non zero.

### Cron Vercel Hobby
Limiti: **max 2 cron**, **frequenza minima giornaliera**, timeout 60s. Sufficiente per `fetch-rss`. Lo scraping notturno gira su GitHub Actions, quindi non occupa slot Vercel.

## Struttura repo

```
.
├── app/
│   ├── api/
│   │   ├── cron/fetch-rss/         # cron RSS ingestion
│   │   ├── posts/[id]/generate/    # trigger LLM (manuale)
│   │   ├── posts/[id]/publish/     # publish to LinkedIn
│   │   └── webhooks/
│   │       ├── newsletter/         # ingestion email-based (fallback)
│   │       └── scraper/            # ricevitore per GitHub Actions
│   ├── drafts/                     # UI revisione draft
│   ├── history/                    # UI archivio post pubblicati
│   ├── sources/                    # UI feed RSS configurati
│   ├── layout.tsx
│   ├── page.tsx                    # Overview + growth chart
│   └── globals.css
├── components/
│   ├── draft-row.tsx
│   └── growth-chart.tsx
├── lib/
│   ├── auth.ts                     # verifica CRON_SECRET
│   ├── env.ts                      # zod validation env
│   ├── linkedin.ts                 # client LinkedIn API
│   ├── llm/gemini.ts               # client Gemini + system prompt
│   ├── rss.ts                      # parser RSS
│   ├── supabase/server.ts          # service-role client
│   ├── supabase/browser.ts         # anon client per dashboard
│   └── types/database.ts           # tipi DB
├── supabase/
│   └── schema.sql                  # schema iniziale + seed sources
├── vercel.json                     # cron config
├── .env.example
└── package.json
```
