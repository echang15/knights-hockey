# Mantooth Award on Player Pages Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Show each player's St. Dorothy Mantooth Memorial Award wins on their page and roster entry, and let admins award or remove it from the player form.

**Architecture:** The Honors section whose title matches /mantooth/i stays the only record. Its entries gain an optional `playerId`; pure helpers in `shared/honors.ts` resolve which entries belong to a player (by `playerId`, else by name). The player page, roster and admin form read and write that section through the existing `save('honors', …)` API.

**Tech Stack:** React + TypeScript (Vite), shared TS module, DynamoDB via the existing API. Checks run with `npx tsx` (no test runner in the repo).

**Spec:** `docs/superpowers/specs/2026-12-17-mantooth-award-design.md`

## Global Constraints
- The Honors list is the only record of winners; no per-player award field.
- `"Citizen Rob" Riedel` resolves to the player named Rob Riedel.
- Text edits in Admin → honors keep a line's `playerId` when its year and text are unchanged.
- A new award reads `<Name> - <season text>`; entries stay newest year first.
- Missing section on first award: create `The St. Dorothy Mantooth Memorial Award`, style `featured`, order below every existing section's order (top of the page).

## Review Focus
- A winner whose name text has a nickname in quotes (`Jeff "Apples and Tape" Bell`) still resolves to Jeff Bell. Test in Task 1.
- Two players sharing a last name (Jeff / Joe / Dan / Brian Tagle) never resolve by last name alone. Test in Task 1.
- An entry with `playerId` for player A whose text names player B counts only for A. Test in Task 1.
- Editing a Mantooth line's text in Admin → honors drops the old link and re-resolves by name (no stale link). Test in Task 1 (`keepLinks`).
- A player with two wins shows both years in one badge (`2014, 2019`). Covered by Task 2's render of `mantoothWins`.

---

### Task 1: Shared award helpers + data backfill

**Files:**
- Modify: `shared/types.ts` (HonorSection.entries item gains `playerId?: string`)
- Modify: `shared/honors.ts` (add helpers below)
- Create: `scripts/check-mantooth.ts` (assertion script)
- Data: set `playerId` on the 11 live Mantooth entries

**Interfaces:**
- Produces (all in `shared/honors.ts`):
  - `isMantooth(s: HonorSection): boolean` — title matches `/mantooth/i`
  - `winnerPlayer(text: string, players: Pick<Player,'id'|'name'>[]): string | undefined` — player id for the name before the first ` - `, quoted nickname removed, case-insensitive exact name; else the unique player whose last name equals the text's last word; else undefined
  - `mantoothWins(playerId: string, honors: HonorSection[], players): { year: string; text: string }[]` — entries of every Mantooth section where `e.playerId === playerId`, or `!e.playerId && winnerPlayer(e.text, players) === playerId`; newest first
  - `keepLinks(old: HonorSection['entries'], next: HonorSection['entries']): HonorSection['entries']` — copies `playerId` onto each next entry whose `year` and `text` equal an old entry's

- [ ] **Step 1: Write `scripts/check-mantooth.ts`** with `node:assert` checks, players `[{id:'rr',name:'Rob Riedel'},{id:'jb',name:'Jeff Bell'},{id:'jt',name:'Jeff Tagle'},{id:'jo',name:'Joe Tagle'},{id:'ec',name:'Eric Chang'}]`:
  - `winnerPlayer('"Citizen Rob" Riedel - Spring 2017', P) === 'rr'`
  - `winnerPlayer('Jeff "Apples and Tape" Bell - Spring 2023', P) === 'jb'`
  - `winnerPlayer('Jeff "Tagle-O" Tagle - Spring 2016', P) === 'jt'`
  - `winnerPlayer('Tagle - x', P) === undefined` (two Tagles)
  - `mantoothWins('ec', [section with entries {2014,'Eric "Chopsticks" Chang - …'} and {2019,'Rob Riedel - …', playerId:'ec'}], P)` has years `['2019','2014']`
  - `mantoothWins('rr', same, P)` is empty (the playerId overrides the name)
  - `keepLinks([{year:'2014',text:'A',playerId:'x'}], [{year:'2014',text:'A'},{year:'2014',text:'A edited'}])` → first has `playerId:'x'`, second has none

- [ ] **Step 2: Run** `npx -w infra tsx ../scripts/check-mantooth.ts` — Expected: fails (exports missing).
- [ ] **Step 3: Implement** the four helpers and the `playerId?` type field.
- [ ] **Step 4: Run** the script — Expected: prints `ok`, exit 0. Also `npm run typecheck` passes.
- [ ] **Step 5: Backfill** the live section: read `/api/honors`, set each Mantooth entry's `playerId` with `winnerPlayer` against `/api/players`, assert all 11 resolve (Rob Riedel included), write the section item back to the DynamoDB table (`pk=honors`, `sk=<section id>`). Verify `/api/honors` shows 11 `playerId`s.
- [ ] **Step 6: Commit** `shared/ scripts/check-mantooth.ts` — "Mantooth award: link winners to players in the honors data".

### Task 2: Show wins on player pages and the roster

**Files:**
- Modify: `web/src/components/playerBits.tsx` (add `MantoothStar`)
- Modify: `web/src/pages/PlayerPage.tsx` (badge in `.bio-main`, after the Hall of Fame badge)
- Modify: `web/src/pages/Roster.tsx:23,55` (star after `CaptainBadge`)
- Modify: `web/src/arena.css` (badge + star styles)

**Interfaces:**
- Consumes: `mantoothWins` (Task 1), `data.honors`, `data.players`
- Produces: `MantoothStar({ wins }: { wins: { year: string }[] })` — renders nothing when empty; else a gold `★` with `title="St. Dorothy Mantooth Memorial Award 2014, 2019"`

- [ ] **Step 1: Badge** on the player page: when wins exist, a `Link to="/honors"` with class `mantooth-badge` reading `★ Mantooth Award · 2014` (years joined with `, `). Gold, angled like `.bio-num`.
- [ ] **Step 2: Star** on roster cards and roster list rows via `MantoothStar`.
- [ ] **Step 3: Verify** with `npm run dev`: `/player/<Eric Chang id>` shows `★ Mantooth Award · 2014`; Rob Riedel's shows 2017; a non-winner shows nothing; `/roster` stars the current-roster winners. Typecheck passes.
- [ ] **Step 4: Commit** — "Show Mantooth wins on player pages and the roster".

### Task 3: Award and remove from the admin player form; keep links on text edits

**Files:**
- Modify: `web/src/pages/Admin.tsx` (new `MantoothFields` below the Hall of Fame row in the player form)
- Modify: `web/src/pages/HonorsAdmin.tsx:47` (`entries: keepLinks(editing!.entries, parseEntries(...))`)

**Interfaces:**
- Consumes: `mantoothWins`, `isMantooth`, `keepLinks` (Task 1); `save('honors', s)` and `useSaver()` from Admin.tsx
- Produces: `MantoothFields({ player }: { player: Player })`

- [ ] **Step 1: Award** — year input (default current year), "Name as shown" input (default player name, so an admin can add a nickname), season text input (placeholder `Spring 2025 - Fall '25 / Winter '26`), **Award** button. Adds `{ year, text: \`${name} - ${season}\`, playerId }` to the Mantooth section, sorted newest year first (stable within a year), and saves; creates the section per Global Constraints if missing. Disabled for a new, unsaved player.
- [ ] **Step 2: Remove** — each listed win has a ✕ that removes exactly that entry (after a confirm) and saves.
- [ ] **Step 3: Keep links** in HonorsAdmin submit via `keepLinks`.
- [ ] **Step 4: Verify** with `npm run dev`: award a test win to a sample player → appears on Honors page, player page and roster; remove it → gone everywhere; edit the Mantooth section text without changing a line → `playerId`s survive. Typecheck passes.
- [ ] **Step 5: Commit** — "Award or remove the Mantooth from the admin player form".

### Task 4: Ship

- [ ] **Step 1:** `npm run build` and `npm -w infra run deploy -- --require-approval never`.
- [ ] **Step 2:** On deknightshockey.com, Eric Chang's and Rob Riedel's pages show their badges.
- [ ] **Step 3:** Push the branch.
