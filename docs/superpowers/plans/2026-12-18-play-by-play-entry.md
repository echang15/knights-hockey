# Play-by-Play Stats Entry Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the admin box-score grid with a phone-friendly play log for Knights goals and penalties, and show those plays on the public game page.

**Architecture:** A game stores its `plays`, its `played` list (who dressed) and `goalies` (shots against and goals against). Every save rebuilds the game's `lines` from those three through one pure function in `shared/plays.ts`, so every existing stats reader (Stats page, player pages, leaderboards) stays unchanged. Adding or removing a play saves immediately.

**Tech Stack:** React + TypeScript (Vite), shared TS module, existing `save('games', …)` API. Checks run with `npx -w infra tsx ../scripts/<name>.ts` (no test runner in the repo).

**Spec:** `docs/superpowers/specs/2026-12-18-play-by-play-entry-design.md`

## Global Constraints
- Knights plays only; no period or clock; the final score and goalie stats are typed by hand.
- Play types: `goal` (scorer, optional 1st assist, optional 2nd assist) and `penalty` (player, infraction, minutes, served by).
- Minutes: 2, 4, 5, 10 (default 2). Served by defaults to the penalized player.
- Infractions: Boarding, Charging, Checking from behind, Cross-checking, Delay of game, Elbowing, Fighting, High-sticking, Holding, Hooking, Interference, Misconduct, Roughing, Slashing, Too many men, Tripping, Unsportsmanlike conduct, Other.
- Player dropdown groups: "Checked in" (status `in`), then "Other players" (every other active player); within a group, by jersey number.
- Removing a play asks for confirmation first.
- A goal can't name the same player twice. The 2nd assist is enabled only once a 1st assist is chosen.
- Skater SOG is no longer entered. The SOG and SH% columns are hidden on the Stats and game pages when no row has SOG > 0.
- Lines are rebuilt from plays + `played` + `goalies`. A player with a play gets a line even if not ticked as Played.

## Review Focus
- Saving the game form after plays were added must keep the plays (the form must not overwrite them with a stale copy). Test in Task 3 (e2e).
- Removing a play must take its goal/assist/PIM out of the stats (lines rebuilt). Test in Task 1 (`linesFromPlays` after removal).
- A play naming a player who is now retired must still read correctly on the game page and in the log. Test in Task 1 (`describePlay` with a retired player).
- A brand-new, unsaved game can't take plays (nothing to attach them to): the panel says "Save the game first". Test in Task 3 (e2e).
- A failed save of a play (offline) must show an error and leave the panel's choices in place so it can be retried. Covered by Task 3's error state; checked by reading the code in the final review.

---

### Task 1: Shared play model and line rebuilding

**Files:**
- Modify: `shared/types.ts` (add `Play`, `GoalieLine`; `Game` gains `plays?`, `played?`, `goalies?`)
- Create: `shared/plays.ts`
- Create: `scripts/check-plays.ts`

**Interfaces:**
- Produces (`shared/types.ts`):
  - `type Play = { id: string; type: 'goal'; scorer: string; a1?: string; a2?: string } | { id: string; type: 'penalty'; player: string; infraction: string; minutes: number; servedBy?: string }`
  - `interface GoalieLine { playerId: string; sa?: number; ga?: number }`
  - `Game.plays?: Play[]`, `Game.played?: string[]`, `Game.goalies?: GoalieLine[]`
- Produces (`shared/plays.ts`):
  - `INFRACTIONS: string[]`, `PENALTY_MINUTES = [2, 4, 5, 10]`
  - `linesFromPlays(plays: Play[], played: string[], goalies: GoalieLine[]): StatLine[]`: one line per player in `played` ∪ play participants ∪ goalies, in that order of first appearance; g/a/pim summed from plays (assists = a1 + a2; PIM credited to the penalized player, not the server); goalie sa/ga copied; zero counts omitted.
  - `describePlay(play: Play, players: Pick<Player,'id'|'name'|'number'>[]): string`. Exact copy: `Goal by #81 Ryan Harrison (assisted by #10 Dan Meany and #24 Stephen Mulry)`, `Goal by #81 Ryan Harrison (assisted by #10 Dan Meany)`, `Goal by #81 Ryan Harrison (unassisted)`, `#18 Rob Riedel, 2 minutes for roughing (served by #18 Rob Riedel)`. Infraction lowercased. Unknown id → `Unknown player`.
  - `playerGroups(players: Player[], game: Game, checkins: Checkin[]): { checkedIn: Player[]; others: Player[] }`: active players only (plus anyone already in this game's plays), sorted by number.

- [ ] **Step 1: Write `scripts/check-plays.ts`** with players `ry` (#81 Ryan Harrison), `dm` (#10 Dan Meany), `sm` (#24 Stephen Mulry), `rr` (#18 Rob Riedel), `old` (#5 Old Timer, retired) and `gk` (#30 Goalie, G):
  - `describePlay({id:'1',type:'goal',scorer:'ry',a1:'dm',a2:'sm'}, P) === 'Goal by #81 Ryan Harrison (assisted by #10 Dan Meany and #24 Stephen Mulry)'`; one-assist and `(unassisted)` variants.
  - `describePlay({id:'2',type:'penalty',player:'rr',infraction:'Roughing',minutes:2,servedBy:'rr'}, P) === '#18 Rob Riedel, 2 minutes for roughing (served by #18 Rob Riedel)'`
  - A retired player's play still reads with their name: `describePlay({…scorer:'old'}, P)` starts `Goal by #5 Old Timer`.
  - `linesFromPlays([goal ry/dm/sm, goal ry/dm, penalty rr 2 served by sm], ['ry','dm','sm','rr','x'], [{playerId:'gk',sa:30,ga:2}])` deep-equals `[{playerId:'ry',g:2},{playerId:'dm',a:2},{playerId:'sm',a:1},{playerId:'rr',pim:2},{playerId:'x'},{playerId:'gk',sa:30,ga:2}]`.
  - Removing the 2nd goal from the plays gives `ry` g:1 and `dm` a:1.
  - A play by a player not in `played` still gets a line.
  - `playerGroups`: checked-in players first, then other active players, both by number; a retired player is left out unless they appear in this game's plays.
- [ ] **Step 2: Run** `npx -w infra tsx ../scripts/check-plays.ts`. Expected: fails (module missing).
- [ ] **Step 3: Implement** the types and `shared/plays.ts`.
- [ ] **Step 4: Run** the check. Expected: `ok`. Also run `npm run typecheck`. Expected: passes.
- [ ] **Step 5: Commit**: "Play-by-play: shared play model, line rebuilding, play sentences".

### Task 2: API accepts the new game fields safely

**Files:**
- Modify: `api/src/router.ts` (`validate`, games branch)
- Create: `scripts/check-game-validate.ts`

**Interfaces:**
- Consumes: `Play`, `GoalieLine` (Task 1).
- Produces: `validate('games', body)` rejects malformed `plays` / `played` / `goalies`. Export `validate` for the check.

- [ ] **Step 1: Write the check**. Valid: a game with one goal and one penalty, `played: ['p1']` and `goalies: [{playerId:'g1',sa:20,ga:3}]` → `null`. Rejected, each with a message: a play with an unknown `type`; a goal without `scorer`; a penalty with `minutes: 3`; an infraction over 40 characters; more than 200 plays; a `played` id that fails `ID`; a goalie with `sa: -1`.
- [ ] **Step 2: Run**. Expected: fails.
- [ ] **Step 3: Implement** the checks in the games branch of `validate`.
- [ ] **Step 4: Run**. Expected: `ok`. Run `npm run typecheck`.
- [ ] **Step 5: Commit**: "API: validate game plays, played list and goalie lines".

### Task 3: Admin game form: play panel, Played checklist, goalie fields

**Files:**
- Create: `web/src/components/PlayPanel.tsx`
- Modify: `web/src/pages/Admin.tsx` (`GameForm`: replace the per-player grid)
- Modify: `web/src/arena.css` (panel styles; large tap targets)

**Interfaces:**
- Consumes: `linesFromPlays`, `describePlay`, `playerGroups`, `INFRACTIONS`, `PENALTY_MINUTES` (Task 1); `save`, `newId`, `useData().reload`.
- Produces:
  - `PlayPanel({ game }: { game: Game })`: reads the stored game from `useData()` by id. **Add play** saves `{...stored, plays, lines: linesFromPlays(plays, stored.played ?? checkedInIds, stored.goalies ?? [])}`. ✕ confirms with "Remove this play?", then saves the same way. On error it shows the message and keeps the choices.
  - `GameForm` sections, in order: details; **Add a play** (any status; for an unsaved new game shows "Save the game first to log plays"); **Played** checklist (default: checked-in players; else everyone in the plays); when Final: score, decision, recap, and **Goalies** (pick each goalie who played; SA and GA inputs).
  - `GameForm` submit builds `plays` from the **stored** game (never the form's stale copy), plus `played`, `goalies`, and `lines = linesFromPlays(…)`.

- [ ] **Step 1: Build `PlayPanel`**: Goal/Penalty toggle buttons; selects with `<optgroup label="Checked in">` and `<optgroup label="Other players">`; 1st assist excludes the scorer; 2nd assist disabled until a 1st is chosen and excludes both; Served by defaults to the player; **Add play**; a log of `describePlay` sentences, each with a ✕ button.
- [ ] **Step 2: Rework `GameForm`** as above. Remove skater SOG inputs; keep goalie SA/GA.
- [ ] **Step 3: E2E on local dev** (`scratchpad/e2e-plays.mjs`, headless Chrome as before):
  - check two sample players in; open a scheduled game; Add a goal with two assists, then a penalty.
  - check the API: game has 2 plays, and its lines carry g/a/pim.
  - check that the 1st-assist options exclude the scorer.
  - remove the penalty (confirm): `pim` gone from lines.
  - change the location, Save game: plays still there.
  - set Final with scores and a goalie SA 25 / GA 2; Save: goalie line `{sa:25, ga:2}`; Played players have lines.
  - a new game shows "Save the game first to log plays".
  - Expected: all PASS.
- [ ] **Step 4: Typecheck + build.**
- [ ] **Step 5: Commit**: "Admin: log goals and penalties play by play".

### Task 4: Public game page plays; hide empty SOG columns

**Files:**
- Modify: `web/src/pages/GamePage.tsx` (a "Scoring & penalties" list above the box score; hide SOG when all zero)
- Modify: `web/src/pages/Stats.tsx` (hide the SOG and SH% columns when every skater row has SOG 0)
- Modify: `web/src/arena.css`

**Interfaces:**
- Consumes: `describePlay` (Task 1).

- [ ] **Step 1:** GamePage renders each play as a row: a small "KNIGHTS" chip, then the sentence with each player name linked to `/player/<id>`. Rows in play order.
- [ ] **Step 2:** Hide the SOG / SH% columns as specified.
- [ ] **Step 3: Verify** with the local dev site: the game from Task 3 shows the goal sentence with links; the Stats page has no SOG column with sample data. Screenshot both.
- [ ] **Step 4: Commit**: "Game page: plays list; hide empty SOG columns".

### Task 5: Ship
- [ ] `npm run build`; then all checks (`check-plays`, `check-game-validate`, `check-scoring`, `check-teams`, `check-ics`, `check-crop`, `check-roster-order`, `check-mantooth`, `check-clubs`).
- [ ] Push, then `npm -w infra run deploy -- --require-approval never`. Only once the user has OK'd the deploy.
- [ ] Verify the live bundle contains "Add a play".
