# Named seasons: design (short)

## Intent
The league plays three seasons a year (Spring, Summer, Fall/Winter). The site guesses seasons from the calendar instead: an August cutoff with a "2026-27" label. The admin needs to run real seasons: close one when it ends, start the next. Visitors should see the current season by default and be able to look back.

## Goals
- Admin → **Seasons** tab: list seasons (name, start date, games count, current/upcoming/past); **+ Start new season** (name, start date); edit a season's name and start date; delete a season.
- A game belongs to the season whose start date is the latest one on or before the game's date. Each season runs until the next one starts. No per-game choice.
- The **current** season is the latest one whose start date has arrived. A season with a future start date is "upcoming" and takes over on that date automatically.
- Public site, by default:
  - Home shows the current season's record and leaders, labeled with its name.
  - Stats opens on the current season.
  - Schedule shows only the current season's games.
- Stats and Schedule both have a season picker to look at past seasons. Stats also keeps "All-time".
- Player pages' "Season by season" rows use the season names.

## Non-goals
- No per-game season override, playoffs or standings.

## Anti-goals
- A game showing in no season, or in two.
- Renaming a season breaking anything: the name is only a label, and seasons are matched by date.

## Approaches
1. **Seasons with start dates; games fall in by date (picked).** Zero per-game work; the switch-over is one action.
2. A season dropdown on every game. Handles odd cases such as a makeup game after the next season starts, but it's a chore and error-prone. Rejected.

## Decided
- Option 1 (user). Season names are free text and editable any time (user).
- Each season's stats are grouped together. The public site shows the current season's schedule and stats by default, with past seasons one click away (user).

## Builder's calls
- **Data:** `Season { id, name, start: 'YYYY-MM-DD' }` in a new public `seasons` collection, written by admins only.
- **Before any season exists, or for games dated before the first season:** the old calendar label ("2026-27") is the fallback, so nothing disappears. Imported season totals keep their own labels.
- **First season on the live site:** "Fall '26 / Winter '27", starting 2026-10-01, created after deploy. All 16 current games fall in it.
- **Deleting a season:** its games fall into the season before it (or the calendar fallback), with a confirmation that says so.
- **Schedule picker:** the season name in a select above the list; the current season is the default.
