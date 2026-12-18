# Knights Hockey

NHL-style team site: schedule, scores, player/goalie stats, game-day player availability, and a blog, with an admin UI for entering it all.

## Architecture (all AWS, serverless, pennies/month)

| Piece | Service |
|---|---|
| Site (React + Vite) | S3 + CloudFront |
| API (`/api/*`, same origin via CloudFront) | API Gateway HTTP API + Lambda |
| Data | DynamoDB (single table, retained on stack delete) |
| Accounts & roles | Cognito user pool (no self sign-up) with `admins` / `players` groups |
| Gallery photos | private S3 bucket, delivered via short-lived signed links |

Reads are public; `PUT`/`DELETE` are rejected by API Gateway unless the caller has a valid Cognito token.
Stats are computed in the browser from per-game stat lines, so entering a box score updates leaders and goalie SV% automatically.

## Player photos & bios

In **Admin → players → Edit**, choose a photo plus optional hometown, height, weight and bio. The browser crops the image to a small square JPEG and uploads it through the (login-protected) API to a private S3 bucket that CloudFront serves at `/photos/*`. Photos appear on the roster, each player's bio page (`/player/<id>`, linked from every player name), and the stats tables and leaderboards. Players without a photo show their jersey number instead.

**Privacy:** the site is public, and many players are minors. Get parent/guardian consent before posting photos or personal details like hometown, height and weight (all optional).

## Importing history (old seasons and alumni)

**Admin → History** imports past seasons from a spreadsheet: one row per player per season, with season totals. Copy the cells from Excel or Google Sheets and paste them in, or upload a `.csv` (there's a template to download).

| Column | |
|---|---|
| `Season` | e.g. `2019-20` (`2019/2020`, `19-20` also work) |
| `Name` | or `First` + `Last`; `Smith, John` works too |
| `GP` | required on any row with stats |
| optional | `#`, `Pos` (F/D/G, or C/LW/RW/Goalie…), `G`, `A`, `PIM`, `SOG`, goalie `SA`/`GA` (or `SV`/`GA`), `Retired year`, `Active` |

- You see a preview before anything is saved. Rows with problems are flagged, and nothing is imported until they're fixed.
- Players are matched to existing ones by name (and by `#`/position when two share a name). Anyone new is created as an **alumnus**, retired in their last imported season (override with `Retired year`, or `Active` = yes). A row with just a name adds a player with no stats.
- Re-importing the same season and player **replaces** that line, so you can fix the spreadsheet and import again. **Delete season** removes a season's imported totals (players stay).
- Imported totals are added to any game-by-game box scores. Don't import a season whose games are already entered game by game, or it gets counted twice (the preview warns you).

The **Stats** page has a season picker (current season, each past season, and All-time). Player pages show career totals plus a season-by-season table. The home page record and leaders cover the current season. Seasons start in August; change `SEASON_START_MONTH` in `web/src/config.ts` if yours start in a different month.

## Alumni and Hall of Fame

Two separate pages, both in the main menu:

- **Alumni** (`/alumni`) lists **every retired player** automatically: alumni career leaders (points, goals, games played, save %), then each alum in a **Class of <retired year>** card with their seasons with the team and career totals (box scores plus imported seasons). A player appears here once they're marked **Retired / alumni** in Admin → players, or are created as an alumnus by a history import.
- **Hall of Fame** (`/hall-of-fame`) shows **only players an admin inducts**: in Admin → players → Edit, tick **★ Hall of Fame inductee** and add an induction year and a short citation. Inductees are grouped by induction year with their citation and career line. Their player page gets a Hall of Fame badge and the citation. Untick the box to remove someone.

The Roster page links to both.

## Honors & Awards

`/honors` (in the main menu) is the team's trophy case: championship banners, the **St. Dorothy Mantooth Memorial Award** in a gold showcase, scoring champions, the Belt / Wrench, Keg Cup, All-Stars, Great Moments and the 300/400/500 Clubs. Names that exactly match a player on the site link to that player's page.

**First time after deploying:** open **Admin → honors** and click **Load old-site honors**. That copies the old HTO Sports "Knights Awards & Honors" page (transcribed in `shared/honors.ts`) into the site. Everything is editable afterwards:

- Each section has a title, an optional note, a display style (*list*, *championship banners*, *featured award*, *story cards*) and entries, one per line: `2024 - Tim Lagundo - Spring 2024 - Fall '24 / Winter '25`.
- ▲/▼ reorder sections; **+ New section** adds one (e.g. next season's Mantooth winner goes at the top of that section's list).
- **Paste a whole page** adds several sections at once from text laid out the same way (a heading line, then `YEAR - …` lines).

## Roster, player pages and photo tags

- `/roster` lists the active roster league-style: Forwards, Defensemen and Goalies tables with headshot, number, position, shoots, height, weight and hometown, plus C/A captain badges. A **List / Cards** switch shows the photo cards instead. Click any row for the player's page.
- **Load the current roster:** Admin → players → **Load roster** brings in the Winter 2026/2027 roster (`shared/roster.ts`) with photos from `web/public/roster/`. Players already on the site are matched by name and updated (bios, stats, uploaded photos and Hall of Fame are kept). Tick the box to move every other active player to Alumni. The box disappears once the roster is loaded.
- Player pages show the photo, number, position, captaincy, height, weight, hometown, stats and **Photos**: every gallery photo the player is tagged in.
- **Tagging:** open a photo in a gallery album and click **Tag players** (admins). Tagged names show under the photo and link to the player. Anyone can see them, like the rest of the gallery.
- **Load the old inactive list:** Admin → players → **Load alumni** adds the old site's 109 inactive players as alumni (`shared/alumni.ts`, 6 with photos). Anyone already on the site keeps what they have, only blanks are filled, and current roster players are never retired. Retirement years weren't on the old site; set them per player and the Alumni cards view groups by them.
- The Alumni page has the same **List / Cards** switch: an A–Z list (by last name) or cards grouped by retirement year.
- Players can have a second position ("Also plays", shown as D/F) and a captain mark (C or A), both in the player form.

## About the Knights (championship seasons)

`/about` shows every championship season from the old team site: team photo, who's in it (names that match a player link to their page), the final, the record, and every game result. The main menu has one **History** link; About, Honors & Awards, Hall of Fame and Alumni share a tab strip.

- After deploying, open **Admin → about** and click **Load old-site About page** once to bring over the 8 seasons (2009 Summer to UDAHL 2024-25). Their photos ship with the site in `web/public/history/`.
- Edit any season there: title, final, caption, a new team photo (any image, shrunk automatically), and games as `Date | Time | Opponent | Result` lines. ▲▼ reorder.
- Scores are shown Knights-first (the old site listed them home/away); hover a result to see it as originally recorded. A trailing pair like `(1-2)` or a shootout score is kept.

## Game check-in (player availability, members only)

Purely internal, so coaches know who is coming and can set lines and defensive pairings — it has nothing to do with fans. On an upcoming game's page, signed-in members (players, families, admins) pick a **roster player** from a dropdown and mark them **In** or **Out**. The page shows **In / Out / No response** columns grouped by forwards, defense and goalies, with a tally per position (e.g. `9/12 Forwards`, `5/6 Defense`, `1/2 Goalies`).

- Only active roster players can be checked in (no free-text names; retired players are excluded), and only for upcoming games. Re-submitting switches In/Out.
- Guests can't check in **and can't see any of it**: the API refuses their reads and writes, and the site shows no counts or names to them.
- **Each player account is linked to exactly one roster player** and can only mark that player — the API enforces it using the account's verified email, so it can't be bypassed from the browser. **Admins can mark any roster player.** A player account with no link can't check anyone in until an admin links it. Several accounts may link to the same player (e.g. both parents).
- Set the link when inviting (**Admin → members**, required for the *Player* role) and change it any time from the dropdown on that member's row; it takes effect immediately, with no re-login. Admin accounts may optionally be linked too (handy for a coach-parent).
- Admins can clear an entry with **×**.

> **Upgrading?** Player accounts created before linking existed have no link yet — open **Admin → members** and pick each person's player, or they'll see "Your account isn't linked to a player yet".

## Local development (no AWS needed)

```bash
npm install
npm run dev        # API on :8787 (JSON file, seeded with SAMPLE data), site on :5173
```
The local API has **no real auth** — it is for development only. Instead the footer shows a **DEV role** switcher (guest / player / admin) so you can try all three access levels. Gallery photos are stored in `api/data/gallery/`.
Delete `api/data/db.json` to reset.

## Deploy

Prereqs: AWS credentials configured, and once per account/region `npx -w infra cdk bootstrap`.

```bash
npm run deploy
```
Outputs the site URL and `UserPoolId`. There are three access levels, decided by Cognito group:

| Who | How | Can do |
|---|---|---|
| **Guest** | not signed in | public site: schedule, scores, stats, roster, history, blog, photo gallery |
| **Player** | Cognito group `players` | everything a guest can, plus **game check-in** |
| **Admin** | Cognito group `admins` | everything, plus edit the site, manage albums/photos, and invite members |

Create the **first admin** by hand (there is no sign-up form by design):

```bash
aws cognito-idp admin-create-user --user-pool-id <UserPoolId> --username you@example.com \
  --user-attributes Name=email,Value=you@example.com Name=email_verified,Value=true
aws cognito-idp admin-add-user-to-group --user-pool-id <UserPoolId> --username you@example.com --group-name admins
```
Cognito emails you a temporary password; sign in at `/login` and you'll be asked to choose a real one.

> **Upgrading from an earlier version?** Admins are now identified by group membership, not just by having an account. Add your existing admin user to the `admins` group (second command above) or you will be locked out of editing.

After that, invite everyone else from **Admin → members** (pick *Player* for players and families). They get an email with a temporary password. Remove someone there and they lose access immediately.

## Gallery (public)

Everyone sees the **Gallery** link and can browse albums: only upload what you're happy for anyone to see. Admins create albums and add photos (multi-select) right on the gallery pages; ★ sets an album's cover, and photos can be captioned or deleted.

- Photos are shrunk in the browser (1600 px full size + 400 px thumbnail JPEGs) before upload.
- They live in a **private** S3 bucket with no public access and no CloudFront route. The API hands viewers **15-minute signed links**; the page refreshes them automatically. A copied link stops working shortly after.
- Only admins can create albums, upload, caption, tag or delete; that is checked inside the API (it reads the verified Cognito group), not just in the UI.
- Get parent/guardian consent for photos of minors.
- Forgot password: remove the member and re-invite them (a self-serve reset isn't built yet).

## Customising

- Team name / branding: `web/src/config.ts`, colors in `:root` of `web/src/styles.css` (currently green/white), logo: put your file at `web/public/logo.png` (shown site-wide; a placeholder shield appears if missing) and optionally replace `web/public/favicon.svg`.
- Custom domain: add a certificate + `domainNames` to the `Distribution` in `infra/lib/stack.ts`.
- Remove sample data: it only lives in `api/src/seed.ts` and is used by the local server alone — it is never deployed.
