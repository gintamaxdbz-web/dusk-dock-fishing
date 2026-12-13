# Dusk Dock Fishing

<!-- make.fun badges: replace OWNER and REPO below with the GitHub owner and
     repository name after pushing, before submitting the entry. -->
[![make.fun](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/c/best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/gintamaxdbz-web/dusk-dock-fishing/rank.svg)](https://make.fun/c/best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/gintamaxdbz-web/dusk-dock-fishing/reward.svg)](https://make.fun/c/best-fishing-game-20261213-1200)

An original offline browser fishing game, built for the make.fun
"Make the best fishing game" bounty. No libraries, no network requests,
no build step: plain HTML, CSS and ES modules painting a canvas lake.

You fish a small lake from an old dock, dawn to night. Four spots
(Reed Shallows, Lily Cove, Old Pilings, Deep Channel), four baits,
eight species from bluegill to the legendary Moon Eel, and a tackle
shop where the day's catch turns into better gear.

## How to play

- **Aim** with the mouse; depth, spot, bait and hour decide what bites.
- **Hold SPACE or mouse** to charge the cast, release inside the green
  sweet spot to land on your mark.
- **Read the bobber:** small dips are nibbles. Strike only when it
  plunges with a **!**.
- **Fight:** hold to reel, release to let the fish run, lean with
  **A / D** into its surges. Red tension snaps the line; slack slips
  the hook.
- **Sell** the bucket in the shop (**B**), check the catch log (**L**),
  and chase a better day worth tomorrow.

Keys: `1–4` spot · `Q/E` bait · `B` shop · `L` log · `H` help · `M` sound.

## Run it

```sh
node serve.ts          # then open http://localhost:8080
```

Or serve `game/` with any static file server and open `game/index.html`
in desktop Chrome. Progress (coins, gear, bait, best day) saves locally.

## Layout

- `game/index.html`, `game/style.css` — page and dockside panels
- `game/src/config.js` — species, spots, baits, gear, day clock
- `game/src/scene.js` — sky, water, dock, angler, rod and line painter
- `game/src/fish-art.js` — procedural fish, one painter per pattern
- `game/src/ui.js` — HUD, catch log, tackle shop, catch card
- `game/src/audio.js` — synthesized splashes, reel clicks, ambient water
- `game/src/main.js` — cast / bite / fight state machine and input
- `main.ts` — make.fun hand-in: copies `game/` + `screenshots/` to
  `/output` and writes `dossier.json` via `vendor/makefun-game.ts`
- `screenshots/` — four real renders of the game (cover first)

## License

MIT — see `LICENSE`.
