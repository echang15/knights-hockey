export type Position = 'F' | 'D' | 'G';

export interface Player {
  id: string;
  number: number;
  name: string;
  position: Position;
  /** Also plays this position, e.g. a D who can play F (shown "D/F"). */
  altPosition?: Position;
  /** Team captain or alternate. */
  captain?: 'C' | 'A';
  grade?: string;
  shoots?: 'L' | 'R';
  /** Alumni: off the active roster, but their game stats still count in history. */
  retired?: boolean;
  /** Free text, e.g. "2025" or "2023-24". */
  retiredYear?: string;
  /** Hall of Fame: inducted by an admin (separate from simply being retired). */
  hof?: boolean;
  /** Induction class, free text, e.g. "2025". */
  hofYear?: string;
  /** Short citation shown on the Hall of Fame page and the player's page. */
  hofCitation?: string;
  /** Site-relative URL, e.g. /photos/p1-abc.jpg (set by the admin photo uploader). */
  photoUrl?: string;
  bio?: string;
  hometown?: string;
  height?: string;
  weight?: string;
}

/** One player's line in one game. Skaters use g/a/pim/sog; goalies use sa/ga. */
export interface StatLine {
  playerId: string;
  g?: number;
  a?: number;
  pim?: number;
  sog?: number;
  sa?: number;
  ga?: number;
  /** goal types (from play flags) */
  ppg?: number; shg?: number; gwg?: number; gtg?: number;
  /** skater shootout attempts / goals */
  soAtt?: number; soG?: number;
  /** goalie shootout shots / goals against, and result (decision goalie only) */
  soSA?: number; soGA?: number; w?: number; l?: number; otl?: number; so?: number;
}

/**
 * Imported season totals for one player (legacy seasons that have no per-game box scores on the site).
 * id = `${season}__${playerId}`, so re-importing the same season overwrites instead of duplicating.
 */
export interface SeasonStat {
  id: string;
  /** e.g. "2019-20" */
  season: string;
  playerId: string;
  gp: number;
  g?: number;
  a?: number;
  pim?: number;
  sog?: number;
  sa?: number;
  ga?: number;
}

/**
 * One block on the Honors page, e.g. "The St. Dorothy Mantooth Memorial Award", with its entries newest-first as entered.
 * style: banners = championship banners; clubs = milestone-club banners (one per member); featured = gold showcase list; moments = story cards; list = plain year list.
 */
export interface HonorSection {
  id: string;
  title: string;
  style: 'banners' | 'clubs' | 'featured' | 'moments' | 'list';
  order: number;
  note?: string;
  /** playerId ties a line to a player (Mantooth winners), so their page can show it whatever the text says. */
  entries: { year: string; text: string; playerId?: string }[];
}

/** A championship season on the About page: team photo, who's in it, and the results that got them there. */
export interface HistorySeason {
  id: string;
  title: string;
  subtitle?: string;
  /** Site-relative image URL: /history/*.jpg (bundled) or /photos/*.jpg (uploaded). */
  photoUrl?: string;
  caption?: string;
  order: number;
  /** As the old site wrote them; result like "W 1 - 7" or "L 4 - 4 (2 - 3)" (home/away order). */
  games: { date: string; time: string; opponent: string; result: string }[];
}

/** Body of POST /api/import (admins only): players to create, then season totals that reference them. */
export interface ImportBatch { players: Player[]; seasonStats: SeasonStat[] }

/** An opposing team in the league. Games point at one by opponentId. */
export interface Team {
  id: string;
  name: string;
  /** Site-relative URL, e.g. /photos/t1-abc.jpg (set by the admin logo uploader). */
  logoUrl?: string;
}

/** An editable block of page text (e.g. id 'who-we-are' on the About page); body paragraphs split on blank lines. */
export interface PageText { id: string; title: string; body: string }

/** A named league season (e.g. "Fall '26 / Winter '27"). It runs from `start` (YYYY-MM-DD) until the next season starts. */
export interface Season { id: string; name: string; start: string }

/** One Knights play, logged from the admin game form. Ids are player ids. A goal with `ps` was scored on a penalty shot (no assists); `psmiss` is a penalty shot that didn't go in; `oppgoal` is a goal against (for scoring by period). */
export type Period = '1' | '2' | '3' | 'OT';
export type Play =
  | { id: string; type: 'goal'; scorer: string; a1?: string; a2?: string; period?: Period; gwg?: boolean; gtg?: boolean; ppg?: boolean; shg?: boolean; ps?: boolean }
  | { id: string; type: 'penalty'; player: string; infraction: string; minutes: number; servedBy?: string; period?: Period }
  | { id: string; type: 'psmiss'; shooter: string; period?: Period }
  | { id: string; type: 'oppgoal'; period?: Period };

/** A goalie's hand-entered numbers for one game. `decision`: this goalie gets the W/L/OTL; `shutout: false` opts out of the automatic shutout. */
export interface GoalieLine { playerId: string; sa?: number; ga?: number; soSA?: number; soGA?: number; decision?: boolean; shutout?: boolean }

/** A skater's hand-entered numbers for one game (shots, and the shootout when there was one). */
export interface SkaterLine { playerId: string; sog?: number; soAtt?: number; soG?: number }

export interface Game {
  id: string;
  /** ISO local datetime, e.g. 2026-11-14T18:30 */
  date: string;
  /** The opponent's name as of saving (shown if the team is ever deleted). */
  opponent: string;
  /** The Team this game is against (games from before teams existed match by name). */
  opponentId?: string;
  /** Legacy: this league has no home/away; older games may still carry it. */
  home?: boolean;
  location: string;
  status: 'scheduled' | 'final' | 'cancelled';
  ourScore?: number;
  theirScore?: number;
  decision?: 'REG' | 'OT' | 'SO';
  recap?: string;
  /** Optional voiceover of the recap: a site audio file, e.g. /audio/g-2026-12-17-recap.m4a. */
  recapAudio?: string;
  /** A playoff game (badged on the site; upcoming ones switch the home page to the playoff hype video). */
  playoff?: boolean;
  /** Per-game titles (shared/awards.ts): player ids. */
  awards?: { macho?: string; wrench?: string };
  /** Derived from plays + played + goalies on every save (shared/plays.ts linesFromPlays); stats read this. */
  lines?: StatLine[];
  /** Knights goals and penalties, in the order they were logged. */
  plays?: Play[];
  /** Players who dressed (each gets a game played). */
  played?: string[];
  goalies?: GoalieLine[];
  /** Shots and shootouts for players who dressed (the Played table). */
  skaters?: SkaterLine[];
}

export interface Post {
  id: string;
  title: string;
  date: string;
  author: string;
  body: string;
  tags?: string[];
}

/** A roster player's availability for an upcoming game (used to plan lines and pairings). One per (game, player). */
export interface Checkin {
  id: string;
  gameId: string;
  playerId: string;
  status: 'in' | 'out';
  at: string;
}

export type Collection = 'players' | 'teams' | 'seasons' | 'content' | 'games' | 'posts' | 'checkins' | 'seasonstats' | 'honors' | 'history' | 'albums' | 'media' | 'links';

/** Who is calling. Derived server-side from Cognito groups; guests have no/unknown group. */
export type Role = 'admin' | 'player' | 'guest';

// --- Members-only gallery (never exposed through the public collection routes) ---
export interface Album { id: string; title: string; description?: string; date: string; coverId?: string }
export interface Media { id: string; albumId: string; caption?: string; at: string; /** ids of players in the photo */ tags?: string[] }
export interface AlbumSummary extends Album { count: number; coverUrl?: string }
/** `thumbUrl`/`url` are short-lived signed links; re-fetch the album to refresh them. */
export interface MediaView extends Media { thumbUrl: string; url: string }
/** A tagged photo with the album it came from (player pages). */
export interface TaggedPhoto extends MediaView { albumTitle: string }
export interface AlbumDetail { album: Album; media: MediaView[] }
export interface Member { email: string; role: 'admin' | 'player'; status: string; created?: string; /** roster player this account is linked to */ playerId?: string }
/** The signed-in caller, as the API sees them. */
export interface Me { role: Role; email?: string; playerId?: string }
