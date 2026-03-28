# Design System — 三国杀 1v1

## Product Context
- **What this is:** Browser-based 1v1 demo of the Chinese card game Three Kingdoms Kill (三国杀)
- **Who it's for:** Chinese-speaking card game players, developers evaluating the demo
- **Space/industry:** Card game, strategy game, browser entertainment
- **Project type:** Web app — 5 screens flowing from home → identity reveal → mode select → draft → game board

## Aesthetic Direction
- **Direction:** Industrial/Utilitarian with luxury touches
- **Decoration level:** Intentional — radial glows and subtle gradients, not decorative blobs
- **Mood:** A dark, tense war room. Gold signals power, red signals danger. Every element earns its place.

## Typography
- **Display/Hero:** System stack — `'Noto Sans SC', 'PingFang SC', 'Microsoft YaHei', sans-serif`
- **All text:** Same Chinese-first stack; no Latin typeface layering needed
- **Loading:** System fonts — no external font loading required

## Color
- **Approach:** Restrained — 1 accent + 1 danger color + neutrals
- `--gold: #f0c060` — primary accent, power, selection states
- `--red: #c0392b` — danger, spy identity, enemy actions
- `--green: #27ae60` — success, confirmation
- `--blue: #79a` — skill buttons, equipped items
- `--bg: #1a1a1a` — base background
- `--bg2: #222` — elevated surfaces
- `--bg3: #2a2a2a` — highest elevation
- `--border: #444` — default borders
- `--border-light: #555` — lighter borders
- `--text: #e0e0e0` — primary text
- `--text-dim: #888` — secondary text
- `--text-muted: #555` — tertiary / disabled
- **Dark mode only** — single mode, no light mode

## Spacing
- **Base unit:** 4px
- **Scale:** `--space-1: 4px` / `--space-2: 8px` / `--space-3: 12px` / `--space-4: 16px` / `--space-5: 24px` / `--space-6: 32px` / `--space-7: 48px`

## Border Radius
Four values only — use the appropriate token, never a raw number:

| Token | Value | Use |
|---|---|---|
| `--radius-sm` | 8px | Chips, badges, phase pills, BattleLog, small tags |
| `--radius-md` | 16px | Hand cards, mini panels, playing cards, general cards |
| `--radius-lg` | 24px | Main content areas, hero sections, modal frames |
| `--radius-pill` | 9999px | All buttons, pill tags, identity badges |

## Layout
- **Approach:** Hybrid — grid-disciplined for game board, editorial for landing/draft
- **Max content width:** 960–1040px centered for pre-game screens; fluid for game board (max 1500px)
- **Game board:** Left column (game board) + right sidebar (340px details panel)
- **Draft screen:** Left column (pool + selection) + right sidebar (280px general detail)

## Motion
- **Approach:** Intentional — animations serve game feedback, not decoration
- **Easing:** `cubic-bezier(0.22, 1, 0.36, 1)` for enter; `ease-in` for exit
- **Key animations:** Card flip (0.8s), card play pulse (1.2s), turn intro (1.2s), entry skill (2.1s), shake on hit (0.45s)
- **Hover transitions:** 0.14–0.20s ease

## Decisions Log
| Date | Decision | Rationale |
|---|---|---|
| 2026-03-28 | Added `--radius-sm/md/lg/pill` tokens | Eliminated 14 different raw border-radius values scattered across CSS modules |
| 2026-03-28 | Added `--space-1` through `--space-7` tokens | Foundation for spacing consistency |
| 2026-03-28 | BattleLog: `dashed` → `solid rgba(255,255,255,0.08)` | Dashed border clashed with the polished aesthetic of other components |
| 2026-03-28 | PhaseBar: `2px` → `--radius-sm` | Sharp corners were out of place in a rounded UI |
| 2026-03-28 | Created `DraftScreen.module.css` | DraftScreen had no CSS module — all classes were undefined, causing unstyled render |
| 2026-03-28 | ModeSelectScreen `enterButton`: `14px` → `--radius-pill` | Primary action button should match the pill style used throughout pre-game screens |
