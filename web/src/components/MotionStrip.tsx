import { useEffect, useRef } from 'react';

/** Stop-motion loops from the 2016 championship night (pillow-test/scripts/champ_bursts.py), in /video/bursts. */
export type Clip = 'crash-the-net' | 'the-shot' | 'cup-captain' | 'cup-yell' | 'cup-beard' | 'cup-roar' | 'cup-lift' | 'cup-overhead';

const reduceMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** One silent loop: loads and plays only while on screen; a still poster for reduced-motion users. */
function Loop({ clip }: { clip: Clip }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const v = ref.current;
    if (!v || reduceMotion() || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) { if (!v.src) v.src = `/video/bursts/${clip}.mp4`; v.play().catch(() => {}); } else v.pause();
    }, { rootMargin: '200px' });
    io.observe(v);
    return () => io.disconnect();
  }, [clip]);
  return <video ref={ref} className="motion-clip" poster={`/video/bursts/${clip}.jpg`} muted loop playsInline preload="none" aria-hidden />;
}

/** A band of 2-3 slanted championship loops with a small caption. */
export function MotionStrip({ clips, eyebrow, title }: { clips: Clip[]; eyebrow: string; title: string }) {
  return (
    <section className={`motion-strip n${clips.length}`} aria-label={title}>
      <div className="motion-cap"><p className="eyebrow">{eyebrow}</p><b>{title}</b></div>
      <div className="motion-clips">{clips.map((c) => <Loop key={c} clip={c} />)}</div>
    </section>
  );
}
