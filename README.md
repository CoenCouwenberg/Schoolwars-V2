# Schoolyard Wars

A local single-player 2D browser game inspired by classic Flash-era schoolyard strategy games.

## Run locally

This project has no external dependencies.

```powershell
node server.mjs
```

Then open:

```text
http://localhost:5173
```

## Controls

- Click or drag-select blue units.
- Click a destination to move selected units.
- Click a plus tile to capture it.
- Click an enemy unit or leader to chase it until it dies.
- Use `WASD` or arrow keys to directly move your leader.
- Press `F` to toggle focused view and full-map overview.

## Goal

Win by capturing all plus tiles or eliminating all AI teams. You lose if the blue team has no units and no owned plus tiles.
