# Klausel design

Klausel looks like a German printed form that someone has gone over with a highlighter and a pen. It is a working tool for people who are about to sign a contract they can't fully read, so the form gives order and the pens carry the meaning.

## Four inks, one job each
| Ink | Token | Used for |
|---|---|---|
| Form green | `--form`, `--tint`, `--rule` | The page itself: header, opening, field borders, footer |
| Blue pen | `--pen` | Everything you do: buttons, crosses in tick boxes, links, your questions |
| Highlighter | `--mark` | Words Klausel marked in a contract, the wordmark, the best value in the benchmark table |
| Red and green pen | `--red`, `--fair` | What goes and what replaces it in a redraft. Red also means "likely invalid" |

Amber (`--amber`) is only for "check this". Do not use an ink outside its job. Severity always has an icon and a word next to the colour.

## Type
- **Anek Latin** for the interface and headings. Sturdy and slightly compact, like the lettering on an official notice. Headings 700, buttons 650, text 400.
- **STIX Two Text** only for contract wording, redrafts and letters, because contracts are printed in a Times-like serif. If text is set in serif, it comes from a document.
- Both files are in `app/fonts` and served from our own domain, so opening the page sends nothing to a font host.
- Smallest size is 15px, body is 17px.

## Layout
- **Opening.** The headline sits beside a real sample contract that is already marked up. Three folder tabs switch between a lease, a job offer and a gym contract, and pressing a marked clause opens or closes its note. It uses our own labels, so no model runs. This is the one bold element; keep the rest quiet.
- **Fields.** White cells ruled on tinted paper, with the label inside the cell and square tick boxes that get a blue cross.
- **Results.** Verdict, key terms as a row of form cells, then the findings on the left and a sheet on the right that stays in view with the contract, your questions and the letter.
- **Nothing twice.** Points in the wider review about a clause that is already listed are folded behind a link.
- **Redraft.** Tracked changes in German with the English directly underneath. Strikethrough and underline mean it never relies on colour alone.
- **Shape.** Paper and cells have square corners, controls 4px, folder tabs 6px on top. No shadows, no pills, no cards inside cards.

## Motion
The highlighter runs over the marked words when a sample opens, and notes and redrafts unfold because someone asked for them. All of it is off under `prefers-reduced-motion`.

## Rules
- No small label above a heading, no numbered section marks, no middle dots joining facts, no accent colour on a single headline word.
- Light and dark both work. The theme follows the system until the visitor uses the toggle, which is remembered on that device. The highlighter stays yellow in the dark.
- Text contrast is at least 4.5:1 in both themes (lowest pair measured: 5.22:1). Controls are at least 44px tall.
- Every wait says what is happening, every error says what to do next, every empty list says how to fill it.
- Plain English, no em dashes, no hype. Legal claims cite a statute or ruling from the 45-rule catalogue. Samples are labelled as invented.
