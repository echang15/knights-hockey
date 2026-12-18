# Periods, goal types, shots and shootouts: design (short)

## Intent
Stats entry from the rink should capture what the team actually tracks: the period of each play, the kind of goal, shots and shootout attempts for everyone who played, and the goalie's result. The public site shows all of it.

## Goals (user)
- Every goal and penalty records its period: 1st, 2nd, 3rd or OT.
- Goals can be marked Game-winning (GWG), Game-tying (GTG), Power-play (PPG) and Shorthanded (SHG).
- The Played section lets you enter, per skater, shots on goal and shootout attempts.
- Goalies: W, L, OTL, shutout, shootout attempts against (SOAA) and shootout goals against (SOGA).

## Decided (user approved)
- The period defaults to the last one picked. The game page groups plays under period headings; old plays show under "Period not recorded".
- PPG and SHG are exclusive. Only one GWG per game: ticking a new one clears the old.
- Skaters also get shootout goals, alongside attempts. The shootout boxes, for skaters and goalies, show only when the game is "Decided in: Shootout".
- W, L and OTL are not typed in. One goalie is marked as getting the decision, and the result comes from the final score: a win; a loss in regulation; an OTL for a loss in OT or a shootout.
- A shutout is credited automatically when the opponent scored 0 (to the decision goalie). It can be unticked.
- Stats and player pages gain these columns. Each column hides itself when nobody has any.

## Builder's calls
- Data:
  - `Play` gains `period?: '1'|'2'|'3'|'OT'`. Goals gain `gwg?`, `gtg?`, `ppg?`, `shg?` (booleans).
  - `Game.skaters?: { playerId, sog?, soAtt?, soG? }[]`.
  - `GoalieLine` gains `soSA?`, `soGA?`, `decision?`, `shutout?`.
  - `StatLine` gains `ppg, shg, gwg, gtg, soAtt, soG` (skaters) and `soSA, soGA, w, l, otl, so` (goalies). All are still derived on save in `linesFromPlays`.
- The game sentence carries tags: "Goal by #81 Ryan Harrison (assisted by …) · PPG · GWG".
