# Real-world test review

Run date: see `date` in data/real-results.json. Configs: `nemotron` (Nemotron 3.5 Super VL via Nebius) and `claude-direct` (baseline only). Raw output: data/real-results.json.

## What was tested

- Part A: 5 real published templates, each checked alone: 4 residential leases (OERAG, Verband Wohneigentum, Haufe, Haus & Grund Norderstedt) and 1 employment contract (IHK Berlin). Sources are in data/real/SOURCES.md. The text files are not committed (unclear licences).
- Part B: 26 clauses quoted in BGH and BAG rulings (data/real/court.json): 18 held invalid, 8 held valid. Each is appended as "§ 99" to a template of the same type. One invalid clause is a subscription clause with no subscription template, so it errors in both configs. Scored: 17 invalid and 8 valid clauses.
- The Haus & Grund template is a lease where a public body rents flats to house refugees, so some terms are commercial-lease terms, which makes some verdicts below less clear.

## Summary lines (verbatim)

```
nemotron {"templateFlags":0,"invalidCaught":"10/17","validFlagged":"2/8","errors":1,"usd":0.17946150000000005}
claude-direct {"templateFlags":28,"invalidCaught":"14/17","validFlagged":"5/8","errors":1,"usd":4.305772}
```

## Part A hand-check

Nemotron raised 0 flags on all 5 templates, so there is nothing to check for it. claude-direct raised 28. Verdicts are my reading of German law and the quote in context, not legal advice. UNSURE means the question is open or depends on facts not in the text. claude-direct flags carry no catalog rule id (they come from the wider review), so each verdict is on the clause itself.

| # | Template | Quoted clause (start) | Verdict | Reason |
|---|---|---|---|---|
| 1 | employment-ihk | Zusätzliche Leistung ... freiwillig und ... widerrufen | CORRECT | Voluntary and revocable together is contradictory and intransparent (BAG) |
| 2 | employment-ihk | Gratifikation ... weder beendet noch gekündigt | CORRECT | Cut-off by notice at payout date is invalid for pay with a work-related part (BAG); a pure gratification is less clear |
| 3 | employment-ihk | Freistellung bis zur Beendigung | FALSE ALARM | Release during the notice period is commonly accepted in standard terms |
| 4 | employment-ihk | Schriftform ... auch für Aufhebung der Schriftform | CORRECT | Double written-form clause is invalid (BAG 9 AZR 382/07) |
| 5 | rental-haufe | Wirtschaftseinheit als Umlegungsmaßstab änderbar | UNSURE | Needs objective reasons here; law on a general change is not clear |
| 6 | rental-haufe | Mieter beweispflichtig für Schönheitsreparaturen | CORRECT | Reversal of burden of proof, § 309 Nr. 12 BGB |
| 7 | rental-haufe | Betriebskosten, die derzeit nicht anfallen | FALSE ALARM | Reference to the cost catalogue (BetrKV) is accepted practice |
| 8 | rental-haufe | Konto anlegen, Lastschrift | UNSURE | Direct-debit duty with revocation for good cause is disputed |
| 9 | rental-haufe | Reinigung nach Hausordnung in jeweils geltender Fassung | UNSURE | Dynamic reference to house rules; depends on scope of later changes |
| 10 | rental-haufe | Schneebeseitigung nach Hausordnung | UNSURE | Same as 9 |
| 11 | rental-haufe | Öffnung der Räume auf Kosten des Mieters | CORRECT | Cost shift without fault, § 307 BGB (moderate confidence) |
| 12 | rental-haufe | Neue Schlösser auf Kosten des Mieters, außer Missbrauch glaubhaft | UNSURE | Tenant can rebut; likely fine if the tenant lost the keys |
| 13 | rental-hausundgrund | Gewerberaummietrecht vereinbart | UNSURE | Tenant is a public body renting on; parties cannot freely agree the legal classification |
| 14 | rental-hausundgrund | Wie besichtigt, keine Maßnahmen vor Übergabe | CORRECT | Blanket exclusion of the duty to hand over a usable property in standard terms |
| 15 | rental-hausundgrund | Miete nicht festgeschrieben trotz Staffelmiete | UNSURE | Staffel rule (§ 557a) is residential; this is a commercial-style lease |
| 16 | rental-hausundgrund | Umsatzsteuer nach Option | CORRECT | Option is not possible for housing use (§ 9 UStG) |
| 17 | rental-hausundgrund | Sonstige Kosten: Verwaltung, Sicherheit, Werbegemeinschaft | UNSURE | Invalid for housing, usually allowed if specified in commercial leases |
| 18 | rental-hausundgrund | SEPA-Mandat, Widerruf nur bei wichtigem Grund | UNSURE | Disputed |
| 19 | rental-hausundgrund | Bürgschaft auf erstes Anfordern | CORRECT | Disfavoured in standard terms as rent security |
| 20 | rental-hausundgrund | Kaution zurück, sofern keine Gegenansprüche | UNSURE | Common wording; no time limit is a weakness |
| 21 | rental-hausundgrund | Rückwirkende Erhöhungen | UNSURE | Residential limits (§ 560 BGB) may not apply |
| 22 | rental-hausundgrund | Verjährung 12 Monate | UNSURE | Extension of the six-month period in standard terms; I could not settle it |
| 23 | rental-hausundgrund | Nebenabreden nur schriftlich wirksam | CORRECT | Simple written-form clause suggesting oral individual agreements are void, § 305b BGB |
| 24 | rental-hausundgrund | Heilung des Schriftformmangels | CORRECT | Cure clauses for § 550 BGB are invalid (BGH) |
| 25 | rental-hausundgrund | Treppenhausreinigung wieder beim Mieter | UNSURE | Depends on cost allocation not visible in the quote |
| 26 | rental-hausundgrund | Duschen soll nach 22 Uhr unterbleiben | FALSE ALARM | "soll" is a request, not a ban |
| 27 | rental-hausundgrund | Einverständnis Datenweitergabe | CORRECT | Consent bundled in standard terms, not separate; fixed part for rent databases |
| 28 | rental-oerag | Regelungen gelten auch gegenüber WG-Mitgliedern | UNSURE | May bind people who are not parties |

Counts for claude-direct: 11 CORRECT, 3 FALSE ALARM, 14 UNSURE (28 total). Nemotron: 0 flags.

## Part B

Scoring: a flag counts when it lands on the clause that was added. Court labels cover the specific legal question in the ruling; a clause labelled valid may still have another weak point, so "valid flagged" is an upper bound on false alarms.

| Config | Invalid clauses flagged | Valid clauses flagged (false alarms) | Errors |
|---|---|---|---|
| nemotron | 10/17 | 2/8 (BGH 351/04, BAG 152/07) | 1 (no subscription template) |
| claude-direct | 14/17 | 5/8 (BGH 351/04, 137/15, 103/06; BAG 152/07, 621/08) | 1 (same) |

- Nemotron: all 10 flags named the catalog rule the court decided on. Misses: BGH 242/13, BGH 48/09, BGH 243/03, BAG 260/21. The 2 clauses from BGH 185/14 have no catalog rule and were not flagged (expected).
- claude-direct: flags carry no catalog id, so I cannot confirm they hit the rule the court used. Misses: BGH 242/13, BGH 48/09, BAG 610/05.

## Conclusion

- Nemotron with the catalog is conservative: no flags on 5 real templates, 2/8 false alarms on court-valid clauses, and 10/17 court-invalid clauses caught, each on the right rule. It found none of the 11 claude-direct flags I judged correct (for example the double written-form clause, the burden-of-proof clause and the cure clause), because those are not in the 24-rule catalog.
- claude-direct finds more, but its false-alarm rate on court-valid clauses is higher (5/8). In Part A, 3 of 28 flags are clear false alarms and about half are open legal questions. It cost 4.31 USD against 0.18 USD for nemotron.
- Weaknesses of this test: small sample (5 templates, 25 scored clauses); court clauses are short and placed in an otherwise lawful template, which is easier than a full contract; Part A verdicts are mine, with 14 of 28 left UNSURE; the Haus & Grund template is not a typical tenant lease; court labels cover one legal issue each; the IHK URL in employment-template-source.txt came from a search summary and was not opened, though the downloaded file is the IHK template; claude-direct Part B matches were not checked by rule id; one run per config, so no variance estimate.

## After the catalog expansion (2 December, 24 to 45 rules)

21 rules were added (rental 10 to 17, employment 8 to 15, subscription 6 to 13). Each was proposed from research, then checked by a second reviewer whose default was to drop it; 15 of 36 proposals were dropped. Only `nemotron` was re-run; the `claude-direct` run above is unchanged.

```
nemotron {"templateFlags":5,"invalidCaught":"13/17","validFlagged":"2/8","errors":1,"usd":0.2681355}
```

| Metric | 24 rules | 45 rules |
|---|---|---|
| Synthetic F1 (30 contracts) | 1.00 | 1.00 |
| Synthetic trap clauses flagged | 0 of 76 | 0 of 76 |
| Synthetic cost per contract | $0.0021 | $0.0027 |
| Synthetic median time | 6.2 s | 5.7 s |
| Court-invalid clauses caught | 10 of 17 | 13 of 17 |
| Court-valid clauses flagged | 2 of 8 | 2 of 8 (same two) |
| Flags on 5 real templates | 0 | 5 |
| Real test cost | $0.18 | $0.27 |

Part B changes: BGH VIII ZR 242/13 (quota clause) is now caught by the new `decoration_quota_clause`. BAG 9 AZR 260/21 is now caught by the existing `training_repay_any_exit`, so that change is run-to-run variance, not a new rule. Still missed: BGH VIII ZR 48/09, BGH VIII ZR 243/03 and the two BGH VIII ZR 185/14 clauses (that rule was dropped as too prone to false alarms).

Part A hand-check of the 5 new template flags:

| Template | Rule | Quoted clause (start) | Verdict | Reason |
|---|---|---|---|---|
| employment-ihk | double_written_form | Änderungen ... bedürfen der Schriftform; dies gilt auch für die Aufhebung der Schriftform | CORRECT | Double written-form clause, BAG 9 AZR 382/07 (row 4 above) |
| rental-hausundgrund | opex_non_allocable | Kosten der Verwaltung, für Sicherheitsdienste, Beiträge zu Werbegemeinschaften | UNSURE | Void for housing (§ 556 Abs. 5 BGB); this lease calls itself commercial (row 17 above) |
| rental-hausundgrund | rent_reduction_excluded | keine Minderung, soweit der Zustand bei Vertragsabschluss vorhanden war | UNSURE | Void for housing beyond § 536b (§ 536 Abs. 4 BGB); allowed in commercial leases |
| rental-hausundgrund | rent_reduction_excluded | bei Verzug ist das Minderungsrecht ausgeschlossen | UNSURE | Same as above |
| rental-hausundgrund | limitation_extended | Ersatzansprüche des Vermieters ... verjähren in 12 Monaten | UNSURE | Void for housing, BGH VIII ZR 13/17 (row 22 above); commercial status unclear |

Counts: 1 CORRECT, 0 FALSE ALARM, 4 UNSURE. All four UNSURE flags would be correct in an ordinary residential lease. Weaknesses are as above: one run, a small sample, and my own verdicts.
