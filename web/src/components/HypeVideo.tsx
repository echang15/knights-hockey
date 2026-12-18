import { useEffect, useRef, useState } from 'react';

export const HYPE = {
  full: '/video/knights-hype.mp4', // 1080p with sound, played on click
  loop: '/video/knights-hype-loop.mp4', // 540p, silent: the hero's moving background
  poster: '/video/knights-hype-poster.jpg',
};

/** "Playoffs are coming" (rendered by ~/Documents/code/knights-playoffs-hype): the home hero while a playoff game is upcoming. */
export const PLAYOFF_HYPE = {
  full: '/video/playoffs-hype.mp4', // 720p with sound
  loop: '/video/playoffs-hype-loop.mp4', // the montage, silent
  poster: '/video/playoffs-hype-poster.jpg',
};
export type HypeSet = typeof HYPE;

const reducedMotion = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Silent looping background for the home hero. Clicking it (or the Watch button) opens the full video. */
export function HypeBackdrop({ onPlay, video = HYPE }: { onPlay: () => void; video?: HypeSet }) {
  const [still] = useState(reducedMotion);
  return (
    <button type="button" className="hero-video" onClick={onPlay} aria-label="Play the Knights hype video">
      {still ? <img src={video.poster} alt="" /> : <video key={video.loop} src={video.loop} poster={video.poster} autoPlay muted loop playsInline preload="auto" />}
    </button>
  );
}

/** The roster page's arena-style player intro (rendered by ~/Documents/code/knights-roster-intro). */
export const ROSTER_INTRO = { full: '/video/roster-intro.mp4', poster: '/video/roster-intro-poster.jpg' };

/** Full-screen player with sound. Esc or a click outside the video closes it. Defaults to the hype video. */
export function HypeModal({ onClose, src = HYPE.full, poster = HYPE.poster, label = 'Knights hype video' }: { onClose: () => void; src?: string; poster?: string; label?: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    addEventListener('keydown', key);
    ref.current?.play().catch(() => { /* autoplay with sound blocked: the controls are there */ });
    return () => removeEventListener('keydown', key);
  }, [onClose]);
  return (
    <div className="video-modal" role="dialog" aria-modal="true" aria-label={label} onClick={onClose}>
      <video ref={ref} src={src} poster={poster} controls playsInline onClick={(e) => e.stopPropagation()} onEnded={onClose} />
      <button type="button" className="video-close" onClick={onClose} aria-label="Close video">×</button>
    </div>
  );
}
