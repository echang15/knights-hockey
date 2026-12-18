# Play-by-play game stats entry: design (short)

## Intent
Stats get entered from a phone at the rink. Instead of a grid of numbers per player, the admin logs each Knights goal or penalty as it happens, modeled on the HomeTeamsOnline "Add a play" screen. The public game page then shows those plays as a game summary.

## Goals
- Admin → games → a game's form gets an **Add a play** panel. You tap **Goal** or **Penalty**, then pick:
  - Goal: scorer, optional 1st assist, optional 2nd assist.
  - Penalty: player, infraction, minutes (default 2), served by (default the same player).
- Player dropdowns: a "Checked in" group first, then "Other players" (the rest of the active roster).
- **Add play** saves to the game right away, so a dropped connection loses nothing. Plays can be logged while the game is still Scheduled.
- Each logged play has a ✕ to remove it, with a confirmation, in case of an accidental submission.
- The public game page lists the plays, e.g. "Goal by #81 Ryan Harrison (assisted by #10 Dan Meany and #24 Stephen Mulry)" and "#18 Rob Riedel, 2 minutes for roughing (served by #18 Rob Riedel)".

## Non-goals
- No period or game clock.
- Opponent plays are not logged. The final score stays typed in by hand.
- Goalie stats stay manual.

## Anti-goals
- Stats that disagree with the plays: a player's goals, assists and PIM for a game must always equal what the plays say.
- Losing a play to a dropped connection or a stray tap.

## Approaches
1. **Plays stored on the game; per-player lines derived from them on every save (picked).** The Stats page, player pages and leaderboards keep reading `lines` and don't change.
2. Compute stats from plays everywhere. This rewrites every stats reader and gives nothing the user would notice. Rejected.

## Decided
- **Knights plays only; manual final score and goalie stats** (user).
- **Remove a play** with a confirmation (user).
- **Games played:** a "Played" checklist that defaults to the checked-in players. Each checked player gets a line, so they get a game played even without a point (user approved).
- **Shots:** kept only for goalies. Goalies get "shots against" and "goals against" fields. Skater SOG is no longer entered (user).
- **Public game page:** shows the plays list (user).

## Builder's calls
- Infractions: a standard list plus "Other". Minutes: 2, 4, 5, 10.
- The same player can't be picked twice in one goal. The 2nd assist is only enabled once there's a 1st.
- Skater SOG and shooting % columns are hidden on the Stats and game pages when nobody has any SOG. Older imported season totals may still carry SOG; the columns show whenever any do.
- When the game is saved, per-player lines are rebuilt from: the plays (g, a, pim), the Played checklist (gp), and the goalie fields (sa, ga). A player who has a play but isn't ticked as Played still gets a line.
