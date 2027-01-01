# Workshop

Tools for testing the game without the editor. They need Node and Chrome, and Spritez in `C:\spritez`. None of this is part of the exported game.
Open a terminal in this folder. Pictures go to the folder in the variable `SHOTS`, or to `archipelago` in the temp folder.

**The rules, without pictures (up to a minute and a half)**

| Command | Question |
| --- | --- |
| `node rules.mjs` | Does the sea turn by itself, with its signs? Can everything be built, taken back and saved? "0 broken" is good |
| `node battle.mjs 40 fair gentle fierce` | The computer plays all three sides, 40 times: who wins, how long does it take, and who marches against whom? |
| `node beginner.mjs gentle fair 12` | How do five kinds of players do against these two: one who knows the game, a slow, a peaceful, a sleepy one, and one who goes to war early? `WHO=player,raider` asks only for some of them. Without names: all three pairs, which takes minutes |
| `node lastcall.mjs` | Is the red sign honest, on test maps and in whole matches? "Without a red sign" has to be 0, and so have "clicked after 6 s" and "gone by themselves" |
| `node reach.mjs 60` | Can the little islands and the other Halls be reached, at every size of tide? |
| `node stuck.mjs` | Do squads ever stand still although their way is dry? |
| `node guard.mjs` | Squads that guard a little island: does anybody lure a fortified squad away, how long does it hold, and does the sea take soldiers who stand on land? `WRONG` marks what must not happen. `SCRIPTS=folder` tries another copy of the rules |
| `node replay.mjs 48213 fierce,gentle,fair` | Plays a match again that somebody has watched in the game (the number and the names stand on the pause page), and writes down what happened. `TIDE=6` shows only that tide |
| `node shore.mjs` | Two squads on two islands with deep water between them: does anybody wade into the sea for nothing, or stand there and get shot? `SCRIPTS=folder` tries another copy of the rules, to compare |
| `node show-land.mjs 5` | Prints a map as text |
| `node together.mjs 8 1` | With friends every computer plays the whole match by itself. Is it really the same everywhere, to the last digit, whatever the players do, and also after a lost connection? "0 WRONG" is good. Run it after every change to the rules |
| `node gifts.mjs 120 fierce` | Is one character better than the others? Each should win about a third. Takes minutes. `TRY='{"cay":{"knows":"boots"}}'` tries out another gift |

**The real game in Chrome (up to a minute)**

| Command | What it does |
| --- | --- |
| `node controls.mjs` | Tries every button, click and key, in eight parts at the same time: land, high, low, alone (what people do by themselves), pages, foes, guard (fortified squads), watch (only looking on). `node controls.mjs foes` runs only one. `WRONG` marks what fails |
| `node first.mjs 1280 720` | Plays the first two tides like a new player, with pictures, and checks that nothing is covered or cut off |
| `node hints.mjs gentle,fair` | Shows which hints appear, and when |
| `node whole.mjs gentle,fair 21 fair` | Plays a whole match on the screen: against these two, on map 21, and a "fair" computer plays you. Takes pictures of what is new. `NEWS=1` prints every message |
| `node watch.mjs 3:0.5 6:-5` | Pictures of a match, here in the middle of low tide 3 and five seconds into high tide 6. `SEED=3`, `WHO=gentle,fair,fierce` and `SCREEN=1` (with everything on the screen) change what you see |
| `node look.mjs`, `gallery.mjs` | Pictures of the sea, and of all models |
| `node sounds.mjs` | Which sounds and music play at what moment |
| `node smooth.mjs 7 20`, `perf.mjs` | Does it run smoothly? Run these alone, or they measure the other programs too |
| `node test-export.mjs` | Packs the game into one file and opens it like a friend would |

**Playing with friends (up to two minutes)**

These start the real host program on a free port that only this computer can reach, so they do not get in the way of a lobby that is open.

| Command | Question |
| --- | --- |
| `node friends.mjs` | Several browsers in one lobby and one match, in five parts at the same time. `node friends.mjs door`: name, password, characters, and what only the host may do. `play`: three people click on three islands. `line`: lost connections, closed windows, stopping the time, leaving and coming back. `whole`: a match to its last page, and a second one. `far`: long and bad lines |
| `node doorstep.mjs` | What can a stranger do who finds the open port? Files that are none of their business, broken messages, far too much of everything, wrong passwords, orders that make no sense. Run it after every change in the folder `host` |

**Making things**: `make-sounds.mjs` (all sounds and music, check them with `hear.mjs`), `make-pictures.mjs` (small pictures for the build bar in the colours of all characters, and their portraits, which are described in `faces.js`).

`play.mjs`, `hands.mjs`, `serve.mjs`, `pack.mjs`, `party.mjs` and `wishes.mjs` are used by the others.
