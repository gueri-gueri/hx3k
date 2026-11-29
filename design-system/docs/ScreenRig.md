Copying a rig: an AI the user picked looks up the gear on an artist's recording, and each amp and drive opens TONE3000's catalog locked to that kind of gear.

A showcase of the app's own screen, not a component: there is nothing to mount. Source: `src/renderer/src/views/Rig.tsx`. The rig in the example is made up, as the sample mode's is (`src/main/rig.ts`): the band, the gear and the pages are not real.

## This screen

A `page page-narrow`: `page-head` with the title and its lead, the form, the answer being shown, then Recent surveys.

| Class | What it is |
|---|---|
| `rig-form` | A `card` with 16px padding and 14px between its parts: the fields, the foot, then, while a survey runs, "Searching sources. It can take a minute or two." (`muted small`, `role="status"`), and an error in `field-error` (`role="alert"`). |
| `rig-fields` | The two `Field`s, Artist and Song or record, side by side while each has 220px, then one under the other. |
| `rig-form-foot` | Who is asked, in `muted small`: "Asked of Anthropic (Claude) · claude-opus-5-5.", whether it searches the web, and Change, a `link` button to Settings. The primary Look up the rig sits on the right. In sample mode the sentence is only "Sample mode: the answer is made up." |
| `rig-result` | The answer, a `section`: its title, the chain, the tip, the sources, the caveat. |
| `rig-title` | The answer's `h2`, "Artist — Song": 20px, as written (not the uppercase section label), `t3k-fg`, `selectable`. It takes focus when the answer arrives, with no ring. Under it, the record or the era in `muted`, then the summary. |
| `rig-chain` | An `ol` of `Rows`, in the order of the signal chain. A row: a `chips` line with the role and the certainty, the gear's name (`row-title`), its notes, its settings and the HX Stomp block that comes closest, each a `row-sub` whose label is a `strong` (weight 600, `t3k-muted-2`). The row's parts align to the top. |
| `rig-sources` | A plain list: each page an `ExternalLink` with its host in `muted small`. Long titles break anywhere. |

The certainty is a `Chip`: Documented is `chip chip-ready` with its `dot` ("A source ties it to this recording"); Likely is `chip chip-line chip-off` ("Likely, but no source ties it to this recording"). The quoted words are each chip's `title`.

## Rules

- The app only names the gear: TONE3000 gives it no search, so the screen draws no search field and no results.
- An amp or a drive gets Find on TONE3000 (`btn-outline btn-sm` with the T3K mark). It opens TONE3000's catalog locked to amps or to pedals, copies the words to search for and says so in a `Toast`; while TONE3000's pages are open, the menu's foot keeps the words (`search-hint`, see `Sidebar`). The other pieces have no button: TONE3000 has no captures of a guitar or a delay.
- An answer found without a web search says so in a `Notice` above the chain: it comes from what the model already knows and may be wrong. With no gear tied to the tone, "No gear could be tied to this tone." in `muted` takes the chain's place.
- The tip `Notice` is always there: each capture takes a NAM A2 Lite block, the rest of the chain comes from the HX Stomp's own blocks. The caveat in `muted small` closes the answer: who looked it up, and that an AI can be wrong.
- With no AI set up, an `EmptyState` takes the form's place: "Set up an AI first", which providers can do it, and Open Settings as the primary button.
- While a survey runs, the fields and the button are disabled, the button reads "Looking it up…" with a `Spinner`, and Cancel (`btn-quiet`) appears beside it. Leaving the screen stops the survey.
- Recent surveys: the last 20, newest first, as `Rows`. A `row-link` opens one; the date and who answered are its `row-sub`; a quiet trash button removes it at once. Asking again about the same artist and song replaces the old survey.

## Accessibility

- `rig-result` is named by its title. When an answer arrives, focus moves to the title and "Rig found: 4 pieces." is announced.
- The survey shown is `aria-current="true"` in Recent surveys.
- A remove button names its survey: `aria-label="Remove The Sample Band — Sample Song"`.
- Find on TONE3000's `title` says both things it does: open the catalog, copy the words.

`Shell` in the example is the `ScreenTones` card's wrapper; it is not exported.
