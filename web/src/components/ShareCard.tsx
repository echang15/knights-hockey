import { useState } from 'react';
import type { Game, Player } from '../../../shared/types';
import { playerLabel } from '../../../shared/plays';
import { fmtDate, resultOf } from '../stats';

const SIZE = 1080;
const GREEN_DK = '#06331d', INK = '#03140b', GOLD = '#feb81c', ICE = '#f4faf6';
const COND = '"Barlow Condensed", "Arial Narrow", sans-serif';

const loadImg = (src: string) => new Promise<HTMLImageElement | null>((ok) => {
  const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src;
});

/** Draws a square final-score card (1080x1080, Instagram's feed size) and returns it as a PNG blob. */
export async function drawShareCard(g: Game, opp: { name: string; logoUrl?: string }, players: Player[]): Promise<Blob> {
  await Promise.all(['900 120px', '800 60px', '700 40px'].map((f) => document.fonts.load(`${f} "Barlow Condensed"`).catch(() => null)));
  const c = document.createElement('canvas'); c.width = c.height = SIZE;
  const x = c.getContext('2d')!;
  // arena background with a gold slash
  const bg = x.createLinearGradient(0, 0, 0, SIZE); bg.addColorStop(0, INK); bg.addColorStop(1, GREEN_DK);
  x.fillStyle = bg; x.fillRect(0, 0, SIZE, SIZE);
  x.fillStyle = 'rgba(254,184,28,.12)'; x.beginPath(); x.moveTo(760, 0); x.lineTo(840, 0); x.lineTo(560, SIZE); x.lineTo(480, SIZE); x.fill();
  const r = resultOf(g);
  const text = (s: string, px: number, y: number, font: string, color: string, align: CanvasTextAlign = 'center') => {
    x.font = `${font} ${COND}`; x.fillStyle = color; x.textAlign = align; x.fillText(s, px, y);
  };
  text(r ? `FINAL${r.suffix}` : 'FINAL', SIZE / 2, 110, '800 54px', GOLD);
  text(fmtDate(g.date, { weekday: 'long', month: 'long', day: 'numeric' }).toUpperCase(), SIZE / 2, 160, '700 34px', ICE);
  // logos and score
  const [crest, oppLogo] = await Promise.all([loadImg('/logo.png'), opp.logoUrl ? loadImg(opp.logoUrl) : Promise.resolve(null)]);
  const logo = (img: HTMLImageElement | null, cx: number, label: string) => {
    if (img) { const h = 230, w = img.width * h / img.height; x.save(); if (img.src.includes('/photos/')) { x.beginPath(); x.arc(cx, 330, 125, 0, Math.PI * 2); x.fillStyle = '#fff'; x.fill(); x.clip(); x.drawImage(img, cx - 115, 215, 230, 230); } else x.drawImage(img, cx - w / 2, 215, w, h); x.restore(); }
    else { x.beginPath(); x.arc(cx, 330, 120, 0, Math.PI * 2); x.fillStyle = '#2b3631'; x.fill(); text(label.split(/\s+/).map((w) => w[0]).join('').slice(0, 3).toUpperCase(), cx, 360, '900 90px', ICE); }
  };
  logo(crest, 250, 'Knights'); logo(oppLogo, SIZE - 250, opp.name);
  text('KNIGHTS', 250, 510, '800 50px', ICE); text(opp.name.toUpperCase(), SIZE - 250, 510, '800 50px', ICE);
  text(String(g.ourScore ?? 0), 250, 690, '900 210px', r?.win ? GOLD : ICE);
  text(String(g.theirScore ?? 0), SIZE - 250, 690, '900 210px', r && !r.win ? GOLD : ICE);
  text('–', SIZE / 2, 660, '900 140px', ICE);
  // Knights goal scorers from the play-by-play
  const scorers = new Map<string, number>();
  for (const p of g.plays ?? []) if (p.type === 'goal') scorers.set(p.scorer, (scorers.get(p.scorer) ?? 0) + 1);
  if (scorers.size) {
    x.fillStyle = GOLD; x.fillRect(140, 760, SIZE - 280, 5);
    const line = [...scorers].map(([id, n]) => `${playerLabel(id, players).replace(/^#\d+ /, '')}${n > 1 ? ` (${n})` : ''}`).join('  ·  ');
    text('KNIGHTS GOALS', SIZE / 2, 830, '800 36px', GOLD);
    x.font = `700 44px ${COND}`;
    const words = line.split('  ·  '); let row = '', y = 895;
    for (const w of words) { const t = row ? `${row}  ·  ${w}` : w; if (x.measureText(t).width > SIZE - 200 && row) { text(row, SIZE / 2, y, '700 44px', ICE); row = w; y += 56; } else row = t; }
    if (row) text(row, SIZE / 2, y, '700 44px', ICE);
  }
  text('DEKNIGHTSHOCKEY.COM  ·  @BARSTOOLDEKNIGHTS', SIZE / 2, SIZE - 40, '700 28px', 'rgba(244,250,246,.7)');
  return new Promise((ok) => c.toBlob((b) => ok(b!), 'image/png'));
}

/** Game page button: make the card, then share it (phones) or download it. */
export function ShareCardButton({ g, opp, players }: { g: Game; opp: { name: string; logoUrl?: string }; players: Player[] }) {
  const [state, setState] = useState('');
  const go = async () => {
    setState('Making card…');
    try {
      const blob = await drawShareCard(g, opp, players);
      const name = `knights-vs-${opp.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${g.date.slice(0, 10)}.png`;
      const file = new File([blob], name, { type: 'image/png' });
      // phones and tablets: the share sheet (straight to Instagram, Messages…); computers: download the image
      const touch = matchMedia('(pointer: coarse)').matches;
      if (touch && navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], title: `Knights ${g.ourScore}-${g.theirScore} ${opp.name}` }).catch(() => null); }
      else { const url = URL.createObjectURL(blob); const a = Object.assign(document.createElement('a'), { href: url, download: name }); document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000); }
      setState('');
    } catch (e) { setState('Error: ' + (e as Error).message); }
  };
  return <button type="button" className="ga-btn share-card-btn" onClick={go}><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden><path fill="currentColor" d="M18 16a3 3 0 0 0-2.4 1.2l-6.7-3.4a3 3 0 0 0 0-1.6l6.7-3.4A3 3 0 1 0 15 7l-6.7 3.4a3 3 0 1 0 0 3.2L15 17a3 3 0 1 0 3-1Z" /></svg><span>{state || 'Share final score'}</span></button>;
}
