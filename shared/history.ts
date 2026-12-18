// "About the Knights": championship seasons with a team photo, who's in it, and the game-by-game results.
import type { HistorySeason } from './types';

/** Results, one game per line: "Date | Time | Opponent | Result" (tabs also work, so rows pasted from a spreadsheet are fine). */
export function parseGames(text: string): HistorySeason['games'] {
  return text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((l) => {
    const c = (l.includes('\t') ? l.split('\t') : l.split('|')).map((x) => x.trim());
    while (c.length < 4) c.unshift('');
    const [date, time, opponent, result] = c.length > 4 ? [c[0], c[1], c.slice(2, -1).join(' '), c[c.length - 1]] : c;
    return { date, time, opponent, result };
  });
}
export const gamesText = (g: HistorySeason['games']) => g.map((x) => [x.date, x.time, x.opponent, x.result].join(' | ')).join('\n');

/**
 * A result as the old site wrote it ("W 1 - 7", "L 4 - 4 (2 - 3)") puts the scores in home/away order.
 * Return the Knights' score first, the way a team site reads: "W 7-1", "L 4-4 SO 2-3".
 */
export function readResult(raw: string): { outcome: 'W' | 'L' | 'T' | null; text: string } {
  const m = /^\s*([WLT])\b\s*(.*)$/i.exec(raw);
  if (!m) return { outcome: null, text: raw };
  const outcome = m[1].toUpperCase() as 'W' | 'L' | 'T';
  const nums = [...m[2].matchAll(/(\d+)\s*-\s*(\d+)/g)].map((x) => [Number(x[1]), Number(x[2])] as const);
  if (!nums.length) return { outcome, text: m[2].trim() };
  const ours = ([a, b]: readonly [number, number]) => (a === b ? [a, b] : outcome === 'W' ? [Math.max(a, b), Math.min(a, b)] : [Math.min(a, b), Math.max(a, b)]);
  const [reg, so] = nums;
  const r = ours(reg);
  const tiedReg = reg[0] === reg[1];
  // A tied score plus a second pair is a shootout. A second pair after a decided score isn't explained on the old site, so show it as written.
  const extra = !so ? '' : tiedReg ? ` SO ${ours(so).join('-')}` : ` (${so[0]}-${so[1]})`;
  return { outcome, text: `${r[0]}-${r[1]}${extra}` };
}

export function recordOf(games: HistorySeason['games']) {
  let w = 0, l = 0, t = 0;
  for (const g of games) { const o = readResult(g.result).outcome; if (o === 'W') w++; else if (o === 'L') l++; else if (o === 'T') t++; }
  return { w, l, t };
}

/** The old team site's "About the Knights" page, transcribed as-is. Photos are in web/public/history/. */
export const OLD_SITE_HISTORY: Omit<HistorySeason, 'id' | 'order'>[] = [
  {
    title: '2009 Summer Season Champions!',
    photoUrl: '/history/2009-summer.jpg',
    caption: 'Standing (L to R): Tom “Chicago” Osborne (A), Nick Merritt, Tom Hall, Rob Riedel, Eric Schrag, Greg Sachetta (G), Matt Clark, Paul Romaninsky, Jeff Bell (C) – Kneeling (L to R): Chris Wynne, Joe Reppa, Bethany Allik, Bert Woods, Dean Moore, Ned Gordon, Phil Dakin, Eric Chang',
    games: parseGames(`| 9:35 PM | Huskies | W 10 - 1
| 5:15 PM | Bearcats | L 10 - 4
| 10:30 PM | Pond C | W 5 - 0
| 9:10 PM | Citi C | L 8 - 5
| 10:40 PM | Raiders | W 5 - 3
| 9:30 PM | Chiefs | W 6 - 4
| 8:00 PM | Rats C | W 8 - 0
| 9:30 PM | Huskies | W 10 - 0
| 10:20 PM | Bearcats | W 5 - 4
| 10:50 PM | Swedish Fish | W 5 - 0
| 7:40 PM | Icehawks | W 6 - 0
| 10:00 PM | Bona Fide | W 4 - 2
| 7:40 PM | Citi C | W 5 - 3`),
  },
  {
    title: '2014 Spring Season Champions!',
    caption: 'Top Row (L to R): Brian Tagle (A), Tom Hall, Jeff Tagle, Joe Tagle, Brian Kist, Jeff Bell (C), Jon Krepol, Dan Bricker\nBottom Row (L to R): Ryan Harrison, Shane Rauso, Andrew Corlett, Eric Chang',
    games: parseGames(`Thu, 4/17/14 | 7:30 PM | Stars | W 1 - 7
Wed, 4/23/14 | 9:45 PM | Iceholes | W 7 - 3
Wed, 4/30/14 | 9:15 PM | Villains | W 5 - 0
Tue, 5/6/14 | 8:45 PM | Blades of Steel | L 4 - 2
Tue, 5/13/14 | 10:15 PM | Zombies | W 1 - 9
Wed, 5/21/14 | 8:45 PM | Stars | W 7 - 2
Wed, 5/28/14 | 8:45 PM | Iceholes | W 2 - 6
Wed, 6/4/14 | 9:05 PM | Villains | W 4 - 5 (1 - 2)
Mon, 6/9/14 | 8:55 PM | Zombies | L 3 - 5
Mon, 6/23/14 | 8:55 PM | Stars/Villains | W 9 - 10
Thu, 6/26/14 | 9:00 PM | Villains | W 3 - 5`),
  },
  {
    title: '2014 Summer Season Champions!',
    photoUrl: '/history/2014-summer.jpg',
    caption: 'Top Row (L to R): Brian Tagle (A), Bryan Kist, Jon Krepol, Rob Riedel, Tom Hall, Jeff Bell (C)\nBottom Row (L to R): Tim Hearne, Nate Hood, Rick Jackson, Dave Adkins (G), Ryan Harrison, Joe Tagle, Jeff Tagle, Eric Chang, Bert Woods (A)',
    games: parseGames(`Wed, 7/16/14 | 8:15 PM | Modern Control | L 13 - 1
Tue, 7/29/14 | 8:20 PM | Stars | W 4 - 9
Mon, 8/4/14 | 8:50 PM | Silverbacks | W 7 - 10
Wed, 8/13/14 | 8:30 PM | Lawn Quenchers | L 8 - 3
Wed, 8/20/14 | 8:30 PM | Proshop | W 7 - 8
Mon, 8/25/14 | 9:00 PM | Modern Control | W 1 - 5
Tue, 9/9/14 | 10:00 PM | Don't pass to Brett | W 8 - 10
Sun, 9/14/14 | 6:50 PM | Stars | W 8 - 9 (0 - 1)
Sun, 9/21/14 | 7:25 PM | Stars | W 6 - 7
Wed, 9/24/14 | 9:25 PM | Don't Pass to Brett | W 3 - 6`),
  },
  {
    title: '2014-2015 Fall / Winter Season Champions!',
    subtitle: 'Defeated Stars 8-2',
    photoUrl: '/history/2014-15-fall-winter.jpg',
    caption: 'Top Row (L to R): Bryan Kist, Rick Jackson, Eric Chang, Joe Tagle, Tom Hall, Jon Krepol, Rob Riedel, Nate Hood, Jeff Tagle, Jeff Bell (C), Mike Kalmbach, Nick Wickwire (G), Around Trophy (L to R): Ryan Harrison, Shane Rauso, (Foreground): Brian Tagle (A), Not Pictured but Played: Phil Dakin (A)',
    games: parseGames(`Wed, 10/8/14 | 9:25 PM | Zombies | W 7 - 4
Wed, 10/15/14 | 9:45 PM | Veritas | W 10 - 0
Tue, 10/21/14 | 10:05 PM | Huskies | W 7 - 2
Wed, 10/29/14 | 9:30 PM | Chiefs | W 10 - 3
Mon, 11/3/14 | 9:20 PM | Hookers | W 1 - 8
Wed, 11/12/14 | 9:25 PM | Battalion | W 7 - 5
Wed, 11/19/14 | 9:25 PM | Stars | W 5 - 6
Thu, 11/20/14 | 6:30 PM | Matilda's* @ Wells Fargo Center | W 2 - 3
Mon, 12/1/14 | 7:15 PM | Lawn Quenchers | L 3 - 5
Wed, 12/10/14 | 9:25 PM | Villains | L 5 - 3
Wed, 12/17/14 | 9:45 PM | Silverbacks | W 11 - 0
Mon, 12/22/14 | 7:15 PM | Zombies | L 3 - 2
Wed, 1/7/15 | 9:30 PM | Stars | W 3 - 5
Wed, 1/14/15 | 9:45 PM | Modern Controls | L 8 - 2
Tue, 1/20/15 | 10:00 PM | Battalion | L 8 - 3
Thu, 1/29/15 | 10:00 PM | LawnQuenchers | L 5 - 5 (0 - 1)
Mon, 2/2/15 | 8:45 PM | Modern Controls | L 10 - 7
Tue, 2/10/15 | 9:45 PM | Zombies | W 6 - 8
Mon, 2/16/15 | 8:45 PM | LawnQuenchers | L 12 - 6
Tue, 2/24/15 | 9:45 PM | Veritas | W 2 - 7
Tue, 3/10/15 | 8:45 PM | Villains | W 4 - 10
Thu, 3/12/15 | 10:15 PM | Villains | W 1 - 0
Tue, 3/24/15 | 7:35 PM | Stars | W 2 - 5
Thu, 3/26/15 | 7:35 PM | Stars | L 3 - 5
Thu, 4/2/15 | 7:30 PM | Stars | W 2 - 8`),
  },
  {
    title: '2015-2016 Fall / Winter Season Champions! (Back to Back)',
    photoUrl: '/history/2015-16-fall-winter.jpg',
    caption: 'Top Row (L to R): Eric Chang (IR that Game - Hip), Rick Jackson, Bryan Kist, Rob Riedel, Tom Hall, Bert Woods (A), Jon Krepol, Brian Tagle (A), Phil Dakin (A), Bottom Row (L to R): Jeff Tagle, Shane Rauso, Jeff Bell (C), Steve Mulry, Nate Hood, Ryan Harrison, Nick Wickwire (G)',
    games: parseGames(`Mon, 10/5/15 | 7:15 PM | Blades of Steel | W 1 - 3
Tue, 10/13/15 | 9:50 PM | Average Joe's | W 4 - 6
Wed, 10/21/15 | 10:00 PM | Modern Controls | L 4 - 1
Mon, 10/26/15 | 10:05 PM | Lawnquenchers | W 3 - 3 (0 - 1)
Sun, 11/1/15 | 7:20 PM | Thunder Cats | W 9 - 1
Mon, 11/9/15 | 10:20 PM | Hookers | L 4 - 6
Thu, 11/19/15 | 9:55 PM | Zombies | L 2 - 2 (0 - 1)
Sun, 11/22/15 | 9:00 PM | Stars | L 6 - 9
Mon, 12/7/15 | 10:20 PM | Zombies | W 6 - 2
Wed, 12/16/15 | 10:15 PM | Blades of Steel | W 2 - 5
Mon, 12/28/15 | 8:05 PM | BPW | W 4 - 8
Tue, 1/5/16 | 9:55 PM | Pro Shop | W 7 - 5
Wed, 1/13/16 | 10:15 PM | Average Joe's | W 9 - 11
Sun, 1/17/16 | 8:15 PM | Stars | L 3 - 5
Tue, 1/26/16 | 9:50 PM | Lawnquenchers | L 2 - 8
Mon, 2/1/16 | 9:15 PM | Modern Controls | L Forfeit
Wed, 2/17/16 | 8:45 PM | Hookers | W 4 - 6
Thu, 2/25/16 | 8:35 PM | Blades of Steel | W 4 - 1
Mon, 2/29/16 | 8:45 PM | Modern Controls | L 5 - 8
Sun, 3/13/16 | 7:45 PM | Blades of Steel | W 1 - 1 (0 - 1)
Wed, 3/23/16 | 9:55 PM | Blades of Steel | L 1 - 5
Mon, 3/28/16 | 8:45 PM | Blades of Steel | W 2 - 3
Mon, 4/4/16 | 8:45 PM | Stars | W 2 - 3
Wed, 4/6/16 | 8:30 PM | Stars | W 11 - 3`),
  },
  {
    title: '2016 Spring Season Champions!',
    photoUrl: '/history/2016-spring.jpg',
    caption: 'Top Row (L to R): Shane Rauso, Christian Johnson, Rick Jackson, Jon Krepol, Rob Riedel, Jeff Bell (C), Steve Mulry, Bryan Kist, Bottom Row (L to R) Phil Dakin (A), Nick Wickwire, Bert Woods (A), Ryan Harrison, Jeff Tagle',
    games: parseGames(`Thu, 4/14/16 | Cancelled | Villains |
Wed, 4/20/16 | 8:45 pm | Average Joe's | W 12 - 3
Tue, 4/26/16 | 10:00 pm | Zombies | W 8 - 0
Sat, 4/30/16 | 12:45 pm | KEG CUP (St. Pat's) |
Sat, 4/30/16 | 9:15 pm | KEG CUP (Pecker's Pigeon's) |
Sun, 5/1/16 | 7:15 am | KEG CUP (Sidney Cosby's) |
Tue, 5/3/16 | 9:05 pm | Lawnquenchers | W 3 - 6
Mon, 5/9/16 | 8:45 pm | Blades of Steel | W 4 - 4 (0 - 1)
Thu, 5/19/16 | 9:15 pm | Zombies | W 4 - 8
Mon, 5/23/16 | 10:15 pm | Blades of Steel | W 5 - 5 (2 - 1)
Tue, 5/31/16 | 8:45 pm | Labatt's | L 3 - 5
Thu, 6/2/16 | 10:20 pm | Blades of Steel | L 2 - 5
Wed, 6/8/16 | 10:25 pm | Average Joe's | W 4 - 4 (1 - 2)
Mon, 6/20/16 | 9:00 pm | Zombies | W 3 - 4
Thu, 6/23/16 | 9:20 pm | Average Joe's | W 2 - 6`),
  },
  {
    title: '2020 Summer / COVID-19 Season Champions!',
    subtitle: 'Defeated Patriots 6-1',
    photoUrl: '/history/2020-summer.jpg',
    caption: 'Top Row (L to R): Kieran Pyle, Pat Swain, Frank Purfield, Don Stockley, Phil Dakin (A), Mike "Jelly" Schmucker, Al Gallo, Rob Riedel, Glenn Morley, Jeff Tagle Bottom Row (L to R) Bert Woods (A), Nick "Wicki" Wickwire, Ryan Harrison, Christos "GG (the Grumpy Greek) Tarabicos, Richie Neylan',
    games: parseGames(`Mon, 7/6/2020 | 9:45 PM | Thundercats | W 10 - 1
Mon, 7/13/2020 | 9:45 PM | Patriots | L 10 - 1
Mon, 7/20/2020 | 9:45 PM | Stars | W 8 - 1
Mon, 7/27/2020 | 9:45 PM | Clams | W 6 - 10
Mon, 8/3/2020 | 9:45 PM | Raiders | W 6 - 5
Mon, 8/10/2020 | 9:45 PM | Lebowskis | L 2 - 1
Mon, 8/17/2020 | 9:45 PM | Yetis | L 5 - 6
Mon, 8/31/2020 | 10:15 PM | Thundercats | W 1 - 0
Sun, 9/13/2020 | 8:00 PM | Lebowskis | W 3 - 4
Tue, 9/15/2020 | 10:20 PM | Patriots | W 1 - 6`),
  },
  {
    title: 'UDAHL Tier II 2024-2025 Fall / Winter Season Champions!',
    subtitle: 'Defeated Crawfish 3-1',
    photoUrl: '/history/2024-25-udahl-fall-winter.jpg',
    caption: 'Standing (L to R): Glenn Morley, Bert Woods (A), Tom Hall, Tim Lagundo, Jeff Bell (C), Stephen Mulry, Eamon Schofield, Kale Lillico, Dan Meany, Frank Purfield, Stefan Onorato – Kneeling (L to R): Nick Wickwire (G), Brian Eider, Ryan Harrison (A) – Not Pictured: Rob Riedel (A)',
    games: parseGames(`Mon, 9/9/24 | 9:35 pm | Open Hockey Session |
Mon, 9/23/24 | 9:15 pm | Blue Wings | W 8 - 7
Mon, 9/30/24 | 9:15 pm | Zombies | W 1 - 4
Sun, 10/6/24 | 9:00 pm | Apes | W 3 - 3 (0 - 1)
Mon, 10/7/24 | 10:00 pm | Crawfish | L 4 - 4 (2 - 3)
Mon, 10/28/24 | 8:30 pm | Apes | L 2 - 2 (2 - 0)
Wed, 11/13/24 | 9:30 pm | Clams | L 6 - 4
Mon, 11/18/24 | 10:00 pm | Crawfish | L 7 - 5
Tue, 11/26/24 | 9:00 pm | Blue Wings | L 7 - 1
Mon, 12/2/24 | 10:00 pm | Zombies | W 3 - 5
Thu, 12/12/24 | 9:00 pm | Crawfish | W 3 - 4
Mon, 12/16/24 | 9:15 pm | Clams | L 3 - 4
Thu, 12/19/24 | 9:15 pm | Zombies | L 5 - 6
Wed, 1/8/25 | 9:30 pm | Clams | L 5 - 3
Thu, 1/16/25 | 9:00 pm | Crawfish | L 6 - 4
Tue, 1/21/25 | 8:30 pm | Blue Wings | W 4 - 5
Wed, 1/29/25 | 9:30 pm | Apes | W 2 - 2 (1 - 2)
Wed, 2/5/25 | 9:30 pm | Zobies | L 6 - 5
Wed, 2/12/25 | 9:30 pm | Blue Wings | W 5 - 10
Thu, 2/27/25 | 9:00 pm | Apes | W 3 - 4
Thu, 3/6/25 | 9:15 pm | Clams | L 4 - 1
Mon, 3/10/25 | 8:00 pm | Clams | W 3 - 6
Wed, 3/12/25 | 8:00 pm | Crawfish | L 1 - 2
Mon, 3/17/25 | 8:00 pm | Apes | W 4 - 1
Wed, 3/19/25 | 9:45 pm | Clams | W 1 - 7
Tue, 3/25/25 | 8:15 pm | Blue Wings | W 5 - 4
Thu, 3/27/25 | 9:15 pm | Crawfish | W 5 - 3
Tue, 4/1/25 | 9:15 pm | Crawfish | W 3 - 1`),
  },
];
