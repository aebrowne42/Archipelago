# About this game

This is a 3D game made with Spritez. How scenes and scripts work: @.spritez/GUIDE.md

The person making it is new to game development. Explain what you did in plain words, keep scripts
short with a comment where something is not obvious, and prefer settings (`static props`) for numbers
they may want to tune.

## Notes about the game

### The idea

**Archipelago**. A strategy game between Civilization (time to plan, a peaceful island) and StarCraft (always something to do,
time never stops). Three islands share one sea: yours, and those of two neighbours. The computer plays them, or friends do (see "Playing with friends"). The sea switches between
the two games, and it does so **by itself**:

- **High tide: safe.** The sea protects everybody. A ship brings offers, goods float past, squads rest, the land gives its harvest.
  The first one lasts a minute and a half, and the first ship comes after half a minute. The second lasts half a minute, and from then on each is a
  little longer (up to 90 seconds), because there is more to do.
- **Low tide: danger and riches, one to two and a half minutes.** The sea floor falls dry, first the shallow parts, then the deep ones, and floods again.
  Send people for pearls, take little islands, raid. Whoever stands in deep water when the sea is back is lost.
- **Always, in both:** build, call newcomers, muster squads, take lessons. Building takes hands and a few seconds. Whoever has nothing to build fetches food and timber by themselves.

Nobody sees a clock. The sea gives signs before it turns: the bell of a buoy, a line at the top, restless waves, and the light (dusk, night and dawn at
high tide, morning to evening at low tide). A cut through the sea floor at the top shows how high the water stands. (Whoever wants a clock can switch one on in the pause menu.)

### The rules in short

- The map: three home islands, nine little ones and the Moon Stones in the middle. At the title you choose two of three neighbours.
- The moon decides how far the sea falls: middle, middle, and then great, middle, small, middle, again and again. Small: only beaches. Middle: the
  little islands, and for a while a way to the neighbours. Great: the whole sea floor, the richest finds, and a way for armies. A Moon shrine can change the
  coming tide, but two small tides never follow each other.
- Food, timber and pearls come from the sea floor (much, but dangerous), from what floats past (little, by boat), from the ship, and from buildings at every high tide.
- People who have nothing to do go to building sites by themselves, up to three on one. What is not finished can be taken back, with everything that was paid.
- Whoever has nothing to build fetches food and timber by themselves, from your own waters (everything closer to your Hall than to any other), at most two at one find.
  On their own they are careful: not greedy, home in time, never close to enemies unless a squad of yours stands there. **Pearls, and everything in the waters of others, need a click.**
  A click takes the closest of them away from their work, so every pearl costs a little food.
- A squad takes one order at a time: click it, click where it should go, and it is let go again.
- A squad can fortify (F): it stays on its island whoever tries to lure it away, and after three seconds it has cover. Hardly an arrow gets through the shields of spears, bows and stilts get less.
  An order to go somewhere else ends it. The computer does not do this itself.
- At every high tide a ship brings the same three offers to all islands. Each can take one. The first ship brings gifts.
- Spears beat stilt walkers, stilt walkers beat bows, bows beat spears. Stilt walkers can wade. Every drill yard, and the Hall, trains one squad after
  the other, and nobody trains with enemies at the door.
- Whoever tears something down gets half of what it cost. When a Hall falls, that side is out, and any squad can take the empty island with everything on it.
- The neighbours have tempers. Old Wenna (gentle) leaves everybody alone who leaves her alone. The Tarn Brothers (fair) go for whoever is ahead.
  Lady Skerry (fierce) goes for whoever is weak. All of them remember who has hurt them, but half of it is forgotten after every tide. They also fight each other.
- You win **in war** by outliving both neighbours, or **in peace** with a Great Lighthouse (three stages) that shines through one whole low tide.
  That tide is always great, so the others can come and stop it, and there is a truce between all who have no light of their own.
- A match has about 9 to 12 tides and takes about 30 to 40 minutes.

### Playing with friends

Up to three people, each with an island. The host double-clicks **`Host Archipelago.cmd`** in the folder of the game (it needs Node.js and Spritez on that computer). A window opens
that has to stay open, and the game opens in the browser. The host sets a password and opens the lobby. Friends open the address in any browser, and need nothing else.

- **The port is 29429 (TCP).** It lies in a part of the official list (29170 to 29998) that has not been given to anybody. The router of the host has to forward it to the
  computer of the host. To change it: `PORT` in `host/host.mjs` and in `scripts/lobby.js`.
- Everybody chooses one of six characters (`CHARACTERS` in `numbers.js`): a colour, a face, and a lesson their people know from the beginning. Some also bring a few goods,
  so that all are worth about the same. Free islands are played by the computer, or stay empty: the host decides.
- The time stands still while somebody is missing, for 45 seconds at most, and after 3 seconds the others can go on without them. The computer looks after the island (`KEEPER`) until they
  are back: by themselves when the line was only broken, or with the same name and the password. Whoever leaves on purpose can come back too, and somebody new can take over the island.
- Nobody can stop the time in secret: everybody sees who did it, and everybody can let it go on. The sea falls early only when all people agree.
- Matches with friends are not saved. When the window of the host closes, the match is lost.
- The game is packed when the host program starts. After a change to the game, close its window and start it again.
- To try it alone: open the address for friends in your house in a second window. Only `localhost` counts as the host, so that window is a friend.
- Since 2026 Chrome warns about pages without a lock (https), but not on an unusual port like this one (tried with Chrome 159). Whoever has set their browser to be stricter has to click "Continue to site".
- A slow computer gets a simpler picture by itself (Spritez does that, in four steps). A phone is not enough: the game needs a mouse. The door tells people when their computer will not do (`ailment` in
  `lobby.js`), and so does the page when the browser cannot draw in 3D (`FAILED` in `host/pack.mjs`).
- Are the characters worth the same? In 480 matches between equal computer players (`gifts.mjs`), where 33% would be perfect: Holm 31%, Wenna 31%, the Tarn Brothers 33%, Skerry 32%, Cay 33%, the Voe Sisters 39%.
  They have brought only 5 food instead of 10 since then. Give or take 3%.

### Looking on

"Watch a match" at the title: the three neighbours play each other, and nobody is you (`world.watch`, `isMe()` in `world.js`). The panel at the top right shows what each of them has, the window at the mouse their
lessons and squads. Q and E, or the buttons below, change the speed (stop to 8 times). A saved match stays as it is. Every such match has a number (pause page, last page): `replay.mjs` in the workshop plays exactly the
same one again and writes down what happened. So when somebody says "in match 48213 Skerry did something silly in tide 6", look there first. It only works as long as the rules have not changed since.

### Decisions worth remembering

- **The sea does not wait for a button.** In the first version high tide had no clock and ended with a button. The person who makes this game played it and said:
  very limited options at the beginning, and the button felt like "next turn". So now the tide runs on a hidden timer with warnings, short at first and longer
  later (like turn timers in Civilization), and a new island has many things to do at once. "Fall now" is only a small button for whoever is done.
  The old way is still there: "Pace: The sea waits for you" at the title.
- **The first half minute belongs to you.** After the second version they asked for 30 seconds before the first ship, and for 30 seconds more before the first tide.
- **Three islands instead of two.** They also asked for a larger map and two computer players, so that it feels less like a duel and there are more ways to play,
  passive and active. What makes that work, so think twice before removing it:
  - Passive has to be safe *enough*: tempers and grudges, warnings before an attack, towers, armies that gather where you can see them. Well defended islands are often left alone.
  - Active has to pay: half the cost of what you tear down, and a whole island when a Hall falls.
  - Nobody may win in a corner unseen: the truce against a light, and messages about everything important.
  - Two small tides never follow each other. Without this, two neighbours with Moon shrines could keep the sea high tide after tide, and whoever wanted war could hardly ever cross.
- **Chores run by themselves, a click is a decision.** After the third version they said: "it feels like mindless clicking on the wood and fish, maybe only make it necessary to
  click to harvest pearls". `ALONE` in `numbers.js` says which goods people fetch alone (an empty list brings the old way back). Players bring home about as much food and timber as before
  (quick ones a little less, slow ones a little more) and half again as many pearls, because that is where the clicks go now. The win rates stayed the same.
  Signs of what they fetch are small and quiet, pearls that nobody fetches yet shine. A right click on a sign calls people back, and nobody goes there again without a click.
- **One click, one order.** They also said: a squad stays chosen after its order, only Escape lets it go, and so it is easy to change its target by accident. Now squads are let go after
  every order. Shift keeps them chosen, a second click lets go, and flags show where they are going. R brings all squads off the sea floor when none is chosen.
- **Nobody attacks what they cannot reach.** Stilt walkers waded into the shallows towards archers on the next island, and stood there and were shot. Now squads without bows only go for
  somebody by themselves if they can walk there (`reaches` in `fight.js`), and when archers shoot at them across deep water they step back on their island (`stepBack`). Your own orders still count. `shore.mjs` checks this.
- **A guard stays, and staying has to be worth it.** They said: the computer sends bows to lure my spears off an island, and it is a pain to call them back all the time and still lose the squad. So squads can fortify.
  Only "do not follow" would have been a trap: spears that stand there without cover lose against bows 60 times of 60, and without hurting anybody. That is why cover belongs to it (`FORTIFY` and `cover` in `numbers.js`).
  One squad of bows now needs most of a tide for fortified spears, two or three are much quicker, so a real attack still works. `guard.mjs` measures it.
- **The Hall keeps its health, a lesson helps to tear it down.** They said: eight squads with good lessons land on an island and still cannot destroy the Hall. That was true: 12 of 36 tries, and 70% of the defenders knew
  Stone walls. With the lesson of the battering rams (`RAMS`) it is 23 of 36, and three squads alone still never manage it. A weaker Hall (2400 instead of 3000) was tried too: it did about as much for the attacker.
  **Careful with this lesson and the computer players**: when all of them could learn it, a peaceful player against Wenna and Skerry won 13 of 24 matches, and 21 without it (20 before). Now only those who go to war
  learn it, and late (`lesson` in `rival.js`). That last version has not been measured to the end: `WHO=peaceful node beginner.mjs gentle fierce 24`. If Skerry is too strong, take the lesson away from her there.
- **Whoever stands on an island does not drown.** When the sea comes back, a squad on land closes in (`dryer` in `fight.js`). Before, soldiers at the edge of a hex were taken by the sea now and then.
- **Danger has to be fair.** Once the sea turns, people whom you have sent get greedy: two loads in one basket, which takes longer. A sign turns red
  when somebody will not come home without a call, always at least 7 seconds before it is too late. Nobody ever
  drowns without a red sign, and whoever went without an order never drowns at all. `lastcall.mjs` checks that; run it after every change to `people.js` or `paths.js`.
- With Old Wenna in the match people come home by themselves, her soldiers spare them, and the tides are a tenth longer, so a beginner can learn the rest first. Soldiers always need an order.
- **Forgiving controls**: a click counts for the closest thing that makes sense (sign, surface or ground), a shaky hand still clicks, you command squads and
  not single soldiers, and unfinished things can be taken back.
- **The light is the clock**: long shadows at low tide mean hurry, dawn at high tide means the sea is about to fall.
- All three thirds of the map are the same, turned by 120 degrees, so nobody has the better place. **Careful with "the first of the best"**: where places are equally good,
  a script takes the one with the lowest number, and that is another side of every island. For a while the squads of the southern island stood behind their houses
  because of this, and lost more often. `placeFor` in `fight.js` therefore looks to the middle of the map. If one side wins more often again, look for something like this.
- The rules know nothing about pictures. That is why the computer can play forty matches against itself in a minute and a half.
- **With friends, every computer plays the whole match by itself, and only orders go over the net** (about half a kilobyte a second). The host says how far the time may go and which orders happen
  at which step, so all of them get exactly the same match. This only works as long as the rules (`match.js`, `people.js`, `fight.js`, `rival.js`, `general.js`, `land.js`, `tide.js`,
  `paths.js`, `hex.js`) give the same result everywhere. So **in the rules**:
  - no `Math.random`, no clock and no `Math.sin`, `cos`, `atan2`, `hypot`, `pow`, `exp` or `log`: browsers round them differently. Take `match.dice` and `exact.js`.
  - never read anything that depends on the screen, the mouse or who you are (`world.me`). `hit`, `swing`, `haste` and `asks` are only for pictures.
  - whatever a player can do goes through `orders.js`. A new button needs an entry there, and `game.order([...])` calls it, alone and with friends.
  - run `together.mjs` after every change. If something slips through anyway, the game notices it within a second and gets the match from the host again.
- **Nothing that comes over the net is trusted.** The port is open to the whole internet. The host only gives away files that `pack.mjs` has collected, only the computer of the host itself can
  do what a host can, wrong passwords make you wait longer and longer, no house can take up all the room, and a message that makes no sense does nothing. `doorstep.mjs` checks all of that;
  run it after every change in `host`.
- **Only the helper writes into the window of the host** (`pen` in `host/host.mjs`). One click into a Windows console marks something, and then every program that writes there stands still:
  before that change, such a click stopped the match for everybody.
- The person who makes this game asked for a "simple password". It travels without a lock (plain http), so it should not be one that is used anywhere else. The door says so.

### Where things are

- The world is built by scripts when the game starts, so the scene in the editor shows only a sign until you press Play.
- **Numbers to play with**: `scripts/numbers.js` has nearly all of them, with a comment each. How long the tides last: `HIGH`, `EARLY`, `TIDES`. When the signs
  come: `OMENS`. What the pace button does: `PACE`. What people fetch by themselves, and how careful they are: `ALONE`. When the first ship comes: `SHIP`, and what ships bring: `OFFERS`. What floats past: `DRIFT`. Costs and building
  times: `BUILDINGS`. What you get for tearing down: `SPOILS`. How long a squad trains: `DRILL`. How strong the neighbours are, their tempers and colours: `RIVALS`.
- Settings in the editor: Game (`tides`: longer or shorter, `stores`: fuller stores, `yourHarvest`), Camera, Sun, Sea, Ship, Hand, Signs, Sound.
- Rules, without pictures: `match.js` (everything you can do, and the clock of the sea), `people.js` (what they do by themselves: `seek`), `fight.js`, `rival.js` (how the computer builds and trades),
  `general.js` (how the computer leads its squads, and whom it attacks), `land.js` (makes maps), `tide.js`, `paths.js`, `hex.js`.
  Alone you are side 1, and the neighbours are sides 2 and 3. With friends you can be any side: `world.me`. The camera turns, so that everybody has their own island in front of them.
- For one match, wherever it runs: `round.js` (the rules and the computer players together, step by step), `orders.js` (everything a player can do), `exact.js` (sine and so on, the same on every computer).
- With friends: `party.js` (your end of the line to the host), `lobby.js` (door, lobby, last page). And in the folder `host`, which is the program that the host runs: `host.mjs` (start, port), `pack.mjs`
  (gets the game ready for browsers), `server.mjs` (hands it out), `wire.mjs` (the lines to the browsers), `lobby.mjs` (who is there, the password), `table.mjs` (the match, and the only clock).
- Pictures: `board.js` (ground), `sea.js`, `town.js` (buildings and building sites), `crowd.js` (everybody who moves, boats, floating goods), `ship.js`,
  `models.js` and `kit.js` (all models, made from simple shapes), `puffs.js`, `sun.js` (day and night), `camera.js`, `paint.js`.
- Screen and mouse: `hud.js` (the frame of it all, and the buttons), `gauge.js` (the sea at the top), `foes.js` (the neighbours at the top right), `minimap.js`,
  `news.js` (every message, one entry for each kind of event), `bar.js` (the lower part, lessons, the ship's offers), `tips.js` (the window at the mouse), `pages.js`
  (title, pause, how to play), `hints.js`, `signs.js`, `hand.js`, `style.js`, `icons.js`, `bits.js`. Sound: `sound.js`. All of it is started by `game.js`.
- Sounds and small pictures are made by scripts too, see `assets/CREDITS.md`. `assets/pictures` has the pictures in orange, `faces` the portraits, and the other folders the same pictures in the colours
  of the other characters. After a change to `models.js` or to a colour: `make-pictures.mjs`.
- `scenes/starter.scene.json` is the scene the project began with. The game does not need it.
- A saved game has a version (`VERSION` in `game.js`). When the rules change so much that old ones would break, count it up: older ones are then not opened.
  Settings and saved games are kept under the name in `project.json`, so they start fresh when the game gets another name.

### Trying things out

`.claude/workshop` holds tools that play the game without the editor (its `README.md` lists them). They are not part of the exported game. After a change to
numbers or rules: `rules.mjs` (do the rules keep their promises), `lastcall.mjs`, `battle.mjs` (who wins, how long does it take) and `beginner.mjs` (can a
beginner win). After a change to the screen or the mouse: `controls.mjs` (every button and key, eight parts) and `first.mjs` (is anything covered or cut off).
And because friends play too: `together.mjs` (after changes to the rules), `friends.mjs` (the lobby and matches in several real browsers), `doorstep.mjs` (after changes in `host`), `gifts.mjs` (are the characters worth the same).

### Still open (26 December 2026)

This is the third version, the first with three islands. The person who makes this game has played it, and then asked for squads that take one order at a time, and for people who fetch food and timber
by themselves. These two changes have only been played by computer players so far, in Chrome and not in the editor.
After that they asked for matches with friends. These have been played by several Chromes on one computer, with real clicks and with orders by the hundred, and over long and bad lines that were only simulated.
Nobody has tried them yet through a real router, with real friends, or in Firefox and Safari. To find out by playing:

- Do friends find their way through the door and the lobby without help? Is it right to wait 45 seconds for somebody who is gone (`PATIENCE` in `host/table.mjs`)?
- Who wins between people? The computer players are a poor measure for that: people agree with each other, and gang up.
- Is there still enough to do, now that people fetch food and timber by themselves? If high tide feels empty, give it more decisions, not more clicks.
- Is it clear at a glance who is who and who is up to what, or are three sides too much at once?
- Does a match still feel right when it takes 30 to 40 minutes?
- Is it fun to be left alone, and does war pay? Computer players in your place won so many of 12 matches (`beginner.mjs` measures this; with 12 matches, two or three more or less mean nothing):

  | Neighbours | Knows the game | Slow (one thing every 7 seconds) | Peaceful, wins by lighthouse | Goes to war early |
  | --- | --- | --- | --- | --- |
  | Old Wenna and the Tarn Brothers | 11 | 12 | 9 | 7 (21 of 36) |
  | Old Wenna and Lady Skerry | 9 | 5 | 10 | 4 (12 of 36) |
  | The Tarn Brothers and Lady Skerry | 6 | 4 | 7 | 2 (5 of 36) |

  So peace is the safer way, and war the harder one. If war should pay more, start with `SPOILS`. Measured again after the change for friends: the same, as far as chance lets us see
  (against the last pair 37 of 96 matches, and 33 with the rules from before).
- Almost every match between computer players ends with a lighthouse, not with a conquest.
- How do the music and sounds feel?

Between three equal computer players the sides won 21 : 25 : 22 of 68 matches (fierce) and 5 : 7 : 8 of 20 (fair), so no island is better than the others.
Ideas for later: gifts and agreements between neighbours, saving a match with friends for another evening, friends together against the computer, a way to write to each other.
