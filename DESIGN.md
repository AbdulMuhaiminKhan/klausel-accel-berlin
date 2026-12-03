# Klausel design

Reading this as: a legal helper tool (Operate mode) for expats in Berlin and hackathon judges, in a calm "annotated paper contract" style. Dials: ENERGY 1, RHYTHM 2, MOTION 1 (plus one marker-ink moment on the hero).

## Decisions and reasons
- **Colour.** Archive-paper neutrals (#f3efe6 / warm charcoal #131411 in dark), warm black ink, one deep "Aktenblau" accent (#1f3c9e light, #93acff dark) for actions. Red, amber and green only mean severity, and deletions / insertions in a redline. Reason: contracts are paper, and severity must be the only loud colour. Every text pair checked with the antislop contrast checker (lowest: 5.65:1).
- **Type.** Newsreader (serif) for headings and contract text, because clauses should read like the printed document. IBM Plex Sans for interface text: it has the sober, document-office tone of legal paperwork and stays legible at 14px on phones.
- **Section marks.** The page reads like a statute: § 1 Add your contract, § 2 What we found, § 3 Everything worth raising, § 4 the rule checks and letter. The brand mark is the § sign. Reason: it gives order and an identity that comes from the subject, not decoration.
- **Redline.** "Suggest fair wording" shows Nemotron's redraft as tracked changes against the original (red strikethrough, green underline, so it never relies on colour alone), with an English tab. Reason: people know a clause is bad but not what to propose, and the German text is the one that binds.
- **Identity motif.** A highlighter mark on the offending words plus a margin note. It's used on the hero sheet and in the "Full contract" view, and it's the product: Klausel annotates your contract.
- **Elevation.** Only the hero sheet has a shadow (it's a physical page). Cards are flat with a 1px border.
- **Radius.** 10px on controls, 14px on cards, 4px on the paper sheet. Nothing is a pill except status chips.
- **Motion.** The highlighter sweeps once on load; results arrive with a short fade. Both are off under prefers-reduced-motion.
- **Theme.** Light and dark both supported; follows the system until the visitor uses the toggle, which is remembered on that device.
- **Tap targets.** Every control is at least 44px tall.
- **States.** Every async block has its own loading line saying what is happening, an error with a retry button, and an empty message that says what to do next. Status chips are sentence case, not tracked capitals.
- **Copy.** Plain English, no em dashes, no hype words. Every legal claim cites a statute or ruling from the 45-rule catalogue. Samples are labelled as invented.
