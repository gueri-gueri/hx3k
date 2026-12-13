# Design sync notes (HX3K)

The design system's synced half: the app's own React components, bundled as `window.HX3K`, published to the
"HX3K" Design System artifact (`artifact.json`). The hand-authored half (tokens, brand book, pattern and screen
cards) is `design-system/`, built and published separately (see its README).

## How this repo is synced

- No package build: the app is not a library. `entry.ts` is the entry (`--entry ./.design-sync/entry.ts`), and it
  imports `src/renderer/src/styles/tokens.css` and `app.css`, which become `_ds_bundle.css`.
- Driver command, from the repo root:
  `node .ds-sync/resync.mjs --config .design-sync/config.json --node-modules ./node_modules --entry ./.design-sync/entry.ts --out ./ds-bundle --remote .design-sync/.cache/remote-sync.json`
- The package has no `.d.ts` tree, so `componentSrcMap` lists all 15 components with their source file: without it
  the build stops at `[ZERO_MATCH]`. A new component exported from `entry.ts` needs its line there too.
- `srcDir` is `src/renderer/src/components`: with the default `src/`, the group comes out `renderer` instead of
  `general`, and the sync would remove and re-add every component's files.
- `hx3k-provider.tsx` (via `extraEntries`) gives the components the app context: `Creator`, `FitChip`,
  `BrowseButton` and `ExternalLink` call `useApp()` and throw without it. Its value is a stand-in for
  `AppContext` (`src/renderer/src/context.tsx`), cast, with actions that do nothing.
- Left out on purpose: `SlotStatus` and `SendButton` (`src/renderer/src/components/Send.tsx`) talk to the HX Stomp
  through the main process (`window.hx`), which a design does not have.
- Fonts: `extraFonts` takes the `@fontsource-variable` Figtree and JetBrains Mono CSS the app imports in `main.tsx`.
- `dtsPropsFor` holds every component's props, written by hand: the components type their props inline
  (`{ name }: { name: string }`), so the converter finds no `<Name>Props` and, without it, `index.d.ts` gives each one
  `[key: string]: unknown` (the build still passes). Keep each body in step with the component's signature, string
  literal types quoted (`fit: 'ready' | 'no'`). Write the config from a script file, not a quoted shell one-liner:
  the quotes inside the types get lost.

## History

- 2026-11-24: first sync, from a `.design-sync/` that was never committed and was then lost.
- 2026-11-28: `.design-sync/` rebuilt from that sync's `ds-bundle/` (the provider and entry from `_ds_bundle.js`,
  the 15 previews from `_preview/*.js`, the conventions header from the generated README, the config from
  `.stories-map.json` and `.ds-build-meta.json`). Toggle got a `Disabled` story (its `disabled` prop is new),
  Icon's preview the `download` and `firmware` icons, and Icon a column card (17 icons overflow a grid cell).

## Known render warns

- `[FONT_MISSING] "Figtree", "JetBrains Mono"`: a false positive. Every stack in `tokens.css` starts with
  `"Figtree Variable"` / `"JetBrains Mono Variable"`, which ship in `fonts/`; the plain names are only the next
  fallback in the same stack. The review sheets render in Figtree.

## The two halves overlap

- Both halves publish `project/README.md`, `project/tokens.css` and `project/tokens.json`. The hand-authored
  half's versions are the ones meant to stay: publish it after every sync. The next sync then reports those three
  as changed on claude.ai since the last sync; that is expected, and they are replaced and re-published again.
- The hand-authored cards render with the published `components/bundle.css` and `bundle.js`, so a change to the
  app's CSS or components needs a sync before the cards that use it look right in the artifact.

## Re-sync risks

- Sync from the main checkout, never from a worktree whose `node_modules` is a folder of symlinks: esbuild then
  writes `../../../node_modules/...` into the path comments of `_vendor/react.js`, its bytes change, and the plan
  re-sends the 1.2 MB React (2026-11-28). From the main checkout it matches the published one byte for byte.
- Before a publish, every file sent is read in full. `components/bundle.css` embeds the eight fonts as base64, so
  any app CSS change costs about 165k tokens of reading: start `/design-sync` in a fresh session when the app's CSS
  changed, or the publish may not fit in what is left of a long one (2026-11-28: built and graded, not published).
  Measured on the second try (2026-11-28, a fresh session): bundle.css's first 9 lines (the `@font-face` rules with
  the base64 fonts) are ~149k tokens on their own, `bundle.js` ~100k (the i18n strings and inline SVG logos). After
  reading `bundle.js` and the small files, the font lines no longer fit in the same turn, and `Read` refuses them
  whole even in a fresh turn. What worked: in a turn of their own, print the 158k characters of those 9 lines in 7
  pages of 24,000 with `node -e` (`s.slice(a, b)`), then publish. The 8 payloads decode byte for byte to
  `fonts/*.woff2` from `@fontsource-variable`, the same files the artifact holds under `project/fonts/`.
- After the sync, publish `design-system/` too (its README "Publishing"): build, compare each `dist/project` file's
  sha256 with the artifact's `_files.json`, send only those that differ plus the index (read from the artifact right
  before, only `lastChange` changed), with `root` an ABSOLUTE path to `design-system/dist` (a relative one resolves
  against the shell's current folder). 2026-11-28: 23 files; `npm run check` against
  `ds-bundle/.artifact/project/components` first, with `HX3K_CHROME` set, rendered every card clean in both themes.

- The provider mirrors `AppContext` by hand: a component that starts reading a new context field gets `undefined`
  from it until `hx3k-provider.tsx` adds it.
- Icon's preview and the conventions header list the icon names by hand: update both when `PATHS` in
  `src/renderer/src/components/Icon.tsx` changes.
- `componentSrcMap` and `entry.ts` list the components by hand: keep them in step.
- `dtsPropsFor` is hand-written too: a prop added to a component (Toggle's `disabled`, 2026-11-28) is missing from
  `index.d.ts` until its body there gets it.
- The hand-authored half's `Rows` card measures 1400 against the 1420 of `design-system/cards.json` in its own check
  (`design-system/check.mjs`); it predates this sync.
