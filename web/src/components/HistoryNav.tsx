import { NavLink } from 'react-router-dom';

/** The team-history pages share this tab strip; the main menu's "History" link opens the first one. */
export const HISTORY_PAGES = [['/about', 'About the Knights'], ['/honors', 'Honors & Awards'], ['/hall-of-fame', 'Hall of Fame'], ['/moments', 'Great Moments'], ['/alumni', 'Alumni']] as const;

export function HistoryNav() {
  return <nav className="subnav">{HISTORY_PAGES.map(([to, label]) => <NavLink key={to} to={to}>{label}</NavLink>)}</nav>;
}
