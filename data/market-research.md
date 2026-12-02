# Klausel market research (2 Dec 2026, 10-minute desk scan)

Method: web searches on Trustpilot, Verbraucherzentrale/vzbv, Stiftung Warentest, tenant associations and expat guides. Reddit threads did not surface in search results, so expat sites and forums stand in for first-hand voices.

## Findings

1. **Invalid renovation clauses are everywhere.** The Mieterbund director estimates that around 75% of rental contracts contain invalid cosmetic-repair (Schönheitsreparaturen) clauses, and one bad wording can void all of them. Source: https://www.test.de/Schoenheitsreparaturen-Millionen-Mieter-muessen-nicht-zahlen-4830271-0/
2. **People don't know what the clause should say instead.** Advice pages list the bad wordings (rigid 3/5-year schedules, mandatory specialist firms), but tenants still have to work out the fair replacement themselves. Source: https://www.finanztip.de/mietvertrag-schoenheitsreparatur/
3. **Invalid clauses don't void the lease.** The statutory rule applies instead, so the practical goal is to get the clause changed or struck, not to walk away. Source: https://www.immobilienscout24.de/wissen/vermieten/mietvertrag-ungueltig.html
4. **The German text is the one that binds.** Expats often get a translation, but only the German version counts in a dispute, and employers don't have to translate. Sources: https://www.iamexpat.de/career/employment-news/what-look-out-german-employment-contracts and https://www.lingoda.com/en/campus/lingolibrary/german-contracts-checklist-guide/
5. **Legal-tech users complain about silence and unclear fees.** Conny scores about 4.0 on Trustpilot from roughly 1,250 reviews. Recurring complaints are going quiet after intake and unclear pricing when cancelling. Sources: https://www.trustpilot.com/review/conny.de?page=3 and https://allaboutberlin.com/guides/conny-review
6. **Human advice involves waiting.** Tenant-association legal cover only applies after a 3-month waiting period, and walk-in advice involves queues unless you book ahead. Commercial plans exclude disputes that start in the first 3 months. Sources: https://www.berliner-mieterverein.de/recht/infoblaetter/info-159-prozesskostenversicherung-des-berliner-mietervereins.htm and https://www.test.de/Beratung-und-Rechtsschutz-im-Mietrecht-Das-leistet-das-Angebot-von-Conny-5866533-0/
7. **Subscription traps are about hidden renewals and deadlines.** Verbraucherzentrale warns that renewal clauses hide in the terms and recommends registered letters for key deadlines. vzbv reports that 1 in 5 providers still lacked a cancel button, mostly telecoms. Sources: https://www.verbraucherzentrale.de/node/101692 and https://www.vzbv.de/meldungen/jeder-fuenfte-anbieter-hat-keinen-kuendigungsbutton-umgesetzt
8. **Termination and objection letters must follow a form.** For leases this means written, on paper, with proof of delivery. People need a correct letter, not only a diagnosis. Source: https://hub.wunderflats.com/ending-a-rental-agreement-in-germany-legal-rules-for-tenants/

## Ranked feature ideas

1. **Fair rewrite with a redline.** For each problem clause, Nemotron proposes the fair German wording plus an English gloss, shown as a tracked-changes redline against the original. It can go into the letter. (Findings 1, 2, 3, 4)
2. **Clause-by-clause bilingual reader.** German and plain-English side by side for the whole contract. (Finding 4)
3. **Deadline radar.** Renewal and notice dates become calendar reminders. Mostly exists already (ICS export). (Finding 7)
4. **Send-ready letter as PDF, with the registered-mail tip.** Small extension of the existing letter. (Finding 8)
5. **Handoff pack for the Mieterverein or a lawyer.** A one-page summary to bring to the appointment. (Finding 6)

## Pick: fair rewrite with a redline

- (a) Users ask for it: they know a clause is bad but not what to propose instead, and they must negotiate in German (findings 1, 2, 4).
- (b) It's a visible wow moment in the demo. Click "Suggest a fair version" and the clause turns into a tracked-changes redline, with red strikethrough and green insertions in German and an English line underneath. A judge understands it in two seconds.
- (c) It builds on what exists: the verified flags and catalog `ask` field, `lib/assistant.ts` on Nemotron, and the letter. It's one new route and a client-side word diff with no new dependency. It is grounded because the rewrite is anchored to the catalog rule and the statute already shown.
