# HX3K — building with this system

HX3K is a desktop app (Electron) that turns TONE3000 NAM captures into IR files for the HX Stomp. Its look is
TONE3000's: near-black canvas, zinc surfaces, Figtree, a blue gradient for the one primary action per screen.
Dark is the default theme; light exists.

## Setup

Wrap everything in `HX3KProvider`. `Creator`, `FitChip`, `BrowseButton` and `ExternalLink` read the app
context and throw ("useApp outside the app") without it.

```jsx
const { HX3KProvider, Creator, FitChip, Notice } = window.HX3K;
<HX3KProvider theme="dark" lang="en">{/* screens */}</HX3KProvider>
```

- `theme`: `'dark'` | `'light'` — set on `<html data-theme>`, which is what every `--t3k-*` color keys off.
- `lang`: `'en'` | `'pt-BR'` — the components' own strings (chip labels, "Browse TONE3000").
- `surface`: paints the canvas behind children. Only needed when the host page background is not the app's.
- The stylesheet styles `body` as the app shell: canvas background, `overflow: hidden`, `user-select: none`.
  A full-page design must scroll inside its own container (as the app's `.content` does), not on `body`.

## Styling idiom: the app's classes + `--t3k-*` tokens

Style with the existing classes from `components/bundle.css`; color only through `var(--t3k-*)`. Never hard-code hex.

| Family | Classes / tokens |
|---|---|
| Buttons | `btn` + one of `btn-primary` (blue gradient, one per screen), `btn-accent`, `btn-outline`, `btn-quiet`, `btn-danger`; size `btn-sm`, `btn-lg` |
| Chips | `chip`, `chip-line`, `chip-ready`, `chip-off`, with a `dot` span |
| Layout | `shell` (232px sidebar + main), `sidebar`, `main`, `topbar`, `content` (scrolls), `page` (max 1120px column, 24px gap) |
| Text | `link`, `sr-only`; muted text via `color: var(--t3k-muted)` |
| Color | `--t3k-canvas`, `--t3k-surface`, `--t3k-surface-2`, `--t3k-line`, `--t3k-line-strong`, `--t3k-fg`, `--t3k-muted`, `--t3k-muted-2`, `--t3k-accent`, `--t3k-on-accent`, `--t3k-primary`, `--t3k-on-primary`, `--t3k-link`, `--t3k-success`, `--t3k-danger`, `--t3k-warning` |
| Type / shape | `--t3k-font` (Figtree), `--t3k-font-mono` (JetBrains Mono); `--t3k-radius` 12px, `--t3k-radius-sm` 8px; base text 14px/1.5 |

Gotchas:
- `Spinner` is an inline span sized by width/height: put it in a flex parent (a `btn`, or a flex column).
- `ToneImage` needs a sizing class: `tone-image` (16:10, full width) is the card one.
- `Icon` names: tones, wave, file, guide, settings, folder, external, back, close, check, alert, trash,
  refresh, upload, download, firmware, info, rig. Icons inherit `currentColor`.
- Brand: the full `Tone3000Logo` before the short `T3KMark`; the mark goes in compact spots (buttons, origin markers).

## Where the truth lives

- `components/bundle.css` — every class above, and the component styles.
- `tokens.css` / `tokens.json` — the `--t3k-*` values per theme.
- `components/<Name>/README.md` and `components/index.d.ts` — each component's props and examples.

## Example

```jsx
const { HX3KProvider, Creator, FitChip, Notice, Icon } = window.HX3K;
<HX3KProvider>
  <div className="page">
    <Notice>Converted captures are User IR .wav files for HXtra's NAM A2 Lite block.</Notice>
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
      <Creator user={{ username: 'fluxtone', avatar_url: null, is_verified: true }} />
      <FitChip fit="ready" />
    </div>
    <div style={{ display: 'flex', gap: 8 }}>
      <button type="button" className="btn btn-primary">Convert</button>
      <button type="button" className="btn btn-outline btn-sm"><Icon name="folder" />Show in folder</button>
    </div>
  </div>
</HX3KProvider>
```
