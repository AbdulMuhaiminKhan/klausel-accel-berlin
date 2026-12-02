# Klausel

Find likely invalid clauses in German rental (Mietvertrag) and job (Arbeitsvertrag) contracts before you sign.
Built for Accel AI Innovate: Berlin (2 Dec 2026) on open models via Nebius Token Factory.

## How it works

1. **Read**: Nemotron VL transcribes photos of contract pages.
2. **Mask**: IBANs, e-mails and phone numbers are masked before any model sees the text.
3. **Split**: the contract is cut into numbered clauses (no model).
4. **Check**: Nemotron matches clauses against a fixed catalog of 18 red-flag types, each with its statute or court ruling (`lib/catalog.ts`), and quotes the clause.
5. **Verify**: a flag is kept only if its quote appears word for word in the clause and its id is in the catalog.

## Measuring it

`lib/dataset.ts` generates 30 labelled contracts (91 invalid clauses, 76 legal "trap" clauses).
`/eval` runs each setup on all 30 and reports F1, precision, recall, trap false-flag rate, median time and cost per contract.
Setups compared: the Klausel pipeline on Nemotron, DeepSeek and Claude, and Claude or Nemotron "asked directly" like a chatbot.

## Run

```
npm install
cp .env.example .env.local   # add keys
npm run dev
```

Built by Abdul Muhaimin Khan. Orientation only, not legal advice.
