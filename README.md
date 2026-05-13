# Outlinked

Pipeline serverless a **costo zero** per:
**leggere newsletter via RSS → generare draft per LinkedIn con AI (Gemini) → revisionare/eliminare/pubblicare dalla dashboard → tracciare la crescita organica nel tempo via scraping di sessione (GitHub Actions + Playwright).**

Brand: **Outlinked** · Prod: [outlinked.vercel.app](https://outlinked.vercel.app)

## Stack

| Layer | Tech | Tier |
|---|---|---|
| App + dashboard | Next.js 15 (App Router, RSC) | Vercel Hobby |
| DB | Supabase Postgres + RLS | Free |
| LLM | Gemini API (`gemini-2.5-flash`) | Free |
| Ingestion | RSS via Vercel Cron giornaliero | Free |
| Scraper analytics | Playwright via GitHub Actions | Free (2000 min/mese) |
| Admin auth | Google OAuth (`openid email profile`) + email allowlist | — |
| LinkedIn publish | UGC Posts API, scope `w_member_social`, OAuth con refresh | — |

## Funzionalità

- **Ingestione RSS automatica** (cron 07:00 UTC ogni giorno) con dedup per GUID.
- **Generazione draft LLM** con system prompt curato (italiano, zero markdown, preview link auto-renderizzata).
- **Editor inline** sui draft con pubblicazione one-click → LinkedIn.
- **Filtri drafts:** status, argomento (topic/categoria), eta' dell'articolo sorgente, full-text search.
- **Delete con inline-confirm** (nessun popup nativo).
- **Auth tiered:**
  - Anonimo → Overview + History
  - Admin (email in `ADMIN_EMAILS`) → tutto
  - Fallback password legacy se Google OAuth non e' configurato
- **Scraper analytics** giornaliero: follower/connessioni/like/commenti via Playwright autenticato col cookie `li_at`.
- **Dashboard responsive** (mobile-first).

## Architettura

```
                    ┌───────────────────┐
                    │ Vercel Cron 07:00 │
                    └────────┬──────────┘
                             │ GET /api/cron/fetch-rss
                             ▼
              ┌──────────────────────────┐
              │  fetch RSS feeds         │
              │  -> posts: status=pending│
              │     topic = source.cat.  │
              └────────────┬─────────────┘
                           │
                ┌──────────┴──────────┐
                ▼                     ▼
     ┌───────────────────┐  ┌────────────────────┐
     │  Dashboard        │  │  Click "Genera"    │
     │  /drafts (auth)   │  │  POST /generate    │
     │  - filters        │  │  -> Gemini LLM     │
     │  - inline editor  │  │  -> draft          │
     │  - delete         │  └────────────────────┘
     │  - publish        │
     └─────────┬─────────┘
               │ Click "Pubblica"
               ▼
     ┌───────────────────┐
     │  LinkedIn         │
     │  UGC Posts API    │
     └───────────────────┘

                    ┌────────────────────────┐
                    │ GitHub Actions  22:00  │
                    │ Playwright + li_at     │
                    └────────────┬───────────┘
                                 │ POST /api/webhooks/scraper
                                 ▼
              ┌──────────────────────────────┐
              │  profile_snapshots           │
              │  post_snapshots              │
              │  daily_analytics (deltas)    │
              └──────────────────────────────┘
                                 │
                    ┌────────────┴───────────┐
                    │  Dashboard / Overview  │
                    │  growth chart (90gg)   │
                    └────────────────────────┘
```

## Setup da zero

### 1. Supabase
1. Crea un progetto su [supabase.com](https://supabase.com) (free tier).
2. SQL Editor → incolla [`supabase/schema.sql`](./supabase/schema.sql) → Run.
3. Settings → API: copia `URL`, `anon`, `service_role`.

### 2. Gemini
[aistudio.google.com/apikey](https://aistudio.google.com/apikey) → crea API key.

### 3. Google OAuth (admin login)
1. [console.cloud.google.com/apis/credentials](https://console.cloud.google.com/apis/credentials) → OAuth Client ID → Web application.
2. Authorized redirect URIs:
   - `http://localhost:3000/api/auth/google/callback`
   - `https://<your-domain>/api/auth/google/callback`
3. Consent screen: External + i tuoi email come Test Users (o Publish per togliere il limite).
4. Copia `Client ID`, `Client Secret`, e setta `ADMIN_EMAILS` con le email autorizzate (CSV).

### 4. LinkedIn app (per pubblicare)
1. [linkedin.com/developers/apps](https://www.linkedin.com/developers/apps) → Create app.
2. Verifica company page (Settings → Verify).
3. Products: aggiungi **Sign In with LinkedIn using OpenID Connect** + **Share on LinkedIn**.
4. Auth tab: aggiungi i redirect URI
   - `http://localhost:3000/api/linkedin/oauth/callback`
   - `https://<your-domain>/api/linkedin/oauth/callback`
5. Copia `Client ID` e `Client Secret` in `.env.local`. L'access token viene salvato in DB dopo il flow OAuth (`/api/linkedin/oauth/start`).

### 5. Variabili d'ambiente
```bash
cp .env.example .env.local
# compila i valori, poi:
npm install
npm run dev
```

`openssl rand -hex 32` per generare `CRON_SECRET`.

### 6. Deploy
1. Push del repo su GitHub (privato consigliato — lo scraper LinkedIn e' grey-area sui ToS).
2. `vercel link` + `vercel deploy --prod`.
3. Setta env vars su Vercel (NON i token admin-level: `SUPABASE_ACCESS_TOKEN`, `VERCEL_TOKEN`, `SUPABASE_DB_PASSWORD`).
4. Cron `/api/cron/fetch-rss` parte automaticamente alle 07:00 UTC.

### 7. Scraper Playwright (GitHub Actions)
1. Estrai cookie `li_at` da DevTools del tuo browser loggato su linkedin.com.
2. Setta i secrets GitHub:
   ```bash
   gh secret set LINKEDIN_LI_AT_COOKIE
   gh secret set CRON_SECRET
   gh secret set WEBHOOK_BASE_URL  # es. https://<your-domain>
   ```
3. Workflow [`.github/workflows/scrape.yml`](.github/workflows/scrape.yml) gira ogni notte alle 22:00 UTC e si puo' lanciare manualmente con `gh workflow run scrape.yml`.

## Schema DB

Tabelle (vedi [`supabase/schema.sql`](./supabase/schema.sql) per definizioni complete):

- **`sources`** — feed RSS configurati (`name`, `rss_url`, `category`, `last_entry_guid` per dedup)
- **`posts`** — pipeline `pending` → `draft` → `published` (`topic`, `source_pub_date`, `linkedin_post_id`, ecc.)
- **`post_snapshots`** — like/commenti per post per giorno
- **`profile_snapshots`** — follower/connessioni/profile views per giorno
- **`daily_analytics`** — aggregato giornaliero per la growth chart (delta interazioni). Colonna `is_mock` per dati illustrativi seed (eliminabili con `WHERE is_mock = true`).
- **`linkedin_auth`** — singola riga: access_token, refresh_token, person_urn, scadenza. Popolata dal callback OAuth.

## Sorgenti RSS

Si aggiungono via SQL diretto su Supabase oppure modificando il blocco `seed` di [`supabase/schema.sql`](./supabase/schema.sql):

```sql
INSERT INTO public.sources (name, rss_url, category) VALUES
  ('Esempio Newsletter Tech', 'https://example.com/feed', 'tech'),
  ('Esempio Newsletter AI', 'https://other.example.com/rss', 'ai')
ON CONFLICT (rss_url) DO NOTHING;
```

Una `category` propaga automaticamente a `posts.topic` su ogni nuovo entry. Categorie attualmente in uso: `tech`, `ai`, `business`, `product` (ampliabili a piacere).

## Note importanti

### LinkedIn ToS
Lo scraping con cookie di sessione (`li_at`) e' **grey area**. Mitigazioni nello scraper:
- 1 run/giorno, jitter casuale tra le richieste
- No parallelismo
- User-agent realistico, locale `it-IT`
- Verifica preventiva di sessione (fail-fast se cookie scaduto)

Rischio sospensione account: basso ma non zero. Per uso aziendale considera alternative come tracciare solo click via UTM (zero ToS issues, dati piu' onesti su intent).

### Cron Vercel Hobby
Max 2 cron, frequenza minima giornaliera, timeout 60s. Lo scraping notturno gira su GitHub Actions, non occupa slot Vercel.

### Token LinkedIn
Access token scade in 60 giorni. Refresh token scade in 1 anno. Il refresh viene fatto proattivamente a 7 giorni dalla scadenza (`lib/linkedin.ts`). Quando il refresh fallisce definitivamente, ri-autenticati da `/api/linkedin/oauth/start`.

## Struttura repo

```
.
├── app/
│   ├── api/
│   │   ├── auth/
│   │   │   ├── google/{start,callback}/     # Google OAuth (admin login)
│   │   │   ├── login/                       # password legacy login
│   │   │   └── logout/
│   │   ├── cron/fetch-rss/                  # cron RSS ingestion
│   │   ├── linkedin/oauth/{start,callback}/ # LinkedIn OAuth (publish auth)
│   │   ├── posts/
│   │   │   ├── [id]/                        # DELETE draft
│   │   │   ├── [id]/generate/               # trigger LLM
│   │   │   └── [id]/publish/                # publish to LinkedIn
│   │   ├── scraper/manifest/                # lista URN da scrapare
│   │   └── webhooks/
│   │       ├── newsletter/                  # ingestion fallback (email/manual)
│   │       └── scraper/                     # receiver per GH Actions
│   ├── drafts/                              # UI revisione (filtri + delete + edit)
│   ├── history/                             # archivio post pubblicati (pubblica)
│   ├── sources/                             # feed RSS configurati (privata)
│   ├── login/                               # Google OAuth + password fallback
│   ├── layout.tsx                           # header con nav + auth link
│   ├── page.tsx                             # Overview pubblica + growth chart
│   ├── icon.svg                             # favicon ("out")
│   └── globals.css
├── components/
│   ├── auth-link.tsx
│   ├── draft-row.tsx
│   ├── drafts-list.tsx                      # client component filtri
│   ├── growth-chart.tsx                     # Recharts line chart
│   ├── linkedin-banner.tsx
│   ├── login-form.tsx
│   └── unauthorized-callout.tsx
├── lib/
│   ├── auth.ts                              # CRON_SECRET check (cron/webhook)
│   ├── dashboard-auth.ts                    # session cookie admin (Google + password fallback)
│   ├── env.ts                               # zod validation
│   ├── linkedin.ts                          # publish + refresh token logic
│   ├── llm/gemini.ts                        # client + system prompt
│   ├── rss.ts                               # parser
│   ├── supabase/server.ts                   # service-role client
│   ├── supabase/browser.ts                  # anon client
│   └── types/database.ts                    # tipi DB (manualmente in sync)
├── scraper/                                 # Playwright workflow (GH Actions)
│   ├── index.ts
│   ├── package.json
│   └── tsconfig.json
├── supabase/schema.sql                      # schema + seed sources (esempi)
├── .github/workflows/scrape.yml             # cron giornaliero scraper
├── vercel.json                              # cron config (fetch-rss)
├── .env.example
├── BACKLOG.md                               # feature differite
└── package.json
```

Vedi [`BACKLOG.md`](./BACKLOG.md) per feature pianificate (image/video/poll nei post, scheduling, auto-publish, edit prompt da UI, auth tier intermedio per utenti Google non-admin).
