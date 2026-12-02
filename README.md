# Move Mentor

**Analyse your chess games in the browser.** Move Mentor grades every move with Stockfish 18, explains your mistakes, estimates the level you played at, and teaches the openings you play.

> Live demo:  https://dasuviveksai-stack.github.io/move-mentor/

> Move Mentor is an independent, non-commercial project. It is **not affiliated with Chess.com** or Lichess.
> Only analyse finished games: using an engine during a live game breaks fair-play rules.

## Features
- **Load games** by Chess.com username (public Published-Data API), or paste any PGN.
- **Move grades:** Book, Best, Strong, Good, Inaccuracy, Mistake, Blunder and Missed win, with an evaluation bar and a clickable evaluation graph.
- **Explanations:** says why a move was bad (a piece lost, a mate allowed, a missed tactic or check) and shows the engine's line as an arrow.
- **Try again:** replay any mistake and find the better move yourself, with hints.
- **Coach's suggestions:** patterns across the game, such as losing pieces, king safety, missed tactics, errors by game phase, and time trouble (read from the clock data).
- **Checks report:** checks you gave, strong checks you missed, and checks that didn't help.
- **Player ratings:** each player's rating plus a "played like" estimate for this game.
- **Opening trainer:** 20 main lines with key ideas, move-by-move notes and a practice mode.

## How it works
- **Engine:** Stockfish 18 (lite, WebAssembly) runs in a Web Worker in the browser, with Stockfish 10 (asm.js) as a fallback. No server-side analysis.
- **Accuracy:** uses the published Lichess method. Each move's loss is measured in win percentage and turned into an accuracy score. The game score combines a volatility-weighted mean and a harmonic mean.
- **"Played like" rating:**
  1. Convert the player's Chess.com rating to its Lichess equivalent, using the [ChessGoals comparison table](https://chessgoals.com/rating-comparison/).
  2. Look up the typical accuracy at that level, fitted on 11,400 player-games from the [Lichess open database](https://database.lichess.org/) (CC0), with accuracy computed by this app's method from Lichess's engine evaluations.
  3. Move the rating up or down by 20 Lichess points per accuracy point above or below typical, up to ±800, then convert back.

## Run it locally
- **Mac:** double-click `start.command`. The first time, right-click it, choose Open, then Open again.
- **Windows:** install Python from python.org (tick "Add to PATH"), then double-click `start-windows.bat`.
- **Anywhere:** run `python3 serve.py`, then open http://localhost:8765.

You need to open it through a local server, because the engine can't start from a `file://` page.

## Credits and licence
- [Stockfish](https://github.com/official-stockfish/Stockfish) via [stockfish.js](https://github.com/nmrugg/stockfish.js) (GPL-3.0)
- [chess.js](https://github.com/jhlywa/chess.js) 0.10.3 (BSD-2-Clause)
- Chess pieces: "cburnett" set by Colin M.L. Burnett, via [Lichess](https://github.com/lichess-org/lila) (GPLv2+)
- Rating calibration: Lichess open database (CC0) and the ChessGoals rating comparison
- Built with help from Claude (Anthropic).

Released under the **GPL-3.0** licence (see `LICENSE`), as required by Stockfish.
