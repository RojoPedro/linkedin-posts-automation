# ⚡ Outlinked v2

> **Piattaforma editoriale autonoma al 90% per la pubblicazione quotidiana di meme, pillole informative, analisi critica razionale e newsletter.**

🌐 **Live Blog:** [www.pedrorojo.com](https://www.pedrorojo.com)  
🎛️ **Dashboard Privata:** [outlinked-dashboard.vercel.app](https://outlinked-dashboard.vercel.app)

---

## 🌟 Caratteristiche Principali

* 🧠 **AI Curator Automatico (`lib/llm/curator.ts`):** Raccoglie ogni mattina le notizie da feed RSS italiani ed europei e seleziona in autonomia la notizia più calda, discussa e densa di dati.
* ✍️ **Content Engine Unificato (`lib/llm/content-engine.ts`):** Produce in un unico passaggio:
  * Titolo con keyword cromatiche (`[[parole]]`) per categoria (🟢 Finanza, 🔵 Tech & AI, 🟣 Crescita).
  * Meme semantico contestuale da MemeAPI / Imgflip.
  * **TL;DR in 30 secondi** (3 bullet points: *Il Fatto*, *Il Dato*, *L'Impatto*).
  * **Analisi Critica Razionale** (corpo dell'articolo anti-hype e pragmatico).
  * **Takeaway** (*"Cosa significa per te"*).
  * **Sondaggio della Community** (*PulsePoll* interattivo con voti live).
  * **Post per LinkedIn** (testo piano pronto per la condivisione).
* 📱 **Bot di Approvazione Telegram:** Ogni mattina ti invia la bozza con **4 azioni interattive**:
  * 🟢 **`[✅ Pubblica Subito]`** → Mette online sul blog, pubblica su LinkedIn e invia la newsletter agli iscritti.
  * ✏️ **`[📝 Modifica]`** → Deep link all'editor della dashboard.
  * 🔴 **`[❌ Scarta]`** → Archivia il post.
  * ⏸️ **`[⏸️ Ignora]`** → Lascia il post in bozza senza pubblicare nulla per oggi.
* 💰 **Monetizzazione Dinamica con Affiliazioni Amazon:** L'AI seleziona per ogni post il libro bestseller o gadget Amazon più pertinente e genera un link di ricerca con il tuo tag affiliato (`outlinked02-21`), conforme al 100% alle linee guida legali di Amazon.
* 📩 **Newsletter GDPR con Double Opt-In & Resend:**
  * Protezione anti-bot spammer tramite *Honeypot*.
  * Email di conferma iscrizione automatica.
  * Disiscrizione istantanea a 1-click (*Unsubscribe*).
  * Dispatcher automatico al momento della pubblicazione.
* 🧭 **SEO & Monitoraggio Avanzato:**
  * Sitemap dinamica su `www.pedrorojo.com/sitemap.xml`.
  * File `robots.txt` per motori di ricerca.
  * **Vercel Web Analytics & Speed Insights** integrati.

---

## 🏗️ Architettura del Sistema

```
                     ┌─────────────────────────────┐
                     │   Vercel Cron (07:00 UTC)   │
                     └──────────────┬──────────────┘
                                    │ GET /api/cron/daily-pipeline
                                    ▼
                ┌───────────────────────────────────────┐
                │        1. Ingestione Fonti RSS        │
                │     (Sole 24 Ore, DDay, Forbes, ecc.) │
                └───────────────────┬───────────────────┘
                                    │
                                    ▼
                ┌───────────────────────────────────────┐
                │         2. AI Curator (Gemini)        │
                │     Sceglie l'argomento TOP del giorno│
                └───────────────────┬───────────────────┘
                                    │
                                    ▼
                ┌───────────────────────────────────────┐
                │     3. Content Engine (Gemini LLM)    │
                │  - Titolo + Meme + TL;DR + Analisi    │
                │  - Sondaggio + Amazon Dynamic Card    │
                └───────────────────┬───────────────────┘
                                    │
                                    ▼
                ┌───────────────────────────────────────┐
                │     4. Notifica Telegram (4 Tasti)    │
                │   [Pubblica] [Modifica] [Scarta] [Skip│
                └───────────────────┬───────────────────┘
                                    │
                         Clic su [✅ Pubblica Subito]
                                    │
         ┌──────────────────────────┼──────────────────────────┐
         ▼                          ▼                          ▼
┌──────────────────┐      ┌──────────────────┐      ┌──────────────────┐
│  www.pedrorojo   │      │  LinkedIn Post   │      │ Email Newsletter │
│     .com/blog    │      │  UGC Posts API   │      │  Resend Broadcast│
└──────────────────┘      └──────────────────┘      └──────────────────┘
```

---

## 🛠️ Stack Tecnologico

| Componente | Tecnologia / Servizio | Tier / Costo |
| :--- | :--- | :--- |
| **Framework Fullstack** | Next.js 15 (App Router, Server Actions, RSC) | Vercel Hobby (Gratis) |
| **Database & Auth** | Supabase Postgres + RLS | Free Tier |
| **Intelligenza Artificiale** | Google Gemini (`gemini-2.5-flash-lite`) | AI Studio (Free Tier) |
| **Newsletter Dispatcher** | Resend API + Double Opt-In | 3.000 email/mese (Gratis) |
| **Bot Approvazione** | Telegram Bot API (Webhook serverless) | 100% Gratis |
| **Meme Generator** | Imgflip API / MemeAPI | Free |
| **Monetizzazione** | Programma Affiliazione Amazon EU | Commissioni dirette |
| **Analytics & Telemetria** | Vercel Web Analytics + Speed Insights | Free Tier |

---

## 🗄️ Database & Tabelle Supabase

Il database Postgres contiene:
* **`posts`**: Articoli con meme, `tldr` (array di 3 punti), `critical_analysis`, `takeaway`, `poll_question`, `poll_options`, `sponsored_card` e stato (`pending`, `draft`, `published`, `archived`).
* **`sources`**: Fonti RSS italiane ed europee (*Il Sole 24 Ore, FinanzaOnline, DDay.it, HDblog, Tom's Hardware, Forbes Italia, StartupItalia*).
* **`newsletter_subscribers`**: Iscritti alla newsletter con gestione GDPR `status` (`pending`, `active`, `unsubscribed`) e token di sicurezza.
* **`post_votes`**: Registro dei voti anonimizzati (tramite hash IP) per i sondaggi interattivi.
* **`linkedin_auth`**: Token OAuth per la pubblicazione automatica su profilo LinkedIn.

Le migrazioni SQL si trovano nella cartella [`supabase/migrations/`](./supabase/migrations/).

---

## 🚀 Setup & Configurazione

### 1. Clona e installa le dipendenze
```bash
git clone https://github.com/RojoPedro/linkedin-posts-automation.git
cd linkedin-posts-automation
npm install
```

### 2. Configura le Variabili d'Ambiente
Copia `.env.example` in `.env.local` e inserisci i valori:
```bash
cp .env.example .env.local
```

Variabili essenziali:
* `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_ANON_KEY`
* `SUPABASE_SERVICE_ROLE_KEY`
* `GEMINI_API_KEY`
* `TELEGRAM_BOT_TOKEN` e `TELEGRAM_CHAT_ID`
* `RESEND_API_KEY`
* `CRON_SECRET`

### 3. Avvia in locale
```bash
npm run dev
```
Apri [http://localhost:3000](http://localhost:3000).

---

## 📲 Configurazione Bot Telegram

1. Crea il bot con `@BotFather` su Telegram per ottenere `TELEGRAM_BOT_TOKEN`.
2. Ottieni il tuo ID numerico con `@userinfobot` per `TELEGRAM_CHAT_ID`.
3. Attiva il webhook aprendo nel browser:
   ```text
   https://api.telegram.org/bot<TOKEN>/setWebhook?url=https://www.pedrorojo.com/api/telegram/webhook
   ```

---

## 📧 Configurazione Newsletter Resend

1. Crea un account gratuito su [resend.com](https://resend.com).
2. Aggiungi il dominio `pedrorojo.com` nella sezione **Domains** e inserisci i record DNS (DKIM, SPF e DMARC) su Vercel.
3. Genera la chiave in **API Keys** e incollala su Vercel come `RESEND_API_KEY`.

---

## 📄 Licenza

Progetto rilasciato con licenza privata curato da Pedro Rojo.
