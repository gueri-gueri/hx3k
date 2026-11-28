A card of setting rows: what a setting is on the left, its control on the right, a hairline between rows.

A CSS pattern, not a bundle export: there is no `window.HX3K.SettingsCard`. Source: `src/renderer/src/views/Settings.tsx`, `views/Guide.tsx` and `views/Install.tsx`.

## Parts

| Class | What it is |
|---|---|
| `card` | The panel: `t3k-surface`, 1px `t3k-line`, 12px radius. No padding of its own. |
| `setting` | A row: 14px 16px padding, the text and the control at opposite ends, a `t3k-line` rule above every row but the first. It wraps in a narrow window. |
| `setting-top` | Aligns the row to its top, for a row that holds a form. |
| `setting-text` | The left side: a `<strong>` title (weight 600) and a `<span>` help line (13px, `t3k-muted`). |
| `setting-text-row` | The left side as a row: a logo, then the account. |
| `setting-form` | A form in place of the text, taking the row's width. |
| `setting-controls` | The right side when it holds two controls: a row, 12px apart, that wraps. A `Segmented` and the `Toggle` that turns its setting on; a link and a `Select`. |
| `cost`, `cost-full` | Inside `setting-text`, under the help line: what the setting takes ("Uses 291 words"), 12px with tabular figures. `cost-full` is `t3k-warning` and says what to do instead: "Needs 780 words, 8 left: turn off another feature or pick fewer NAM blocks." |
| `dsp-room` | A card's first block, above its rows: a meter and its line, 14px 16px padding, a `t3k-line` rule under it. |
| `meter`, `meter-nam`, `meter-used` | An 8px pill of `t3k-surface-2` that two spans fill from the left: what NAM A2 Lite's blocks take in `t3k-link`, then what the features turned on take in `t3k-muted-2`. What is left stays empty. |
| `meter-text` | The meter's line: 13px `t3k-muted`, tabular figures, the used, the whole and what is left ("DSP memory: 13,733 of 14,239 words used, 506 left"), each number grouped as the language writes it. |
| `path`, `account`, `note` | Inside `setting-text`: a mono path (13px, weight 500); the signed-in account (14px, `t3k-fg`); a full-size line of text in `t3k-muted-2` for a card of notes. |
| `about` | With `card`: a padded column of paragraphs, for the About block. |

## Rules

- Each card sits in a `section` under an `h2` label ("Conversion"). One subject per card.
- The control is one of: a `Toggle`, a `Select`, a `Segmented` control, or one or two `btn-sm` buttons. Its accessible name repeats the row's title. Two controls of one setting go in `setting-controls`: the choice first, its `Toggle` last.
- The title says what the setting does in the user's terms ("Even out loudness"); the help line says what happens when it is on, and ends with what Off does.
- A setting applies as soon as it changes. Nothing on this screen has a Save button except the key form.
- `card setting` on one element is a single-row card, as on the guide ("Your HX Stomp needs HXtra").
- A setting that cannot be turned on now stays in its place with its `Toggle` `disabled` (45% opacity, `not-allowed`), and its `cost-full` line says why and what would free it. Never hide it. The same goes for a `Segmented` choice. A `Toggle` that is on can always be turned off.
- While a job that reads the card runs (a build), every control in it is disabled.
- Where settings share a budget (the DSP's spare memory, on Install HXtra), the card starts with the meter, and every row says what it takes. The meter and its numbers follow each change at once. See the DSP memory example.

## Accessibility

- The meter is `role="meter"` with `aria-valuemin`, `aria-valuemax` (the whole) and `aria-valuenow` (what is used), and the section's title as its `aria-label`. Its line says the same numbers in words, so nothing rests on the bar.
