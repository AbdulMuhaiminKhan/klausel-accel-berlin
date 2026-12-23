<div align="center">

# § Klausel

**Know what you're signing. Before you sign.**

Klausel reads German rental, job and subscription contracts, finds clauses that are likely invalid under German law, explains them in plain English, redrafts them in fair German and writes the letter asking for changes.

[![Live demo](https://img.shields.io/badge/live%20demo-klausel.vercel.app-1d3fbf)](https://klausel.vercel.app)
[![Benchmark](https://img.shields.io/badge/benchmark-re--run%20live-1d3fbf)](https://klausel.vercel.app/eval)
[![Pitch deck](https://img.shields.io/badge/pitch-deck-555)](https://klausel.vercel.app/deck)
[![Model](https://img.shields.io/badge/model-NVIDIA%20Nemotron%203.5%20Super%20VL-76b900)](lib/llm.ts)
[![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs)](https://nextjs.org)
[![Built at](https://img.shields.io/badge/built%20at-Accel%20AI%20Innovate%20Berlin%202026-555)](#about)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/home-dark.png">
  <img src="docs/screenshots/home.png" alt="Klausel home page: a sample lease with three clauses highlighted and a note that the move-out renovation clause is likely invalid under § 307 BGB" width="860">
</picture>

</div>

## The problem

Every year hundreds of thousands of people move to Germany and, in their first weeks, sign a lease, a job contract and a phone or gym contract they can't fully read. Many leases still contain clauses that courts struck down years ago: rigid redecoration schedules, deposits above three months, blanket pet bans, waived rent-reduction rights. People pay for them because they don't know they're void. The usual options are a friend, a chatbot that may invent clauses, or a lawyer at €150 or more for a first consultation.

## What it does

Upload a PDF, photograph the pages or paste the text. In under a minute for a typical contract you get:

| | |
|---|---|
| **Likely invalid clauses** | Checked against 45 issues German courts have already ruled on. Each flag quotes your contract word for word, names the statute or ruling, and says what to ask for instead. |
| **A wider review** | The whole contract read the way a tenant advisor would: rent increase mechanisms, waived rights, keys and access, dates already in the past. Every point quotes the contract or it is not shown. |
| **Fair wording** | A fair German redraft of any flagged clause, shown as tracked changes, with an English translation. |
| **A negotiation letter** | Tick the points you care about and get one German letter to the landlord, employer or provider, with an English translation. |
| **Key terms and dates** | Money, dates and notice periods at a glance, exported to your calendar with reminders. |
| **Questions and comparison** | Ask about your contract and get answers that cite its clauses, or compare two offers side by side. |

<p align="center">
  <img src="docs/screenshots/flag-fair-wording.png" alt="A flagged move-out renovation clause with the law, what to ask for, and a fair redraft shown as tracked changes" width="49%">
  <img src="docs/screenshots/letter.png" alt="The negotiation letter in German proposing the fair wording" width="49%">
</p>

A 41-second demo video is in [`public/demo/klausel-demo.mp4`](public/demo/klausel-demo.mp4).

## How it works

Every AI step runs on one open model, **NVIDIA Nemotron 3.5 Super VL on Nebius Token Factory** (`lib/llm.ts`). Deterministic code does the parts a model shouldn't.

```
photo / PDF / text
   │
   ├─ 1. Read      Nemotron VL transcribes photos and scanned pages
   ├─ 2. Mask      IBANs, e-mails and phone numbers removed before the check         (code)
   ├─ 3. Split     contract cut into numbered clauses                                (code)
   ├─ 4. Check     clauses matched against 45 sourced red-flag rules, each with
   │               "do not flag" counter-examples (lib/catalog.ts)
   ├─ 5. Verify    a flag survives only if its quote is literally in the clause      (code)
   ├─ 6. Review    whole contract reviewed in parallel parts, each point verified
   └─ 7. Act       fair wording, negotiation letter, Q&A, comparison, calendar file
```

The verdict ("clarify before signing", "proceed with care", "looks standard") is computed from the verified points, not written by the model. Links to the law for 36 of the 45 rules were collected with Tavily at build time and kept only if they point at the cited section or case number (`scripts/sources.ts`, `data/sources.json`). No contract text is ever sent to search.

## Results

The same Nemotron model scores **F1 0.38 asked directly** and **0.99 to 1.00 inside Klausel**. The pipeline is the product.

**Real contracts first**, because synthetic scores flatter us. 5 published contract templates plus 25 clauses quoted word for word in BGH and BAG rulings, labelled by the courts (17 invalid, 8 valid):

| Setup | Invalid clauses caught | Valid clauses wrongly flagged | Cost of the run |
|---|---|---|---|
| Klausel on Nemotron | 13 of 17 | 2 of 8 | $0.27 |
| Claude Opus 5.5 asked directly | 14 of 17 | 5 of 8 | $4.31 |

Every miss and every flag is hand-checked in [`data/real-review.md`](data/real-review.md).

**Synthetic benchmark.** 30 labelled contracts (15 leases, 15 job contracts) with 91 invalid clauses and 76 legal "trap" clauses that look suspicious but are fine. One run per setup on 2 Dec 2026, times are medians.

| Setup | F1 | Traps wrongly flagged | Median time | Cost / contract |
|---|---|---|---|---|
| **Klausel on Nemotron 3.5 Super VL** (open) | **1.00** | **0%** | 5.7 s | **$0.0027** |
| Klausel on DeepSeek V4.1 Flash (open) | 1.00 | 0% | 10.5 s | $0.0015 |
| Klausel pipeline on Claude Opus 5.5 | 1.00 | 0% | 4.0 s | $0.019 |
| Claude Opus 5.5 asked directly | 0.96 | 5.3% | 10.8 s | $0.028 |
| Nemotron asked directly | 0.38 | 3.9% | 20.1 s | $0.0037 |
| From phone photos: Nemotron reads and checks | 0.99 | 0% | 16.0 s | $0.0040 |
| From phone photos: Claude reads and checks | 1.00 | 0% | 12.4 s | $0.051 |

From tilted, unevenly lit phone photos Nemotron reads 99.9% of words correctly. Prices are list prices read on 2 Dec 2026 (Nemotron $0.30 / $0.90, DeepSeek $0.30 / $1.20, Claude Opus 5.5 $4 / $20 per million input / output tokens). Raw data: [`data/results.json`](data/results.json), [`data/real-results.json`](data/real-results.json).

<p align="center">
  <img src="docs/screenshots/benchmark.png" alt="The How we measured page with the benchmark table" width="760">
</p>

### Limits

- The synthetic contracts are written against the catalog, so they are an easier test than real ones. Real recall is 13 of 17.
- Each setup ran once, so results vary between runs; the real-world sample is small and the verdicts in `data/real-review.md` are our own reading, not a court's.
- A short contract takes seconds. A 33-page lease takes about 50 seconds for the full review.
- Klausel is orientation, not legal advice.

## Privacy

- No account needed. Contracts are processed in memory and never stored on our side; saved checks stay in your browser.
- IBANs, e-mails and phone numbers are masked before any model checks the text. Photos and scanned pages are the exception: Nemotron has to read the page first, so that one step sees them unmasked.
- To limit abuse, requests are counted per visitor under a keyed hash of the IP address, which expires within a day.
- Optional sign-in (Supabase, Frankfurt) saves only the list of flags, never the contract text, with row-level security. Delete it any time.
- Open weights mean a tenant association or relocation agency could run the model on its own servers.

## Run it locally

Requires Node.js 20.9+ and a Nebius Token Factory API key.

```bash
npm install
cp .env.example .env.local   # add TF_API_KEY; the rest is optional
npm run dev                  # http://localhost:3000
```

Benchmark and checks:

```bash
npm test                                                      # limits, input checks, reported numbers (offline)
npx tsx scripts/selftest.ts                                   # offline sanity check, must stay F1 1
npx tsx scripts/eval.ts nemotron,deepseek,claude-direct,claude
npx tsx scripts/eval.ts nemotron-photo,claude-photo            # needs data/photos (scripts/make-photos.ts)
npx tsx scripts/realtest.ts nemotron claude-direct             # needs template texts in data/real/templates (not committed)
```

`ANTHROPIC_API_KEY` and `OPENAI_API_KEY` are only used for the baseline comparisons. `N8N_WEBHOOK_URL` points at the workflow in [`n8n/deadline-reminder.json`](n8n/deadline-reminder.json).

## Limits on the public site

Every AI route checks these before calling a model (`lib/limits.ts`):

| Limit | Default | Change it |
|---|---|---|
| Requests per visitor | 20 to 40 an hour per feature, 120 benchmark contracts a day | `LIMITS` in `lib/limits.ts` |
| AI spending per visitor | $1 a day | `VISITOR_DAILY_BUDGET_USD` |
| AI spending for the whole site | $5 a day | `DAILY_BUDGET_USD` (`0` switches the AI off) |
| Contract length | 200,000 characters or 6 page photos | `lib/input.ts` |

**Live checks can be switched off** with `DAILY_BUDGET_USD=0`, or on a set date with `LIVE_CHECKS_UNTIL=2027-01-21` (the last day they run, in UTC). Use the date when prepaid model credit would otherwise run into card charges: daily budget times days, plus VAT, should stay below the credit. While checks are off, the built-in example contracts still open: they show our own labels for those invented contracts, and no model runs.

**On Vercel, connect a shared counter.** Server instances don't share memory, so without one each instance counts separately and the budgets are not a real cap. Add the Upstash Redis integration to the project and redeploy; the app picks up its keys by itself. Requests already running when a budget is reached still finish, so also set a spending limit at the model provider if it offers one.

Visitors can run the open-model setups live on the benchmark page. The Claude and OpenAI baselines need `ALLOW_CLOSED_EVAL=1`.

## Project structure

```
app/            Next.js pages (check, compare, ask, library, eval) and API routes
lib/            pipeline: catalog, check, review, llm, score, dataset, pdf, ics; limits and input checks
tests/          offline tests
scripts/        eval, real-world test, self-test, photo renderer, source collector
data/           benchmark results, real-world review, law links, market research
n8n/            contract dates to calendar workflow
supabase/       optional table for saved checks
public/         sample contracts, pitch deck, demo video, poster
```

## Stack

Next.js 16 and React 19 on Vercel, Nebius Token Factory (OpenAI-compatible API), NVIDIA Nemotron 3.5 Super VL, DeepSeek V4.1 Flash for comparison, pdf.js, n8n, Supabase, Tavily. Design notes are in [`DESIGN.md`](DESIGN.md).

## About

Built by **Abdul Muhaimin Khan** in one day at Accel AI Innovate: Berlin, 2 December 2026.
Klausel gives orientation, not legal advice. For a binding answer, ask a Mieterverein, a trade union, the Verbraucherzentrale or a lawyer.
