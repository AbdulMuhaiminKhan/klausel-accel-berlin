# Klausel design

Reading this as: a legal helper tool (Operate mode) for expats in Berlin and hackathon judges, in a calm "annotated paper contract" style. Dials: ENERGY 1, RHYTHM 2, MOTION 1 (plus one marker-ink moment on the hero).

## Decisions and reasons
- **Colour.** Warm paper neutrals, one ink-blue accent (#2448c9 light, #85a4ff dark) for actions, and red/amber/green kept only for clause severity. Reason: contracts are paper, and severity must be the only loud colour.
- **Type.** Newsreader (serif) for headings and contract text, because clauses should read like the printed document. IBM Plex Sans for interface text: it has the sober, document-office tone of legal paperwork and stays legible at 14px on phones.
- **Identity motif.** A highlighter mark on the offending words plus a margin note. It's used on the hero sheet and in the "Full contract" view, and it's the product: Klausel annotates your contract.
- **Elevation.** Only the hero sheet has a shadow (it's a physical page). Cards are flat with a 1px border.
- **Radius.** 10px on controls, 14px on cards, 4px on the paper sheet. Nothing is a pill except status chips.
- **Motion.** The highlighter sweeps once on load; results arrive with a short fade. Both are off under prefers-reduced-motion.
- **Theme.** Light and dark both supported; follows the system until the visitor uses the toggle, which is remembered on that device.
- **Tap targets.** Every control is at least 44px tall.
- **Copy.** Plain English, no em dashes, no hype words. Every legal claim cites a statute or ruling from the 24-rule catalogue. Samples are labelled as invented.
