# ⚡ Outlinked — Cultura Formato Meme

[![CI](https://github.com/RojoPedro/linkedin-posts-automation/actions/workflows/ci.yml/badge.svg)](https://github.com/RojoPedro/linkedin-posts-automation/actions/workflows/ci.yml)

> **Piattaforma editoriale autonoma per la curatela e pubblicazione quotidiana di pillole informative, analisi critica razionale, meme contestuali e newsletter.**

🌐 **Live Blog:** [pedrorojo.com](https://www.pedrorojo.com)  
🤖 **AI Crawlers Context:** [pedrorojo.com/llms.txt](https://www.pedrorojo.com/llms.txt)

---

## 🌟 I Tre Macro-Pilastri Editoriali

1. **⚡ Tech & AI (`tech`):** Intelligenza artificiale, modelli open source, architetture hardware e impatto sul mondo del lavoro (*HDblog, DDay, Hardware Upgrade, Tom's Hardware, The Verge, Hacker News*).
2. **📈 Finanza Personale (`finance`):** Tassi BCE, inflazione, investimenti reali, mutui e finanza comportamentale in Italia ed Europa (*Il Sole 24 Ore, FinanzaOnline, Milano Finanza, InvestireOggi*).
3. **🎯 Crescita & Carriera (`growth`):** Produttività scientifica, psicologia del lavoro e competenze pratiche (*StartupItalia, Forbes Italia, Ninja Marketing, Lenny's Newsletter, Stratechery*).

---

## 🚀 Caratteristiche Principali

* 🧠 **AI Curator Automatico (`lib/llm/curator.ts`):** Raccoglie ogni mattina le notizie dai feed RSS attivi e seleziona in autonomia la notizia più densa e discussa.
* ✍️ **Content Engine Unificato (`lib/llm/content-engine.ts`):** Produce in un unico passaggio:
  * **Titolo con Highlight Cromatico:** Keyword evidenziate automaticamente per categoria.
  * **Meme Semantico Contestuale:** Generato tramite template MemeAPI / Imgflip.
  * **TL;DR in 30 Secondi:** 3 bullet point essenziali (*Il Fatto*, *Il Dato*, *L'Impatto*).
  * **Analisi Critica Razionale:** Testo analitico pragmatico e anti-hype.
  * **Takeaway:** Sintesi pratica applicabile.
  * **Sondaggio Interattivo Community:** PulsePoll in tempo reale con persistenza voti.
  * **Post per LinkedIn:** Testo formattato e ottimizzato per l'algoritmo.
* ⚡ **Quick Ingest / "Crea da Link" On-Demand:** Permette all'amministratore di incollare qualsiasi URL web nella Dashboard e far generare all'AI l'intero post con meme in ~6 secondi.
* 📱 **Bot di Approvazione Telegram:** Notifica mattutina con anteprima e **4 tasti interattivi** (`Pubblica`, `Modifica`, `Scarta`, `Ignora`).
* 💰 **Affiliazioni Amazon Integrate:** Raccomandazione dinamica di libri o strumenti di approfondimento con tag affiliato (`outlinked02-21`), conforme al 100% alle linee guida legali Amazon.
* 📩 **Newsletter Double Opt-In GDPR con Resend:**
  * Protezione anti-bot con *Honeypot*.
  * Email di conferma automatica.
  * Broadcast automatico al momento della pubblicazione di un nuovo articolo.
* 🧭 **SEO Avanzata & Standard `llms.txt`:**
  * Sitemap XML dinamica (`/sitemap.xml`).
  * Endpoint standard [`/llms.txt`](https://llmstxt.org/) per Perplexity, ChatGPT, Claude e Google AI Overviews.
  * Stima del tempo di lettura (`⏱️ X min di lettura`) e barra di avanzamento dello scroll.
* 🧹 **Housekeeping Automatico Supabase:** Routine giornaliera che elimina in automatico bozze pending non usate da >30 giorni e iscritti non confermati da >14 giorni.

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
                 │   (Sole 24 Ore, DDay, Forbes, ecc.)   │
                 └───────────────────┬───────────────────┘
                                     │
                                     ▼
                 ┌───────────────────────────────────────┐
                 │         2. AI Curator (Gemini)        │
                 │     Sceglie la notizia TOP del giorno │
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
                 │   [Pubblica] [Modifica] [Scarta] [Skip]
                 └───────────────────┬───────────────────┘
                                     │
                          Clic su [✅ Pubblica Subito]
                                     │
          ┌──────────────────────────┼──────────────────────────┐
          ▼                          ▼                          ▼
 ┌──────────────────┐      ┌──────────────────┐      ┌──────────────────┐
 │   pedrorojo.com  │      │  LinkedIn Post   │      │ Email Newsletter │
 │     (Blog Web)   │      │  UGC Posts API   │      │ (Resend Broadcast│
 └──────────────────┘      └──────────────────┘      └──────────────────┘
```

---

## 🛠️ Stack Tecnologico

| Componente | Tecnologia / Servizio | Note |
| :--- | :--- | :--- |
| **Framework Fullstack** | Next.js 15 (App Router, Server Actions, RSC) | Vercel Deployment |
| **Database & Auth** | Supabase Postgres 17 + RLS | Storage & Querying |
| **Intelligenza Artificiale** | Google Gemini (`gemini-2.5-flash-lite`) | Google AI Studio |
| **Newsletter Dispatcher** | Resend API + Double Opt-In | Dominio verificato `pedrorojo.com` |
| **Bot Approvazione** | Telegram Bot API | Webhook Serverless |
| **Meme Generator** | Imgflip API / MemeAPI | Render dinamico meme |
| **Monetizzazione** | Programma Affiliazione Amazon EU | Tag `outlinked02-21` |
| **Analytics & Telemetria** | Vercel Analytics + Speed Insights | Monitoraggio performance |

---

## 🗄️ Database & Tabelle Supabase

* **`posts`**: Articoli, meme, `tldr` (array di 3 punti), `critical_analysis`, `takeaway`, `poll_question`, `poll_options`, `sponsored_card` e stato (`pending`, `draft`, `published`, `archived`).
* **`sources`**: Fonti RSS categorizzate nei 3 pilastri (*tech*, *finance*, *growth*).
* **`newsletter_subscribers`**: Iscritti alla newsletter con gestione GDPR `status` (`pending`, `active`, `unsubscribed`) e token di verifica.
* **`post_votes`**: Registro dei voti anonimizzati per i sondaggi interattivi con vincolo anti-duplicato IP.
* **`linkedin_auth`**: Token OAuth per la pubblicazione su LinkedIn.

Le migrazioni SQL si trovano nella cartella [`supabase/migrations/`](./supabase/migrations/).

---

## 🚀 Setup & Avvio Locale

### 1. Clona e installa le dipendenze
```bash
git clone https://github.com/RojoPedro/linkedin-posts-automation.git
cd linkedin-posts-automation
npm install
```

### 2. Configura le Variabili d'Ambiente
```bash
cp .env.example .env.local
```
Compila i valori necessari (`SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, `RESEND_API_KEY`, `TELEGRAM_BOT_TOKEN`, ecc.).

### 3. Avvia in locale
```bash
npm run dev
```
Apri [http://localhost:3000](http://localhost:3000).

---

## 📄 Licenza
Progetto e testata editoriale curati da Pedro Rojo.
