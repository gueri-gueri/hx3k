How to put HXtra on the HX Stomp from the app: pick the version and the features, build the firmware from Line 6's own file, then install it with Line 6 Updater, with the way back to stock below.

A showcase of the app's own screen, not a component: there is nothing to mount. Source: `src/renderer/src/views/Install.tsx`.

A `page page-narrow`, in the order of HXtra's own setup page:

- the `page-head`, and a `Notice` that HXtra is unofficial and experimental;
- **Version**: a single-row card whose control is `setting-controls`, the release notes link beside a `Select`;
- **Before you start**: a card of `note` rows, two of them with the links to Line 6's downloads;
- **DSP features**: a `section-head` with its lead, then the DSP memory card of `SettingsCard`, the meter first, then NAM A2 Lite's blocks (a `Segmented` and its `Toggle`) and one row per feature, each with what it takes;
- **Other features**: a card of toggles that take no DSP;
- **In every build**: a `<ul class="chips">` of `chip-line`s, and a link to HXtra's feature guide in the `section-head`;
- **Build the firmware**: Line 6's file, as the `Dropzone` (with the `firmware` icon) until one is chosen, then as a single-row card with a `row-status`; the build button; its `Status` card; the technical details; a muted note;
- **Install with Line 6 Updater**: the `Steps` in their large size, the first carrying Save firmware… and Show in folder, the fourth Open Line 6 Updater; then, with NAM A2 Lite in, a single-row card back to Load on the HX Stomp;
- **Recovery, or going back to stock**: four `Steps` and the note that the bootloader is never changed.

The example is the screen after a build in sample mode that was saved: the choice HXtra's setup page starts with (NAM A2 Lite on 2 blocks, every DSP feature), so 3 blocks cannot be picked, the build verified, and Save firmware… the primary button. Before a build, the build button is the primary one, "Build HXtra 1.2.1-hx3k.1", and Save firmware… is outline and disabled. The toggles here do not change the meter: the DSP memory example of `SettingsCard` does.

The words for each feature are HXtra's own, as its setup page and feature guide give them; a feature this version of the app has no words for shows its switch's name, without `HX_` and with spaces for the underscores. The numbers of the DSP memory are words of memory, as HXtra counts them.

The Install HXtra entry of the menu (the `firmware` icon) sits between Local files and Load on the HX Stomp, and the guide's first card opens this screen.

`Shell` in the example is the `ScreenTones` card's wrapper; it is not exported.
