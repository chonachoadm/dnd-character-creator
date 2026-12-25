---
goal: Restyle the whole UI with a Dungeons & Dragons look while preserving structure, stat colors, amber proficiency and class colors
version: 1.0
date_created: 2026-12-25
last_updated: 2026-12-25
owner: chonachoadm
status: 'Completed'
tags: [design, ui, css, theme]
---

# Introduction

![Status: Completed](https://img.shields.io/badge/status-Completed-brightgreen)

This plan restyles `index.html` (creation mode) and `juego.html` (play mode) as a dark grimoire: parchment-colored text, engraved serif headings, textured background, double-framed cards and stat boxes, and bronze ornaments. It changes `css/style.css`, two `<head>` blocks and one class name in `js/ui.js`. It does not change behavior or layout.

## 1. Requirements & Constraints

- **REQ-001**: Keep the general structure. No element is added, removed, reordered or moved between containers in `index.html`, `juego.html` or the JS render functions. Grid classes (`row`, `col-*`, `d-flex`, `gap-*`) stay unchanged.
- **REQ-002**: Keep the stat colors. AC uses `.text-info.border-info` (`rgb(13, 202, 240)`), HP uses `.text-danger.border-danger` (`rgb(220, 53, 69)`), Proficiency Bonus uses `.text-warning` (`rgb(255, 193, 7)`).
- **REQ-003**: Keep amber on proficiency: `.text-warning`/`.border-warning` on skills and saving throws (`rgb(255, 193, 7)`), `.skill-item-species` (`#d08c00`), `.table tr.inventory-proficient > td` (`#ffc107`).
- **REQ-004**: Keep the class colors. Do not edit `js/class-theme.js`. `--class-color`, `--class-light`, `--class-text`, `--bs-border-color` and the class-tinted `--bs-body-bg` keep driving the UI.
- **REQ-005**: Give the UI a D&D look on both pages, in creation and play mode.
- **CON-001**: Keep `data-bs-theme="dark"`.
- **CON-002**: No build step, no new JS library, no image files. Textures are CSS gradients or an inline SVG data URI.
- **CON-003**: Do not use artwork, logos, fonts or textures from official D&D products or from `rulebooks/`.
- **CON-004**: Do not set `color` or `--bs-heading-color` on `h3`, `h5`, `h6` or `.card-title`. Saving-throw card titles inherit amber from `.card.text-warning`.
- **CON-005**: Do not add `!important` to any `color` or `border-color` declaration. Bootstrap state utilities must keep winning.
- **CON-006**: Decorative trim uses bronze or parchment tones, never amber or saturated gold, so decoration cannot be read as proficiency.
- **GUD-001**: Append new rules to `css/style.css`, or edit the existing rule for the same selector. Do not create a second stylesheet.
- **GUD-002**: Code comments are in Spanish, matching the existing files, and only where a rule is not self-explanatory.
- **PAT-001**: Use the fallback pattern `var(--class-color, <default>)` so the UI is themed when no class is selected.

### Design tokens

| Token | Value | Use |
|-------|-------|-----|
| `--dnd-parchment` | `#e8d9b5` | Fallback for `--class-light`, highlights |
| `--dnd-bronze` | `#8a734f` | Ornaments |
| `--dnd-oxblood` | `#7a1f1f` | Fallback for `--class-color` |
| `--dnd-font-heading` | `"Cinzel", "Trajan Pro", Georgia, serif` | Headings, nav, buttons, labels, stats |
| `--dnd-font-body` | `"Alegreya", Georgia, serif` | All other text |
| `--dnd-surface` | `color-mix(in srgb, var(--bs-body-bg) 91%, var(--dnd-parchment))` | Card and list background |
| `--dnd-input-bg` | `color-mix(in srgb, var(--bs-body-bg) 75%, #000)` | Form control background |

## 2. Implementation Steps

### Implementation Phase 1

- GOAL-001: Set the fonts, palette, typography and background. Complete when both pages render with Cinzel headings, Alegreya body text, a textured background and unchanged layout.

| Task | Description | Completed | Date |
|------|-------------|-----------|------|
| TASK-001 | In `index.html` and `juego.html`, insert immediately before `<link rel="stylesheet" href="css/style.css" />`: `<link rel="preconnect" href="https://fonts.googleapis.com" />`, `<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />`, and a stylesheet link to `https://fonts.googleapis.com/css2?family=Alegreya:ital,wght@0,400;0,500;0,700;1,400&family=Cinzel:wght@500;700&display=swap`. | ✅ | 2026-12-25 |
| TASK-002 | In `css/style.css`, edit the `[data-bs-theme="dark"]` block: set `--bs-body-bg: #221c17`, `--bs-tertiary-bg: #322a22`, `--bs-body-color: #efe6d2`, `--bs-border-color: #7d6a4f`, `--bs-card-border-color: #7d6a4f`. Add every token in the Design tokens table, plus `--bs-emphasis-color: #fbf3df`, `--bs-secondary-color: rgba(239, 230, 210, 0.7)`, `--bs-body-font-family: var(--dnd-font-body)`, `--bs-body-font-size: 1.0625rem`, `--bs-border-radius: 0.25rem`, `--bs-border-radius-sm: 0.2rem`, `--bs-border-radius-lg: 0.35rem`. | ✅ | 2026-12-25 |
| TASK-003 | In `css/style.css`, add a `body` rule with `font-variant-numeric: lining-nums`, `background-attachment: fixed` and `background-image` (longhand only, so the class tint in `background-color` survives) with three layers: `radial-gradient(ellipse at 50% 0%, rgba(232, 217, 181, 0.07), transparent 60%)`, `radial-gradient(ellipse at center, transparent 55%, rgba(0, 0, 0, 0.45) 100%)`, and an inline SVG data URI of 160x160 using `feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="3"` at opacity `0.06`. | ✅ | 2026-12-25 |

### Implementation Phase 2

- GOAL-002: Restyle the components. Depends on GOAL-001. Complete when every component type below is themed and REQ-002, REQ-003 and REQ-004 hold. Tasks that edit `css/style.css` are applied one after another.

| Task | Description | Completed | Date |
|------|-------------|-----------|------|
| TASK-004 | Headings. Apply `font-family: var(--dnd-font-heading)` to `h1, h2, h3, h4, h5, h6, .nav-link, .btn, .form-label, .table thead th`. Apply `color: var(--class-light, var(--dnd-parchment))` only to `h1, h2`. Add `main h2::after { content: "◆" / ""; display: block; height: 1rem; margin-top: 0.15rem; font-size: 0.6rem; line-height: 1rem; text-align: center; color: var(--class-light, var(--dnd-bronze)); background: linear-gradient(var(--dnd-bronze), var(--dnd-bronze)) left center / calc(50% - 1rem) 1px no-repeat, linear-gradient(var(--dnd-bronze), var(--dnd-bronze)) right center / calc(50% - 1rem) 1px no-repeat; }`. Add `hr { color: var(--class-light, var(--dnd-bronze)); opacity: 0.6; }`. As built: `h1, h2` set `--bs-heading-color` (Bootstrap `.h4` outranks a tag selector), and the diamond is written as `\25C6`. | ✅ | 2026-12-25 |
| TASK-005 | Cards. Add `.card { --bs-card-border-color: var(--bs-border-color); --bs-card-bg: var(--dnd-surface); --dnd-frame: var(--bs-border-color); box-shadow: inset 0 0 0 3px var(--dnd-surface), inset 0 0 0 4px color-mix(in srgb, var(--dnd-frame) 45%, transparent), 0 2px 8px rgba(0, 0, 0, 0.35); }` and `.card.border-warning { --dnd-frame: var(--bs-warning); }`. Set `.card-title { font-size: 1rem; }`. Leave the existing `.skill-item` rules unchanged. As built: the size rule is `.card-title:not(.h5)` (0.875rem on phones), and `.skill-item-unavailable` keeps a faint border so it does not outrank available skills. | ✅ | 2026-12-25 |
| TASK-006 | Stat boxes. In `js/ui.js`, function `createStatBox`, prefix the box class string with `stat-box ` (no other change). In `css/style.css` add: `.stat-box.border { --bs-border-width: 3px; --bs-border-style: double; background: linear-gradient(180deg, rgba(232, 217, 181, 0.09), rgba(0, 0, 0, 0.25)); }`, `.stat-box > :first-child { font-family: var(--dnd-font-heading); }`, `.stat-box > :last-child { font-family: var(--dnd-font-heading); font-size: 0.75rem; letter-spacing: 0.03em; }`. Declare no `color` or `border-color`. Boxes without `.border` (Initiative, Proficiency Bonus, Speed) stay unframed. As built: full-width box labels and saving-throw card titles use the body font, and full-width boxes use `px-1` instead of `px-2`, so long ability names fit. | ✅ | 2026-12-25 |
| TASK-007 | Navigation and buttons. In existing `.nav-tabs` and `.nav-pills` rules, replace fallbacks `#fff`, `var(--bs-emphasis-color)` and `var(--bs-nav-link-color)` with `var(--dnd-parchment)`, and the pill background fallback `var(--bs-primary)` with `var(--dnd-oxblood)`. In `.btn-class` and `.btn-class-outline`, replace each `var(--class-color, var(--bs-primary))` with `var(--class-color, var(--dnd-oxblood))`; replace each `var(--class-light, var(--bs-primary))` with `var(--class-light, var(--dnd-parchment))` for border and text properties and with `var(--class-light, #9b2c2c)` for hover and active backgrounds. In the no-class state, set `--bs-btn-hover-border-color` of `.btn-class` to `var(--class-light, var(--dnd-parchment))`. Add `.btn { letter-spacing: 0.03em; }` and `.btn-secondary { --bs-btn-bg: #4a3d2e; --bs-btn-border-color: var(--dnd-bronze); --bs-btn-hover-bg: #5c4c39; --bs-btn-hover-border-color: var(--dnd-parchment); --bs-btn-active-bg: #5c4c39; --bs-btn-active-border-color: var(--dnd-parchment); --bs-btn-disabled-bg: #3a3128; --bs-btn-disabled-border-color: #5f513d; }`. | ✅ | 2026-12-25 |
| TASK-008 | Forms. Add `.form-control, .form-select { background-color: var(--dnd-input-bg); border-color: color-mix(in srgb, var(--bs-border-color) 65%, transparent); }` and `.form-control:focus, .form-select:focus { background-color: var(--dnd-input-bg); border-color: var(--class-light, var(--dnd-parchment)); box-shadow: 0 0 0 0.2rem color-mix(in srgb, var(--class-light, #e8d9b5) 35%, transparent); }`. Add `.form-check-input:checked { background-color: var(--dnd-bronze); border-color: var(--dnd-parchment); }`. A fixed bronze is used because a white check mark is invisible on the paladin color. Keep Bootstrap `.is-invalid` borders red. As built: the themed focus ring also covers `.form-check-input` and `.nav-link`. | ✅ | 2026-12-25 |
| TASK-009 | Tables and lists. Add `.table { --bs-table-bg: transparent; --bs-table-border-color: color-mix(in srgb, var(--bs-border-color) 45%, transparent); }`, `.table thead th { color: var(--class-light, var(--dnd-parchment)); border-bottom: 2px solid var(--bs-border-color); letter-spacing: 0.04em; }`, and `.list-group { --bs-list-group-bg: var(--dnd-surface); --bs-list-group-action-hover-bg: var(--bs-tertiary-bg); --bs-list-group-border-color: color-mix(in srgb, var(--bs-border-color) 50%, transparent); }`. Set no `color` on `td`. | ✅ | 2026-12-25 |
| TASK-010 | Small screens. Add inside the existing `@media (max-width: 575.98px)` block: `#char-name.display-6 { font-size: 1.5rem; white-space: normal !important; }`. Bootstrap `.text-nowrap` needs `!important` to be overridden. Also add `.nav-link { padding-inline: 0.75rem; }`. As built: unstacked tables are also compacted to remove sideways scrolling. | ✅ | 2026-12-25 |

### Implementation Phase 3

- GOAL-003: Verify both pages in a browser. Depends on GOAL-002. Complete when TEST-001 to TEST-006 pass.

| Task | Description | Completed | Date |
|------|-------------|-----------|------|
| TASK-011 | From `C:\dev\dnd-calculator`, run `python -m http.server 8000`. Open `http://localhost:8000/index.html` and `http://localhost:8000/juego.html`. | ✅ | 2026-12-25 |
| TASK-012 | Build a test character (wizard, level 5, a species with a granted skill, two class skills, one proficient and one non-proficient weapon, one spell). Execute TEST-001 to TEST-006 and stop the server afterwards. | ✅ | 2026-12-25 |

## 3. Alternatives

- **ALT-001**: Light parchment theme like the printed rulebooks. Rejected: amber text is unreadable on parchment, and the class-tinted dark background would be lost.
- **ALT-002**: Image textures and ornamental frames. Rejected: adds binary assets and licensing risk (CON-002, CON-003).
- **ALT-003**: A third-party D&D CSS theme. Rejected: it would override Bootstrap state utilities and class colors.
- **ALT-004**: Self-hosted font files. Not chosen: the project already loads assets from a CDN, and fallbacks cover offline use.

## 4. Dependencies

- **DEP-001**: Bootstrap 5.3.8 from jsDelivr (already loaded).
- **DEP-002**: Google Fonts `Cinzel` and `Alegreya` (SIL Open Font License), loaded from `fonts.googleapis.com`.
- **DEP-003**: Browser support for `color-mix()` (already used in `css/style.css`).

## 5. Files

- **FILE-001**: `css/style.css`: tokens, typography, background and component rules.
- **FILE-002**: `index.html`: font links in `<head>`.
- **FILE-003**: `juego.html`: font links in `<head>`.
- **FILE-004**: `js/ui.js`: `stat-box` class in `createStatBox`.

## 6. Testing

The repository has no automated test suite, so all tests are browser checks of computed styles and layout.

- **TEST-001**: On both pages, computed `color` is `rgb(13, 202, 240)` for the AC box, `rgb(220, 53, 69)` for the HP box and `rgb(255, 193, 7)` for the Proficiency Bonus box.
- **TEST-002**: Proficient skills and saving throws (including the saving card title) compute to `rgb(255, 193, 7)`, species skills to `rgb(208, 140, 0)`, and proficient weapon cells to `rgb(255, 193, 7)`.
- **TEST-003**: For each of the 12 ids in `CLASS_BORDER_COLORS`, run `applyClassTheme(id)` in the console. Card borders, active tab, buttons and background follow the class, and text stays readable (check `paladin`, `rogue` and `warlock` closely).
- **TEST-004**: With `applyClassTheme('0')`, the bronze borders are visibly distinct from amber and no Bootstrap blue remains on tabs, pills, buttons, focus rings or checkboxes.
- **TEST-005**: At widths 360px, 768px and 1280px, `document.documentElement.scrollWidth <= window.innerWidth` on both pages and every tab, and no card title or nav label is clipped.
- **TEST-006**: With no class selected, the class select still shows the red invalid border. Level buttons, point-buy/rolled tabs, weapon and spell search, export/load and play-mode tabs work, with no console errors.

## 7. Risks & Assumptions

- **RISK-001**: Cinzel is wider than the current font and can wrap ability names or stat labels. Mitigation: TASK-005, TASK-006, TASK-010 and TEST-005.
- **RISK-002**: Google Fonts is unreachable offline. Mitigation: the Georgia fallback keeps the UI usable.
- **RISK-003**: Cards currently use Bootstrap's translucent border, so TASK-005 makes their borders visibly class-colored. This is intended under REQ-004.
- **ASSUMPTION-001**: "Colored stats (HP, AC and PB)" means their current red, cyan and amber colors stay exactly as they are.
- **ASSUMPTION-002**: A dark theme is acceptable for the D&D look.

## 8. Related Specifications / Further Reading

- [Bootstrap 5.3 CSS variables](https://getbootstrap.com/docs/5.3/customize/css-variables/)
- [Cinzel on Google Fonts](https://fonts.google.com/specimen/Cinzel)
- [Alegreya on Google Fonts](https://fonts.google.com/specimen/Alegreya)
