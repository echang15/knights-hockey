# Mantooth Award on player pages: design (short)

## Intent
The St. Dorothy Mantooth Memorial Award is the team's most coveted honor. A winner's page should show it off, and admins should be able to award it from the player's admin screen, not only by editing honors text.

## Goals
- Every player page shows the player's Mantooth wins (a gold badge in the bio banner, with the year or years).
- Roster cards and the roster list mark winners with a small gold star.
- Admin → players → Edit has a Mantooth area: the player's wins, an Award button (year + how the line reads), and remove.

## Non-goals
- No change to how the Honors page looks.
- No new awards beyond the Mantooth.

## Anti-goals
- Two lists that can disagree. The Honors page and player pages must always show the same winners.
- Losing the link to a player when an admin edits the Mantooth section as text in Admin → honors.

## Approaches
1. **The Honors list stays the one official list (picked).** Mantooth entries gain an optional `playerId`. Player pages read the list; the player form adds or removes lines in it.
2. A separate "Mantooth years" field on each player. Simpler, but a second list that drifts from the Honors page. Rejected for that reason.

## Decided
- Entries keep their text (nicknames and seasons stay as written); `playerId` ties a line to a player.
- The 11 existing winners (2014–2024) are linked to players once, in the data. `"Citizen Rob" Riedel` is Rob Riedel (the user confirmed).
- A line without `playerId` still counts if its name matches a player: the name before the first " - ", nickname in quotes removed, compared case-insensitively, else a unique last name.

## Builder's calls
- Editing the section as text in Admin → honors keeps each line's `playerId` when the line's year and text are unchanged.
- An award added from the player form reads `<Name> - <season text>` and goes in year order (newest first). If no Mantooth section exists yet, the first award creates it as a featured section at the top of the Honors page.
- The badge links to the Honors page.
