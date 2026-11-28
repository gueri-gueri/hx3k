The card under a long job's button that says how it is going and how it ended: a bar and the step while it runs, then the result, with the technical details below.

A CSS pattern, not a bundle export: there is no `window.HX3K.Status`. Source: `src/renderer/src/views/Install.tsx` (Build the firmware), styles in `src/renderer/src/styles/app.css` (Installing HXtra).

## Parts

| Class | What it is |
|---|---|
| `card status` | The card: a column, 14px 16px padding, 8px between its lines. |
| `status-title` | Its first line: weight 600, an icon before it once the job is over. |
| `status-ok` | Done: the icon (`check`) is `t3k-success`. |
| `status-bad` | Done but wrong, or stopped: the edge is `t3k-danger` mixed 55% with transparent, the icon (`alert`) `t3k-danger`. |
| `progress`, `progress > i` | The bar: 6px, a pill of `t3k-surface-2`, filled in `t3k-link` from the left. |
| `log` | A `<details>` under the card: the `<summary>` "Technical details" (13px, `t3k-muted`), and a `<pre>` in JetBrains Mono 12px on `t3k-canvas`, 240px tall at most, that scrolls and wraps. |

## Rules

- One card at a time, in the same place: it shows the job running, then is replaced by its result. A result that the user's changes made out of date stays away, and a `Notice` says so ("The features changed since this build. Build again to install them.").
- While it runs: the title is the button's own progressive ("Building…"), the bar fills to (step − ½) of the steps, so it is never full before the end, and the line under it says "Step 3 of 6:" and the step in the user's terms. The button above is disabled with a `Spinner`, and a quiet Cancel sits beside it.
- When it ends, the title is a sentence that says the outcome first: "Verified: your HX Stomp firmware is ready.", "Built, but not the tested file.", "The build stopped." The line under it says what that means and what to do.
- `status-ok` when the result can be used; `status-bad` when it must not be ("Do not install it") or nothing came of it. A plain "Built." with nothing to compare it to is `status-ok`: the line under it says why it was not compared.
- A checksum is a `mono muted selectable` line, so it can be copied.
- The technical details are closed unless the user opens them, and appear only once a job has run. They are for a report, not for reading: the card says what happened in words.
- With reduced motion the bar does not animate.

## Accessibility

- The bar is `role="progressbar"`, with `aria-valuemin`, `aria-valuemax` (the steps) and `aria-valuenow`, and the title as its `aria-label`.
- A stopped job's card is `role="alert"`. The app also announces the outcome in its live region when the job ends, so it is heard wherever focus is.
- The log's `<pre>` is `selectable`, so it can be copied into a report.
