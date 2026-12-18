# Periods, Goal Types, Shots and Shootouts Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Record the period of each play, goal types (GWG/GTG/PPG/SHG), per-skater shots and shootouts, and goalie results, and show them on the public site.

**Architecture:** This extends the play-by-play model. The new inputs live on the game (`plays[].period`, goal flags, `skaters[]`, extra `goalies[]` fields). `linesFromPlays` keeps deriving every per-player number into `lines`, so stats readers only add columns.

**Tech Stack:** React + TypeScript, shared TS module; checks run with `npx -w infra tsx ../scripts/<name>.ts`.

**Spec:** `docs/superpowers/specs/2026-12-18-periods-and-extra-stats-design.md`

## Global Constraints
- Periods: `'1' | '2' | '3' | 'OT'`, shown as 1st, 2nd, 3rd, OT. The picker defaults to the last period chosen.
- Goal flags: `gwg`, `gtg`, `ppg`, `shg`. PPG and SHG are exclusive. One GWG per game: saving a new GWG clears the flag on the game's other goals.
- Shootout inputs (skater `soAtt`/`soG`, goalie `soSA`/`soGA`) appear only when the decision is `SO`.
- Goalie result goes to the goalie with `decision: true`: W if ourScore > theirScore; otherwise OTL if the decision is OT or SO, else L. Shutout defaults to on when theirScore is 0 (for the decision goalie) and can be unticked.
- Each new column hides when every row is 0.

## Review Focus
- Old plays without a period must still render (under "Period not recorded") and validate. Test in Task 1 and Task 2.
- Two goalies, one with the decision: only that one gets W/L/OTL; both keep their SA/GA. Test in Task 1.
- Marking a second GWG must leave exactly one GWG in the game. Test in Task 1 (`withSingleGwg`).
- Switching the decision away from SO must not leave stale shootout numbers counted. Test in Task 1 (`linesFromPlays` ignores so* fields when decision ≠ SO).
- A tie game (equal scores, decided in SO) gives W only if ourScore > theirScore; the final score already includes the shootout winner. Test in Task 1.

---

### Task 1: Shared model
**Files:** modify `shared/types.ts`, `shared/plays.ts`, `scripts/check-plays.ts`.
**Produces:**
- Types as in the spec's Builder's calls.
- `linesFromPlays(plays, played, goalies, skaters = [], result?: { our: number; their: number; decision?: 'REG'|'OT'|'SO' })`: adds ppg/shg/gwg/gtg counts from goal flags; sog/soAtt/soG from `skaters` (so* only when `result.decision === 'SO'`); goalie soSA/soGA (only when SO), and w/l/otl/so for the decision goalie when `result` is given.
- `withSingleGwg(plays, keepId): Play[]`: clears `gwg` on every goal except `keepId`.
- `PERIODS = ['1','2','3','OT']`, `periodLabel(p?: string): string` ('1st'…'OT', or 'Period not recorded').
- `goalTags(p): string[]`, in order `['PPG','SHG','GWG','GTG']`, filtered to the flags set.

- [ ] Step 1: Extend `check-plays.ts`:
  - flag counts land on the scorer's line;
  - `withSingleGwg` keeps one GWG;
  - skater sog counts on any decision, so* only on SO;
  - two goalies: only the decision goalie gets w/l/otl/so; a 4-3 OT loss gives otl 1, a 3-2 win gives w 1, and 0 against gives so 1 unless `shutout: false`;
  - `periodLabel(undefined) === 'Period not recorded'`;
  - `goalTags` order.
- [ ] Step 2: Run the check. Expected: FAIL.
- [ ] Step 3: Implement.
- [ ] Step 4: Run the check and `npm run typecheck`. Expected: pass.
- [ ] Step 5: Commit "Stats model: periods, goal types, skater shots/shootouts, goalie results".

### Task 2: API validation
**Files:** `api/src/router.ts` (`validatePlays`), `scripts/check-game-validate.ts`.
- [ ] Step 1: Add check cases:
  - accepted: `period: '2'` and `ppg: true`;
  - rejected: `period: '4'`, `ppg: 'yes'`, a skater with `sog: -1`, a goalie with `decision: 'x'`;
  - accepted: a play without a period.
- [ ] Step 2: Run. Expected: FAIL. Step 3: implement. Step 4: run. Expected: `ok`. Step 5: commit "API: validate periods, goal flags, skater and goalie extras".

### Task 3: Admin entry
**Files:** `web/src/components/PlayPanel.tsx`, `web/src/pages/Admin.tsx` (GameForm), `web/src/arena.css`.
- PlayPanel:
  - a Period select, remembered across adds (state lives at the panel level);
  - goal-only checkboxes GWG/GTG/PPG/SHG, with PPG and SHG unticking each other;
  - on add, run `withSingleGwg` when the new goal has GWG;
  - the log lines show `periodLabel` + the sentence + tags.
- GameForm Played section becomes a table:
  - columns: ☐ Played, #, Player, SOG, plus SO att and SO goals when the decision is SO;
  - inputs are named `<id>.sog`, `<id>.soAtt`, `<id>.soG`;
  - the decision is tracked in state so the SO columns show and hide live.
- Goalies:
  - add a "Decision" radio (`name="goalieDecision"`, defaulting to the goalie with the most SA, else the first);
  - SO att against / SO goals against when SO;
  - a Shutout checkbox, defaulting to on when the opponent score is 0, for the decision goalie.
- Submit builds `skaters`, `goalies` (with decision/shutout/so*), and `lines = linesFromPlays(plays, played, goalies, skaters, result)`. PlayPanel passes `result` from the stored game when it's final.
- [ ] Step 1: Implement. Step 2: E2E on local dev (`scratchpad/e2e-plays2.mjs`):
  - add a goal in period 2 with PPG+GWG;
  - add another goal with GWG, and check only one goal has gwg;
  - set Final 3-2 SO, enter skater SOG/SO numbers and a goalie decision;
  - check the stored lines (sog, soAtt, soG, ppg, w=1, soSA/soGA);
  - switch to REG, save, and check so* are dropped from lines.
  Expected: all PASS. Step 3: commit "Admin: periods, goal types, shots/shootouts, goalie decision".

### Task 4: Public display
**Files:** `web/src/stats.ts` (Skater/Goalie totals), `web/src/pages/GamePage.tsx`, `web/src/pages/Stats.tsx`, `web/src/pages/PlayerPage.tsx`, `web/src/arena.css`.
- `Skater` adds `ppg, shg, gwg, gtg, soAtt, soG`. `Goalie` adds `w, l, otl, so, soSA, soGA`.
- GamePage plays: group by period in `PERIODS` order (no-period group last), each with a heading bar; tags render as small chips.
- Stats skaters gain PPG, SHG, GWG, GTG, SO (soG/soAtt shown as "1/2"), each hidden if all 0. Goalies gain W, L, OTL, SO (shutouts), SO SV ("soSA-soGA/soSA"), hidden if all 0.
- PlayerPage tiles: skater tiles add PPG/GWG when > 0; goalie tiles add a W-L-OTL record and shutouts when there's a decision.
- [ ] Step 1: Implement. Step 2: verify on local dev with screenshots (game page periods and chips; stats columns appear only with data). Step 3: commit "Show periods, goal types, shootouts and goalie records".

### Task 5: Ship
- [ ] All checks, build, push, deploy (the user OK'd it). Verify the live bundle has "Period not recorded".
