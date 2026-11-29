The app's menu: the HX3K logo and tagline, the Browse button as TONE3000's entry, one entry per screen, and "Powered by TONE3000" at its foot.

A CSS pattern, not a bundle export: there is no `window.HX3K.Sidebar`. Its one component is `BrowseButton` with `menu`. It is the first column of the shell (232px; see the `ScreenTones` card). Source: `src/renderer/src/App.tsx`.

## Parts

| Class | What it is |
|---|---|
| `sidebar` | The column: `t3k-canvas`, a 1px `t3k-line` rule on its right, 4px between entries, scrolls when the window is short. |
| `wordmark`, `wordmark-tag` | `Hx3kLogo` at 32px and the tagline (12px, `t3k-muted`). |
| `btn-browse-menu` | TONE3000's entry: `<BrowseButton menu current={…} />`, the Browse button as wide as the menu. The T3K mark and "Browse TONE3000" on `t3k-surface` behind a 1px `t3k-line`, 9px side padding so the mark lines up with the icons below, 6px more air beneath it. |
| `btn-browse-menu[aria-current='page']` | On TONE3000's pages: `t3k-surface-2` and its line in `t3k-fg`, the same signal as a current `nav-item`. It does not change on hover. |
| `nav-item` | An entry: a 16px icon and a word, 8px radius, `t3k-muted-2`, weight 500. Hover: the `hx-hover` wash and `t3k-fg`. |
| `nav-item[aria-current='page']` | Where the user is: `t3k-surface-2`, `t3k-fg`, weight 600 and a 1px inset ring of `t3k-fg`. The ring carries it: the fill alone is too faint to tell. |
| `nav-count` | A pill at the entry's right: how many captures are converted. Shown only above zero. |
| `sidebar-foot` | Pinned to the bottom behind a `t3k-line` rule: the F6 hint, the words to search for, then `powered`. |
| `keys-hint`, `kbd` | "F6 moves between this menu and TONE3000": only on the TONE3000 screen, where Tab cannot cross into the embedded page. |
| `search-hint` | Under the F6 hint, when TONE3000 was opened from a piece of a rig (`ScreenRig`): "Search for" and the words, in a `strong` of their own line (`t3k-fg`, weight 600, `selectable`, breaking anywhere), so they outlast the toast that said they were copied. A `keys-hint` too; it hides on the rail (`when-wide`). |
| `powered`, `powered-label` | A button that opens tone3000.com: the uppercase "Powered by" and the full `Tone3000Logo`. |
| `when-wide`, `when-rail` | The two halves of each pair: the full logo while the menu is wide, the compact mark when it is a rail. |

## Rules

- The first entry is TONE3000's: the Browse button, which opens TONE3000's pages. It stays current for as long as the user is on them.
- The other entries, in order: Tones (`tones`), Copy a rig (`rig`), Converted (`wave`), Local files (`file`), Install HXtra (`firmware`), Load on the HX Stomp (`guide`), Settings (`settings`). A tone's own screen keeps Tones current.
- The full TONE3000 logo is at the foot of every screen's menu, in `powered`: the user sees it there before the T3K mark of the Browse button.
- At 720px and under the column is a 60px rail: `Hx3kMark` replaces the logo, entries are icons only, counts and labels hide, the Browse button keeps only its mark (12px) and `powered` swaps the full logo for the mark. See `ScreenConverted`.

## Accessibility

- `<nav aria-label="HX3K">`; every entry is a `<button>` with `aria-label` (its word, or "Browse TONE3000") and `aria-current="page"` on the current one, so the rail keeps its names.
- F6 from TONE3000's page lands on the current entry, the Browse button.
- The `powered` button's name is "Powered by TONE3000".
