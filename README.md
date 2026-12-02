# Klausel

Find likely invalid clauses in German rental (Mietvertrag), job (Arbeitsvertrag) and subscription contracts before you sign. Then ask questions about them, draft the letter asking for changes, and compare two offers.
Built for Accel AI Innovate: Berlin (2 Dec 2026) on open models via Nebius Token Factory.

## How it works

1. **Read**: Nemotron VL transcribes photos of contract pages.
2. **Mask**: IBANs, e-mails and phone numbers are masked before any model sees the text.
3. **Split**: the contract is cut into numbered clauses (no model).
4. **Check**: Nemotron matches clauses against a fixed catalog of 45 red-flag types, each with its statute or court ruling (`lib/catalog.ts`), and quotes the clause.
5. **Verify**: a flag is kept only if its quote appears word for word in the clause and its id is in the catalog.
6. **Wider review**: in parallel, Nemotron reads the whole contract (long ones in parts, side by side) like a tenant advisor and lists everything worth raising beyond the 45 rules: rent increase mechanisms, waived rights, access and keys, dates in the past. Each point needs a verified quote too. The verdict ("clarify before signing", "proceed with care", "looks standard") is computed from the verified points, not written by the model.
7. **Fair wording**: on any flagged clause or review point, Nemotron redrafts the clause in fair German, shown as tracked changes against the original with an English translation. The letter then proposes that wording word for word.
8. **Negotiation pack**: the user ticks the points they care about and Klausel writes one German letter to the landlord, employer or provider, with an English translation. Text PDFs are read in full (up to 40 pages); scans up to 6 pages.

Source links collected with Tavily at build time; no contract text leaves for search. `scripts/sources.ts` searches each rule's own citation on gesetze-im-internet.de, dejure.org, the BGH, the BAG and Verbraucherzentrale, keeps a link only if it points at the cited section or case number (`data/sources.json`, 36 of 45 rules), and flag cards show it as "Read the law".

## Why Nemotron 3.5 Super VL

Every AI step in the product runs on one model, Nemotron 3.5 Super VL on Nebius Token Factory: reading phone photos of the pages, matching clauses to the catalog, redrafting clauses in fair wording, the contract chat, the letter, key terms and the offer comparison.

- **Vision and reasoning in one model.** People have their contract on paper. One model reads the photo and does the legal matching, with no separate OCR service.
- **Grounded, not free-form.** The model can only pick from 45 sourced rules and must quote the contract word for word; the verifier drops anything else.
- **Cheap enough for consumers.** On our benchmark it costs $0.0027 per contract against $0.028 (about 10 times less) for Claude Opus 5.5 asked directly, with a higher F1 (1.00 against 0.96) and no legal clauses wrongly flagged (0% against 5.3%). On real templates and court-quoted clauses it catches less (13 of 17 against 14 of 17) and wrongly flags fewer valid clauses (2 of 8 against 5 of 8); see data/real-review.md.
- **Open weights.** A tenant association or a relocation agency could run it themselves, so contracts never have to leave their servers.

## Measuring it

`lib/dataset.ts` generates 30 labelled contracts (91 invalid clauses, 76 legal "trap" clauses).
`/eval` runs each setup on all 30 and reports F1, precision, recall, trap false-flag rate, median time and cost per contract.
Setups compared: the Klausel pipeline on Nemotron, DeepSeek and Claude, and Claude or Nemotron "asked directly" like a chatbot.

Photo benchmark: `scripts/make-photos.ts` renders the same 30 contracts as phone-style photos (tilted, unevenly lit, JPEG) in `data/photos`. The `nemotron-photo` and `claude-photo` setups must read the photo first, and also report the share of words read correctly.

```
npx tsx scripts/eval.ts nemotron,deepseek,claude-direct,claude
npx tsx scripts/eval.ts nemotron-photo,claude-photo
```

Results are in `data/results.json` and on `/eval`. The test contracts are synthetic and written against the catalog, so real contracts will score lower.

## Privacy

Nothing is stored by default: you never need an account, and checks stay in your browser. Accounts are optional (Supabase, only when `NEXT_PUBLIC_SUPABASE_URL` is set). If you sign in and press Save, only the list of flags is stored (Supabase, Frankfurt): contract type, rule id, title, law, the quoted clause (max 300 characters) and any fair wording you generated. Never the contract text or the transcript. Row-level security limits each row to its owner. Delete it any time under My checks.

## Run

```
npm install
cp .env.example .env.local   # add keys
npm run dev
```

Built by Abdul Muhaimin Khan. Orientation only, not legal advice.
