// Editable page text (Admin → about). The site falls back to these defaults until an admin saves a version.
import type { PageText } from './types';

export const DEFAULT_TEXT: Record<string, PageText> = {
  'who-we-are': {
    id: 'who-we-are',
    title: 'Friends first. Then hockey. Then beers.',
    body: [
      'The Knights are a bunch of friends who happen to play hockey together, and then go have a beer together. We rose from the ashes of another team well over a decade ago, and the core of that group never left.',
      'Somewhere along the way it stopped being a beer league team and became something closer to family. We’ve stood up at each other’s weddings, celebrated the big moments off the ice, and shown up for each other when it counted.',
      'We’ll battle for every puck, and we’ve hung a few banners along the way. But most nights, the score is the least important thing that happens at the rink. We care more about the people than the scoreboard, and the post-game is non-negotiable.',
    ].join('\n\n'),
  },
  'hall-of-fame-intro': {
    id: 'hall-of-fame-intro',
    title: 'The pillars of the Knights',
    body: [
      'Every team has players you remember for the goals. The Hall of Fame is for the ones we remember for everything else: the ones who built this thing, held it together, and made it worth showing up for.',
      'These Knights carried the team through the lean years and the championship runs. They set the standard on the ice, in the room, and at the bar afterward. Their numbers are in the record book. Their stories are told every time we lace up.',
      'They don’t really leave. Their names stay on the wall, their legends grow with every retelling, and a little of each of them is in every Knight who comes after.',
    ].join('\n\n'),
  },
  'alumni-intro': {
    id: 'alumni-intro',
    title: 'Once a Knight',
    body: [
      'Nobody really retires from the Knights. Knees give out, kids show up, jobs move across the country, but nobody ever really leaves the team.',
      'These are the players who wore the green and gold before us: the ones who started this thing, kept it going, and handed it down. Their stats are here, grouped by the year they hung up the skates, but the numbers are the smallest part of what they left behind.',
      'If your name is on this page, there’s always a seat at the bar and a story waiting to be retold. You know where to find us.',
    ].join('\n\n'),
  },
  'honors-intro': {
    id: 'honors-intro',
    title: 'Earned, not given',
    body: [
      'Beer league or not, some things you earn. This is where the Knights keep track of what’s worth remembering: the championship banners, the scoring titles, and the milestone clubs only a few have ever reached.',
      'It’s also home to the awards only a Knight would understand. The St. Dorothy Mantooth Memorial Award is the most coveted honor on the team. The Belt and the Wrench have changed hands more times than anyone can count. Every one of them comes with a story, and most of those stories end at the bar.',
      'Find your name. If it isn’t here yet, there’s always next season.',
    ].join('\n\n'),
  },
  'moments-intro': {
    id: 'moments-intro',
    title: 'You had to be there',
    body: [
      'Not every great moment shows up in the box score. Some are late comebacks and shootout wins. Some are a forgotten bag of gear, an own goal for the ages, or a habanero that never should have been eaten.',
      'These are the stories we tell in the locker room, at the bar, and every time someone new joins the team. Told the way we remember them, which may or may not be exactly how they happened.',
    ].join('\n\n'),
  },
};

/** The saved text for a page block, else its default. */
export const pageText = (id: string, saved: PageText[]): PageText => saved.find((t) => t.id === id) ?? DEFAULT_TEXT[id];

/** Paragraphs: split on blank lines. */
export const paragraphs = (body: string) => body.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
