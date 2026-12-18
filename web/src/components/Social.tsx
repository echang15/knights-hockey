import { SOCIAL } from '../config';

/** Camera-outline glyph used for Instagram links. */
export const InstagramIcon = ({ size = 20 }: { size?: number }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
    <rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4.2" /><circle cx="17.4" cy="6.6" r="1.1" fill="currentColor" stroke="none" />
  </svg>
);

/** Link to the team's Instagram, opening in a new tab. With `label`, shows the handle next to the icon. */
export function InstagramLink({ label = false, className = '', size = 20 }: { label?: boolean; className?: string; size?: number }) {
  const { url, handle } = SOCIAL.instagram;
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className={`ig-link ${className}`} aria-label={`Knights on Instagram (${handle})`} title={`Instagram ${handle}`}>
      <InstagramIcon size={size} />{label && <span>{handle}</span>}
    </a>
  );
}
