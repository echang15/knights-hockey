import { NavLink, Route, Routes, Link, useLocation } from 'react-router-dom';
import { useEffect } from 'react';
import { useData } from './DataContext';
import { TEAM } from './config';
import { Ticker } from './components/Ticker';
import { Crest } from './components/Crest';
import Home from './pages/Home';
import Schedule from './pages/Schedule';
import GamePage from './pages/GamePage';
import Roster from './pages/Roster';
import HallOfFame from './pages/HallOfFame';
import Alumni from './pages/Alumni';
import Honors from './pages/Honors';
import GreatMoments from './pages/GreatMoments';
import SeasonWrap from './pages/SeasonWrap';
import About from './pages/About';
import { HISTORY_PAGES } from './components/HistoryNav';
import PlayerPage from './pages/PlayerPage';
import Stats from './pages/Stats';
import Blog, { PostPage } from './pages/Blog';
import Admin from './pages/Admin';
import Gallery from './pages/Gallery';
import AlbumPage from './pages/AlbumPage';
import { SignIn } from './components/SignIn';
import { setDevRole, signOut, useAuth, isLocalDev } from './auth';
import { InstagramLink } from './components/Social';

export default function App() {
  const { data, error } = useData();
  const { pathname } = useLocation();
  const auth = useAuth();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  const inHistory = HISTORY_PAGES.some(([to]) => pathname.startsWith(to));
  return (
    <>
      {data && <Ticker games={data.games} />}
      <header className="nav">
        <div className="nav-in">
          <Link to="/" className="brand"><Crest size={58} festive /><span><b>{TEAM.name}</b><small>{TEAM.full}</small></span></Link>
          <nav>
            {[['/', 'Home'], ['/schedule', 'Schedule'], ['/roster', 'Roster'], ['/stats', 'Stats'], ['/about', 'History'], ['/blog', 'News'], ['/gallery', 'Gallery']].map(([to, l]) => (
              <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => (isActive || (to === '/about' && inHistory) ? 'active' : '')}>{l}</NavLink>
            ))}
          </nav>
          <InstagramLink className="nav-social" size={22} />
          <span className="nav-cta">{auth.isAdmin ? <Link to="/admin">Admin</Link> : !auth.isMember && <Link to="/login">Sign in</Link>}</span>
        </div>
      </header>
      <main>
        {error && <p className="error">Couldn’t load data: {error}</p>}
        {!data && !error && <p className="muted">Loading…</p>}
        {data && (
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/schedule" element={<Schedule />} />
            <Route path="/game/:id" element={<GamePage />} />
            <Route path="/roster" element={<Roster />} />
            <Route path="/hall-of-fame" element={<HallOfFame />} />
            <Route path="/moments" element={<GreatMoments />} />
            <Route path="/alumni" element={<Alumni />} />
            <Route path="/honors" element={<Honors />} />
            <Route path="/about" element={<About />} />
            <Route path="/player/:id" element={<PlayerPage />} />
            <Route path="/stats" element={<Stats />} />
            <Route path="/seasons/:id" element={<SeasonWrap />} />
            <Route path="/blog" element={<Blog />} />
            <Route path="/blog/:id" element={<PostPage />} />
            <Route path="/admin" element={<Admin />} />
            <Route path="/gallery" element={<Gallery />} />
            <Route path="/gallery/:id" element={<AlbumPage />} />
            <Route path="/login" element={auth.isMember ? <MemberHome /> : <SignIn />} />
            <Route path="*" element={<p>Page not found.</p>} />
          </Routes>
        )}
      </main>
      <footer>
        <div className="foot-in">
          <div className="foot-brand"><Crest size={64} /><span><b>{TEAM.name}</b><small>{TEAM.full}</small><InstagramLink label className="foot-social" size={18} /></span></div>
          <nav className="foot-nav">{[['/schedule', 'Schedule'], ['/roster', 'Roster'], ['/stats', 'Stats'], ['/about', 'About'], ['/honors', 'Honors'], ['/hall-of-fame', 'Hall of Fame'], ['/moments', 'Great Moments'], ['/alumni', 'Alumni'], ['/blog', 'News'], ['/gallery', 'Gallery']].map(([to, l]) => <Link key={to} to={to}>{l}</Link>)}</nav>
          <span className="foot-links">
            {isLocalDev() && <label className="devrole">DEV role <select value={auth.role} onChange={(e) => setDevRole(e.target.value as 'guest' | 'player' | 'admin')}><option>guest</option><option>player</option><option>admin</option></select></label>}
            {auth.isMember ? <><span>{auth.email}</span> <button className="linklike" onClick={signOut}>Sign out</button></> : <Link to="/login">Member sign-in</Link>}
            {auth.isAdmin && <Link to="/admin">Admin</Link>}
          </span>
        </div>
        <p className="copy">© {new Date().getFullYear()} {TEAM.full} · Site by <a href="https://ericchang.dev" target="_blank" rel="author noopener" className="site-author">Eric Chang</a></p>
      </footer>
    </>
  );
}

function MemberHome() {
  const me = useData().data?.me;
  return <p>You're signed in. <Link to="/schedule">Check in for upcoming games →</Link>{me?.playerId && <> · <Link to={`/player/${me.playerId}`}>Edit your photo and bio →</Link></>}</p>;
}
