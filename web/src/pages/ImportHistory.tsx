import { useMemo, useState } from 'react';
import { useData } from '../DataContext';
import { deleteSeason, importBatch, newId } from '../api';
import { buildPlan, TEMPLATE } from '../legacyImport';

/** Admin → History: import old seasons (and alumni) from a spreadsheet, and remove an imported season. */
export default function ImportHistory() {
  const { data, reload } = useData();
  const { players, games, seasonStats, seasons } = data!;
  const [text, setText] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const plan = useMemo(() => (text.trim() ? buildPlan(text, players, games, seasonStats, newId, seasons) : null), [text, players, games, seasonStats, seasons]);

  const pickFile = async (f?: File) => { if (f) { setText(await f.text()); setMsg(''); } };
  const run = async () => {
    if (!plan) return;
    setBusy(true);
    try {
      const r = await importBatch(plan.batch);
      await reload();
      setText('');
      setMsg(`Imported ✓ ${r.seasonStats} season line${r.seasonStats === 1 ? '' : 's'}${r.players ? `, ${r.players} new player${r.players === 1 ? '' : 's'}` : ''}.`);
    } catch (e) { setMsg('Error: ' + (e as Error).message); }
    setBusy(false);
  };
  const removeSeason = async (season: string) => {
    if (!confirm(`Delete all imported ${season} season totals? Players are kept; game-by-game box scores are not affected.`)) return;
    try { const r = await deleteSeason(season); await reload(); setMsg(`Removed ${r.removed} ${season} line(s) ✓`); } catch (e) { setMsg('Error: ' + (e as Error).message); }
  };
  const template = 'data:text/csv;charset=utf-8,' + encodeURIComponent(TEMPLATE);

  const imported = [...new Set(seasonStats.map((s) => s.season))].sort((a, b) => b.localeCompare(a));
  const byId = new Map(players.map((p) => [p.id, p]));
  const isGoalieCol = plan?.rows.some((r) => r.stat?.sa !== undefined || r.stat?.ga !== undefined);

  return (
    <>
      <div className="card form">
        <p style={{ margin: 0 }}>
          Import old seasons from a spreadsheet: <b>one row per player per season</b> with season totals. Copy the cells from Excel or Google Sheets
          and paste them below, or upload a <code>.csv</code>. <a href={template} download="knights-history-template.csv">Download a template</a>.
        </p>
        <details><summary className="muted">Columns and rules</summary>
          <ul className="muted">
            <li><b>Required:</b> Season (e.g. <code>2019-20</code>), Name (or First + Last), and GP for any row with stats.</li>
            <li><b>Optional:</b> # (jersey), Pos (F/D/G, also C, LW, RW, Goalie…), G, A, PIM, SOG; for goalies SA and GA (or SV and GA). PTS is checked but recalculated as G+A. Other columns are ignored.</li>
            <li>Players are matched to existing ones by name (“Smith, John” works too). Anyone not on the site yet is created as an <b>alumnus</b>, retired in their last imported season. Add a <i>Retired year</i> or <i>Active</i> (yes) column to override.</li>
            <li>A row with a name but no stats just adds that player (handy for alumni without records).</li>
            <li>Re-importing the same season and player <b>replaces</b> that line, so you can fix a file and import it again.</li>
            <li>Only import seasons whose games aren't already entered game by game on the site, or the stats get counted twice.</li>
          </ul>
        </details>
        <label>Paste spreadsheet rows (with the header row)<textarea rows={8} value={text} onChange={(e) => { setText(e.target.value); setMsg(''); }} placeholder={TEMPLATE} spellCheck={false} style={{ fontFamily: 'monospace', fontSize: 13 }} /></label>
        <div className="row" style={{ alignItems: 'center' }}>
          <label style={{ flex: '0 1 auto' }}>…or upload a CSV<input type="file" accept=".csv,.tsv,.txt,text/csv" onChange={(e) => pickFile(e.target.files?.[0])} /></label>
          {text && <button type="button" className="btn ghost" onClick={() => setText('')}>Clear</button>}
        </div>
        {msg && <p className="muted">{msg}</p>}
      </div>

      {plan && (
        <div className="card form">
          <h3 style={{ margin: 0 }}>Preview</h3>
          {plan.notes.map((n) => <p key={n} className="muted">⚠ {n}</p>)}
          {plan.ignoredColumns.length > 0 && <p className="muted">Ignored columns: {plan.ignoredColumns.join(', ')}</p>}
          <p>
            <b>{plan.batch.seasonStats.length}</b> season line{plan.batch.seasonStats.length === 1 ? '' : 's'} ·{' '}
            <b>{plan.newPlayers.length}</b> new player{plan.newPlayers.length === 1 ? '' : 's'}{plan.newPlayers.length > 0 && <> ({plan.newPlayers.filter((p) => p.retired).length} as alumni)</>}
            {plan.errors > 0 && <> · <b className="err-text">{plan.errors} problem{plan.errors === 1 ? '' : 's'} to fix first</b></>}
          </p>
          <div className="scroll import-preview"><table className="entry">
            <thead><tr><th>Row</th><th className="l">Player</th><th>#</th><th>Pos</th><th>Season</th><th>GP</th><th>G</th><th>A</th><th>PIM</th><th>SOG</th>{isGoalieCol && <><th>SA</th><th>GA</th></>}<th>Notes</th></tr></thead>
            <tbody>{plan.rows.map((r) => (
              <tr key={r.line} className={r.errors.length ? 'bad' : r.isNew ? 'new' : ''}>
                <td>{r.line}</td><td className="l">{r.name || '—'}{r.isNew && <span className="tag">NEW</span>}</td><td>{r.number ?? ''}</td><td>{r.position ?? ''}</td><td>{r.season ?? ''}</td>
                <td>{r.stat?.gp ?? ''}</td><td>{r.stat?.g ?? ''}</td><td>{r.stat?.a ?? ''}</td><td>{r.stat?.pim ?? ''}</td><td>{r.stat?.sog ?? ''}</td>
                {isGoalieCol && <><td>{r.stat?.sa ?? ''}</td><td>{r.stat?.ga ?? ''}</td></>}
                <td className="l"><small>{[...r.errors.map((e) => '✖ ' + e), ...r.warnings.map((w) => '⚠ ' + w)].join(' · ') || (r.stat ? '' : 'player only')}</small></td>
              </tr>))}</tbody>
          </table></div>
          <div>
            <button className="btn" disabled={busy || plan.errors > 0 || (!plan.batch.seasonStats.length && !plan.newPlayers.length)} onClick={run}>{busy ? 'Importing…' : 'Import'}</button>{' '}
            {plan.errors > 0 && <span className="muted">Fix the rows marked ✖ in your spreadsheet and paste again.</span>}
          </div>
        </div>
      )}

      <h3 className="sect">Imported seasons</h3>
      <div className="card flush">
        {imported.map((season) => {
          const rows = seasonStats.filter((s) => s.season === season);
          const alumni = rows.filter((s) => byId.get(s.playerId)?.retired).length;
          return (
            <div key={season} className="admin-row"><span><b>{season}</b> <span className="muted">— {rows.length} player{rows.length === 1 ? '' : 's'}{alumni ? `, ${alumni} alumni` : ''}</span></span>
              <button className="btn danger" onClick={() => removeSeason(season)}>Delete season</button></div>
          );
        })}
        {imported.length === 0 && <div className="admin-row muted">Nothing imported yet.</div>}
      </div>
    </>
  );
}
