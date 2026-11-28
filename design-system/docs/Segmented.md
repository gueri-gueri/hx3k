A row of two or three choices where exactly one is on.

A CSS pattern, not a bundle export: there is no `window.HX3K.Segmented`. Source: `src/renderer/src/views/Settings.tsx` and `views/Install.tsx`.

`segmented` is the track: `t3k-surface-2`, 8px radius, 3px padding. Each `<button>` inside is 13px, weight 600, `t3k-muted-2`, 4px by 12px, 6px radius. The one with `aria-pressed="true"` is `t3k-accent` with a `t3k-on-accent` label.

## Rules

- Two or three short options, one word or one number each ("Dark", "Light", "System"; "3", "2", "1"). More than that, or longer words: a `Select`.
- It acts at once: no Save button.
- A choice that cannot be taken now is `disabled` and stays in its place, at 45% opacity with `cursor: not-allowed`; the row says why ("Needs 780 words, 8 left").
- When it belongs to a setting with a `Toggle` (NAM A2 Lite's blocks), it sits before the toggle in `setting-controls`. Off, every button is disabled and none is pressed; turned on again, it comes back with the count picked, or the most that still fit.
- The group is `role="group"` with an `aria-label` that repeats the setting's title; each button carries `aria-pressed`.
