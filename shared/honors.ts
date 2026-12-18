// Awards & honors: parsing the plain-text format used on the old team site, plus that site's content.
import type { HonorSection } from './types';

/** Guess how a section should look from its title. Admins can change it afterwards. */
export function styleFor(title: string): HonorSection['style'] {
  if (/memorial|mantooth/i.test(title)) return 'featured';
  if (/moment/i.test(title)) return 'moments';
  if (clubNumber(title)) return 'clubs';
  if (/champion/i.test(title) && !/scoring|belt|wrench/i.test(title)) return 'banners';
  return 'list';
}

/** The milestone in a club's title: "Knight's 300 Club" -> "300". */
export function clubNumber(title: string): string | undefined {
  return /(\d[\d,]*)\s*(?:goal\s+|point\s+)?club\b/i.exec(title)?.[1];
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'section';

/** One entry per line: "2024 - Tim Lagundo - Spring 2024". Lines that don't start with a year are joined to the previous entry. */
export function parseEntries(text: string): HonorSection['entries'] {
  const out: HonorSection['entries'] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const m = /^(\d{4})\s*[-–—:]\s*(.*)$/.exec(line);
    if (m) out.push({ year: m[1], text: m[2].trim() });
    else if (out.length) out[out.length - 1].text += ' ' + line;
    else out.push({ year: '', text: line });
  }
  return out;
}

/**
 * A whole awards page as text: a heading line, then "YYYY - …" lines under it.
 * A line without a year that follows a heading-less gap starts a new section.
 */
export function parseHonors(text: string): Omit<HonorSection, 'id'>[] {
  const sections: Omit<HonorSection, 'id'>[] = [];
  let cur: Omit<HonorSection, 'id'> | null = null;
  let body: string[] = [];
  const flush = () => { if (cur) { cur.entries = parseEntries(body.join('\n')); if (cur.entries.length) sections.push(cur); } body = []; };
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const isEntry = /^\d{4}\s*[-–—:]/.test(line);
    // A non-entry line is a continuation if the previous entry clearly ran on (no closing punctuation and short), else a heading.
    const continues = !isEntry && body.length > 0 && /^[a-z'"(]/.test(line);
    if (isEntry || continues) { body.push(line); continue; }
    flush();
    cur = { title: line, style: styleFor(line), order: sections.length, entries: [] };
  }
  flush();
  return sections.map((s, i) => ({ ...s, order: i }));
}

export const honorId = (title: string, taken: Set<string>) => {
  let id = slug(title), n = 2;
  while (taken.has(id)) id = `${slug(title)}-${n++}`;
  taken.add(id);
  return id;
};

/** Content of the old team site's "Knights Awards & Honors" page, transcribed as-is. */
export const OLD_SITE_HONORS = `UDAHL Tier II Champions
2025 - Knights - Fall / Winter Season

C1 Division Champions
2016 - Knights - Spring Season
2016 - Knights - Fall / Winter Season
2015 - Knights - Fall / Winter Season
2014 - Knights - Summer Season
2014 - Knights - Spring Season
2009 - Knights - Summer Season

C1 Division Runners-Up
2022 - Knights - Fall '22 / Winter '23 Season
2019 - Knights - Fall / Winter Season
2017 - Knights - Fall / Winter Season
2015 - Knights - Spring Season
2013 - Knights - Fall / Winter Season
2013 - Knights - Summer Season
2013 - Knights - Spring Season

The St. Dorothy Mantooth Memorial Award
2024 - Tim Lagundo - Spring 2024 - Fall '24 / Winter '25
2023 - Jeff "Apples and Tape" Bell - Spring 2023 - Fall '23 / Winter '24
2022 - Tom "Hallsie" Hall - Spring 2022 - Fall '22 / Winter '23
2021 - Shane "Olives" Rauso - Spring 2021 - Fall '21 / Winter '22
2020 - Bert "The Sheriff" Woods - Spring 2020 - COVID - Fall '20 / Winter '21
2019 - Stephen Mulry - Spring 2019 - COVID - Fall '19 / Winter '20
2018 - Nick "Wicki" Wickwire - Spring 2018 - Fall '18 / Winter '19
2017 - "Citizen Rob" Riedel - Spring 2017 - Fall '17 / Winter '18
2016 - Jeff "Tagle-O" Tagle - Spring 2016 - Fall '16 / Winter '17
2015 - Rick "Mr. Glass" Jackson - Spring 2015 - Fall '15 / Winter '16
2014 - Eric "Chopsticks" Chang - Spring 2014 - Fall '14 / Winter '15

Scoring Champions (All Game Types)
2025 - Dan Meany (14G-11A-25PTS) - Fall '25 / Winter '26
2025 - Stephen Mulry (9GP-0G-11A-11PTS) - Spring Season
2024 - Ryan Harrison (26GP-22G-23A-45PTS) - Fall '24 / Winter '25 Season
2024 - Ryan Harrison (9G-9A-18PTS) - Spring Season
2023 - Ryan Harrison (20G-13A-33PTS) - Fall '23 / '24 Winter Season
2022 - Ryan Harrison (20G-14A-34PTS) - Fall '22 / Winter '23 Season
2022 - Ryan Harrison (8G-5A-13PTS) - Spring Season (COVID-19)
2021 - Ryan Harrison (19G-16A-35PTS) - Fall '21 / Winter '22 Season (COVID-19)
2021 - Ryan Harrison (10G-7A-17PTS) - Spring - Summer Season (COVID-19)
2020 - Ryan Harrison (19G-14A-33PTS) - Fall '20 / Winter '21 Season
2020 - Ryan Harrison (8G-5A-13PTS) - Summer Season
2020 - --- COVID-19 --- - Spring Season
2019 - Rick Jackson (17G-32A-49PTS) - Fall '19 / Winter '20 Season
2019 - --- No Season --- - Summer Season
2019 - Ryan Harrison (12G-7A-19PTS) - Spring Season
2018 - Nick Demarco (29G-17A-46PTS) - Fall '18 / Winter '19 Season
2018 - Kurt Laumeister (5G-7A-12PTS) - Summer Season
2018 - Ryan Harrison (9G-9A-18PTS) - Spring Season
2017 - Ryan Harrison (24G-20A-44PTS) - Fall '17 / Winter '18 Season
2017 - Ryan Harrison (15G-6A-21PTS) - Summer Season
2017 - Ryan Harrison (10G-5A-15PTS) - Spring Season
2016 - Rick Jackson (16G-33A-49PTS) - Fall '16 / Winter '17 Season
2016 - Rick Jackson (10G-11A-21PTS) - Summer Season
2016 - Rick Jackson (8G-17A-25PTS) - Spring Season
2015 - Ryan Harrison (20G-20A-40PTS) - Fall '15 / Winter '16 Season
2015 - Ryan Harrison (16G-12A-28PTS) - Summer Season
2015 - Ryan Harrison (14G-11A-25PTS) - Spring Season
2014 - Ryan Harrison (34G-25A-59PTS) - Fall '14 / Winter '15 Season
2014 - Jeff Tagle (6G-14A-20PTS) - Summer Season
2014 - Ryan Harrison (20G-6A-26PTS) - Spring Season
2013 - Shane Rauso (19G-29A-48PTS) - Fall '13 / Winter '14 Season
2013 - Ryan Harrison (21G-13A-34PTS) - Summer Season
2013 - Ryan Harrison (12G-12A-24PTS) - Spring Season
2012 - Ryan Harrison (10G-7A-17PTS) / Jon Krepol (9G-8A-17PTS) - Fall '12 / Winter '13 Season
2012 - Jeff Tagle (5G-8A-13PTS) - Summer Season
2012 - Joey Downes (7G-6A-13PTS) / Shane Rauso (5G-8A-13PTS) - Spring Season
2011 - Shane Rauso (26G-17A-43PTS) - Fall '11 / Winter '12 Season
2011 - Paul Kuehn (14G-7A-21PTS) - Summer Season
2011 - Jeff Tagle (7G-10A-17PTS) - Spring Season
2010 - Shane Rauso (28G-13A-41PTS) - Fall '10 / Winter '11 Season
2010 - Eric Schrag (7G-11A-18PTS) - Summer Season
2010 - Eric Schrag (7G-7A-14PTS) - Spring Season
2009 - Phil Dakin (17G-17A-34PTS) - Fall '09 / Winter '10 Season
2009 - Bert Woods (7G-14A-21PTS) - Summer Season
2009 - Phil Dakin (5G-7A-12PTS) - Spring Season

Belt / Wrench Champion
2025 - Ryan Harrison - (2) - Spring Season
2025 - Kale "Leafy Greens" Lillico (4) - '24 Fall / '25 Winter Season
2024 - Steve Mulry - (3) Fall '23 / Winter '24 Season
2023 - Frank Purfield, Brian Eider, Shane Rauso, & Nick Wickwire - (2) Fall '22 / Winter '23 Season
2022 - Ryan Harrison, Nick Wickwire, & Nick Foster - (1) Summer Season
2022 - Nick Wickwire - (2) Fall '21 / Winter '22 Season
2021 - Ryan Harrison - (2) Summer Season
2021 - - Belt Lost / Pre-Wrench - - Fall '20 / Winter '21 Season
2020 - Richie Neylan, Steve Mulry, & Rob Riedel - (1) Summer Season
2020 - Nick Wickwire, Eric Chang, Tom Hall, Frank Purfield, & Glenn Morley - (1) Lost Belt Season - Fall '19 / Winter '20
2019 - Tom Hall - (3) Fall '18 / Winter '19 Season
2019 - Craig Fultz - (2) Spring Season
2018 - Mad Macs Merger - (N/A) Summer Season
2018 - Shane Rauso - (2) Spring Season
2018 - Ryan Harrison (4) - Fall '17 / Winter '18 Season
2017 - Nick Wickwire - (2) Spring Season
2017 - Jeff Tagle, Tom Hall, Steve Mulry, Jon Krepol, Rick Jackson, Bryan Kist, Nick Wickwire - (2) Fall '16 / Winter '17 Season
2016 - Don Stockley - (3) Summer Season
2016 - Rob Riedel - (2) Spring Season
2016 - Nick Wickwire - (4) Fall '15 / Winter '16 Season
2015 - Nick Wickwire & Ryan Harrison - (2) Spring Season
2015 - Nick Wickwire, Ryan Harrison, Bryan Kist, & Rick Jackson - (3) Fall/Winter Season
2014 - Ryan Harrison & Nick Wickwire - (3) Spring Season
2013 - Shane Rauso - (5) Fall/Winter Season

Keg Cup Finalist
2022 - 2nd Place Finish - Loss to the Yetis in the Final
2018 - 2nd Place Finish - Loss to Labatt's in Final

All-Stars
2015 - No All-Star Game - Fall '15 / Winter '16 Season
2014 - Ryan Harrison and Shane Rauso - Fall '14 / Winter '15 Season

Great Moments in Knight's History
2025 - "The Drought Ends" - Having not won a Fall / Winter Season Championship since 2016, or a 10 game Championship since 2020, The Knights would go 6-1 in a double elimination format playoff to Win the Fall / Winter Cup. The Knights rode out a loss facing elimination 5 straight games, ending the season of longtime rivals the Clams, Blue Wings, Apes, and Crawfish who were in the final waiting for us undefeated in the playoffs.
2022 - "A Slump Snapped" After years of losses to the Clams, the Knights would pull their goalie down 2 goals with a minute and a half left. They would tie it with 30 seconds left, and win in a Shootout. - Team Moment
2021 - "Bezerker" - Shows up midway through the 2nd period, heads straight out for his first shift, gets a 5 and game after skating only about 45 seconds. Goes home 45 seconds after he got on the ice late. - Tom Hall
2020 - "The Shot Heard Around the World" - Halfway through the 3rd, Rather than wrapping around and clearing the zone, he snipes an Own Goal in the low corner to ruin Wicki's Shutout - Rob Riedel
2017 - "Being a Child" - He forgot his gear, then goes home and watches Royal Rumble - Rick Jackson
2016 - "The Christian" - 2, 5, 10 Min Misconduct and a Whole Habanero - Christian Johnson

Knight's 500 Club
2018 - Ryan Harrison - Summer Season
2026 - Tom Hall - Fall '25 / Winter '26 Season

Knight's 400 Club
2017 - Ryan Harrison - Fall '16 / Winter '17 Season
2018 - Jeff Tagle - Spring Season
2018 - Tom Hall - Fall '18 / Winter '19
2022 - Shane Rauso - Fall '21 / Winter '22 Season
2026 - Jeff Bell - Fall '26 / Winter '27 Season

Knight's 300 Club
2015 - Jeff Tagle - Summer Season
2015 - Tom Hall - Fall '15 / Winter '16 Season
2016 - Ryan Harrison - Fall '15 / Winter '16 Season
2016 - Shane Rauso - Fall '16 / Winter '17 Season
2017 - Jeff Bell - Fall '16 / Winter '17 Season
2020 - Phillip Dakin - Fall '19 / Winter '20 Season
2020 - Jon Krepol - Summer Season
`;

// ---- St. Dorothy Mantooth Memorial Award ------------------------------------------------------

export const MANTOOTH_TITLE = 'The St. Dorothy Mantooth Memorial Award';
export const isMantooth = (s: Pick<HonorSection, 'title'>) => /mantooth/i.test(s.title);

/** The player a line names: text before the first " - ", quoted nickname removed; else a unique last name. */
export function winnerPlayer(text: string, players: { id: string; name: string }[]): string | undefined {
  const who = text.split(/\s+[-–—]\s+/)[0].replace(/"[^"]*"/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
  if (!who) return undefined;
  const exact = players.find((p) => p.name.trim().toLowerCase() === who);
  if (exact) return exact.id;
  const last = who.split(' ').pop()!;
  const byLast = players.filter((p) => p.name.trim().toLowerCase().split(/\s+/).pop() === last);
  return byLast.length === 1 ? byLast[0].id : undefined;
}

/** A player's Mantooth wins, newest first. An entry's playerId wins over the name in its text. */
export function mantoothWins(playerId: string, honors: HonorSection[], players: { id: string; name: string }[]) {
  return honors.filter(isMantooth).flatMap((s) => s.entries)
    .filter((e) => (e.playerId ? e.playerId === playerId : winnerPlayer(e.text, players) === playerId))
    .sort((a, b) => b.year.localeCompare(a.year));
}

const namePart = (text: string) => text.split(/\s+[-–—]\s+/)[0].trim();

/**
 * After a section is re-entered as text: keep each line's playerId when its year and text are unchanged,
 * or when its year and name (before the first " - ") are, so fixing a season typo doesn't unlink a winner.
 */
export function keepLinks(old: HonorSection['entries'], next: HonorSection['entries']): HonorSection['entries'] {
  const used = new Set<HonorSection['entries'][number]>();
  const take = (match: (o: HonorSection['entries'][number]) => boolean) => {
    const o = old.find((x) => x.playerId && !used.has(x) && match(x));
    if (o) used.add(o);
    return o;
  };
  // exact lines claim their links first, so a fixed line can't take a link that an unchanged one still owns
  const exact = next.map((e) => take((o) => o.year === e.year && o.text === e.text));
  return next.map((e, i) => {
    const was = exact[i] ?? take((o) => o.year === e.year && namePart(o.text) === namePart(e.text));
    return was ? { ...e, playerId: was.playerId } : e;
  });
}

type Entry = HonorSection['entries'][number];

/**
 * The Mantooth section with a new winner's line added, newest year first (a new line goes first within its year).
 * With no Mantooth section yet, a new featured section at the top of the Honors page.
 */
export function awardMantooth(honors: HonorSection[], entry: Entry): HonorSection {
  const found = honors.find(isMantooth);
  const s: HonorSection = found ?? {
    id: honorId(MANTOOTH_TITLE, new Set(honors.map((h) => h.id))), title: MANTOOTH_TITLE, style: 'featured',
    order: honors.length ? Math.min(...honors.map((h) => h.order)) - 1 : 0, entries: [],
  };
  const entries = [entry, ...s.entries].map((e, i) => ({ e, i }))
    .sort((a, b) => b.e.year.localeCompare(a.e.year) || a.i - b.i).map(({ e }) => e);
  return { ...s, entries };
}

/** The section without exactly this line. */
export const removeMantooth = (s: HonorSection, entry: Entry): HonorSection => ({ ...s, entries: s.entries.filter((e) => e !== entry) });
