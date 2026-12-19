import { useState } from 'react';

/**
 * Team logo. Drop your logo at web/public/logo.png (or change LOGO_SRC) and it is used site-wide.
 * Until then, a generic placeholder shield is shown.
 */
const LOGO_SRC = '/logo.png';

/** The holidays: Dec 1 through New Year's Day (gone from Jan 2, back next December). */
export const isHolidaySeason = (d = new Date()) => d.getMonth() === 11 || (d.getMonth() === 0 && d.getDate() === 1);

/** A Santa hat drawn in logo.png's own pixel space (600x704), sitting on the helmet's dome; it pokes out above the image. */
function SantaHat() {
  return (
    <svg className="santa-hat" viewBox="0 0 600 704" aria-hidden>
      <g transform="translate(18 0) rotate(-24 215 95)">
        <path d="M95 110 C 120 10, 230 -60, 330 -20 C 380 0, 400 40, 395 85 C 380 60, 350 40, 320 45 C 300 60, 320 100, 335 110 Z" fill="#d62828" stroke="#7a0f0f" strokeWidth="10" strokeLinejoin="round" />
        <path d="M140 80 C 170 20, 240 -25, 310 -10" fill="none" stroke="#ff6b6b" strokeWidth="14" strokeLinecap="round" opacity=".55" />
        <rect x="70" y="92" width="290" height="58" rx="29" fill="#fff" stroke="#c9d3cf" strokeWidth="8" />
        <circle cx="398" cy="96" r="36" fill="#fff" stroke="#c9d3cf" strokeWidth="8" />
      </g>
    </svg>
  );
}

export function Crest({ size = 40, festive = false }: { size?: number; festive?: boolean }) {
  const [missing, setMissing] = useState(false);
  const img = <img className="crest-img" src={LOGO_SRC} height={size} style={{ width: "auto" }} alt="Knights logo" onError={() => setMissing(true)} />;
  if (!missing && festive && isHolidaySeason()) return <span className="crest-festive">{img}<SantaHat /></span>;
  if (!missing) return img;
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
      <path d="M32 3 7 12v20c0 14 11 24 25 29 14-5 25-15 25-29V12z" fill="#0a3d27" stroke="#fff" strokeWidth="4" />
      <path d="M22 18v28M22 32l16-14M26 29l13 17" stroke="#fff" strokeWidth="5" strokeLinecap="round" fill="none" />
    </svg>
  );
}
