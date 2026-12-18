import { useState } from 'react';

/** "Subscribe to the schedule": calendar apps add the feed once and keep it up to date on their own. */
export function Subscribe() {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const https = `${location.origin}/api/calendar.ics`;
  const webcal = https.replace(/^https?:/, 'webcal:');
  const google = `https://calendar.google.com/calendar/r?cid=${encodeURIComponent(webcal)}`;
  const copy = async () => { try { await navigator.clipboard.writeText(https); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* clipboard blocked: the link is shown */ } };
  return (
    <div className="subscribe">
      <button type="button" className="ga-btn subscribe-btn" onClick={() => setOpen(!open)} aria-expanded={open}>
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden><path fill="currentColor" d="M7 2h2v2h6V2h2v2h2a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2V2ZM5 9v10h14V9H5Zm6 1h2v3h3v2h-3v3h-2v-3H8v-2h3v-3Z" /></svg>
        <span>Subscribe to the schedule</span>
      </button>
      {open && (
        <div className="subscribe-menu">
          <p className="muted">Add every Knights game to your calendar. New games and time changes show up on their own.</p>
          <a className="btn" href={webcal}>iPhone / Mac / Outlook</a>
          <a className="btn ghost" href={google} target="_blank" rel="noopener noreferrer">Google Calendar</a>
          <button type="button" className="btn ghost" onClick={copy}>{copied ? 'Copied ✓' : 'Copy link'}</button>
          <code>{https}</code>
        </div>
      )}
    </div>
  );
}
