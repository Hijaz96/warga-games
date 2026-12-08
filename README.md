# Warga Games

The games of [Arked Warga](https://nullifye.github.io/arcade/), the game hub in UiTM's
AppsWarga app (hub repo: `nullifye/arcade`). Static site on GitHub Pages, no build step.

| Game | Path | Live |
|---|---|---|
| Teka Kata (cryptogram) | [`teka-kata/`](teka-kata/) | https://nullifye.github.io/warga-games/teka-kata/ |
| Ular (snake) | [`ular/`](ular/) | https://nullifye.github.io/warga-games/ular/ |
| Duga Kata (5-letter word guess) | [`duga-kata/`](duga-kata/) | https://nullifye.github.io/warga-games/duga-kata/ |
| Kejar Lapan (3D voxel runner) | [`kejar-lapan/`](kejar-lapan/) | https://nullifye.github.io/warga-games/kejar-lapan/ |
| 2048 (number merge) | [`2048/`](2048/) | https://nullifye.github.io/warga-games/2048/ |
| Susun Blok (block puzzle) | [`blok/`](blok/) | https://nullifye.github.io/warga-games/blok/ |
| Memori (memory pairs) | [`memori/`](memori/) | https://nullifye.github.io/warga-games/memori/ |
| Congkak (3D, against the AI) | [`congkak/`](congkak/) | https://nullifye.github.io/warga-games/congkak/ |
| 9-Ball (pool, against the AI or a friend) | [`9balls/`](9balls/) | https://nullifye.github.io/warga-games/9balls/ |
| Pemadam (3D eraser flicking, against the AI) | [`pemadam/`](pemadam/) | https://nullifye.github.io/warga-games/pemadam/ |
| Congak Matematik (mental arithmetic on a blackboard) | [`congak/`](congak/) | https://nullifye.github.io/warga-games/congak/ |
| Letup-Letup (falling-stack match-3 with campus birds) | [`letup-letup/`](letup-letup/) | https://nullifye.github.io/warga-games/letup-letup/ |
| Jalan Pulang (troll platformer: random tricks, 10 levels) | [`jalan/`](jalan/) | https://nullifye.github.io/warga-games/jalan/ |
| Lif Fakulti (run the faculty lift in the morning rush) | [`lif/`](lif/) | https://nullifye.github.io/warga-games/lif/ |
| Gerai Siswa (serve nasi lemak orders at the stall: 10 levels of 30 seconds, beware the orang baran) | [`gerai/`](gerai/) | https://nullifye.github.io/warga-games/gerai/ |
| Uji Minda (a campus IQ test: 20 questions, 8 domains, 10 minutes) | [`uji-minda/`](uji-minda/) | https://nullifye.github.io/warga-games/uji-minda/ |
| Raja Ping Pong (3D table tennis against seven bots) | [`raja-ping-pong/`](raja-ping-pong/) | https://nullifye.github.io/warga-games/raja-ping-pong/ |
| Bina Kata (trace Malay words on a 4×4 board) | [`bina-kata/`](bina-kata/) | https://nullifye.github.io/warga-games/bina-kata/ |
| Sudoku (daily and four levels, puzzles made in code) | [`sudoku/`](sudoku/) | https://nullifye.github.io/warga-games/sudoku/ |
| Karom (carrom in 3D, against the AI or a friend) | [`karom/`](karom/) | https://nullifye.github.io/warga-games/karom/ |
| Teka Negara (name the country lit up on a 3D globe) | [`teka-negara/`](teka-negara/) | https://nullifye.github.io/warga-games/teka-negara/ |
| Huffaz Cilik (revise Juz 'Amma by heart: written and oral tests with a 3D ustaz or ustazah) | [`huffaz-cilik/`](huffaz-cilik/) | https://nullifye.github.io/warga-games/huffaz-cilik/ |
| Hikayat Warga (a life sim, year by year; the longest family legacy scores most) | [`simulasi-hidup/`](simulasi-hidup/) | https://nullifye.github.io/warga-games/simulasi-hidup/ |
| Guru Vokal (fly a bird with your voice: 15 levels, 5 stages) | [`guru-vokal/`](guru-vokal/) | https://nullifye.github.io/warga-games/guru-vokal/ |

The site root redirects to the hub. Each game shows its version at the bottom of its home
screen (tap it for a fresh reload); bump it when the game changes.

## Run locally

```sh
npm run serve   # http://localhost:8080/warga-games/ular/  (the hub at /arcade/ from ../arked)
npm test        # node --test on tests/*.test.mjs and every game's */tests/*.test.mjs
node tools/preload.mjs   # after changing a game's imports, stylesheets or scripts
```

## Shared code (`shared/`)

One copy for every game; games import it from `../shared/` (or `../../shared/` from `js/`). It is
the kit that implements the [Arked Warga game contract](https://github.com/nullifye/arcade/blob/main/docs/game-contract.md)
(what every game must do with the hub, wherever it is hosted), and it is self-contained: its
modules import only from `shared/`, so a game on another host can copy the folder
([`shared/README.md`](shared/README.md); `tests/kit.test.mjs` checks it).

| File | What |
|---|---|
| `appswarga.js` | AppsWarga bridge: theme, close button, `ready`, haptic, share, user-type lock |
| `shared-store.js` | Profile and progress shared with the hub, across hosts (AppsWarga bridge storage). Keep identical to the hub's copy |
| `arked-link.js` | `?dari=arked`: the ‹ back-to-Arked button, and share links without it |
| `profile.js` | The profile chip and dialog (shared `arked.profile`) |
| `board.js` | Papan Markah, the same in every game: tabs, loading, empty and error states; always opens on Hari Ini |
| `leaderboard.js` | `arked_record` / `arked_top` / `arked_campus_rank` and the board lists |
| `rng.js` | Seeded PRNG, shuffle and Malaysia-time dates, for daily puzzles everyone shares |
| `base.css` | Tokens, buttons, header, top bar, leaderboard, dialogs, dropdown, toast |
| `select.js`, `profile-options.js`, `config.js`, `uuid.js`, `reload.js` | Dropdown, user types and campuses, Supabase settings, ids, fresh reload |
| `puzzle-page.js`, `puzzle-page.css` | The one page shell behind 2048, Susun Blok and Memori (each page sets `<html data-game>`) |
| `puzzle-engines.js` | Their rules: `Game2048`, `BlockGame`, `MemoryGame` (unit-tested in `tests/`) |
| `puzzle-sound.js`, `memory-icons.js` | Their synthesised sound effects, and Memori's card pictures |
| `icons.js` | Small drawn pictures instead of emoji (hearts, clock, person, trophy, house, flag, key, dice, …): SVG on the page (`icon()`, sized by `.ico` in `base.css`) or a canvas (`drawIcon()`) |
| `vendor/` | Three.js and Rapier with their licences, for the 3D games |

The hub keeps its own copies of `appswarga.js`, `select.js`, `profile-options.js`,
`config.js` and `shared-store.js`; change both when they change.

## Conventions every game follows

- **Screens and history.** Each game routes on the URL hash (`#/main`, `#/tamat`, `#/papan`…).
  A screen above home is pushed, so the phone's Back returns home; going home steps back
  instead of pushing, and the result screen replaces the game screen. So no game entry is left
  under home, and ‹ back to Arked never passes through (or flashes) the game screen. Use the
  game's `go()` helper rather than setting `location.hash`.
- **Leaving mid-round** with points ends the round and records it; with no points it is dropped.
- **Settings** use the same switches and words everywhere: **Bunyi** ("Kesan bunyi" / "Senyap")
  and **Butang arah** ("Butang arah di skrin" / "Leret sahaja").
- **Help** (Cara Bermain) is a short numbered list.
- **Reduced motion** turns animations off.
- **Fast start.** The home screen is visible in the HTML (not waiting for the script), and each
  page lists its modules as `<link rel="modulepreload">` so they download together instead of one
  import level at a time. `tools/preload.mjs` writes those lists and `preload.json` (each game's
  files, which the hub fetches into the cache while idle); `npm test` fails if either is stale.
- **Theme.** `shared/theme-boot.js` applies the last AppsWarga theme before the first paint, and
  `ready` waits for the theme, so pages never flash the default colours inside AppsWarga.

## Adding a game

1. Make a folder (e.g. `kuiz/`) with `index.html` linking `../shared/base.css`; see `ular/` for
   the profile chip, dialog, ‹ button and board markup. A simple puzzle can reuse the puzzle
   shell instead: copy `2048/index.html`, set `data-game`, and add its rules and config.
2. In its script: `initFromArked()`, `initAppsWarga()`, `initProfile()`; write
   `arked.game.<id>` when a round starts; send each round with `recordRound()`; for the board,
   `const board = createBoard({ game: GAME_ID })` (`shared/board.js`) and `board.open()` when
   the board screen shows. The [game contract](https://github.com/nullifye/arcade/blob/main/docs/game-contract.md)
   lists everything a game must do.
3. Supabase (hub repo `supabase/arked.sql`): add the game to `arked_games` with its point bounds,
   explaining in a comment how they follow from the rules.
4. Hub: add it to `js/games.js` with `url: 'https://nullifye.github.io/warga-games/<folder>/'`
   and an icon in `icons/<id>.svg`.

[`docs/arcade-integration.md`](docs/arcade-integration.md) records the hub and leaderboard setup
for 2048, Susun Blok and Memori.

## Score limits

`arked_record` rejects a round above `max_points`, or above `max_points_per_sec` × its seconds.
The hub's `supabase/arked.sql` explains each limit; keep it in step with any scoring change.

| Game | Max points | Max per second |
|---|---|---|
| Teka Kata | 6,000 | 6,000 |
| Ular | 6,000 | 75 |
| Duga Kata | 1,400 | 1,400 |
| Kejar Lapan | 100,000 | 300 |
| 2048 | 300,000 | 500 |
| Susun Blok | 250,000 | 200 |
| Memori | 55,000 | 600 |
| Congkak | 1,500 | 60 |
| 9-Ball | 2,000 | 400 |
| Pemadam | 1,500 | 150 |
| Congak Matematik | 12,000 | 220 |
| Letup-Letup | 50,000 | 300 |
| Jalan Pulang | 60,000 | 200 |
| Lif Fakulti | 50,000 | 100 |
| Gerai Siswa | 21,000 | 200 |
| Uji Minda | 220 | 30 |
| Raja Ping Pong | 2,000 | 50 |
| Bina Kata | 6,000 | 150 |
| Sudoku | 4,125 | 160 |
| Karom | 2,000 | 200 |
| Teka Negara | 300,000 | 2,500 |
| Huffaz Cilik | 1,650 | 200 |
| Hikayat Warga | 30,000 | 1,000 |
| Guru Vokal | 1,600 | 30 |

## Teka Kata

- A cryptogram: every letter of a phrase is a number, and the same letter always has the same
  number. Some letters start revealed; tap a blank and type a letter, and ◀ ▶ move between blanks.
- 220 phrases, 55 in each of four categories (UiTM, Malaysia, Peribahasa, Isu Semasa), in
  `teka-kata/js/phrases.js`. Isu Semasa (ids 301–355) covers current, non-partisan topics:
  policies and aid (RMK13, BUDI95, gig workers, minimum wage, SARA, STR, PADU, Akaun
  Fleksibel), the economy (semiconductors, JS-SEZ, data centres, e-Invois, DuitNow QR),
  transport (RTS Link, ECRL, LRT, My50), online safety and scams (997, deepfakes, data
  protection), health (diabetes, HEAL 15555), an ageing population and the environment. Their
  facts carry dates: review them as things change.
- **Cabaran Harian**: the same phrase for everyone, new at midnight Malaysia time, walking a
  fixed shuffle so phrases don't repeat until the list is used up. Its clock keeps running if you
  leave. **Main Bebas**: random phrases, avoiding ones already seen on this device, and never
  today's daily phrase or the next 30 days' (`SPOILER_DAYS`), so playing a lot of it doesn't
  give away a daily answer.
- Three mistakes end the round. Score: 50 a hidden letter plus 10 a second saved under
  8 seconds a letter, × 100 / 70 / 40 % for 0 / 1 / 2 mistakes. A Main Bebas phrase already
  solved on this device (`tk.solved`) scores 10 a letter with no time bonus: typing a phrase
  from memory used to earn about 6,600 a minute against 700–1,800 for decoding a new one; now
  about 500.
- Rules in `teka-kata/js/game.js`, score in `score.js` (both unit-tested).

## Ular

- 20×20 board; the snake speeds up from 140 ms to 75 ms a step as it eats.
- **Dinding** on: hitting the edge ends the game, 15 points a food. Off: the snake wraps
  around, 10 points a food. Hitting itself always ends it.
- **Butang arah** (on-screen D-pad) on or off; swiping on the board and arrow keys / WASD always work.
- **Bunyi** (on by default): synthesised effects (`ular/js/sound.js`, no files): a chirp to
  go, a soft tick on each turn, a chomp that climbs about an octave over the first 40 foods, a
  crash, a fanfare for a full board, two soft notes for Rehat, and a sparkle for a new best.
- Pauses when the page is hidden or AppsWarga goes to the background. **Rehat** hides the board
  altogether, and **Sambung** shows it for a 3-2-1 count (half a second each, the snake still)
  before a fresh step: a pause can't be used to study the board or to take the fast late game a
  step at a time.
- Leaving a game part-way (‹ or Back) ends it as a crash would: its points are recorded (a
  toast says so). Before, they were thrown away, though crashing on purpose kept them.
- Rules in `ular/js/snake.js` (unit-tested); every round with points goes to `arked_record`.

## Duga Kata

- Guess a 5-letter Malay word in 6 tries. Each guess is marked tile by tile: **hijau** (right
  letter, right place), **kuning** (in the word, elsewhere), **kelabu** (not in the word).
  Repeated letters are marked only as often as the answer has them.
- **Cabaran Harian**: the same word for everyone, new at midnight Malaysia time (`dk.daily`
  resumes it after a reload; the clock keeps running). **Main Bebas**: random words, no limit,
  never today's daily word or the next 30 days' (`SPOILER_DAYS`), so it can't give one away.
- A guess must be in `duga-kata/js/words.js` (`ANSWERS` + `GUESSES`); a word not in the lists
  shakes the row and doesn't use a try. **The lists are a hand-written draft: have them reviewed
  before launch.** Changing `ANSWERS` reshuffles which word falls on which day.
- Score: 1,000 / 800 / 600 / 450 / 300 / 200 for a win in 1–6 guesses, plus 2 a second under
  3 minutes; a loss is 0 and still counts as a play. Every round goes to `arked_record`.
- Rules in `duga-kata/js/logic.js`, score in `score.js` (both unit-tested).

## Kejar Lapan

A three-lane voxel runner through UiTM Shah Alam (Three.js 0.170.0, vendored in
`shared/vendor/` with its licence, shared by the 3D games; no CDN, no build step).

**Play**

- The campus clock runs from 07:55 to 8:00. After the starting gate (Pintu Utama), fourteen
  campus landmarks repeat as checkpoints that add time: +16 s, one less each time, at least
  +8 s. Crash or reach 8:00 and the run ends.
- Lompat (jump) kon, lubang, monyet; tunduk (slide) under palang; go round bas and kereta.
  Swipe, arrow keys / WASD / Space, or the on-screen buttons (**Butang arah**).
- Items: points (+25), boost (5 s, smashes obstacles), shield (10 active seconds or one hit;
  refreshes on pickup, blinks and fades in its last 3 seconds), jam (+5 s). Every 12 obstacle
  rows, one guaranteed +5 s clock appears in a seeded lane with a 60 m gap to steer in and out,
  even while boosted; missing it grants nothing. A clock-seeking test player clears 12 km on all
  30 audited endless seeds; ignoring clocks runs out of time first.
- The character comes from the profile (Pelajar, Staf, Alumni, Awam) and can be switched;
  items only change look.
- Score: a point a metre, plus items, plus 200 a checkpoint; every run with points goes to
  `arked_record`. Distance shows in m, then km.

**Modes**

- **Harian** (default): Pelajar, Staf, Alumni and Awam each get a different daily destination.
  Each day picks four neighbouring checkpoints from PTAR onwards (1.44–7.84 km) and shuffles them
  between the roles, so the longest route that day is at most about twice the shortest.
  Destinations and seeded courses stay fixed for that user type all day and refresh at midnight
  Malaysia time. Arrive before 8:00 to win; the finish awards checkpoint points but no extra
  time. Saved Tepat Masa selections open Harian.
- **Larian Jauh**: run as far as possible on a random course; no destination or distance cap.
- **Bayang rekod**: an optional translucent replay of the best attempt on the same route, stored
  on this device (the latest daily record for each user type). Finished runs rank by fastest
  finish, unfinished ones by furthest distance, then score. The ghost replays sparse inputs at
  fixed simulation ticks, doesn't advance while paused, and can't collide or take items.
- Course identities are versioned in `js/modes.js` (now `kl-8`); bump `COURSE_VERSION` after
  physics, tuning or generation changes, which retires older ghosts. Leaderboards add up all modes.

**Almari Gaya (wardrobe)**

- Eighteen milestone rewards on this device, shared by all roles and modes: backpacks, outfits,
  trails and accessories, one per body position (head, face, body, back, hand, foot effects),
  or the original look. Milestones live in `js/cosmetics.js`:
  - single-run distance: 5 km (glasses), 10 km (stars trail), 12 km (robe);
  - completed games: 100 / 150 / 300 / 500; successful arrivals: 50 / 100;
  - active play time: 60 / 120 / 240 minutes; plus cumulative distance, checkpoints and items.
- New players start with all 18 locked; a locked card shows a question mark and its progress.
  Totals for games, distance, minutes, checkpoints, arrivals and pickups are shown; completed runs
  record simulation seconds, so pauses, menus and background time don't count.
- Cosmetics only reach the renderer: speed, jumps, collisions, power-ups, scores and replays are
  unchanged. Headwear replaces default hats, the wand replaces handheld props, and katanas share
  the back slot with bags. The rotating preview and the 48 px cards use the same models as the
  game (one shared thumbnail renderer); trails use the same mesh emitter; reduced motion hides
  effects.
- A hidden rotation code (left, right, right, left, left, left, right within ten seconds)
  unlocks every cosmetic for this page session only, without touching stats or scores.
  `COSMETICS_TEST_UNLOCK` stays `false`.

**Sharing**

- **Kongsi** exports a 1080×1350 PNG card of the run (player, equipped avatar in an action pose,
  outcome, mode, campus clock, score, distance, time, checkpoints); the avatar card's share icon
  exports the player's totals without a run. Inside AppsWarga the native `share` handler gets a
  pre-encoded PNG; elsewhere Web Share files or a PNG download. Footers show the player's
  campus (omitted for public or non-UiTM profiles). `js/share-card.js` owns rendering and delivery.

**Sound and screen**

- Each of the nine scenery types has an original 90-second retro score (64–160 BPM) that loops
  and crossfades, follows **Bunyi**, and stops on pause, results or navigation. Boost plays it at
  1.35× with pitch preserved; the shield adds a short room reverb (only connected while
  shielded). Tracks are 72 kbps MP3s (about 0.7 MB each); only the current area's loads. Listen
  at [`kejar-lapan/music.html`](kejar-lapan/music.html); regenerate with
  `python3 tools/compose-kejar-music.py` (NumPy and FFmpeg).
- The HUD, controls and overlays respect browser safe areas and AppsWarga's inset variables
  (including the legacy `--appswarga-safe-top`), combined with `max()`; the 3D scene stays edge
  to edge. Buttons fire once on touch release without the delayed compatibility click.

**Code**

- `js/sim.js` (fixed 60 Hz steps, swept collision) and `js/course.js` (seeded rows that always
  leave a way through) are pure and unit-tested, including a bot that clears 4 km of 30 courses.
  `js/render.js` draws the sim's state with merged voxel models and pools, so memory stays flat.
- Tuning lives in `js/config.js`. `?debug` exposes `window.__kl` for browser tests.

## 2048

- Slide all tiles with a swipe, the arrow keys or the on-screen D-pad (**Butang arah**, placed
  like Ular's). Equal tiles merge, adding the new tile's value to the score; each move adds a 2
  (90 %) or a 4. Reach 2048, then keep going or press ‹ to save. The round ends when no move is
  left (or at 10,000 moves). The game in play is saved after every move (`2048.saved`, with where
  its random tiles have got to), so a reload or the phone closing the page loses nothing: the home
  screen's **Sambung** carries on, the same tiles coming next. A simulated strong player reaches
  2048 at about 20,000 points and 4096 at about 44,000 (8192 about 97,000), so the board's limit
  is 300,000.
- The header shows the score and the time played; the move count sits above the board.
- Tiles slide, merges pop, and new tiles zoom in from their own cell. Sounds: a swoosh on slides,
  merge blips that rise in pitch with the tile, a fanfare at 2048, a game-over tune.

## Susun Blok

- An 8×8 board and three pieces at a time (no rotation). Drag a piece onto the board, or select
  it and tap a cell (that cell becomes the piece's top-left square). While dragging or hovering,
  the landing cells show green (fits) or red (doesn't), and lines it would clear get a gold ring.
- Score: 1 a cell, 10 a cleared row or column, +10 for each extra line cleared at once, and a
  combo bonus of +5 per earlier clear in a streak of clearing placements (at most +50). A greedy
  player averages about 7 points a placement (tested under 20). The pieces are small, so a
  careful player lasts thousands of placements (a simulated one up to 8,500); a game ends at
  10,000, so the board's limit is 250,000. The game in play is saved after every placement
  (`blok.saved`: the board, the tray, the streak and where its random pieces have got to), so a
  reload or the phone closing the page loses nothing: **Sambung** carries on, the same pieces
  coming next.
- Full lines flash gold and sweep away while their cells stay; placed blocks pop in. Pieces with
  no room anywhere fade out. With no room left, the board shakes and dims ("Tiada ruang lagi!")
  before the result. Sounds for picking, placing, clearing (longer and higher with combos), a
  failed drop and game over, with a **Bunyi** switch.

## Memori

- Turn two cards to find a pair; clear every pair to go up a level. Level 1 has 4 pairs and one
  more each level, up to 12 pairs (24 cards) at level 9, with 8 s a pair (2 s less every 4
  levels: 92 s at level 9). After that the cards stay at 24 and the time shrinks by 3 s a level,
  down to 20 s, so a round ends in time even for a strong player (simulated: about 13 levels for
  a casual player, 27 for an expert, in 13–17 minutes). The game ends after level 40.
- Score: 100 a pair, −15 for each miss in the level (not below 0), and +5 for each second left
  when a level is cleared, so faster play scores more and a later level is not worth more for
  being later. Every level perfect with all its time left is 54,460, the most a round can score
  (`MEMORY_MAX_POINTS` in `shared/puzzle-engines.js`, unit-tested).
- Cards turn over in 3D; a found pair turns green; a cleared level stays face up for a moment
  (clock paused). While a wrong pair shows, tapping a third card turns it back at once.
- The 12 pictures are UiTM campus objects drawn as SVG (`shared/memory-icons.js`), so they look
  the same on iOS and Android. Sounds for flips, pairs, misses, levels, the last five seconds and
  time up, with a **Bunyi** switch.

## Congkak

- The traditional board against the AI: 7 holes a side with 7 marbles each, a store (rumah) at
  each end. Osom (batu, gunting, kain) decides who starts; its result stands until the round is
  played out (`congkak.osom`), so leaving and starting again keeps who starts rather than
  playing the osom again. Sowing goes round the board,
  skipping the opponent's store; the last marble in your own store gives another turn, in a
  filled hole you pick them all up and carry on, in your own empty hole you capture it and the
  hole opposite (tembak). The round ends when a row is empty. Rules and the AI are in
  `congkak/js/rules.js` (unit-tested).
- AI levels: Mudah plays at random; Sederhana, Susah and Pakar look 1, 2 and 4 moves ahead.
  Pakar picks at random among the moves within 6 of its best (under half a marble), so the same
  player moves don't always replay the same game. Only a win scores: 55–100% of the level's
  maximum (100, 500, 800, 1,500), more for a fuller store. Going first matters most at Pakar (a
  strong simulated player always wins going first and never going second), so its maximum is
  set for a strong player to earn more a minute there than at Susah.
- 3D with Three.js (`shared/vendor/`, fetched while the home screen shows): a maroon
  lacquered board with carved stars and ferns, glass marbles, and a hand that scoops and sows
  them one by one while the camera follows it. Each hole's and store's count sits beside it,
  off the board; the marbles in hand show under the status line. Swipe or the arrow keys turn
  the view (kept between games); ↺ or 0 puts it back. Settings: AI level, camera follow, fast
  sowing, sound.

## 9-Ball

- Pool on an upright table in a real 7 ft (bar) table's proportions (a 2:1 playing area, balls
  5.8% of its width, a 58 in cue; pockets a touch generous for a phone): hit the lowest-numbered ball first; pot the 9 legally to win (on
  the break too: a golden break). A legal pot keeps the turn. Fouls (cue ball potted, no
  contact, wrong ball first, or no pot and no cushion after contact) give the other player the
  cue ball in hand, placed anywhere; a 9 potted on a foul goes back on the spot. The shot after
  the break may be a **push-out** (Tolak keluar): the cue ball may go anywhere, only a scratch is
  a foul, nothing potted counts (a 9 is re-spotted), and the opponent then plays from there or
  hands it back. **Three fouls in a row** by one player lose the rack (with a warning after two).
  Each rack nudges every object ball by up to 0.3 px in a random direction (`RACK_NUDGE`): on a
  perfect rack the same break (aim, power and spin set by key presses) replayed exactly, and one
  sank the 9 every time; nudged, the best fixed break does it on about 4% of racks.
- Against the AI (Mudah, Sederhana, Susah: more accurate aim, and Susah plays its best few shots
  out in the physics first, with a centre, follow or draw strike, keeping the one that leaves the
  cue ball best placed for the next ball; Sederhana sometimes adds a little follow or draw; the
  AI's strike point shows on the Putaran button while it plays; Sederhana and Susah place the
  cue ball well with ball in hand, and play safe when no pot is likely (Sederhana: when its pot
  is blocked; Susah: when none of its tries pots): a legal shot that leaves the opponent the
  worst shot (`planSafety`). They also push out after the break rather than play a blocked shot,
  and hand back a push-out that leaves them nothing (`planPushOut`, `acceptPush`)), or
  two players taking turns on one phone. Only rounds against the AI are recorded: 100 a ball
  the player pots, plus 200, 500 or 900 for a win by level.
- Drag on the table to aim (the guide shows the ghost ball, the target's path, and red for the
  wrong ball), or tap where to aim. To shoot, press and hold on
  the table until a power gauge appears beside the finger, pull down (the cue draws back with
  it) and let go; back up to 0% cancels. The
  **Laluan lanjutan** setting extends the guide: the cue ball's and the struck ball's paths to
  their first cushion bounce (a pocket the struck ball heads for ringed in green), and where the
  cue ball glances off (`tracePath` in rules.js). **Putaran** (the small cue ball at the screen's bottom-right corner)
  sets where the cue strikes: high to follow through, low to draw back, to a side for english
  that turns the rebound off a cushion (and squirts the ball very slightly); it goes back to the
  centre after each shot. Keyboard:
  ← → aim (Shift for fine), ↓ ↑ power, Space or Enter to shoot.
- **Score row** (as in Letup-Letup, in 9-Ball's yellow): each player's name over the balls they
  have potted at the sides, a pulsing dot on the one to play (the other side dims), and in the
  middle the balls still on the table, the next to hit ringed (whose turn it is is read out);
  a potted ball makes the number pop. The header shows the round's points against the AI.
- **3D view** (the default; **3D**/**2D** in the game's header, or **Paparan 3D** on the home
  screen, remembered): the same balls, rules and physics, seen from behind the cue ball as a
  player stands at the table, filling the whole screen with no frame, as in Pemadam (the bar,
  score row float over it, and the picture is centred below them) (`9balls/js/scene3d.js`, Three.js from `shared/vendor/`, loaded
  only when the 3D view is used). A drag sideways turns the aim and the camera with it; a tap
  aims at that spot; press, hold and pull for power as on the flat table. The cue (tip offset by
  the spin), the guide (every path a ball-wide lane: the cue ball's to a ghost ball, the
  struck ball's in gold, and with Laluan lanjutan each carries on past its cushion bounce, and
  the cue ball's glance shows in faint blue); the cue lifts over the rail when the ball is near
  a cushion, and the camera rises above it and a gold ring on the ball to hit are in the scene. While a shot runs the
  camera rises behind it to watch; with ball in hand it looks straight down so the cue ball can
  be dragged into place; balls right in front of the camera turn see-through. The table is the
  real one's shape: cushions ending at the pocket mouths, pockets cut through the cloth and rails,
  sights on the rails and brass caps on its four corners (as on the flat table), in a panelled
  room under a lamp. The picture is only redrawn when
  something moves. Without WebGL it falls back to the flat table.
- The physics runs at a fixed 60 ticks a second, so shots play out the same on 60 Hz and 120 Hz
  screens, and a ball can't slip off the table at a pocket's jaw. It follows a real table: a
  struck ball slides, then rolls at 5/7 of its speed and slows steadily; balls trade speed but
  keep their spin, so a sliding cue ball stops on a full hit (stun) and a rolling one follows
  through; cushions return 80% across, grip a little along, and briefly check the spin. The
  drawn balls turn with their actual spin (a sliding ball doesn't roll). A potted ball slides
  into the pocket, shrinking and darkening as it sinks. The flat table is the 3D table's own picture
  from straight above (`renderTableImage` in scene3d.js, rendered once when the page is idle; it
  stays painted without WebGL), with the head string and spots drawn on it. For battery life the table is drawn once
  into an offscreen canvas and copied each frame, and each ball's image is only redrawn while it
  turns. The game screen is
  dark slate round the table, whatever the theme. Rules, physics and AI are in
  `9balls/js/rules.js` (unit-tested); based on PR #4 by mzulhelmi87.

## Pemadam

- The school game: flick your eraser so it lands flat on top of the other one. Osom decides who
  starts; landing on top, and staying there for a quarter of a second, is a point, and the
  scorer flicks again from the start. An eraser off the desk scores nothing: both go back to
  the start and the other player flicks. Otherwise both stay where they stopped and the turn
  passes. First to 5 wins. Rules, what counts as on top (outlines overlapping, the upper one's
  underside on the lower one's face, both lying flat and still) and the turn order are in
  `pemadam/js/rules.js` (unit-tested).
- Real physics: Rapier 3D (`shared/vendor/rapier.es.js`, the `@dimforge/rapier3d-compat`
  0.17.3 build with its WebAssembly inside, Apache-2.0; fetched while the home screen shows),
  stepped at a fixed 120 Hz. The erasers are soft rubber blocks with rounded edges; the pencil
  case and the pencil on the desk are solid. An eraser left standing on a side or an end is
  nudged so it falls flat by itself, face up or down as the physics decides.
- Aim like a slingshot: press on your eraser, pull back and let go. An arrow on the desk shows
  the direction and power, and a power gauge (as in 9-Ball) floats beside the finger. **Kuat**
  hops high and tumbles, to land on top; **Lembut** skims low, to creep closer (K and L on a
  keyboard).
- AI levels (Mudah, Sederhana, Susah, Pakar): Mudah aims straight at your eraser with a rough
  power; the others try 10, 24 or 80 flicks out in a copy of the physics, judged by the same
  rules, and keep the best (a point, or failing that a good spot away from the edges), then
  miss by a little less at each level (`planFlick` in `pemadam/js/physics.js`). The AI shows its
  arrow and gauge as it aims. Only a win scores: the level's maximum (100, 400, 700, 1,500) less
  a tenth for each point the AI got. A strong simulated player wins Susah 95% of the time and
  Pakar 50%, so Pakar's maximum is set for it to still pay the most a minute.
- 3D with Three.js (`shared/vendor/`): a light wooden school desk with grain, knots
  and old scratches on a steel frame, soft shadows, and flag erasers: yours the Jalur Gemilang,
  the AI's one of 11 others, a different one each match (Japan, Indonesia, Thailand, Singapore,
  Germany, France, Italy, Netherlands, Ukraine, Bangladesh, Poland). Each is drawn to its official
  construction and proportions (`pemadam/js/flags.js`, tested), with a thin rubber margin.
  A thud and a rubbery squeak as they land and skid. Each
  point is replayed in slow motion up close (**Ulang tayang**, on by default; tap to skip).
  Swipe off your eraser or the arrow keys turn the view (kept between games); ↺ or 0 puts it
  back. Based on PR #3 by Hijaz96.

## Congak Matematik

- Mental arithmetic on a blackboard: a sum at a time, four choices (tap, or 1–4 / A–D).
  **Cabaran Harian**: the same questions for everyone that day (seeded by the date), one
  60-second try at Sederhana; leaving early ends the try with the score so far. **Main Bebas**:
  any level (Mudah: + and −; Sederhana: two digits and tables to 12; Susah: big numbers, all four
  operations) and mode (**Masa**, 60 s; **Nyawa**, three sticks of chalk, one snaps at each wrong
  answer or a sum not answered in 8, 12 or 20 s by level, shown as a chalk line that wears down
  and stands still while Cara Bermain is open; up to 60 questions).
- The numbers grow with the streak (four tiers per level); the operations come round in turn,
  shuffled, so the mix stays even; no sum repeats among the last five. Wrong choices are common
  mistakes: a missed carry or borrow, the answer's digits swapped, off by 10, the wrong
  operation, one row out in the times table.
- Points: the level's 5, 10 or 30 a right answer, +50% within its 2, 3 or 7.5 s (then less and
  less, none from twice that), times the combo (×2 from 2 in a row, ×3 from 5, ×4 from 8). Base
  and bonus time follow how long each level's sums take, so a harder level scores more, for a
  quick player and a slower one alike (a 60 s round all right: about 570, 780 and 950). Each sum shows for at least 0.9 s (written out, then
  the feedback), which bounds a round to 12,000 points and 220 a second. Rules, questions and the
  summary are in `congak/js/rules.js` (unit-tested).
- The board: a wooden frame, a green board with chalk dust and old wiped smudges, the sum written
  character by character, the duster sweeping it off between questions (leaving a faint ghost),
  chalk dust bursts, the right answer chalked in, and three sticks of chalk on the ledge that
  snap in Nyawa. Chalk sounds, synthesised, with a **Bunyi** switch. The result shows accuracy,
  best combo, average time, accuracy by operation with a practice tip ("× 33%: latih sifir 7 dan
  8"), and the wrong answers. The chalk is Cabin Sketch, on the board only.

## Letup-Letup

- A falling-stack match-3 on a 6 × 9 board (6 columns keep the birds big on a phone and the options few, so the pressure stays on). The pieces are six round birds (`js/birds.js`,
  inline SVG), each a body colour far from the others (red, blue, green, yellow, purple, white)
  on a faint tile of its own colour, with its own headwear from campus life (a sweatband,
  glasses, a songkok, a safety helmet, a mortarboard, a ribbon), so types are easy to tell apart.
- Every few seconds a **full row** of birds (shown above the board) drops, one into each column.
  A row that meets a full column ends the game (nearly full columns glow amber, full ones red,
  their birds tremble and look up, a warning sounds and the music speeds up).
- Swipe a bird onto a neighbour to trade them (or tap one, then its neighbour; or the arrows,
  Space, then an arrow), or slide it sideways into an empty space, where it falls. Swaps are free:
  they needn't make a line. 3 or more of a colour across or down explode; birds above fall, and
  new lines explode in a chain. **4 in a line** leaves a **Mercun** (blasts the 3 × 3 round it
  when it explodes); **5 in a line** or an **L / T** leaves a **Petir** (its row and column).
  Blasts set off other specials. **Caged** birds can't be moved or matched; an explosion beside
  one frees it, a blast clears it.
- **Levels** follow a study path, a level for every 35 birds popped: **Pra Diploma** (the first,
  one level), **Diploma** Semester 1–6, **Ijazah** 1–4, **Sarjana** 1–3, **PhD** 1–6, then
  **Pembelajaran Sepanjang Hayat**, the 21st and last: the hardest, with no end, played until a
  column is stuck at the top. Each step is harder: rows come every 8 s in Pra Diploma, sooner
  every level, down to 3.5 s in Pembelajaran
  Sepanjang Hayat; caged birds rise from none to 18%; the sixth bird (white) joins from Ijazah. Every level
  up shows a "Tahniah!" popup over the board (the new level, the row speed, caged birds, a new
  bird when one joins; confetti; a graduation version with tossed mortarboards and a longer
  fanfare for a new programme). It closes after about 2 s or on a tap, and the row timer waits. The row timer waits while birds pop and fall and while a row drops,
  but keeps running through a swap or slide that pops nothing (a row due then drops as soon as
  the move is done), so swapping two birds back and forth can't hold the rows off. It pauses
  (Jeda) when the page is hidden, AppsWarga goes to the background, or a dialog is open. A greedy
  test player (scoring swaps only, one every 1.2 s) lasts about 2 minutes, to around Diploma
  Semester 2. **Tap the waiting row** (or J) to drop it at once, for 3 points a second saved if you have
  popped something since the last row (calling rows down without playing earns nothing).
- The game screen is sunset over UiTM Shah Alam: Dewan Agung Tuanku Canselor, PTAR, Menara SAAS,
  a faculty block and Masjid Tuanku Mizan along the bottom with Pintu Utama in front
  (`img/kampus.svg`); clouds drift (`img/awan.svg`), birds fly past, and now and then a
  mortarboard is tossed up. The next row waits above the board at full size.
- **Combos.** Every move that explodes something within 4 s of the last explosion (game time:
  pauses and Tahniah popups don't count) adds to the combo, which multiplies that move's points:
  2 → ×1.5, 3–4 → ×2, 5–7 → ×2.5, 8+ → ×3; moves that explode nothing don't break it, time does.
  A badge on the board shows it with a bar draining over the 4 s. **Special combos**: two
  specials swapped into each other go off together: Mercun + Mercun = **Mercun Besar** (5 × 5,
  +50), Mercun + Petir = **Petir Berganda** (three rows and three columns, +75), Petir + Petir
  = **Ribut Petir** (every bird of both colours, +100); they set off other specials they reach.
- Always a little alive: each bird bobs gently on its own timing, one blinks or flaps now and
  then, a picked one hops and flaps, and birds in a nearly full column tremble and look up. An
  explosion: a flash, a fireball, a shock ring, sparks and the bird's feathers; big ones (blasts,
  chains of 3+) jolt the board.
- Made to run smoothly on phones:
  - each bird is a still image in four poses (normal, blinking, wings up, worried) drawn once per
    colour and reused (`birdSrc` in `js/birds.js`), bobbing as a whole; the poses are swapped on a
    bird or two at a time, rather than 54 detailed drawings animating inside all the time;
  - the board's panel doesn't blur the sky behind it, and the clouds slide rather than move their
    background, so the graphics chip does both;
  - sparks and feathers are drawn on one canvas over the board; a pop shares a budget of 60 of
    them (16 with Animasi ringan) among all its birds, with at most 12 fireballs, 8 shock rings
    and one bolt per column; effects only move, scale and fade (no animated blur, brightness,
    border width or shadow size);
  - the bobbing pauses while birds move or explode; the row timer and kombo bars are scaled, not
    resized;
  - **Animasi ringan** (settings): still birds, a still sky, fewer particles. It switches itself
    on (once, with a message) if the first seconds of play run below about 36 frames a second.
  - Measured in a headless browser with software graphics at phone size: an idle board and a
    row dropping went from about 0 to 60 frames a second, a Ribut Petir from 1 to about 49.
- **Music**: an original synthesised loop (16 bars: melody, bass, off-beat chords, drums) at a
  steady 118 BPM whatever the level. It follows how close the stack is to the top instead: tense
  (132 BPM, a driving bass) when a column has two spaces left, panicky (148 BPM, a ticking clock
  and an alarm pulse) with one or none; the tempo eases between them. It stops on pause, at the
  end and off screen. Settings: **Bunyi**
  (sound effects, with chirps; a falling row whooshes, then thuds bird by bird as each lands) and **Muzik**, each on its own.
- **Cabaran Harian**: the same board and rows for everyone that day (each row seeded on its
  own, so players at the same level see the same rows), one try. **Main Bebas**: a new board
  each time. Leaving with points (or leaving the daily try) ends the game and records it, after
  asking.
- Points, kept modest so a game weighs about as much as the other games' rounds on the hub's
  combined board: 5 a bird popped (blasted ones too) × the chain link (×1 to ×5), +15 a Mercun
  made, +30 a Petir, +3 a bird freed, +50 / +75 / +100 a special combo; then × the move's combo
  (×1.5 to ×3); +3 a second saved by calling a row down early, after a pop since the last row.
  A move that pops anything keeps input locked for at least 0.45 s (`MIN_MOVE_S`), and the page
  records whole seconds rounded up. Tested, combos included: the best opening bursts (every pair
  of first swaps, and greedy runs of up to 12 back to back) stay under 300 a second (worst seen
  ~218); a greedy player as fast as the game allows peaks around 19 a second over whole games;
  calling rows down without playing earns no early points.
- Help: five short points; a tip shows (once) the first time a Mercun, a Petir, two specials or
  a caged bird turns up. In Pra Diploma, after 5 s without a move, the two birds of a swap that
  pops something pulse. The next row waits in a dashed "Seterusnya" tray, a little smaller and
  dimmer than the board's birds.
- Rules in `letup-letup/js/rules.js` (unit-tested); every game goes to `arked_record`. `?debug`
  exposes `window.__lt` for browser tests.

## Jalan Pulang

- A troll platformer: run home along a road full of tricks. 10 levels; level n has 2n road
  sections, each with its own ground (flat road, drain, step, hill, tunnel, river with a
  bridge) and one trick that suits it, and nothing else. From level 3 the house at the end may
  also run off or be locked, with its key back down the road.
- Tricks are weighed one by one (`WEIGHT` in `jalan/js/gen.js`): turn-back ones (a gate with a
  switch behind you, a bulldozer, a shut tunnel, a falling bridge) most, then dizzy and
  "don't jump" ones, then jump ones (lorry, motorbike, cat, ball, durian, falling tree…).
- A fake patch of road over a drain (trick `retak`, on flat road, with nothing else in its
  section) shows a faint hairline crack. When the runner comes within 1.5 tiles it shakes and
  cracks for 0.35 s, then drops: running on blindly lands you on it as it goes, a jump on the
  crack clears it (`CRACK_NEAR`, `CRACK_TIME` in `jalan/js/road.js`).
- Never the same trick twice in a row: neighbouring sections always differ, counting tricks
  that look alike as one (`LOOKS` in `jalan/js/gen.js`: every tunnel gate, every falling
  bridge, a motorbike on the road or in a tunnel, a low or high bird, the dizzy spells, …).
- A death puts the runner back at the level's start with its tricks rolled again, and the
  section where the runner fell gets a different trick. The ground stays the same.
- Things that move in (lorry, motorbike, cat, bird, ball, bulldozer) start just past the edge
  of the screen and drive in, wherever that edge is on the phone or computer (the page tells
  the rules what the screen shows, `s.view`); the boulder drops in from above the screen onto
  its hill. A durian, coconut or signboard drops fast from the top of the screen, set off when a
  runner at full speed would meet it as it lands (stop when you see it). The water jet (trick
  `pancut`) pours from the top of the screen: a few drops, then the stream falls to the road
  (deadly only where the water is) and splashes; off, it drains from the top, and drips fall
  along its line just before it pours again. On 0.8 s, off 0.9 s, three times; set off, like
  the drops, to meet a runner at full speed.
- 5 tiles of plain road after every section (`BREATHER`), so one trick has played out before
  the next: at full speed, neighbouring tricks fire at least 1.2 s apart (tests check).
- Something that catches the runner up from behind (cat, motorbike, lorry) speeds off once
  past, so it doesn't hang about into the next trick.
- Speeds rise a little each level. The cat comes from behind at 10 tiles a second (the runner
  does 7.5); the motorbike at 9 on the road, from either side, and 7 through a tunnel; the lorry
  at 8.5, mostly from ahead; a bird flies in from ahead at 5.
- 3 lives for the whole run; each level cleared gives one back (up to 3). Out of lives, the run
  ends and the next starts from level 1.
- From level 6 (`CHECKPOINT_FROM` in `jalan/js/gen.js`) a flag stands on the plain road just
  before the middle section: grey, then green once passed ("Bendera dicapai!"). After that, a
  death (or **Ulang tahap**) starts the next try at the flag, tricks rolled again as usual.
- A small red cross marks every spot where the runner died on the current level; the crosses
  stay through every try at it (the tricks change, the crosses don't), and clear on the next.
- **Cabaran Harian**: the same 10 levels for everyone that day: each level's road and first
  tricks come from the date (`jalan:<date>:<level>`); tricks rolled again after a death are
  random, as in Main Bebas. One try a day, used when the first level's card is passed (backing
  out from it costs nothing); kept on the phone (`jalan.daily`) and in Arked Warga's progress,
  sent with the daily mark even at 0 points (a `23505` reply counts as sent). Once started,
  leaving pauses first, then ends the try; a try cut off by closing the app is recorded when the
  game next opens. **Main Bebas**: as before, new tricks every run, recorded with points.
- First-run hints (`jalan.taught`), once each, the first time a trick of that kind comes up: a
  jump trick ("Tekan lama LOMPAT untuk lompat lebih tinggi!") and a turn-back trick ("Buntu?
  Kadang-kadang kena undur dulu!"), on a gold chip under the counts for a few seconds.
- Drawn icons, not emoji (`shared/icons.js`): the hearts, the home screen's dice, the key's
  arrow, the flag, and the result's badge (a trophy home in 10 deaths or fewer, a house, a
  dizzy face out of lives, a flag for stopping).
- Points per level: its worth (25 × its length in tiles) − 8% of the worth a death − 6 a second,
  at least a quarter of the worth (`levelPoints` in `jalan/js/road.js`). A death costs about 95
  on level 1 and 690 on level 10, so a full run is about 47,400 with no deaths, 43,200 with 10
  and 34,900 with 30 (simulated): deaths now outweigh the luck of the road's length (a perfect
  run 45,600–50,100).
  It used to be a flat 60 a death, under 1% of a late level.
  The whole run is one round for `arked_record`, sent when it ends: all levels done, out of
  lives, or **Tamatkan & rekod markah**. With points at stake, ‹ or the phone's Back pauses
  first; pressed again while paused, it ends the run and records it.
- Controls: the left and right buttons and LOMPAT (hold to jump higher), or arrow keys / WASD and Space; P or Esc
  pauses. Pauses when the page is hidden, the window loses focus, or AppsWarga goes to the
  background (if that happens while the runner is dying, play comes back paused).
- **Watak** on the home screen: the runner is a man in a songkok (Lelaki) or a woman in a
  long tudung over her whole body (Perempuan), drawn in `jalan/js/scene.js`; the choice is kept on the phone
  (`localStorage` `jalan.watak`, not in the shared profile).
- **Bunyi**: synthesised effects (`jalan/js/sound.js`, no files).
- Rules in `jalan/js/road.js` (fixed 1/60 s steps) and the levels in `jalan/js/gen.js`, both
  unit-tested: random early levels are solved by a search, keys lie where they can be reached.
  On localhost, `?tahap=5` starts at level 5 (such runs aren't recorded).

## Lif Fakulti

- One lift in a faculty building (G Lobi to 6 Pejabat Dekan), in cross-section: the lift's
  panel on the left, the shaft, and each floor's corridor where people queue. Tap a floor (or
  its button, or G / 0–6 on a keyboard) to send the lift there; stops are visited in the order
  tapped (numbered on the panel) and a second tap takes one off. Tapping the floor the lift
  stands at opens its doors.
- Full screen, like Jalan Pulang: the building runs edge to edge (at most 560 px wide, centred,
  with sky and pavement either side), with sky and clouds above the roof and pavement below the
  lobby. The bar, the counts and the tip float over it on chips, and the floors fit between
  them (`view.top` / `view.bottom`, measured in `main.js`); the pavement keeps G's button
  off the screen's edge. Running power-ups show on a chip of their own under the counts. A
  phone held sideways is asked to turn upright, and the round pauses.
- Icons are drawn, not emoji (`shared/icons.js`, one set of paths for the page's SVG and the
  canvas; Lif's hearts gold): hearts, the person with a hand up (people delivered, centred in the counts), the
  clock, the powers, and the result's badges.
- At each stop the doors open, riders for that floor get off, then those waiting get on by
  themselves, one every 0.2 s, until the lift is full (8 places; Pak Cik's trolley takes 2;
  "Penuh!" and a buzzer when someone is left behind). With no stop queued the doors stay open,
  so newcomers on that floor walk in. A gold panel button: someone aboard wants that floor.
- Who comes (`KINDS` in `js/rules.js`): Pelajar (36 s of patience, 10 points, some in tudung),
  Pensyarah (26 s, 25), Penghantar makanan (20 s, 20, always from the lobby) and Pak Cik with a
  trolley (50 s, 15, two places). Each has a bubble with their floor (▲ up, ▼ down) going from
  green to red, with what's left as a bar. Patience runs out: they storm off up the stairs
  ("Naik tangga!") and one of five hearts is lost; five, and the game ends.
- **Power-ups** (`POWERS`, from their own seeded stream so they never shift the arrivals; the
  same for everyone in Cabaran Harian): the first after 20–30 s, then one every 18–30 s, glowing
  in the shaft at a floor for 12 s (its ring runs down, and it blinks at the end). Stopping the
  lift there (doors open) collects it. **Lif Laju** (a bolt, 10 s): the lift moves almost twice
  as fast and the doors and people are quicker; the car glows gold. **Teh Tarik** (a cup, 8 s):
  nobody waiting loses patience; their bubbles turn blue. **Nyawa** (a heart): a life back, or
  +30 points with all five.
- Points for getting someone there: their points × (1 + patience left), where riding counts
  half as much as waiting; so at most twice their points (50 for a Pensyarah).
- Arrivals come from their own seeded generator (`createSpawner`), never from how the lift is
  played: 0.35 a second at first, 0.85 by 08:00, 1.3 after 5¾ minutes, and from then on another
  0.1 a second every 1½ minutes (`arrivalRate`), so Main Bebas never stops getting busier; early
  on most come in at the lobby. A newcomer takes 1.2 s (`WALK_IN`) to walk up the corridor
  before they can get on, so nobody appears in the lift from the far end of the floor.
- **Cabaran Harian**: the same arrivals for everyone that day (seeded by the date), from 07:30
  to 08:00 on the building's clock (3 minutes, a minute every 6 s), one try. The try is used
  when the doors open (**Buka pintu**, or a tap on a floor), not when its card shows: backing
  out from the card costs nothing. Once started, leaving asks first and ends the try with the
  score so far, and a try cut off by closing the app is recorded when the game next opens.
  **Main Bebas**: endless, busier every minute, until the five lives are gone; leaving with
  points records the round. It cheers every 25 people delivered, and when the score passes the
  best on this phone.
- First round on a phone (`lif.taught`): a pulsing gold ring and a "Ketik" tag point at the
  floor to tap next (where a rider is going, else where the longest wait is), until 3 people
  are delivered.
- Screen readers and keyboards: each floor has a real button over its drawn one (unseen; a gold
  ring when focused), read as the floor, who waits there, a rider getting off and where the lift
  is, and pressed while it is a queued stop. Taps pass through to the canvas.
- Score limits (`lif` in the hub's `arked_games`: 50,000 points, 100 a second): a delivery is
  worth at most 50, plus 30 for a Nyawa at full lives. Main Bebas grows busier without end, but
  the lift carries at most 8 a trip, so the lift's pace is what counts: a sweeping bot over 30
  seeds scored at most 12.6 a second over a round (34 in its best 10 s) and 3,273 in all.
  Cabaran Harian about 1,800 with 3 lives lost; Main Bebas lasts about 3½ minutes.
- Sounds (`js/sound.js`, synthesised): the lift's two-tone ding, the doors, a blip as someone
  gets on, a chime as they get off (rising with quick deliveries), a grumble, a buzzer when
  full, a short fanfare for a cheer, the class bell at 08:00.
- Rules in `lif/js/rules.js` (unit-tested, including a bot that reaches 08:00 on 15 to 27 of 30
  dailies, and each power-up); the round's decisions (the daily try, leaving, cheers, the
  first-round hint) in `lif/js/round.js` (unit-tested); drawing in `js/scene.js` (2D canvas).
  `?debug` exposes `window.__lf`.

## Uji Minda

- A campus IQ test, after a standalone reference page: 20 questions over 8 cognitive domains
  (Abstrak, Visual & Spatial, Numerik, Memori Kerja, Logik, Kelajuan Pemprosesan, Verbal,
  Pemikiran Kritis), 2-3-3-3-3-2-2-2 of each, in 10 minutes. Memori Kerja's three are always: a
  word shown for 5 s before the first question and asked at question 19 or 20 (Ingatan
  Tertunda), the digit at a position (Kedudukan Digit), and one other memory task, any of the
  nine (Simon Says, the squares, digits, objects, …). No answers are shown during or
  after the test: only the score, the IQ estimate and how each domain went.
- 69 question patterns (`uji-minda/js/bank.js`), each making a fresh question from a seeded
  random source: matrices, XOR/AND/OR grids, rotation, mirrors, paper folding, cube nets, number
  series and pyramids, made-up operators, memory (digits forward and backward, squares, Simon,
  objects, n-back, pairs), logic puzzles, Stroop, quick comparison and verbal analogies. Kinds of
  answer: choices (words or pictures), typed (digits or letters), squares to pick, numbers
  pressed in order, and a tap on the one left arrow.
- Memory questions show their picture first ("Hafal paparan ini") for 3–6 seconds, then hide it.
- Shapes are drawn as small SVGs (never text symbols, which some phones turn into emoji); grids
  and charts use the theme colours, so AppsWarga's theme and dark mode apply.
- **Cabaran Harian**: the same 20 questions for everyone that day (seeded by the date), one try,
  used when **Mula** on its start card is pressed (backing out from the card costs nothing).
  Kept on the phone (`uji-minda.daily`, saved after every answer) and in Arked Warga's
  progress; sent with the daily mark (a `23505` reply counts as sent); a try cut off by closing
  the app is recorded when the game next opens. **Main Bebas**: 20 new questions every time.
- **Langkau** skips a question; **Tamat**, ‹ or the phone's Back ask first, then end the test and
  record it with the answers so far.
- Result: the **Anggaran IQ**, marked as for fun, on the usual scale (average 100, SD 15). It
  comes from the net marks (below) in answers, so lucky guesses don't raise it, and assumes a
  typical player nets 10, give or take 4.5 (`MEAN_NET`, `SD_NET` in `rules.js`): about 12/20
  right with the rest guessed is 100, a net of 14.5 is 115, 20/20 is 133. Once 14 or more are
  right, time left counts for up to one more answer. Shown between 70 and 145, with a rank and
  "Lebih tinggi daripada sekitar N% orang" from the same normal curve, so the two always agree.
  Adjust MEAN_NET and SD_NET once real scores show how people do. Then
  correct answers, points and time, an 8-axis radar chart and a bar for each domain.
- Points for the board: 10 a correct answer, less 10 ÷ (choices − 1) for a wrong one (5 options:
  −2.5; squares to pick or numbers in order: nothing), so a guess gains nothing on average and
  is worth no more than **Langkau**. A test scores only from a net of 50 (`MIN_NET`), about five
  answers better than chance; then the net, plus 1 for every 30 seconds left (at most 20) once
  14 or more are right: at most 220. Before, tapping at random through a test in about 25 s
  earned more points a minute on the boards (which add up rounds) than a top player; now it
  averages a point or two a test (simulated: a typical player about 80, a strong one 140). An answer only counts 0.6 s after its question shows
  (`MIN_ANSWER_S`), so a test earns at most about 19 points a second (the limit is 30).
- Rules in `uji-minda/js/rules.js` and the questions in `uji-minda/js/bank.js`, both
  unit-tested: every pattern at every level over 200 seeds gives an answerable question, the same
  seed gives the same test, and the points stay within the limits. `?debug` exposes
  `window.__um`.

## Raja Ping Pong

- Table tennis in 3D against seven bots, each with its own way of playing rather than just more
  speed (`raja-ping-pong/js/ai.js`): **Amin** (Pemula: slow, high, often off), **Cikgu Rosnah**
  (Penghadang: blocks everything back, rarely misses), **Danial** (Pemukul: fast flat drives,
  smashes anything high), **Pak Cik Kassim** (Pemotong: heavy backspin chops from deep, now and
  then a chop with no spin), **Mei Ling** (Peloop: heavy topspin loops), **Arjun** (Serba Boleh)
  and **Sang Raja** (Juara: the right stroke for each ball, aims away from you, varies depth and
  spin). Each is numbers (steadiness, reach across, reaction, power, spin, width, how smart its
  placement is) and a stroke mix per kind of ball (high, short, backspin, topspin, other).
- **A ladder**: each bot unlocks when the one before is beaten; beating Sang Raja crowns you
  ("Anda Raja Ping Pong!"). Each first win also gives a **bat** (`BATS` in `js/rules.js`):
  trade-offs of speed, spin and control (Getah Lekit, Benteng, Karbon Kilat, Getah Bintil, Kayu
  Hinoki), with Seimbang Emas and Pedang Raja as prizes for the last two. Bats never change the
  points a match earns. Progress, bat and settings stay on this device (`raja-ping-pong.*`).
- **Cabaran Harian**: the same opponent for everyone that day (one of the middle five, picked
  from the date, with a seeded first serve), one set, one try. The try is used at **Mula**, so
  backing out of the opponent's card costs nothing; leaving after that, or the app closing,
  counts as a loss. Sent with the daily mark (`p_daily`, a `23505` reply counts as sent). It
  neither needs nor opens the ladder.
- A match cut off (the app closed, a reload) counts as lost when the game next opens
  (`raja-ping-pong.live`), as leaving does.
- **Strokes by swipe**: your bat moves to the ball by itself; you swipe as a ring closes on the
  ball where you'll take it. Up: **Topspin**; up quickly: **Loop**; up quickly at a high ball:
  **Smash**; down: **Tolak** (push); down long or quickly: **Potong** (chop); a tap or a sideways
  swipe: **Blok**. The swipe's angle aims (45° to a corner). Serves: up **Laju** (long, topspin),
  down **Potong** (short, backspin), sideways **Sisi** (sidespin), a tap **Biasa**.
- **Stroke buttons** (on by default, "Butang pukulan"): three in each bottom corner, one up at
  the outer edge and two below, acting as the finger lands. Left (defence): **Blok** over
  **Tolak**, **Potong**; right (attack): **Smash** over **Topspin**, **Loop**. Serving, they turn
  into the serves: **Biasa** over **Potong**, **Sisi ←**; **Laju**, **Sisi →**. The answer to
  the incoming spin is lit gold.
- **Keyboard**, laid out like the buttons: **Q** over **A S** (left), **O** over **K L** (right),
  Space also for the top-left one (Blok, Biasa); ← → aim; Esc pauses (not P, next to O). The
  key shows on each button where there is a mouse.
- **Timing** (real time from the ideal contact): within 0.085 s **Tepat** (half the error), within
  0.19 s Baik, earlier Awal (the bat waits for the ball), later than 0.055 s Lewat, past 0.13 s the
  ball has gone by. A swipe more than 0.95 s early is ignored.
- **Physics** (`js/physics.js`, 240 Hz fixed step, real table and ball in metres): gravity, drag
  and a Magnus force that levels off at high spin, so topspin dips and backspin floats; a bounce
  with friction at the contact point (a hollow ball), so topspin kicks on and backspin checks; a
  swept net (no smash tunnels through) whose tape lets a ball trickle over or drop back; edge
  balls count. The game runs at half speed (`TIME_SCALE`) so a phone can answer real pace.
- **Spin matters**: each stroke handles incoming topspin and backspin to a degree
  (`STROKES[].handle`); the rest tips the ball up (topspin) or down (backspin) and speeds or kills
  it. So a drive into a heavy chop finds the net, a loop or push lifts it; a push against a heavy
  loop flies long or sits up to be smashed, a block or chop keeps it down; a smash needs a high
  ball. The tests check this counter matrix. The trail shows the spin (orange topspin, blue
  backspin, violet sidespin) and a chip names it, with what answers it when Panduan leret is on.
- **Rules** (`js/rules.js`): a serve bounces on the server's half, then the receiver's; a let
  when it touches the net and lands good; one bounce then the other side must hit; games to 11
  by 2, serve every 2 points and every point from 10–10, the first server swapping each game.
  **Format**: one game, or the best of three. Shots are planned to land on a target
  (`planShot`, bisection through the same physics) and then bent by spin and timing errors.
- The rally engine (`js/engine.js`) serves, flies the ball, tells the umpire each bounce, plays
  the bots and your swipes; tests play bot against bot through it (the champion always beats the
  beginner, the chopper's returns carry heavy backspin and a flat hitter nets against it).
- Score: only a win scores: the bot's maximum (100, 200, 220, 350, 400, 750, 1,000; × 2 for a
  best of three, which takes about twice as long) less up to half for the points it took, so at
  most 2,000. The maximums follow how hard each bot really plays (simulated matches): Danial is
  easier than Cikgu Rosnah and Mei Ling than Pak Cik Kassim, so a typical player earns about the
  same a minute from any bot they can beat, and a strong player more for each step up. Every
  point takes at least about 2 s (the 1.3 s after a point, the 0.42 s toss, the flight) and a
  win needs 11 points (22 in a best of three), so under 46 a second; the board allows 50. Leaving a match
  under way asks first and counts as a loss. Every match goes to `arked_record`.
- 3D with Three.js (`shared/vendor/`, fetched while the home screen shows): a hall with a
  red-brown court, surrounds, a crowd in the stands, the blue table, its net, and the bot as a
  little player in their colours (a tudung, a songkok, a headband or a crown) who shuffles across,
  swings, cheers and sulks; your bat swings each stroke's shape. Synthesised sounds
  (`js/sound.js`): the ball on the table and off the bat (a crack for a smash), the net, the
  crowd. **Gelang masa**, **Panduan leret** and **Bunyi** can be switched off.
- `?debug` exposes `window.__pp`, and `?debug=auto` lets a bot play for you; a debug match is a
  test, so it scores nothing and unlocks nothing.

## Bina Kata

- A 4×4 board of letters: trace adjacent ones (diagonals too, each tile once a word) to make
  Malay words of 3 letters or more before the time runs out. **Leret** (drag, let go to send) or
  **Ketik** (tap the letters, then Hantar kata); sliding or tapping back onto the letter before
  takes the last one off. Arrow keys move between tiles, Enter or Space picks, Escape clears.
- **Cabaran Harian**: the same board for everyone that day (seeded by the date), one 90-second
  try; leaving early ends it with the score so far, and its clock keeps running. **Main Bebas**:
  a new board each time, 60, 90 or 120 seconds; it pauses (Rehat) when the page is hidden.
- Points: 3 letters 10, 4 → 25, 5 → 50, 6 → 90, 7 → 140, 8 → 200, then +60 a letter. Stars at 5,
  10 and 15 words. Words within 10 s of each other make a streak (rentetan), shown but not
  scored. **Kocok** shuffles the same letters (keeping the words found); **Petunjuk** (3 a round)
  lights the first three letters of the longest listed word left (no randomness, so a Cabaran
  Harian board shuffles the same for everyone). A round is capped at 6,000, and never sends more
  than 150 a second of play.
- Two word lists, and nothing built by rule. `bina-kata/js/words.js` (about 8,300 words): roots,
  everyday things such as bas, kucing, komputer and kantin, common affixed words in their own
  right (makanan, pakaian, pelajar, perpustakaan) and everyday verbs (menulis, membaca, bermain,
  berjalan, bekerja). `bina-kata/js/affixed.js` (3,953 words): Malay words as they're written,
  affixed forms among them (pengalaman, kebersihan, memerlukan), from **malaytextr**'s
  `malayrootwords` ([zahiernasrudin/malaytextr](https://github.com/zahiernasrudin/malaytextr),
  MIT licence, © 2021 Zahier Nasrudin; the notice is in the file). About 11,800 words in all.
  Building affixed forms by rule (se-, ke-, di-, ber-, ter-, meN-, peN-, -an, -kan, -i) made more
  non-words than words (SEKIAI, KAYUI, UTARAAN, BERANA, MENGAKAK), so the game accepts, offers
  and hints only listed words. Nothing over 12 letters; no clitic forms (-ku, -mu, -nya, -lah,
  -kah, -tah). **The lists are a draft: have them reviewed before launch.**
- New boards plant up to three everyday words (5–7 letters) and fill the rest to a Malay letter
  mix; of 15 tries the first with 80–130 words is kept (`BOARD_WORDS`, or the closest), so every
  round has about the same to find and starting new rounds until a rich board comes up gains
  little (unbounded, boards ran from about 55 to 160 words, 10th to 90th percentile). The result
  shows the words found and the 12 longest ones missed. Synthesised sounds with a **Bunyi** switch.
- Rules, board generation, the solver and the score are in `bina-kata/js/rules.js`, the
  dictionary in `dictionary.js` (both unit-tested). Based on `bina_kata_improved.html`.

## Sudoku

- Fill every row, column and 3 × 3 box with 1 to 9. Tap a cell, then a number; **Pensel** for
  notes, **Auto** (every empty cell's notes filled with its candidates; one undo takes them back),
  **Padam**, **Buat asal** (wrong numbers, notes and erases; never a right number, a mistake or a
  hint; the last 100 steps are kept with a saved Cabaran Harian, so they survive a reload),
  **Petunjuk** (three a game: the selected cell, else the open cell with the fewest candidates).
  A note that clashes with a right number in its row, column or box shows red. Arrows, 1–9,
  0 / Backspace, N, A, U or Ctrl+Z, H and P on a keyboard.
- Every number is checked as it goes in: a right one is locked and clears that digit from the
  notes in its row, column and box; a wrong one shows red and is a mistake. Three mistakes end
  the game (the answers then show faintly). The selected cell's row, column and box are tinted,
  and so is every cell with its number; the pad shows how many of each digit are left. A row,
  column or box done flashes gold; a solved puzzle sweeps gold across the board.
- **Puzzles are made in code** (`sudoku/js/generator.js`), so the same seed makes the same
  puzzle on every phone: a seeded solution, then cells taken away in symmetric pairs while the
  answer stays unique. A human-style solver rates them: singles (tier 1), or also pointing /
  claiming and naked / hidden pairs (tier 2); every puzzle is solved by logic, no guessing.
  Mudah 36–40 cells given, Sederhana 30–34 (singles only for both), Susah 26–29, Pakar 24–27
  (always needs a tier-2 step). Attempts are counted, never timed (at most 200; Pakar needs about
  17 on average, 148 at worst over 2,000 seeds; about 14 ms, 110 ms at worst on a laptop), and
  the game screen shows before the puzzle is made. **Changing the generator (or
  `GENERATOR_VERSION`) changes which puzzle falls on which day**; the tests pin three days.
- **Cabaran Harian**: one puzzle a day for everyone, its level by weekday (Ahad Pakar, Isnin
  Mudah, Selasa Sederhana, Rabu Susah, Khamis Sederhana, Jumaat Mudah, Sabtu Susah), numbered
  from 28 November 2026. Saved after every move (`sudoku.daily`), so leaving or closing the app
  resumes it later that day; the clock keeps running (as in Duga Kata), and so does the time on
  the home card. A save that doesn't match
  the day's puzzle is dropped. Sent with the daily mark, so the database keeps one a day.
  **Main Bebas**: any level; its clock counts only time played (paused when the page is hidden,
  AppsWarga goes to the background, or a dialog is open), and leaving it part-way asks first and
  drops it. Jeda hides the numbers.
- Points: the level's base (Mudah 200, Sederhana 400, Susah 900, Pakar 1,500) plus a time bonus
  of `base × par / (par + seconds)`, which shrinks but never runs out: the whole base again at
  once, half at par (7, 12, 20, 30 minutes, about a typical solve), a quarter at three times par.
  Then × 1 / 0.8 / 0.6 for 0 / 1 / 2 mistakes, × 0.85 for each hint, × 1.1 for an **Anugerah
  Dekan** (no mistake, no hint), and × 0.5 in Main Bebas or, in Cabaran Harian, + 5% for each
  day in a row won before today (up to + 25% from five days). At most 4,125 (an instant perfect
  Pakar on a full streak). A lost game is 0 and still counts as a play. The bases grow faster
  than the pars, so a harder level earns more a minute (at par: Mudah about 43, Sederhana 50,
  Susah about 68, Pakar 75),
  and a slow solve still ranks by its time. The result shows which of the bonuses applied.
- The board's 160 a second follows from taps: each open cell needs two (the cell, then the
  number), so even at 0.25 s a tap the fastest Pakar solve (54 open cells) takes about 27 s:
  4,095 points, about 152 a second, perfect on a full streak. Reaching 160 needs every answer
  already known and a tap every 0.237 s (hints never raise the rate); a real 2-minute Pakar solve
  is about 33 a second at most, so the limit only ever turns away someone with the solution in
  hand.
- The **Markah** between the mistakes and the clock shows the points if the puzzle were finished
  now: it falls with time and drops with each mistake or hint.
- Sound, all synthesised through a soft room reverb (`sudoku/js/sound.js`, no files):
  **Bunyi** (a wood-block tap to pick; a marimba note for a number, its own pitch for each digit,
  1 low to 9 high; a kalimba tick for a note; a soft bonk for a mistake; a marimba run when a row,
  column or box is done; a small fanfare with a bell and a gong for a solve) and **Muzik**, each
  its own switch. **Lagu** picks one of three original loops, and plays a few seconds of it when
  picked: **Lo-fi** (electric piano chords, a soft swung beat), **Gamelan** (a five-note slendro
  scale: saron, bonang, kenong and gong) and **Ceria** (bright marimba over a light groove). The
  music plays only while a puzzle is on: it stops on Jeda, off screen, on leaving and at the end.
- Rules in `sudoku/js/rules.js`, the generator in `generator.js` (both unit-tested). If no
  attempt fits a level, the generator still returns a fair puzzle (unique, solvable by logic), and
  the game goes back home with a message if a puzzle can't be made at all. `?debug` exposes
  `window.__sd` (it fills cells through the same input as a tap) on `localhost` only, so the live
  site never hands out a solver.

## Karom

- Carrom on a real board's proportions (a 74 cm playing surface; pockets a little generous for a
  phone): you play **White** from the bottom, the AI (or a friend on the same phone, each shooting
  from their own side) **Black** from the top; White breaks. Slide the striker along your
  baseline (drag the striker sideways, hold it a moment and drag, or drag anywhere on the
  line), then press it, pull back and let go: a press on the striker becomes a slide when the
  finger first moves mostly along the baseline, and an aim any other way. The guide shows where the
  striker first touches and which way that man goes (a red ring: the striker would drop into a
  pocket), and a power gauge floats beside the finger. The pull is read on the screen and laid on
  the board as the camera faces it, stretched back for the tilt only down to about 37°, so a low
  view doesn't make the aim jumpy. On **Mudah** the guide also shows the striker's way on off one
  cushion (as the physics sends it: the cushion keeps 72% of the speed across it, so it comes off
  flatter). **3D** / **Atas** (V) in the bar turns the view between tilted and straight down. In
  3D, dragging off the striker turns and tilts the board (down to about 4° above it), and a pinch
  or the wheel zooms; the button then shows ↺ (or press 0) to put the view back.
- The whole game by keyboard: ← → slide the striker, A D turn the aim, W S (or ↑ ↓) set the
  power, Space or Enter shoots, Esc lets the aim go; Shift for small steps.
- **Format**: **1 Papan** (one board) or **25 Mata**, as in a real match: the winner of each board
  scores 1 point for each of the other side's men left, and 3 for the Queen if they covered her
  (while under 22); first to 25, or after 8 boards whoever is ahead; the breaks take turns. A
  score card shows between boards.
- The game is saved at every turn (with the shot as it goes), so a reload or the phone closing
  the page loses nothing: the home screen offers **Sambung** or **Permainan Baharu** (which gives
  the old one up). A shot under way when the page went plays out again, the same, so a reload
  can't undo it. Leaving with ‹ gives the game up, as before.
- **Getaran** (where the phone can vibrate for a web page, Android, or in AppsWarga with its own
  haptics): a short buzz for your shot, each piece you pocket, a foul, the Queen, and the end.
- Rules (`karom/js/rules.js`, unit-tested): a man of your own in keeps the turn; the other
  colour's men count for them. The striker in is a foul: your men from that shot, and one more,
  go back to the centre, and the turn passes. The **Queen** may go in once a man of your own is
  in, then must be **covered** by one of your own on that shot or the next, or she goes back. A
  colour's last man can't go in before the Queen is covered (it comes back). The first to sink
  all 9 wins.
- Physics: flat discs on a powdered board, at a fixed 240 steps a second (sliding friction and a
  little drag, bounces off each other and the frame), so a shot plays out the same on any screen
  and the AI's tries match the real shot. Each new rack nudges every piece by up to 0.009 (about
  0.3 mm, `RACK_NUDGE`) at random, so no two boards play out alike: without it every board
  started the same, and a shot set with the keyboard's fixed steps could be repeated exactly.
- AI (Mudah, Sederhana, Susah): it lists every pot it can see (from 25 places on its baseline,
  each of its men, and the Queen when open, into each pocket, by the ghost-ball rule, with the
  power worked out from the friction), then Mudah takes one of its 3 best-looking; Sederhana and
  Susah play their best 6 or 18 out in the physics at two powers and keep the one that ends best;
  each then misses by a little, less at each level. Susah also sees pots off a cushion (aimed at
  the ghost's image behind it, 1 / 0.72 as far back as the ghost is in front), marks down a shot
  that ends its turn by how easy a pot it leaves the other side, and with nothing to pot plays
  out a few drives at its nearer men and keeps the safest. It plans in about 15 ms a turn on a
  laptop. In tests Susah beats Mudah 11 times in 12.
- Only rounds against the AI are recorded: 100 a White man in at the end, 150 for covering the
  Queen, and 200 / 500 / 900 for a win by level (1,950 at most). Leaving part-way with men in
  records the round as a loss. In a match to 25 each board is recorded as its own round, the
  same way, so the limits stay as they are.
- 3D with Three.js (`shared/vendor/`): pale plywood with the baselines, foul arrows and centre
  design drawn on, a one-piece teak frame with rounded corners. A piece goes in only once it can't
  rest on the rim (`dropRadius`: its centre past the line between the two points where its edge
  crosses the rim, 0.66 from a pocket's middle for a man, 0.55 for the striker), so one can stop
  hanging over the edge; going in, it carries on the way it was moving, leans down on the hole's
  side and drops to the bottom, rather than being pulled to the pocket's middle. White men are
  near-white with a darker band round the rim and dark grooves, so they stand out on the pale
  plywood from straight above too, where the lamp is overhead and no shadow outlines them.
  The picture is only redrawn when something changes (the ring round your striker pulses at 30
  frames a second, not 60), and not at all while the page is hidden. On a weaker phone (4 GB of
  memory or 4 cores or fewer, where the browser says) the shadow map is 1024 instead of 2048 and
  the picture at most 1.5× the screen's pixels. Synthesised sounds (`karom/js/sound.js`).

## Teka Negara

- One country lights up yellow on a 3D globe; name it within **25 seconds**. The camera flies
  to it and starts close (sized to the country, so even Singapore fills the view), then widens
  its view as the clock runs, so a quick answer is a harder one. The player can't turn or zoom
  the globe (only the Zoom Keluar hint pulls it back). The clock runs from the moment the
  country shows, the flight included, and an answer counts only after 1 s.
- The game takes the whole window: the globe fills it, with the bar and the answer panel over it
  and the view centred on the part between them. A HUD under the bar shows the camera's height
  (`Altitud: 6,828 km`), the clock (`Masa: 11.7s`) and its bar, green, then amber under 55%,
  red under 25%. The level and the run (`Biasa · 🔥 3 ×1.3`) show under the title.
- **Biasa** and **Sukar**: type the name, in Malay or English or another common name (Burma,
  UAE, Turkiye…) in full, or pick it from the suggestions (flag, Malay name, English name); a
  slip ('Filipine') or an unfinished name ('Jep') isn't taken. 3 tries. A wrong guess lights
  that country orange (within 1,500 km) or red, draws an arc from it and adds it to the **Log
  Telemetri Tekaan** above the answer bar, with how far and which way
  (`4,376 km · ↗ Timur Laut`). **Mudah**: one of four, from the same continent, one try.
  **Survival**: typed, until a country is missed; the well-known countries (as Biasa) until 15
  are named, then all. The log, the answer bar, the suggestions, the HUD and the Petunjuk
  button follow the GeoTeka sample's look; on a short screen the log shrinks to its latest
  guesses.
- On a touch screen the game has its own keyboard (`shared/keyboard.js`, dark keys in a glass
  box under the answer bar), always there while typing, since the phone's own is slow to come
  up and shifts the screen when it does. Three rows: the letters, with Jarak and Padam at the
  ends of the last (a hyphen in a name types as a space). The answer box then opens nothing;
  a hardware keyboard still types. Letters start each word in capitals; the log keeps to its
  latest guesses so the globe keeps its room.
- Each answer shows in a glass box at the bottom, in place of the answer bar, so the globe above
  still shows the country (centred in the space left, borders drawn): Jawapan tepat / Masa
  tamat / Tekaan salah / Dilangkau, the flag, the Malay and English names, the continent, the
  capital, the country's points and the time taken; after the last country, the game's total.
- **Cabaran Harian**: 10 countries for everyone that day (seeded by the date), at Biasa, one try
  a day (`p_daily`), saved after every country so closing the app mid-game still counts it.
  Main Bebas leaves out today's daily countries (so it can't be used to learn the answers) and
  the last 30 countries it asked (`teka-negara.recent`), so games don't repeat.
- Points for a country named: 400, plus up to 600 for the time left; × 1 / 0.6 / 0.3 for the
  first, second or third try; × the hints used on it; × the level (Mudah 0.35, Biasa 1,
  Sukar 1.5); × 1.1 for each country named in a row before it, up to × 1.5. **Pas**, a miss
  or the clock running out scores nothing and ends the run.
- **Petunjuk**: one button under the timer; its menu lists four hints, each once a country,
  with what it costs:
  - **Zoom Keluar**, −10 off the score at once, named or not: the camera pulls back 0.55 globe
    radii for the rest of the country.
  - **Huruf Pertama**, × 0.6: the first letter of the Malay name. It only narrows it down.
  - **Bendera**, × 0.5: the flag, as a picture from flag-icons on jsDelivr (emoji flags show as
    two letters on Windows), the emoji if it can't load. Not in Mudah, whose four choices show
    their flags, so it would give the answer.
  - **Ibu Negara**, × 0.5: the continent and the capital (a capital with the country's name in
    it, such as Singapura or Bandar Kuwait, is not shown).

  Bendera and Ibu Negara cost the most since each names the country outright for someone who
  knows them. The three multiply (all of them: × 0.15), so they only ever lower a country's
  points and leave the score limits as they were. With Zoom Keluar the score may dip below 0
  during a game; a game counts at least 0. At most 2,250 a country, a 10-country game
  20,250 (Sukar), 13,500 (Biasa, the daily) or 4,725 (Mudah); Survival over all 168 countries
  asked 250,500.
- Fair across levels (the boards add up every game, so it's points a minute that count;
  simulated for casual, good and expert players): **Pas** only after **12 s**, since skipping
  every country not known at once paid up to twice what trying did (Sukar, casual: 6,295 a
  minute against 3,067; with the wait, 3,100); Mudah × 0.35, not 0.5, since at 0.5 it paid a
  casual player more than Biasa (4,318 against 3,192; now 3,022); Survival starts with Biasa's
  countries, not only the best known, since restarting it was a casual player's best farm (4,634;
  now 3,301). For a strong player Sukar pays most, as it should.
- Score limits: 300,000 (above Survival's ceiling); a country takes at least 1 s plus the tap to
  go on, so under ~2,200 a second even for an instant answer every time; 2,500.
- **Imej Bumi sebenar** (home screen, off at first): the land drawn over NASA's Blue Marble photo
  instead of flat colours, the country asked tinted over it. The photo (1.5 MB) loads from
  jsDelivr only when picked; if it can't, the flat map stays. The photo and the map are kept in
  Cache Storage (`teka-negara-1`) after the first load; the Versi button's reload clears it.
- **Sempadan negara** (home screen, below Imej Bumi sebenar, off at first): borders shown all
  game, else only with the answer. Only a look: it changes no points.
- Flags (emoji, from each country's ISO code) beside the names in Mudah's choices, the
  suggestions, wrong guesses, the answer and the result list. Phones and Macs show the flag;
  Windows shows the two letters. Kosovo has none.
- Countries (`teka-negara/js/countries.js`): every sovereign country on the map, with its Malay
  name, capital, continent and a tier: 1 well known, 2 fairly well known (Mudah, Biasa, the
  daily), 3 harder (Sukar, later Survival), 0 too small to see on the globe (never asked, but may
  be typed as a guess). Somaliland and Northern Cyprus light up as part of Somalia and Cyprus.
- Map: Natural Earth 1:50m through world-atlas 2.0.2 (`teka-negara/data/`, see its NOTICE),
  decoded in `js/geo.js` (rings made continuous across 180°, Antarctica closed over the pole),
  drawn onto the globe's texture with a sharper patch round the country asked
  (`js/globe.js`, Three.js from `shared/vendor/`). The map (740 KB) and Three.js load in the
  background just after the home screen shows, not with it.
- Rules in `teka-negara/js/rules.js`, unit-tested with the countries, the map decoding and the
  globe's mapping (`teka-negara/tests/`). Synthesised sounds (`js/sound.js`).

## Huffaz Cilik

- Revision of Juz 'Amma (Juz 30: An-Naba' to An-Nas, 37 surahs, 564 ayat) in a mengaji class: a
  low-poly 3D **Ustaz Anas** or **Ustazah Aisyah** (picked on the home screen) sits behind a low
  table with a rehal and speaks in comic speech bubbles (typed out; a tap shows the whole line).
  Three.js (`shared/vendor/`) loads lazily after the home screen shows (`js/muallim.js`); it
  renders only while something moves, at most ~30 fps and a pixel ratio of 1.5. Without WebGL a
  flat SVG portrait of the same teacher stands in (`js/art.js`). The ustazah wears a dark blue
  tudung labuh that rests on her shoulders and falls to her chest (longer in front, higher at the
  sides where her arms come out), over a slate-blue baju kurung: calm colours for the class.
- **Sound**: besides the effects, the teacher murmurs while their words are typed out (a soft
  syllable on each vowel, at most one every 75 ms, pitched for the ustaz or the ustazah), and
  **Suasana** plays the class's surroundings very softly: a breeze (low noise, rising and falling)
  and a bird outside now and then. Never music. Both are synthesised (`js/sound.js`), follow the
  **Bunyi** switch, and each has its own switch under it: **Suara Guru** (on to begin with) and
  **Suasana** (off to begin with: a sound in the background is for the player, or the class's
  teacher, to turn on, not for an update to). They start on the first touch (browsers
  require one) and keep away while the qari recites; Suasana also stops on the oral test's screen
  (the microphone would hear it) and while the page is out of sight, and the murmur never plays
  while the microphone listens.
- **Ujian Bertulis**: 10 questions on one surah (its card), the surahs due for review, or the
  whole Juz (the map's ➜). Three levels: **Mudah** (choices, a second try at half marks, ×1.5
  time), **Sederhana**, **Mahir** (typed Arabic). Question kinds (`js/bank.js`, seeded):
  - Sambung Ayat (M, S): the next ayah, from 4; **Dengar & Sambung** (S, Mh, online only): the
    same after hearing the ayah from the qari.
  - Teka Surah (all; not in a one-surah round): which surah an ayah is from; typed in Rumi above
    Mudah, any common spelling ('an nas', 'annas', 'al-nas'), but another surah's name is wrong.
  - Isi Tempat Kosong (all): the missing word, from 4 (M), from letter tiles (S) or typed (Mh).
  - Susun Ayat (S, Mh): an ayah's words (up to 8) in order, right to left.
  - Suai Padan (M, S): 4 pairs, surah ↔ its opening (M) or ayah ↔ its meaning (S).
  - Urutan Surah and Bilangan Ayat (M), Maksud Ayat (M, S: needs the translation), Tulis Ayat
    (Mh: a short ayah, up to 6 words, typed whole).
- Each question's card starts with the surah it is on and the ayah shown, in Rumi and Arabic
  (`Surah Al-Fil · Ayat 3 … سورة الفيل`). Not on Teka Surah, whose surah is the answer (`Surah ?`,
  the ayah's number hidden too until answered), nor on questions over several surahs (Urutan
  Surah, Suai Padan by names).
- **Langkau**: shows the answer at once, and the question costs 2 of its 10 marks (a wrong answer
  is 0), and 2, 4 or 6 points by the level. The round's points and the marks never go below 0,
  so the board limits are unchanged. The result counts the skips, and the review list marks them.
- The game has its own Arabic keyboard (28 letters and the hamza forms), always, since few
  phones have one; Rumi and digits use it only on a touch screen. It is Arked Warga's keyboard
  (`shared/keyboard.js`, the look in base.css), laid out as Duga Kata's: the last row starts with
  a wide **SEMAK** in the game's colour and ends with Padam; Rumi letters show in capitals; the
  Arabic one has a space for Tulis Ayat; numbers get a 3-by-3 pad. Rumi has the hyphen and the
  apostrophe of surah names, and writes a name with its own capitals (`autoCap` in `rules.js`:
  after the start, a hyphen or a space, and an apostrophe that opens a part), so typing
  `al-lail` shows **Al-Lail** and `an-nazi'at` **An-Nazi'at**; AppsWarga's web view brings no
  phone keyboard for them.
- The options answer as the finger lifts without having moved (the kit's `initTouchButtons`, no
  `data-press` on them): a finger that lands on an option to scroll a long question never answers
  it, nor does one that lands to stop the list while it still glides from a flick (within
  `SCROLL_SETTLE_MS`, 150 ms, of the list's last scroll, as the browser's own taps do; buttons
  outside the list, such as Seterusnya, still answer at once). On short screens (720px tall or less: an iPhone X in Safari shows about 635px) the class
  becomes smaller and the card and options closer, so the options show without scrolling. Typed Arabic is compared
  without harakat, alif forms, ta marbuta and alif maqsura folded; a word one letter off (4+
  letters) is 'close'.
- **Time**: each question has a relaxed limit, shown as a ring: choice 20 s, order and match
  40 s, typed 45 s, Tulis Ayat 60 s + 5 s a word, Dengar +10 s; Mudah ×1.5. The clock starts
  once the teacher has finished speaking (the answers are open before that) and stops while a
  dialog is open or the page is hidden.
  Leaving the game (another app or tab) while a question is open costs that question its time
  bonus, since the answer could have been looked up meanwhile.
- **Jeda** (⏸, top left, also the phone's Back and Esc): the clock stops and the question hides
  under a heavy blur. **Sambung** goes on; **Keluar, sambung kemudian** keeps the round on the
  phone (`huffaz-cilik.paused`, today's Cabaran Harian apart in `huffaz-cilik.pausedDaily`) and
  the home screen offers it back (a card, or Cabaran Harian's **Sambung**), even after the app is
  closed; **Tamatkan** ends it as leaving used to (recorded if it has points). The round is also
  kept after every answer and whenever the page goes out of sight, and coming back mid-round
  opens Jeda (AppsWarga putting the game away opens it at once, as it may not hide the page). It
  goes on from the question it was on, with the time that question had left (at least
  `RESUME_MIN_S`, 5 s) and Mudah's spent first try; that question has no time bonus (it was seen
  before the pause). Paused time isn't counted in the round's seconds. One written round waits at
  a time: starting another asks first (**Mula ujian baharu?**), then ends it. Cabaran Harian's
  Jeda has no **Keluar, sambung kemudian** (it is the same for everyone and on the board: no
  leaving to look an answer up), though one cut off by a closed app still waits; it goes on only
  on its own day, and one still paused after it is recorded as it stood the next time the game
  opens (the board takes yesterday's). A kept round whose points don't add up to its answers'
  (edited on the phone) isn't taken back. The pure parts (`playedMs`, `snapshot`, `validSaved`,
  `roundFrom`) are in `js/pause.js`, tested in `tests/pause.test.mjs`.
  At 5 s left the ring turns gold and the teacher says to hurry; at 0 the question scores 0, the
  answer is shown, and the round goes on (no lives, no game over).
- **Marks** (for the player): 10 a question with part marks (orders and pairs by the share
  right, Tulis Ayat by words right, a 'close' word 5, a skip −2). Questions on meaning (tafsir:
  Maksud Ayat, and Suai Padan of ayat with their meanings) are worth 15 (`MEANING_WEIGHT` 1.5,
  a skip −3), since they ask for the ayah to be understood, which is hard without some Arabic;
  their card says so. A question left unanswered (the round ended early) counts 0 of its marks,
  so 6 right of 10 is 60%, not 100%; it isn't listed among the ones to revise. All of it as a
  percentage and a tahfiz grade:
  **Mumtaz** 90+ (★★★), **Jayyid Jiddan** 80+ (★★), **Jayyid** 65+ (★), **Maqbul** 50+,
  **Ulang Lagi** below.
- **Points** (Papan Markah, written tests only): 20 (twice the marks) × part right × level
  (Mudah 1, Sederhana 2, Mahir 3) × (1 + up to 0.3 for the time left, fully right answers only,
  none on Mudah) × the streak (×1.5 from 3 right in a row, ×2 from 6) × the round (`roundX`):
  ×1.25 for the whole Juz (Juz 'Amma, Cabaran Harian) and Ulang Kaji; the same surah(s) count
  in full twice a day, then ×0.5 (kept on the phone by surah set; the whole Juz is never
  halved). A question on meaning earns ×1.5 (asked on Mudah and Sederhana only, so at most
  Sederhana's ×2 × 1.5 = Mahir's ×3: the limits below hold). A skip is −4, −8 or −12 (×1.5 on
  meaning). The answers open as soon as the question shows, while the
  teacher is still asking; an answer before the clock starts keeps its whole time bonus. The
  result shows the round's multiplier in words ("Mata bonus 25% dari seluruh Juz 'Amma", "Mata
  50% sahaja: kali ke-3 hari ini…") and how many surahs are hafal.
- Score limits: a question earns at most 20 × 3 × 1.3 × 2 × 1.25 = 195. A round's streak builds
  from the first answer (×1, ×1, ×1.5 three times, ×2 five times), so at most 1,609: **1,650**.
  195 in the fastest believable second a question (`FASTEST_S`: read, tap, Seterusnya; the game
  holds nothing back) is 195 a second: **200** (`MAX_POINTS`, `MAX_PER_SEC` in `js/rules.js`,
  tested against `BOARD_LIMITS`).
- **Cabaran Harian**: 10 questions from the whole Juz, the same for everyone that day (seeded by
  the date), one try, saved after every answer; closed mid-way, it waits paused (Jeda) to go on
  the same day. Its level goes by the day (`dailyLevel`): Mudah
  on Saturday and Sunday, Sederhana Monday to Thursday, Mahir on Friday. No Dengar & Sambung in it, so it
  doesn't depend on the audio loading.
- **Ujian Lisan** (not on the board): recite a surah (long ones in parts of about 10 ayat) from
  memory, or **Sambung Ayat** (the qari reads one ayah, the player goes on for three). The
  browser's speech recognition (`ar-SA`, Web Speech API, `js/recite.js`) hears it; each word
  turns green as it is matched (`js/arabic.js`: the Tanzil Simple-Clean text, letters folded,
  a few letters' slack, a look-ahead of 3 words for split or joined words). **Bantu** shows the
  next word (half a mark); after 6 s without progress the teacher shows how it begins. Words
  never heard are red. It checks words and their order, not tajwid, and says so. Without speech
  recognition, or without the microphone, **Semak Sendiri**: recite, then open the text and tap
  the words missed. A one-time notice says the voice goes to the browser's recognition service.
  Chromium's recognition needs Google's speech service, which only Chrome may use (Edge has its
  own): Vivaldi, Brave and Opera have the API but fail ('network' while online, or ending at once
  without a word, three times). The game then says so, goes on in Semak Sendiri and remembers it
  (`speechOff` in the settings), so the setup screen says Semak Sendiri from then on, with a link
  to try the voice check again. A blocked microphone gets a hint for the Mac's privacy settings.
  The voice check is labelled beta: general Arabic recognition mishears recitation now and then,
  so after it the player can open the marks in Semak Sendiri (**Mungkin betul? Semak sendiri**)
  and put them right.
- **Ujian Lisan inside AppsWarga**: Android's web view has no speech recognition and iOS's refuses
  it, so inside AppsWarga (bridge version 6 or later) the game listens through the phone's own
  recognition instead: the bridge's `dictation.start` (`language: 'ar'`, `pauseFor: 6`, as a
  pause between ayat is often longer than 3 s), its `appswargaDictation` events (each session's
  whole text so far, settled with `done`) and `appswargaDictationEnd` (after a pause a new
  session starts, as in the browser). It needs AppsWarga's **Speech to text** switch on for the
  Arked Warga mini-app (the games open inside the hub's shortcut). An older AppsWarga gets Semak
  Sendiri, with a note to update; no Arabic on the phone is remembered on its own
  (`bridgeSpeechOff`), apart from the browser's `speechOff`. The toasts point to the phone's
  settings for AppsWarga, not the Mac's.
- **Progress** (`huffaz-cilik.progress`): each surah's best written and oral marks; **Hafal**
  (a crown on the map) at 80%+ in both. **Ulang Kaji** on the home screen suggests up to 3
  surahs due, on a Leitner schedule (1, 2, 4, 7, 14 days; Mumtaz moves a surah up, below
  Jayyid back to the start), and says how many are due in all. **Istiqamah**: days practised in
  a row. The home screen's map card has a square for each surah, from bare (not started) through
  greens (its written stars) to gold (Hafal), outlined red when due; a tap opens the surah.
- **Peta Juz 'Amma**: the 37 surahs on a winding path from An-Nas (bottom) up to An-Naba', each
  with its stars, a mic when the oral test is passed and a crown when hafal; all open. Only the
  list scrolls, so the bar (‹ back, ➜ the whole Juz) stays at the top while it opens at An-Nas.
- **Data** (`js/juz30.js`, `js/terjemahan.js`): never typed by hand. `node tools/huffaz-data.mjs`
  downloads the Uthmani and Simple-Clean texts and the Basmeih translation from Tanzil (or reads
  them with `--from DIR`), takes surahs 78–114, drops the basmalah Tanzil puts at the start of each
  first ayah (the page shows it above the surah) and writes the files with Tanzil's notice and the sources' SHA-256.
  `tests/data.test.mjs` checks 564 ayat, each surah's count, and the same number of words in
  both texts, ayah by ayah. Malay surah names and their meanings are in `js/names.js`.
- Text: Tanzil.net (CC BY 3.0, unchanged), shown in Amiri Quran, which comes with the game
  (`fonts/`, its Arabic letters only, SIL Open Font License in `fonts/OFL.txt`), so the ayat look
  right offline and where Google Fonts is blocked. Audio: Mishary Rashid Alafasy, ayah by ayah
  from everyayah.com, played on a tap; the buttons hide when offline. The next question's ayah is
  fetched while the current one is open. A browser refusing to play before a tap (autoplay) is
  not a failure: the Dengar button pulses instead; three files that fail to load turn the qari
  off for the session. Translation: Abdullah Muhammad Basmeih, as published by Tanzil
  (tanzil.net/trans allows it for non-commercial use only, any other use needing the translator's
  or publisher's permission; Arked Warga is non-commercial and open source, so it may be used);
  if it is missing the Maksud questions are left out.
- Adab: the text is never animated (no bursting, dropping or breaking); celebrations stay off the
  ayah card; the basmalah heads every surah; sounds stop while the qari recites.
- Rules in `huffaz-cilik/js/rules.js`, questions in `js/bank.js`, matching in `js/arabic.js`, the
  teacher's lines in `js/lines.js`, all unit-tested (`huffaz-cilik/tests/`). Synthesised sounds
  (`js/sound.js`). `js/main.js` drives the screens and the written round, `js/oral.js` the oral
  test; `js/store.js` is what the phone keeps, `js/ui.js` the small DOM helpers. The stylesheet is
  split in the same way (`css/huffaz.css`, `round.css`, `oral.css`, `result.css`, `motion.css`,
  loaded in that order). `?debug` exposes `window.__hc` for browser tests, on localhost only (as
  in Sudoku), and a round played with it is never sent to the board.
## Hikayat Warga

(Its folder, game id and save keep the first name, `simulasi-hidup`.)


- A life sim, played at your own pace: one life, a year at a time. **Tahun Depan** (the
  calendar page at the bottom) ages the character a year: family, money, school and health move
  on, a line goes in the diary, and sometimes an event asks for a choice (165 of them, in
  `js/events.js`, each for an age range and sometimes a situation: a car, a job, university).
  Most years (55%) one is drawn at random, a short age window weighing more than a long one
  (1/√years), so a school event is not drowned by those that run for decades. A few school
  milestones (`sure`: UASA, unit beruniform, aliran Tingkatan 4, stres SPM, berkhatan) come once
  in every life they fit, in a year of their window, besides the year's random event; questions
  in the same year wait their turn (`s.queue`), so the SPM year has events after the offer too.
- Echoes (`ECHOES` in `js/events.js`): some choices are remembered (`h.remember(key, chance)`,
  `s.memories`), and an echo, a `sure` event with `echoes: key`, brings them back years later
  within its `gap` and `span`: the stranger helped on a dark road is the new director, the
  bully sits across the interview table, the wallet kept belongs to the new neighbour, the
  friend lent RM2,000 calls (to repay double, or to borrow more), the mule account brings the
  police, the note passed in Form 4 meets you at the reunion, the blood bank's thank-you SMS.
  A memory stays with its life; the heir starts with none.
- Tension (`main.js`): a result worth waiting for (an interview, the JPJ test, a proposal,
  IVF, adoption, a check-up, 4D, the SPM slip, a UPU appeal) comes after a short pause, a card
  and a drum roll (`suspense`; shorter with reduced motion). Under 20% health the screen beats
  red and a heartbeat follows each year. Near misses are told: an interview lost within
  `NEAR_MISS` of a yes is the reserve list, a UPU place lost as narrowly too (and its appeal
  has half as much again), and 4D sometimes comes up as one's own number turned round.
- Every event offers three or four choices, and each choice moves at least one of the stats
  (happiness, health, smarts, looks) as well as whatever else it touches (money, karma, a
  habit, the bond with a partner).
- The first years (1 to 4) have their own events: first steps, a coin on the floor, the first
  taste of sambal, and (to 12) a scratch from a neighbour's cat or a stray dog's bite; for a
  Melayu child the akikah and cukur jambul, nenek's buaian kain and Raya in the kampung; and the
  government's help for small children: free immunisation at the Klinik Kesihatan (Program
  Imunisasi Kebangsaan), Sumbangan Tunai Rahmah for a B40 home, KKM's food basket for an
  underweight child (PPKZM), and an SSPN education savings account, paid out at 18 (`SSPN_SAVED`:
  RM4,000, RM12,000 or RM30,000 by class).
- Growing up (5 to 17) brings its own events. Conflict: fighting a sibling for the TV remote,
  a quarrel with a best friend, bullying (tell a teacher, fight back or put up with it), parents
  arguing over money, a forgotten homework, the prefects at the gate, and parents set on a
  career the teen doesn't want. Peer pressure (pengaruh rakan sebaya): a vape behind the toilets,
  night-time motorbike racing, branded shoes, copying in an exam, a viral challenge, joining a
  gang, and the good kind, a study group. Rejection: a failed MRSM/boarding-school application
  at 12, not picked for the school team, a crush who says no. A Melayu child also has a first
  full month of fasting and (a boy) the khatan.
- The teen years (13 to 19) also bring today's issues: an offer of RM300 to "borrow" a bank
  account (akaun keldai, most likely ending in a police investigation), a game top-up on mum's
  card, coursework written by AI, a deepfake of a classmate, being piled on online, a stranger
  online asking for photos, SPM stress and the school counsellor, friends skipping SPM for gig
  money, haze closing schools (PdPR), scrolling until dawn, a ten-step skincare trend, sweet
  drinks, resold (maybe fake) concert tickets, a holiday job, selling on a live stream, a new
  phone on buy-now-pay-later (refused under 18), online gambling ads, an e-sports tournament,
  and (18 to 21) the first vote under Undi18.
- Preschool (2 to 4): the parents choose TASKA KEMAS, PASTI, Little Caliph or Brainy Bunch (a
  Melayu home), or TASKA KEMAS, Q-dees or Smart Reader Kids (the rest); the child carries on
  there into tadika at 5 (TASKA KEMAS leads to TABIKA KEMAS).
- Time together reads right for the player's age: a baby is carried and played with, a child
  under 6 plays; only from 6 do they take someone out (or walk the dog).
- Sounds (js/sound.js) are synthesised, with no files to download. Each new year turns a
  page. What it brings is heard by the diary's tone (`cueFor`, unit-tested):
  - a rising chime and bell for a good thing (`baik`: SPM, a degree, a job, a wedding, a child)
  - coins for money
  - a falling minor line for sad news
  - a soft bell for other news
  - a harp question when life asks something
  A life begins with a music box and ends with three slow tolls; a child taking over rises
  hopefully. The Bunyi switch on the home page (as in the other games) turns them off (`hidup.sound`).
- The icon is on a warm parchment tile, not the usual purple. A family tree grows out of
  an open book (the hikayat, a life's story), drawn in 3D with stacked page edges, a
  leather cover and one page lifting. The tree's gnarled trunk sends roots across the pages
  over a bed of moss, under a lush dome of leaves lit from the top left. The leaves are one
  shape reused (`<use>`), grouped by shade. The hub's
  `icons/simulasi-hidup.svg` is the same file. A grave on the memorial and for the family who
  have died has a skull and crossbones, not a religious mark.
- The look is its own: the character on a **Kad Warga** (an identity card: picture, name, age,
  state, status, money), four stats (Kebahagiaan, Kesihatan, Kepintaran, Rupa), five tabs
  (Hidup, the diary on lined paper; Kerjaya; Aset; Keluarga; Aktiviti), and the year's question,
  the SPM offer letter and the memorial at death as documents over the game. People are drawn
  in `js/art.js` at five stages of life (baby, child, teen, adult, elder).
- Each new life is born in a random year from 2000 to this year (an heir carries on from the
  year the parent died).
- School by age: tadika at 5, Darjah 1 at 7, Tingkatan 1 at 13 (boarding school with smarts
  78+), SPM at 17: nine subjects (the four core ones, Pendidikan Islam or Moral, and the stream
  chosen in Form 4: Sains Tulen, Perakaunan or Sastera; without a choice, science from smarts
  65), each graded A+ to G from smarts, the day's form and the paper's luck, shown
  on the offer letter as a slip and summed up as "4A 3B 2C". University needs 3 credits (C or
  better). With them: a public course the average mark reaches (a UiTM campus for Melayu and
  Bumiputera Sabah/Sarawak only; another public university for everyone else), but UPU takes
  the application only with a chance that grows with the A's and B's (5% with none, 11% more
  for each, up to 95%; `publicChance`), and an appeal (rayuan UPU) wins half that chance back,
  the letter coming back either way; PTPTN (RM5,000 debt and RM1,500 a year) or a scholarship
  (7A or more). A private university (real ones: Taylor's, Sunway, UTAR, MMU, …) is open to
  all with 3 credits and takes a mark 15 points lower (RM9,000 PTPTN a year, or paid by a T20
  family). A degree, public or private (`DEGREE`, `degreeBasics`), needs Bahasa Melayu among the
  3 credits and a pass (E or better) in Sejarah. A diploma (`diploma` in COURSES; `DIPLOMA`, `diplomaBasics`) needs 3 credits with
  Bahasa Melayu and Matematik among them, and a pass (E or better) in Sejarah; through UPU it is
  for the top scorers only (5 A's and B's or more, `diplomaTop`), a private one takes the basics.
  A Bumiputera who meets the basics with lower grades (2 A's and B's at most: 3C, 4D and the
  like) has a 60% chance of UiTM's Pra-Diploma as well: a foundation year, then a three-year
  diploma (fail it with weak smarts and it ends there). The offer letter says what is missing. Everyone can go straight to work. Jobs from
  18, some needing a degree, each with an interview against smarts; salaries rise 2.5% a year
  (`RAISE`; gig and part-time pay never rises), KWSP takes 24% and is paid out at 60, PTPTN is
  repaid from the salary after the studies. A student working part-time keeps the allowance.
  Studying (Belajar) adds less the more one knows (a tenth of what is left to 100, half to all of
  it), and a strong Sains Tulen student who qualifies is offered medicine 70% of the time
  (`OWN_STREAM`). Cars lose 8% a year, houses gain 3%, ASB pays
  5%.
- Money: a baby has none; at 18 the parents give a start by class (B40 RM200, M40 RM2,500, T20
  RM15,000). Until then the family pays for activities and a child's money never drops below
  RM0. A child's paid activities come out of a yearly family budget by class (`KIDS_BUDGET`:
  B40 RM2,500, M40 RM6,000, T20 RM15,000). Living costs (`LIVING`, `livingCost`, rising with
  prices): RM12,000 a year in a full-time job, or half the take-home pay if more (a bigger pay
  brings a bigger life); without one (a student or part-time too), living at home is free until
  25 with a parent alive, else RM5,000 (RM8,000 retired); plus RM4,800 for each child under 18.
  A first life is often born to older brothers and sisters (0 to 3, named for the father, seeded
  from the names so the life's own rolls stay the same).
- Pets: 40% of new lives start with a cat or dog at home, and the stray kitten and puppy events
  can add one; they are rare (`weight` 0.1: in the running one year in ten) and only come to a
  home without a pet, about once a life. A dog never comes to a Melayu home: a cat for Melayu, a cat or a dog for the rest
  (`petKinds`). Pets age, may be played with once a year, die of old age from about 11, and
  pass to the heir.
- Illness (`DISEASES`), after Malaysia's leading causes of death and commonest long-term
  conditions, weighed by gender: heart disease (more in men), high blood pressure, diabetes,
  high cholesterol, chronic kidney disease, COPD (mostly men), TB (curable), and the cancers that
  kill most: lung and colorectal (more in men), breast and cervix (women only), prostate (men
  only), and nasopharynx (more among Chinese and Bumiputera Sabah/Sarawak). From 18 a small
  chance a year (rising with age, higher in poor health) brings one; each takes health every
  year and may kill (`risk`). The Aktiviti tab's Rekod kesihatan treats each once a year, at a
  government hospital (RM50, RM500 for a cancer), a private one (RM800 to RM60,000) or a
  consultant experienced in the illness (Doktor pakar, 2.5 × the private price, `TREATMENT.pakar`):
  lower risk, half the toll, and for TB and the cancers a chance of a cure, best with the
  consultant. TB and the cancers come in stages
  (`stages`, `STAGE`): they start hidden with a warning sign in the diary ("Tanda awal": a cough
  over two weeks and night sweats, a painless lump, a changed bowel habit, a nosebleed and a
  blocked ear, …), shown in Rekod kesihatan as "Tanda-tanda luar biasa" until a doctor names it
  (the clinic, RM50; a consultant, RM600; the clinic activity; the check-up at 40), once a year
  each. A clinic doctor may take an early sign for nothing serious (finds it 60% of the time in
  the first stage, then 80%, 95%, `STAGE.found`); the consultant never misses it. Untreated, it
  moves on a stage most years (55%; 15% treated at a government hospital, 8% private, 4% by a
  consultant) and the sign gets worse; the first
  stage never kills, so the sign always comes at least a year before (about four at the median),
  and the risk of death grows and the chance of a cure falls with each stage. Never seen by a
  doctor, the cause reads "lewat dikesan". Seeing a doctor and being treated cuts deaths from
  TB and cancer about in half. Untreated illness takes
  about five years off the median life; treated, about the same life as without. Death in old
  age without a serious illness is one of the leading causes for a man or a woman (pneumonia,
  ischaemic heart disease, stroke, or simply old age), for the family too.
- Misfortune (each a `weight` 0.25 event, about four in a life): a motorcycle in a downpour
  (only for a rider who owns one: shelter under the flyover, ride on, or wait it out at the mamak), a road bully, a snatch
  thief (ragut), a knife at the ATM, a knife fight at the pasar malam, a house fire at night (an
  owned house loses 40% of its value), a break-in during balik kampung, a stolen car (wait for
  the police, or claim 70% from insurance), food poisoning after a kenduri, and an old person's
  fall in the bathroom (hospital or the tukang urut). The safe choice costs money or pride and
  is still not quite safe (`unlucky`: 0.2% to 2%, as a hospital, the police or the clinic can
  still come too late); the reckless one can cost the life far more often (`h.fatal`: the event
  is written, then the death). Dengue kept at home can kill too. About 3% to 6% of lives end in
  a misfortune.
- Weather and the road are a gamble (`HAZARDS`, also `weight` 0.25): the careful choice lowers
  the odds but never to zero, and the dice roll either way. A storm with the car under a big
  tree (run out and move it, risking a falling branch on yourself; or wait inside, and the tree
  may wreck the car, 12%, or dent it to 60% of its value, 25%), strong wind on the walk home,
  a flash flood on the road (the engine may die, RM2,000 to RM6,000, or the car be swept
  away), dozing at the wheel on the way to the kampung, a pothole on a dark road (riders only),
  lightning on the football field, a cracked slope behind an owned house (move out, or wait and
  maybe be buried), and kepala air at a waterfall. With the misfortunes, about five of these
  come in a life, and 7% to 10% of lives end in one.
- Crises (`CRISIS` in `js/events.js`) give each stage of life at least three, from Malaysian
  life old and new. About four come in a life.
  - **First years:** HFMD shutting the taska, a fit with a fever at midnight, measles where
    children went unvaccinated.
  - **Childhood:** a monsoon flood and the PPS, a stranger at the school gate, the family's
    factory closing.
  - **Teens:** bullying in the asrama, weeks of feeling empty (Talian Kasih 15999), a vape pod
    laced with synthetic drugs.
  - **Young adults:** a job abroad that is a scam compound, a degree with no job, city rents,
    unpaid overtime.
  - **Adults:** a layoff to AI and relocation (pay of two or three months, PERKESO's SIP; never a
    civil servant, a gig worker or the owner), the cost of living (tariffs, the wider SST,
    buy-now-pay-later), a relative's voice cloned by AI.
  - **Middle years:** chest pain on the stairs (the emergency unit finds heart disease half the
    time; waiting can kill), the KWSP Akaun Fleksibel (only with RM20,000 or more saved; the
    withdrawal comes out of KWSP), land left undivided once both parents are gone, invitations
    to friends' weddings, working from home, the school reunion.
  - **Early years (5 to 6):** sports day at the tadika, the first milk tooth out.
  - **Old age:** a stroke and its golden hour, a festival without the children (Raya, Chinese
    New Year, Deepavali or Gawai, by the life's people), a partner who needs care, an exercise
    class for the elderly, a first smartphone (and a scam link), umrah or a dream trip, a
    retiree asked to teach.

  A step of a future that is turned down or missed ("not yet") comes again at most
  `FATE_TRIES` (3) times, then the chance has passed; the last 25 events are kept (`s.seen`) so
  none comes back soon after. Words about work, a salary or a campus only reach a life that has
  them.

  The `loseJob` helper ends a job from an event.
- Sudden death (`SUDDEN_DEATHS`, `suddenDeath`): from birth, a small chance a year (0.2% for a
  baby, 0.15% to 4, 0.12% to 12, 0.3% from 13 to 29, 0.2% to 59, 0.3% after; doubled with health
  under 40) that a life ends suddenly, the player's or anyone's in the family, a child's too
  (about 1 life in 20 now ends before 18). Young lives end in their own ways: SIDS, pneumonia,
  sepsis after a high fever, choking, a fall from a flat's window, a swimming pool, a car on the
  way to school, a bicycle, a lombong, merempit at night. Older ones: a motorcycle crash on the way home, the
  balik kampung rush on the highway, a pothole, a runaway lorry, an express bus at night; a
  waterfall's kepala air, the monsoon sea, a flash flood; a heart attack on the futsal court, a
  stroke, dengue, leptospirosis after a flood, heatstroke; a tree felled by a storm, lightning,
  a landslide; a building site, a house fire from a short circuit, a sinkhole, a gas pipe blast,
  a cobra, and a crocodile (Sabah and Sarawak only). Each cause fits an age range; road
  accidents weigh the most. The memorial gives the cause. Adults in the family (parents,
  partner, grown children) can be taken the same way, as "Berita mengejut" in the diary. About
  one life in eight ends this way.
- The dead are named by their ethnicity (`honorific`): Allahyarham or Allahyarhamah, with
  Al-Fatihah, for a Melayu; Mendiang, with "Semoga bersemadi dengan aman", for everyone else
  (a person is named by their own ethnicity, kept with them). The memorial heads the name with it.
- Names come from 30 to 40 given names per group and gender (`ETHNICITIES`). A child's given
  name (`pickGiven`) is never one already in the family: not the father's, not the grandfather's
  (from bin/a/l), not a parent's, brother's, sister's or cousin's, so no "Nik Faris bin Nik
  Faris". A Malay father titled Wan or Nik (`HEREDITARY_TITLES`) passes the title to his sons
  and daughters, and an untitled father's children never get one.
- The memorial's "Dikenang sebagai" is one short phrase from how the life was lived, not a
  fixed line (`legacyWord`):
  - **A future reached** (takdir) says it all: "Wira sukan yang membawa pulang pingat".
  - **Else who they were and the strongest mark of their lifestyle** (`LEGACY_TRAITS`):
    "Pesara Guru, kuat bersukan hingga ke tua". Who: a job title, a pension, a course still
    being studied, a graduate, or a child who died young. The marks: what they did year after
    year in Aktiviti (counted in `s.tally`: gym and futsal, hiking, worship, charity, books,
    cooking, travel, the mamak, sweet drinks, games, shopping, gambling, racing, vape), their
    habits (a smoker, sugar, saving, debt, bankruptcy, Ah Long), a police record or prison,
    wealth, many children, divorces, a faithful marriage, pets, a long life, or the Dean's list.
  - **Else who they were and what others felt** (karma), for a grown-up: "Pesara Guru yang
    dihormati".
- Love, from 18: look for a partner (Keluarga tab) or let mak find one (dijodohkan). A partner
  is always of the player's own ethnicity (`meetPartner`). From 19 to 29 a proposal may come.
  A partner proposes (`dilamar`): a man asks a woman, and a woman asks a man rather than wait.
  Or, while single, someone comes to ask (`dipinang`): for a Melayu woman, the man's family
  with sirih junjung. The answer can be yes (a wedding, RM4,000), an engagement, time to
  think, or no; for a single life, getting to know them or asking the family. Dating brings
  anniversaries, meeting the family, jealousy, temptation from the past and a long-distance love;
  after a year together, "Bila nak langsung?" offers a big kenduri (RM25,000; merisik, bertunang
  and hantaran for a Melayu), a modest one (RM8,000), a simple one (RM2,000), or waiting. A
  marriage is solemnised (ijab kabul) when either is Melayu, else registered at the JPN.
  Marriage brings quarrels over money, the in-laws staying a month and a forgotten anniversary;
  with the bond under 55, a crisis: a counsellor, silence, or a divorce. A partner whose bond
  falls under 20 may leave on their own (35% a year). A divorce costs RM3,000 in the Mahkamah
  Syariah (a Muslim marriage) or the civil court; the one who left becomes the ex, who may come
  back for a second chance.
- Partners make a fuss too: whose kampung for raya, a day of unanswered messages ("Okey." "Tak
  apa."), eyes on the phone at dinner, the dishes, a late night at the mamak with friends, a
  branded bag a friend got, a forgotten birthday, a "like" on someone's photo, and (with the bond
  under 75) a sulk with no reason given. Soothing (time, a treat, sharing the chores) raises the
  bond; brushing it off lowers it, and a low bond can end in a break-up.
- Children (Rancang anak, once a year when married): about one couple in seven (`INFERTILE`)
  can never conceive on their own, found out only by trying; the rest conceive with a chance
  that falls with the mother's age (70% under 30, 60%, 45%, 25% to 45, none after). Trying is
  free; a birth is paid when the baby comes (`BIRTH`: a government hospital RM500, or a private
  one RM6,000 with three times its price in hand), even in debt, after IVF too. After three
  years without a child the doctor explains, and two more ways open: IVF (RM20,000, 40% under 35,
  less with age, in place of trying that year) and adoption through the Jabatan Kebajikan
  Masyarakat (RM2,000, sometimes a waiting list; a child up to 3, named "bin/binti Abdullah" in a
  Melayu home).
- Hidden habits (`HABITS`, `s.habits`, 0 to 100): sugar, lungs, debt, fitness and saving. Events
  move them (the canteen's canned drinks, teh tarik kaw, a vape or a cigarette at the mamak, BNPL,
  a uniformed unit, the gym, ASB), and each fades a little a year (a smoker's lungs only get
  worse). Nothing shows at once; the bill comes years later (`yearHabits`): a check-up at 40 that
  says what it finds, diabetes from 40 with sugar at 40+ (a foot lost to it from 65 at 75+), COPD
  or heart disease from 50 with lungs at 35+ and a harder old age past 75, a CTOS/CCRIS blacklist
  at debt 50+ (no loans, less happy each year, cleared under 25), a slower decline from 50 and
  a longer old age with fitness 50+, and a "pesara T20" at 55 with saving 50+ and RM500,000. The
  illnesses already in the game weigh more with the matching habit. The Aktiviti tab's **Pemantau
  gaya hidup** shows each as a bar in words (Terkawal, Berhati-hati, Bahaya; Baik, Sederhana,
  Lemah), with smoking, the licence, CTOS and the wasiat. Lives reach 100 with a centenary.
- The licence and loans: the JPJ test from 17 (RM1,800, paid by the family under 18; once a year,
  passed with a chance from smarts) is needed for any vehicle. A car or a house can be bought for
  cash or on a loan (`buyOnLoan`): 10% down, with a job and no blacklist; the loan is the rest with
  the bank's profit (×1.35) or, for a house and a civil servant, LPPSA's (×1.15), paid in equal
  yearly instalments over 9 years (a car) or 30 (a house). Selling it pays the bank first; the
  net worth counts what is still owed. Buying beyond the salary (a car over a year's pay, a house
  over seven) pushes the debt habit.
- Life stages (`STAGES` in `js/events.js`): UASA at the end of Darjah 6, pocket money and the
  canteen, a uniformed unit, the Form 4 stream, SPM night classes, the JPJ test, a first
  cigarette (and a stop-smoking programme later), teh tarik kaw, Minggu Destini Siswa at UiTM,
  industrial training and the final year project, the first car and the first house, taska fees,
  a child's SPM tuition, ageing parents (the sandwich years), umrah or haji (Melayu) or a family
  holiday, community work after retiring, a kebun, grandchildren, stories for them, the wasiat,
  and frailty in the late 80s. Retiring brings a farewell ceremony; a UiTM graduate's
  convocation is at Dewan Agung Tuanku Canselor.
- Prices rise (`PRICE_RISE`, `priced`): the activities, a birth, cars and houses (`priceOf`) and IVF
  (`ivfCost`) go up 10% every 5 years from
  18 (from the age an heir is taken up, as the pay starts afresh too; an old save from where it
  is), to RM10. The diary says so that year, and the Aktiviti tab shows how far ("harga naik 21%").
  A salary keeps up through its yearly raise (2.5%), and living costs rise with prices.
- Activities (`ACTIVITIES` in `js/aktiviti.js`, once a year each, paid by the family under 18) are
  grouped on the Aktiviti tab by what they are (`ACTIVITY_GROUPS`: Sukan dan riadah, Makan dan
  minum, Diri dan penampilan, Hiburan dan percutian, Wang dan gaya hidup, Ilmu dan masyarakat), so
  the good and the bad sit side by side. A row shows only a plain hint, the price for the year and
  how often (`freq`: "Setiap minggu", "2× setahun"): nothing says
  what an activity does or risks, and the notice after it says only "<name>: selesai" (or what
  happened: an injury, a win, a fine). The player learns from the diary, the stats and the
  Pemantau gaya hidup. Behind them (`kind`, not shown), healthy: the clinic, sleeping early
  without the phone, the library, the gym, futsal (10% a sprained knee), hiking Broga or Gunung
  Datuk (6% a fall, and a rare heart attack from 50), cooking at home (less sugar, RM600 saved),
  the mosque's kuliah (Melayu) or a house of worship, charity, volunteering at a flood or a food
  bank, a skills course (30% a 3% raise), a traditional massage, and holidays; temptations, fun
  now and a price later: the mamak until 3 a.m., a boba or iced coffee every day (sugar +15), an
  all-you-can-eat buffet (8% food poisoning), gaming until dawn, shopping on impulse (debt), viral
  slimming pills and whitening cream (25% poisoned by mercury or sibutramine), vaping (15% becomes
  a smoker; a quit programme, open only to a smoker, works 35% of years), online gambling (35% a win, else a loss and sometimes chasing it; 6% a police fine of
  RM5,000; a loss on average), 4D at a licensed outlet (from 21, not for a Melayu), and illegal
  racing (a motorcycle needed, to 40: 2% death, 12% a crash, 10% Ops Samseng Jalanan).
- Takdir (`js/takdir.js`): what a life does builds tendencies (`TRACKS`, `s.path`, 0 to 100),
  shown from 15 on the Kerjaya tab's Hala tuju with a level word (Berputik, Berkembang,
  Menonjol): Jiwa usahawan, Bakat memimpin, Bakat mentadbir, Bakat seni, Pengaruh media sosial,
  Licik, Bakat sukan, Jiwa pendakwah, Jiwa penyembuh, Darah samseng, Bakat menulis, Air tangan,
  Minda pencipta, Refleks gamer. Event choices (the pidato, selling kerepek, a viral challenge,
  keeping a wallet's cash, joining a gang), activities (`path` on an activity: music, sport,
  writing, cooking, gaming; and new ones: berniaga, persatuan, kandungan media sosial, kelas
  agama, menulis, a "pelaburan" scam, lepak dengan geng), studying, clubs and years in a post
  all feed them. A strong tendency opens the three steps of a future (`DESTINIES`), each a
  milestone event (`TAKDIR_EVENTS`, asked half the years one fits, on top of the year's other
  events) with a turn-down choice; a no, or a try that fails, puts the step off a few years.
  The 14 futures: Usahawan Berjaya, Pemimpin Negara (ADUN, Menteri), Pegawai Besar Kerajaan
  (Gred 48, Pengarah, Ketua Setiausaha), Popstar, Pempengaruh (followers, `s.followers`), Atlet
  Negara, Pendakwah Terkenal (Melayu), Doktor Pakar (needs the new Ijazah Perubatan, offered only
  to the Sains Tulen stream), Sasterawan Negara, Chef Selebriti, Saintis Terbilang, Juara
  E-sukan, and two dark ones, Scammer and Ketua Samseng. A step can bring its own post (`JOBS`
  with `destiny`, never on the vacancy list); a dark post is not a career (no KWSP, never the
  best post). Each future has its risks (`TAKDIR_KESAN`): a business that folds, a gossip
  scandal, cancel culture, a career-ending injury, a doctor's burnout, food poisoning, a failed
  grant, the SPRM for a crooked official, and for the dark paths an arrest (12% a year, 5% more
  each year in it) or a gang fight. Prison (`s.jail`) takes the post, half the cash and the
  name; inside, only prison events come and nothing else can be done; the release lowers the
  dark tendencies. The memorial shows the Takdir reached (and the years in prison), a top
  future gives Dato' or Tan Sri, and it leads Dikenang sebagai. An heir starts with a head
  start on the parent's strongest (not dark) tendency; a parent who went to prison costs the
  heir 10 karma. In simulated lives, a life played without a plan almost never reaches a
  future; one that keeps at one thing reaches its first step most of the time.
- Debt (hutang keliling pinggang; terms in `DEBT` in `js/data.js`, rules in `js/kesan.js`, offers
  in `js/events.js`). Each year in the red costs happiness, and the overdraft grows by 10% in
  interest and charges while feeding the debt habit (towards CTOS). A car or house instalment is
  paid only from money there is; one that isn't is in arrears (`s.arrears`), and after two years
  the bank takes back the car, after three it auctions the house (lelong), at 60% and 70% of their
  value, the sale paying the loan first. AKPK (an event when deep in the red or on CTOS) turns the
  overdraft into a five-year plan with no new loans meanwhile, then clears the record. Ah Long (an
  event when broke) gives RM5,000 or RM20,000 for twice that within the year; unpaid, the debt
  grows by 80% a year with red paint on the door, posters and threats (10% a beating), until it is
  paid (Aset tab) or the police break the syndicate (25% a year). Over RM100,000 of unsecured debt
  (the overdraft and Ah Long), a creditor files for bankruptcy (50% a year): the Official Assignee
  sells the cars and houses and takes the ASB, and for three years there are no loans, no property
  and no travel abroad (the activity is closed), with 10% of the pay to the Insolvency Department,
  then the discharge. Three years in a row in the red cost health and happiness each year and may
  bring high blood pressure, and the diary points once to Talian Kasih 15999. In simulated lives,
  a working life almost never comes to it (6% go into the red, 0.1% bankrupt); a life that never
  works loses about five years.
- Yes or no (`PELUANG` in `js/peluang.js`, `chanceOf` in `life.js`): UPU, a private university, a
  job interview, looking for love and a proposal each answer by chance, built from the life's own
  record and never shown. A base (UPU: the A's and B's; a job: smarts against what the post wants;
  love: looks; a proposal: the bond), capped first so a reason against always counts, then each
  criterion that fits multiplies it, and the one
  that lowers it most is the reason given for a no, in the diary, the toast or the offer letter.
  UPU counts the co-curriculum (`edu.koko`, a year of school clubs each: none costs, three or more
  help) and a hard fight for the most wanted courses; a private university mostly says yes, less
  often to a bare pass. An employer weighs experience, the Dean's list, UiTM alumni at UiTM, looks
  at a counter (`front`), spirit, health, age (from 45, much more from 55, near the retirement
  age of 60; not for gig work, `gig`, or one's own business), bankruptcy (a civil servant's vetting,
  a company director), CTOS at a finance firm (`finance`), a police record (`s.record`: caught
  gambling or racing), and for one's own business the money to start it (`capital`). The civil
  service takes no one past `GOV_ENTRY_MAX` (57: two years before retiring at 60), not even a civil
  servant moving post, and a teacher (`cikgu`) only up to `entryMax` 40 (`jobBlock`). Love turns
  away the broke, the bankrupt, someone chased by Ah Long, the jobless, the unhappy and the ill,
  the older, a bad name, a smoker and two divorces, and favours a big salary and a fit body. A
  proposal (Pinang dan kahwin for a man, Ajak kahwin for a woman; once a year) needs the partner and the family: too soon, no job,
  debt, bankruptcy, Ah Long, a divorce or a bad name all count against, and a civil servant's
  steady job for; a no costs bond and happiness, not the RM8,000. In the red, a partner quarrels
  over money and the bond wears down (`gaduh-duit` in `kesan.js`). A new criterion is one more
  factor in `PELUANG`.
- Most things can be done once a year (`s.done`): study, a club, working hard, each job
  application, each activity, time with each person, looking for a partner, planning a child.
- Death from poor health or old age (from 70: 1.5% a year, growing 9% a year, about 8% at 90
  and 20% at 100, `OLD_AGE`, before habits; at the latest 110). The body declines from 50, and
  only gently more from 65. A child's sudden death is rarer (`SUDDEN_CHANCE`). The
  estate (net worth less 10%, or 2% with a wasiat and hibah made from 55) is shared by the children, and the player may carry on as one of
  them (`continueAs`), the next generation: siblings, both parents (the other parent is the
  husband or wife now, or else the last one, late or divorced) and the share come along. A married heir also brings their spouse and their children.
- Grown children live lives of their own (`childLife`, `KIN`). From 24 to 40 a child may marry
  (13% a year), always within the family's own ethnicity. Until 42 a married child may have
  children (24% a year) up to a number settled at the wedding (`cucuWant`): none 40%, one 45%,
  two 15%, never more. The diary notes each menantu and cucu, and the Keluarga tab
  shows a child's spouse and how many children they have. The events about in-laws and
  grandchildren wait for these: raya at the mentua's (`raya-sunyi`) needs a married child, and
  names them; a grandchild at the weekend (`jaga-cucu`) and the diary's "Cucu datang melawat"
  need a grandchild; stories of the old days (`kisah-zaman-muda`) need two grandchildren aged 5
  or more.
- The life is saved on the phone after every change (`hidup.save` in localStorage). It writes
  `arked.game.simulasi-hidup.lastPlayedAt` for the hub's Sambung bermain card. No Cabaran
  Harian.
- A life is a round. When it ends, its points (`lifeScore`, `SCORE` in `life.js`) are shown on
  the memorial, part by part, and sent once to the Papan Markah with the player's profile:
  Umur (12 a year, to 1,200 at 100), Pendidikan (20 an SPM A, 300 a degree, 100 a Dean's award, to
  900), Kerjaya (the best post's monthly pay / 6, to 2,000), Harta (RM4,000 of the estate a
  point, to 3,000), Keluarga (200 married, 150 a child up to six), Nama baik (karma over 50, 20 a point, to 1,000;
  karma drifts back towards 50 a little each year, so a good name needs keeping) and
  Kebahagiaan (happiness over 40, to 500) and Takdir (100 a step of the highest future reached, to 300);
  bankruptcy (−500), a police record (−300), an Ah Long debt (−300) and each step of a dark
  future (−200) cost points, never below 0. Each generation that carries the family on multiplies its
  own life's points: × 1.25 for Generasi 2, × 1.5 for 3, up to × 3 from 9 (`SCORE_MAX`,
  30,000, the hub's limit). The memorial also shows the family's total over its generations (`legacy`, carried
  by `continueAs`). In a simulation of 300 played families, a first life scores about 4,400
  (2,800 to 5,800); a family that reaches Generasi 6 about 44,000 in all.
- The round's seconds are the time spent playing that life (taps on the game screen; a gap over
  a minute, or a hidden page, is left out). No profile yet: the memorial offers to set one and
  sends then; a failed send has Cuba semula. A round not yet sent waits on the phone
  (`hidup.unsent`, up to 20, oldest first, one every 11 s) until the hub has it. Each round has
  its own id (`p_round_id`), so one sent twice is recorded once, and the family's id
  (`p_chain_id`, `lineId`), so the hub checks its points against the whole family's play time:
  an heir who dies at the first tap still counts. A hub without that check refuses such a round;
  it then goes once more capped at its seconds × 1,000, and the memorial says so. A save from
  before scores: an ended life scores nothing; a living one counts two seconds a year already
  played.
- The people and events are made up; universities are real, other places generic (no brands).
- Rules in `simulasi-hidup/js/life.js` (pure, with the randomness passed in), unit-tested with a
  seeded generator, including 60 whole lives (`simulasi-hidup/tests/`).
- Plug-ins: the engine (`life.js`) only runs lists, so new content is a new object in one of
  them, with no change to the engine:
  - an event: `js/events.js` (`EVENTS`; ages, `when`, `weight`, three or four choices that
    each move a stat; the `title`, the `text` and a choice's `label` may be `(s) => words` when they depend on the life (a price, or who is in
    it: an event never speaks of children, a partner or siblings the life does not have); `parents` (`ibu`, `bapa`, `both`,
    `any`) when its words have the mother or father in them, so it comes only while they are
    alive: a legacy life can start without its late mother);
  - an activity: `js/aktiviti.js` (`ACTIVITIES`; its tab group from `ACTIVITY_GROUPS`, its
    hidden `kind` from `ACTIVITY_KINDS`; hints plain, with no benefit or risk; `cost` for the year
    and `freq`, how often in it);
  - a kesan-akibat rule (something that comes due in a year: ages, `when`, `chance`, `once`,
    `do`) or a change to the old-age chance (`PANJANG_UMUR`): `js/kesan.js`;
  - a habit (shown on the Pemantau gaya hidup at once, as its level only: a bar and a
    word (Baik/Sederhana/Lemah, or Terkawal/Berhati-hati/Bahaya), by `warn`; `start`, `drift`, `warn`): `HABITS` in
    `js/data.js`;
  - an illness (`habitRisk` for the habits that bring it; `stages` and `signs` for one that
    creeps up): `DISEASES` in `js/data.js`.
  - a future (takdir): `js/takdir.js`, a track in `TRACKS` if it needs a new tendency, an
    entry in `DESTINIES`, three `step()` events in `TAKDIR_EVENTS`, its risks in
    `TAKDIR_KESAN`, and its posts in `JOBS` (`destiny`);
  - a criterion for a yes or a no (a university, an interview, love, a proposal): a factor in
    `PELUANG` in `js/peluang.js` (`when`, `times`, and `why` when it lowers the chance).
  - a diary line for a quiet year: `AMBIENT` in `js/data.js` (ages, `when`; `once` for a
    milestone such as the first word, written once and in its years). A line is not written
    again within `AMBIENT_MEMORY` quiet years.

  Every change goes through one set of helpers (`h`, `helpers` in `life.js`): `h.stat`,
  `h.habit`, `h.money`, `h.bill`, `h.karma`, `h.log`, `h.chance`, `h.int`, `h.pick`,
  `h.diagnose`, `h.checkUp`, `h.fatal` (the life ends after the event, activity or year), and
  more; a new kind of change is added there once. The "plug-ins" tests check every entry of
  every list (unique ids, its fields, that it runs, and that each `h.<name>` it calls exists),
  so a new one is tested without a new test.

## Guru Vokal

- Fly a bird through gaps with your voice alone: sing or hum higher and it climbs, lower and it
  drops, quiet and it sinks slowly. The bird is a murai (magpie-robin) in a gold bow tie; it opens its
  beak while you sing. Three hearts a run; a gate hit costs one; reach **TAMAT** to clear.
- **The voice** (`guru-vokal/js/pitch.js`, unit-tested on made-up voices): YIN on 2,048-sample
  frames (halved above 30 kHz, about 1–2 ms a frame), 70 Hz–1 kHz; a tracker that gates out the
  room (a noise floor that follows the quiet), needs a clear periodic sound, ignores a one-off
  octave slip, takes a median of three, smooths lightly, and holds the note through a 0.14 s
  breath. The microphone (`js/mic.js`) is asked for when a run starts, with echo cancellation,
  noise suppression and auto gain off (they flatten a held note), and closed on pause, on the
  result, on leaving and when the app goes to the background.
- **Julat suara**: optional. Without it the bird follows **Suara biasa**, D3–E4 (147–330 Hz),
  so the courses ask for E3 to D#4 (tested), comfortable for most voices. A calibration records
  the player's lowest and highest comfortable notes (2 s each, the median of what's heard), or
  picks a preset (Suara biasa, Suara rendah A2–B3, Suara tinggi G3–A4); at least 7 semitones.
  **Set semula ke Suara biasa** (in the calibration, once a range is saved) forgets it again.
  The low note flies the bird at 0.1 of the height, the high note at 0.9.
- **Voice only.** Without a microphone the game can't be played: the home screen says so where
  the browser offers none, and the intro card explains a refused, missing or silent microphone
  (with the request given up after 8 s) so the player can allow it and press Mula again. A
  microphone lost mid-run (a call, another app) pauses the run. On a keyboard, Enter starts a
  run and P or Esc pauses it.
- **Inside AppsWarga**: the page's own microphone (`getUserMedia`) works from bridge 6 (AppsWarga
  1.8.13) when the admin's **Microphone** switch is on for the Arked Warga hub (the games open
  inside its shortcut). AppsWarga asks the phone first, then grants the web view; it stops the
  page's microphone when it leaves the front (the game pauses on `appswargaDeactivated` first).
  The messages say which: update AppsWarga (before 6), the switch is off (from `getAppInfo`'s
  `capabilities`, also shown on the home screen), or allow AppsWarga in the phone's settings.
  The prompt gets 20 s inside AppsWarga, 8 s elsewhere (`js/mic.js`, tested in
  `tests/mic.test.mjs`). The steps and the phone checks are in `guru-vokal/to-do.md`.
- **Levels** (`js/levels.js`): 15, three a stage, each a fixed course (seeded by its id): the gaps
  follow a tune on the scale's rungs (do to do', shown on the voice meter at the left): up the
  scale, thirds, arpeggios, held corridors, waves, fifths, octaves, random, or a mix; later
  levels have narrower gaps (0.40 → 0.27 of the height), more speed (0.24 → 0.43 heights a
  second), bigger leaps and gates that bob. A level opens once the one before is cleared.
- **Stages** (`js/render.js`, Canvas 2D, parallax layers painted once per size): Pintu Gerbang
  (UiTM's main gate, Menara SAAS, an Arked Warga airship; flag poles), Perpustakaan (PTAR, an
  Arked Warga billboard; book stacks), Dewan Agung (a dusk concert at Dewan Agung Tuanku
  Canselor with spotlights, the crowd and an Arked Warga LED screen; speaker stacks), Arked
  Warga (a neon night: the giant sign, arcade cabinets, a neon grid; arcade cabinets), and
  Konvokesyen (night, fireworks, UiTM in gold, Tahniah Graduan; degree scrolls).
- **Stars**: ★ to clear, ★★ with 70% of the notes, ★★★ with 90% and no gate hit.
- **Cabaran Harian**: a course made from the day (a mix, about level 9's difficulty, on a stage
  that changes daily), one try, sent with the daily mark; one cut off by closing the app counts.
- Points (`js/rules.js`): 5 a gate, 10 a note, and at the finish 3 a second of the course
  plus 50 a heart kept, all × the level's worth (`levelX`: ×1 at level 1 up to ×1.5 at level
  15; Cabaran Harian as level 10). A gate inside a corridor (the held-note lanes of Tahan Nada,
  Kombo) pays nothing more and has no note before it: the corridor's first gate does. So harder
  levels pay more a minute (tested): a good singer earns about 670 a minute at level 1, 950 at
  6, 1,210 at 10 and 1,650 at 15, and replaying an easy or short level isn't the way up the
  board (Tahan Nada paid 1,300 a minute before, as much as level 15). At most 1,524 (level 15),
  so 1,600 is the cap. A run's points can't come faster than its course allows: at most about
  27 a second, at any moment, so the board allows 30. Leaving a run with points (or the daily try) asks first and records it.
- Tests (`guru-vokal/tests/`): every level and three days' daily courses are cleared by a
  made-up singer who is 0.2 s late and a little off key, mostly without a hit; a sloppier singer
  clears the first stage but rarely three-stars the last; silence or one held note fails every
  course; nothing but a voice moves the bird; and the point limits hold, at every moment of a run.
- Sounds are synthesised (`js/sound.js`) and mostly unpitched (a whoosh, a thud, clicks), so the
  microphone doesn't mistake them for the player; the short sparkle for a note pauses listening
  for 0.18 s. Earphones help. `?debug` exposes `window.__gv` and never records a round;
  `?debug=auto` lets a made-up singer play.
