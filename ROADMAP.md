# Roadmap

Mirrors the [milestones](https://github.com/VoidCrowned/spicetify-gradient-bars/milestones). Issues are the source of truth; this file follows them.

## Done: theme classes (15 Dec 2026)

Released from `main`.

- [x] Settings window: theme classes and a plain fallback look; The Void styles it ([#33](https://github.com/VoidCrowned/spicetify-gradient-bars/issues/33))
- [x] Test build checked
- [x] Releases GPB 1.10.0, GCB 1.2.0, GB 1.2.0 ([#37](https://github.com/VoidCrowned/spicetify-gradient-bars/issues/37))

## Done: hover effect (6 Dec 2026)

Tracking: [#17](https://github.com/VoidCrowned/spicetify-gradient-bars/issues/17). Built on `dev`, released from `main`.

- [x] Song progress bar: Hover → None, Brighten ([#3](https://github.com/VoidCrowned/spicetify-gradient-bars/issues/3))
- [x] Connect bar: Hover → None, Brighten, Glow ([#8](https://github.com/VoidCrowned/spicetify-gradient-bars/issues/8))
- [x] `verify.sh`: the CI check as one script, also run before every push ([#18](https://github.com/VoidCrowned/spicetify-gradient-bars/issues/18))
- [x] Roadmap as checkboxes, plus a ROADMAP sync check in CI ([#20](https://github.com/VoidCrowned/spicetify-gradient-bars/issues/20))
- [x] Self-test: top-bar icon at the size of the other top-bar icons ([#22](https://github.com/VoidCrowned/spicetify-gradient-bars/issues/22))
- [x] Preview images with the Hover row ([#24](https://github.com/VoidCrowned/spicetify-gradient-bars/issues/24))
- [x] Test build checked
- [x] Releases GPB 1.9.0, GCB 1.1.0, GB 1.1.0 ([#26](https://github.com/VoidCrowned/spicetify-gradient-bars/issues/26)) (6 Dec 2026)

## Done: one repo for both bars (7 Nov 2026)

Tracking: [#1](https://github.com/VoidCrowned/spicetify-gradient-bars/issues/1). Gradient Progress Bar and Gradient Connect Bar move here with their shared code in one place, plus Gradient Bars, which runs both from one file. Behaviour stays the same.

- [x] Shared code in `src/shared/`, esbuild build, CI and CDN workflows
- [x] Gradient Bars (`dist/gradientBars.js`, `__gb`), conflict rule for double installs
- [x] Self-tests print a summary; `selfTest({ full: true })` copies the JSON
- [x] Manifest, README, this roadmap; open issues moved
- [x] Duplicate guard, load origin, old repos forward here ([#15](https://github.com/VoidCrowned/spicetify-gradient-bars/issues/15))
- [x] Releases GPB 1.8.0, GCB 1.0.1, GB 1.0.0, then the Marketplace ([#16](https://github.com/VoidCrowned/spicetify-gradient-bars/issues/16)) (7 Nov 2026)
- [x] Old repos archived

## Future

Agreed ideas, not scheduled. This list is the tracking list (the [Future milestone](https://github.com/VoidCrowned/spicetify-gradient-bars/milestone/1) has the issues).

- [ ] Custom stop positions on the progress bar (GPB) ([#2](https://github.com/VoidCrowned/spicetify-gradient-bars/issues/2))
- [ ] Opt-in colours for the track and the volume bar (GPB) ([#4](https://github.com/VoidCrowned/spicetify-gradient-bars/issues/4))
- [ ] Anchored: handle takes the colour under the playhead (GPB) ([#5](https://github.com/VoidCrowned/spicetify-gradient-bars/issues/5))
- [ ] Connect bar: mirror the song progress (GCB) ([#7](https://github.com/VoidCrowned/spicetify-gradient-bars/issues/7))
- [ ] Custom stop positions on the Connect bar (GCB) ([#9](https://github.com/VoidCrowned/spicetify-gradient-bars/issues/9))
- [ ] One settings window for Gradient Bars (GB) ([#11](https://github.com/VoidCrowned/spicetify-gradient-bars/issues/11))

Open bugs without a milestone: none.

## Not planned

| Idea | Why |
|---|---|
| Gradient direction / angle ([GPB #16](https://github.com/VoidCrowned/spicetify-gradient-progress-bar/issues/16), [GCB #27](https://github.com/VoidCrowned/spicetify-gradient-connect-bar/issues/27)) | The bars are only a few pixels tall, so any angle other than left → right is barely visible. |
| Per-colour opacity ([GPB #17](https://github.com/VoidCrowned/spicetify-gradient-progress-bar/issues/17), [GCB #26](https://github.com/VoidCrowned/spicetify-gradient-connect-bar/issues/26)) | A darker or lighter colour gives the same look without semi-transparent stops. Colours stay opaque. |
| Own settings button outside Spicetify's menus ([GPB #29](https://github.com/VoidCrowned/spicetify-gradient-progress-bar/issues/29)) | Right-click on a bar always works, and the top-bar button and profile menu show wherever Spicetify can render them. |

## Released

Before this repo, each bar had its own. Full history in the old roadmaps.

| Extension | Releases | History |
|---|---|---|
| Gradient Progress Bar | v1.0.0 (13 Oct 2026) … v1.7.0 (19 Oct 2026): Compress/Anchored/Slide, keyboard reordering, the −\|+ stepper, presets and share codes, the shared top-bar button | [roadmap](https://github.com/VoidCrowned/spicetify-gradient-progress-bar/blob/main/ROADMAP.md), [changelog](https://github.com/VoidCrowned/spicetify-gradient-progress-bar/blob/main/CHANGELOG.md) |
| Gradient Connect Bar | v1.0.0 (19 Oct 2026): GPB's editor on the Connect bar, text colour, presets, share codes, the shared top-bar button | [roadmap](https://github.com/VoidCrowned/spicetify-gradient-connect-bar/blob/main/ROADMAP.md), [changelog](https://github.com/VoidCrowned/spicetify-gradient-connect-bar/blob/main/CHANGELOG.md) |
| All three, from this repo | [GPB 1.8.0](https://github.com/VoidCrowned/spicetify-gradient-bars/releases/tag/gpb-v1.8.0), [GCB 1.0.1](https://github.com/VoidCrowned/spicetify-gradient-bars/releases/tag/gcb-v1.0.1), [GB 1.0.0](https://github.com/VoidCrowned/spicetify-gradient-bars/releases/tag/gb-v1.0.0) (7 Nov 2026): one repo, Gradient Bars, the duplicate guard, old-repo installs forward here | [changelog](CHANGELOG.md) |
| Hover effect | [GPB 1.9.0](https://github.com/VoidCrowned/spicetify-gradient-bars/releases/tag/gpb-v1.9.0), [GCB 1.1.0](https://github.com/VoidCrowned/spicetify-gradient-bars/releases/tag/gcb-v1.1.0), [GB 1.1.0](https://github.com/VoidCrowned/spicetify-gradient-bars/releases/tag/gb-v1.1.0) (6 Dec 2026): Hover → Brighten on both bars, Glow on the Connect bar | [changelog](CHANGELOG.md) |
| Theme classes | [GPB 1.10.0](https://github.com/VoidCrowned/spicetify-gradient-bars/releases/tag/gpb-v1.10.0), [GCB 1.2.0](https://github.com/VoidCrowned/spicetify-gradient-bars/releases/tag/gcb-v1.2.0), [GB 1.2.0](https://github.com/VoidCrowned/spicetify-gradient-bars/releases/tag/gb-v1.2.0) (15 Dec 2026): the settings window takes the theme's look (The Void), a plainer look of its own otherwise | [changelog](CHANGELOG.md) |
