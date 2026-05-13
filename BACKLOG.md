# Backlog

Cose discusse ma rinviate. Da pescare quando il core funziona in produzione.

## Media ricchi nei post (oltre al link preview)

Attualmente: il prompt include l'URL sorgente nel post, LinkedIn auto-renderizza
preview cliccabile. Soluzione zero-effort.

Da aggiungere in futuro, in ordine di complessita':

- **Immagine custom**: upload via `/v2/assets?action=registerUpload` (multi-step:
  register → PUT binary → reference asset URN nel post). Richiede:
  - Storage immagini (Supabase Storage, free 1GB) o generazione AI (Gemini image gen)
  - UI per upload manuale o trigger automatico (es. screenshot della pagina sorgente
    via `@vercel/og` o Playwright)
- **Carosello PDF** (LinkedIn document post): upload via assets, formato PDF.
  Ottimo engagement, complesso da generare automaticamente.
- **Poll**: endpoint diverso (`/v2/socialActions` con `pollOptions`). Richiede UI
  per definire opzioni; difficile da automatizzare semanticamente dal contenuto.
- **Video**: upload chunked, processing async lato LinkedIn. Sconsigliato per ora.

## Qualita' del prompt LLM

- Few-shot examples: dare a Gemini 3-4 post "buoni" (post pubblicati con engagement
  alto, una volta che ne avremo) come template. Aumenta consistenza tono.
- A/B testing sui prompt: salvare versione del prompt usata per ogni post in
  `posts.prompt_version`, correlare con engagement nel tempo.

## Pubblicazione

- **Scheduler**: pubblicare a orari specifici invece di "subito" (LinkedIn API
  supporta `lifecycleState: "PUBLISHED"` solo per "ora" — per schedulare servirebbe
  un cron interno che pesca i `scheduled` e li pubblica).
- **Auto-publish**: cron che pesca `draft` con punteggio AI > soglia e pubblica
  senza intervento umano. Da abilitare dopo X settimane di review manuale per
  fidarsi della qualita'.

## Analytics avanzati

- **Impressions** per post (se accessibili via scraper)
- **Click-through rate** sull'URL allegato (richiede UTM injection automatico)
- **Best time to post**: heatmap day-of-week x hour basato su engagement storico
- **Top-performing topics**: clustering dei post pubblicati per tema, ranking
  per delta-engagement

## UX dashboard

- Edit del prompt LLM dalla UI (senza redeploy)
- Edit delle `sources` dalla UI (aggiungere/disattivare feed)
- Dark mode toggle manuale (ora segue il system)

## Auth tiers (futuro)

Oggi: anonimo (overview/history) vs admin (tutto). Da aggiungere un livello
intermedio: utente Google autenticato ma non in `ADMIN_EMAILS` ottiene
funzionalita' EXTRA rispetto all'anonimo (es. preferiti, segnalibri,
contenuti suggeriti) ma resta separato dall'admin.

Lo scaffolding gia' c'e' in `lib/dashboard-auth.ts`:
- `currentSession()` distingue email-session / password-session / open
- Manca: accettare il callback Google anche per email NON in allowlist,
  settare comunque `admin_session` cookie marcato come "guest-google",
  e branch nell'UI per tier.
