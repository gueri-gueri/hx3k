Every setting of the app, in seven cards: output folder, conversion, the HX Stomp, appearance, the TONE3000 account, the AI for the rig survey, and About.

A showcase of the app's own screen, not a component: there is nothing to mount. Source: `src/renderer/src/views/Settings.tsx`.

A `page page-narrow` of `section`s, each an `h2` label over one `SettingsCard`:

- Output folder: the path in mono, Open folder and Choose….
- Conversion: two `Toggle` rows.
- HX Stomp: two `Toggle` rows: send each capture as soon as it is converted, off until asked for, and point the NAM A2 Lite block at what is sent, on unless turned off.
- Appearance: the language (`Select`) and the theme (`Segmented`).
- TONE3000 account: the full TONE3000 logo with who is connected and Sign out (or "Not connected" and a primary Connect), then the publishable key, shown as its first twelve characters with Change key.
- AI for the rig survey: the provider (`Select`: Anthropic (Claude), OpenAI, Google Gemini, OpenAI-compatible server) with a line on what it does, the API key, shown as its last four characters (`…7f3a`) with Change key and Remove, and the model, a text setting whose help names the default it falls back to. With no key yet, or after Change key, the key row is a `Field`: a password `input mono` with Save key (`btn-outline`), Cancel when a key is already saved, and a link to where the provider makes keys. An OpenAI-compatible server adds a Server address setting above the key, and its key is optional. Under the card, in `muted small`: what goes to the provider and who pays for it, and that the key stays on this computer, encrypted (on a system with no keystore, that it lasts until the app quits).
- About: the version, what the app does, whose the captures are, the license, the links, and the trademark line in `small`.

Everything applies at once; only the keys have a form with a button. A text setting (`setting setting-top`, its `input` in `setting-field`: 260px to 360px wide, beside the label and its help) is saved when the field is left or Enter is pressed, and its error shows under it in `field-error`.

`Shell` in the example is the `ScreenTones` card's wrapper; it is not exported.
