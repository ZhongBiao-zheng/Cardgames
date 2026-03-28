# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev          # Start dev server (do NOT run in background — use terminal)
npm run build        # tsc + vite build
npm run test         # vitest run (single pass)
npm run test:watch   # vitest watch mode
npx tsc --noEmit     # Type-check only (run after every change)
```

Run a single test file:
```bash
npx vitest run src/engine/CardDeck.test.ts
```

## Architecture

**Game flow**: `App.tsx` manages three phases via local state: `identity → draft → game`. A single XState actor (`gameMachine`) is created once and passed to `GameBoard`.

**State machine** (`src/engine/GameMachine.ts`): The entire game logic lives here. Uses XState v5 `setup()` + `createMachine()` API. Turn flow:
```
turnStart → judgePhase → judgeWaitFlip (interactive) → guanxingCheck → guanxingAsk/guanxingPrompt → bingliangCheck → drawPhase → playPhase → discardPhase → turnEnd → turnStart
```
`playPhase` is a nested machine with states: `playPhaseCheck → idle → tianweiCheck → tianweiPrompt → waitingResponse → baguaResolve → resolving → trickNullifyCheck → nullifyPrompt → lijianPrompt → skillActivated`.

**Key GameContext fields** (all in `src/engine/types.ts`):
- `pendingEffect` — active card effect awaiting response (kill/duel/nanman/wanjian/shuiyan/shunqian/guohe/bingliang/leyou)
- `pendingJudgeCard` — judge card waiting for player to click-flip
- `pendingDeath` — who is dying and can use a peach to survive
- `entrySkillAnnounce` — text to display when an entry skill fires
- `lastPlayedCard` / `lastDiscardedCard` — shown on battlefield with CSS animation
- `skipPlayPhase` / `skipDrawPhase` — set by judge results (乐不思蜀/兵粮寸断)
- `selectedCards` — multi-select buffer for 丈八蛇矛

**AI** (`src/ai/AIPlayer.ts`): Rule-based, async with 800ms delay. `aiDecide` runs on AI's `idle` turn; `aiRespond` runs when `pendingEffect.target === 'opponent'`. Both triggered from a dependency-array-free `useEffect` in `GameBoard` via `aiThinking` ref guard. **Critical**: set `aiThinking.current = false` BEFORE `actor.send()` to avoid sync re-render race.

**Draft** (`src/components/DraftScreen.tsx`): 1-2-2-1 pick order from a pool of 10 generals. Each player gets 2 private generals + picks from 6 public (4 face-up, 2 face-down). Final step: choose order of 3 generals.

**Generals** (`src/engine/generals.ts`): 10 generals, each with skills typed as `'active' | 'passive' | 'entry'`. Entry skills fire on general entry in `handleGeneralDeath`. Active skills are clickable buttons in `GeneralPortrait`; passive skills are checked inline in machine actions.

**CSS**: All CSS Modules. Global theme vars in `src/styles/global.css` (`--gold`, `--red`, `--bg`, `--bg2`, `--bg3`, `--border`, `--text-dim`, etc.).

**Tests**: Only `src/engine/CardDeck.test.ts` and `src/engine/ResponseStack.test.ts`. When adding fields to `GameContext`, update the `makeCtx` fixture in `ResponseStack.test.ts`.

## Key invariants

- `RESPOND_KILL` for duel stays in `waitingResponse` (swaps source/target); for nanman goes to `idle`.
- Judge cards (leyou/bingliang) skip `waitingResponse` entirely — routed to `resolving` in `trickNullifyCheck`.
- 八卦阵 sets `baguaUsed: true` on failure; AI checks this before retrying.
- 无双 (`dodgesRequired: 2`) requires `RESPOND_DODGE_WUSHUANG` with 2 cards at once — no incremental path.
- 青釭剑 sets `tianweiPending: true` in `playKill` (same flag as 天威, blocks dodge).
- 陷阵 is passive, per-turn (`extraKillUsed` reset in `endTurn`).

## Design System
Always read `DESIGN.md` before making any visual or UI decisions.
All colors, border-radius, spacing, and aesthetic direction are defined there.
Use CSS variables (`--radius-sm/md/lg/pill`, `--space-1` through `--space-7`) — never raw px values.
