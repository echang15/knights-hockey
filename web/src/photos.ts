import type { CSSProperties } from 'react';

/**
 * Team photos (2015-16 championship gallery) graded to the site's green duotone by scripts/site_photos.py.
 * `pos` is the CSS background-position that keeps the action in frame; `size` (e.g. '160%') zooms in so `pos` can
 * also pick a side of a photo that is wider than the band.
 */
export const sitePhoto = (name: string, pos = 'center', size = 'cover') =>
  ({ '--photo': `url(/site-photos/${name}.jpg)`, '--photo-pos': pos, '--photo-size': size }) as CSSProperties;

export const STRIP = [1, 2, 3, 4, 5, 6].map((n) => `/site-photos/strip-${n}.jpg`);
