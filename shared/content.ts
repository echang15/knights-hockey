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
};

/** The saved text for a page block, else its default. */
export const pageText = (id: string, saved: PageText[]): PageText => saved.find((t) => t.id === id) ?? DEFAULT_TEXT[id];

/** Paragraphs: split on blank lines. */
export const paragraphs = (body: string) => body.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
