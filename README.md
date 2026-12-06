# 楓 MOMIJI CLASH — Autumn Blade Brawlers

A pixel-art platform fighter in the Super Smash Bros. mould: **percent-based
knockback, stocks, blast zones, shields, dodges, grabs, chargeable smash
attacks and four specials per fighter.** Ninjas and samurai, at sunset, in
falling maple leaves.

One file, no dependencies, no build step, no assets to load — every pixel is
drawn procedurally at runtime. Every hit, swing, blast and spell is a
[pixelfx](https://github.com/patch-gg/pixelfx) effect, bundled into the same
file (see [Visual effects](#visual-effects)).

```
open index.html          # …or just double-click it
```

Runs at a fixed 60 Hz into a 480×270 buffer, upscaled with nearest-neighbour.
Keyboard or gamepad. **All audio is synthesised at runtime** — no sound files,
nothing to load. Click or press a key once to let the browser start audio.

The soundtrack is a step sequencer with three tracks that swap on context:
**menu** (slow, no drums), **fight** (driving, major pentatonic) and **boss**
(faster, minor "in" scale, full kit). Each runs a four-bar **A A B C** form
over five lanes — lead, harmony, arpeggio, bass and drums — with **swing** on
the off-beats, downbeat accents, a doubled and slightly detuned lead, and a
**tempo-synced feedback delay** on the melody bus. Every weapon has its own swing timbre —
steel rings, the kanabo thuds, the tessen flutters, the yumi snaps. Impacts are
layered: transient, body and ring.

> `Ghost_Without_A_Role.mp3` is no longer used by the game. It is still in the
> repo; delete it if you don't want it.

---

## Controls

|                | Player 1 | Player 2 |
|---|---|---|
| Move / aim     | `A` `D`  | `←` `→` |
| Jump           | `W`      | `↑` |
| Crouch, fast-fall, drop through | `S` | `↓` |
| Attack         | `J` (or `F`) | `,` (or `Num 1`) |
| Special        | `K` (or `G`) | `.` (or `Num 2`) |
| Shield         | `L` (or `H`) | `/` (or `Num 3`) |
| Pause          | `Esc`    | `Enter` |

Solo, play two-handed: WASD under the left hand, `J` `K` `L` under the right.
Two players at one keyboard use the second set in brackets, so P1 stays on the
left half (WASD + `F` `G` `H`) and P2 on the right (arrows + `,` `.` `/`, or
arrows with the left hand and `Num 1` `2` `3` with the right).

Every key is rebindable from **CONTROLS** on the title screen; the second set
is fixed, and a key you bind to anything stops working as an alternate.

### Move list

**MOVE LIST** on the title screen, or **Pause** on the character-select screen
to jump straight to whoever the cursor is on. Left/right changes fighter,
up/down scrolls.

Every one of the 18 moves is listed with its **input**, its **damage and startup
in frames**, and a description — grouped into ground, smash, air, special and
ultra. Fighters with a passive that applies to the whole kit (Tsuzumi's beat,
Kagura's masks, Yuki's chill, Hachi's drain, Numa's single jump, and so on) get
it stated in a band under their name, since it belongs to no single move.

Descriptions are half authored and half derived. The authored half covers every
special and ultra — the moves that carry a character's identity. The derived
half is read straight off the move data (`spike`, `hits`, `both`, `armor`,
`unblockable`, startup frames), so it can never drift from what the engine
actually does, and a note is dropped when the authored line already makes the
same point.

### Settings

**SETTINGS** on the title screen. Everything here is written to `localStorage`
under `momiji.settings` and survives a reload.

| Row | Values | |
|---|---|---|
| **Motion blur** | Off / Subtle / Strong | see below |
| **Screen shake** | Off / Normal / Heavy | scales every impact shake; Off disables it outright |
| **Music volume** | 0–10 | |
| **Effects volume** | 0–10 | its own mixer bus, independent of music and announcer |
| **Announcer** | Off / On | |
| **Name tags** | Off / On | the `P1` / `P2` / `CPU` markers above each fighter |

#### Motion blur

**Afterimages, not a per-pixel smear.** A real blur would sample between frames
and undo the crisp nearest-neighbour, integer-scaled look the whole renderer is
built around — the pixels would go soft, which is the one thing a pixel-art
fighter cannot afford. Instead, a fighter moving faster than **2.0 px/frame**
stamps flat tinted silhouettes of its *current pose* back along its velocity
vector: up to 3 ghosts on **Subtle**, 5 on **Strong**.

Two details matter, and both were bugs first:

- **Speed controls the number of ghosts, never their opacity.** `qA` snaps every
  alpha in the game to a quarter, so a tail that faded out computed to under
  0.125 and rounded clean off the screen — the first version drew *literally
  nothing*. Each ghost is now pinned to a level that survives the snap, and a
  faster fighter gets a longer trail rather than a brighter one.
- **Trail length is a pixel distance, not a multiple of velocity.** Scaled
  straight off velocity, a running fighter's ghosts landed less than a pixel
  apart and stacked on the same pixels. A floor (7px / 9.5px) keeps them
  separated at walking and running speed; a cap (15px / 24px) stops knockback
  from streaking across the stage.

The threshold sits at 2.0 because **ground running tops out at 2.85 px/frame** —
anything higher and the blur never fires while a fighter is simply running,
which is most of the time you are looking at one.

Ghosts reuse the existing flat-silhouette stamping path, so each costs one draw
call and skips the outline pass entirely. Every pixel stays on the grid.
`node tools/…` — the check counts the pixels the effect actually adds, because
"it renders without crashing" is also true of an invisible effect.

### Announcer

A synthesised announcer calls the match: **READY** on the countdown, **GO**
(or **FIGHT** against a boss) when it drops, **K.O.** on a stock, **LAST** when
someone is down to their final one, **ULTRA** when a meter is spent, **PHASE**
when a boss escalates, and **GAME** at the end. Calls queue behind one another
rather than overlapping, so a K.O. that takes a last stock says both in order.

It is two-formant synthesis — a glottal buzz through swept bandpass resonators
— not a recording and not real speech. It reads as a stylised shout; if you
want intelligible voice lines they need actual audio assets.

P1's buttons sit on the **left half** of the keyboard. They used to be `J` `K`
`L`, which are directly above P2's `,` `.` `/` — two people at one keyboard
were reaching into the same six keys.

**All of it is rebindable**: `CONTROLS` on the title screen, and your bindings
persist in `localStorage`.

**Attack and special are buffered.** A press made while you are mid-move is
remembered and comes out the moment you can act, so chaining and pressing both
together both work without frame-perfect timing. Jump is deliberately *not*
buffered — recovery depends on spending the double jump at an exact height.

`M` toggles music · `N` toggles all sound.
Gamepads work too (stick/d-pad, A/B attack, Y special, any shoulder shields).

### Techniques

| Input | Result |
|---|---|
| **Tap** a direction **+ Attack** | **Smash attack** — hold Attack to charge up to 50 frames (+55% damage, +25% base knockback) |
| **Hold** a direction + Attack | tilt attack (weaker, much faster) |
| Attack while running | dash attack |
| Attack in the air | nair / fair / bair / uair / dair by direction |
| Shield + Attack | **grab** → then a direction + Attack to throw, or Attack alone to pummel |
| **Shield + Special** | **ULTRA** — costs a full meter (see below) |
| Shield + tap a direction | roll (invincible mid-roll) |
| Shield + tap Down | spot dodge |
| Shield in the air | air dodge — **once per airtime** |
| Jump in the air | double jump (Yuzu gets three) |
| Down + Jump on a thin platform | drop through |
| Tap Down while falling | fast fall |
| Hold a direction while launched | **DI** — bend your trajectory and survive longer |
| Up-special | recovery move; leaves you **helpless** until you land |

Shields shrink as they take damage and **break** if fully depleted, leaving you
stunned for 2½ seconds. Landing an aerial gives you 8 frames of landing lag.

### Ledges

Fall past the corner of a deck while descending and you **catch the lip**. You
hang with brief invincibility and a refreshed jump, then choose:

| Input | |
|---|---|
| toward the stage, or Jump | climb up |
| Shield | roll up past whoever is waiting |
| Attack | ledge attack |
| away, or Crouch | drop off |

**Only one fighter can hold a ledge**, so hogging it is a real edge-guard. A
short cooldown after letting go stops infinite ledge stalling.

---

## The cast

| Fighter | Weight | Run | Jumps | Weapon | Plays like |
|---|---|---|---|---|---|
| **KAEDE** 楓 · *Maple Shadow* | 78 | **3.20** (fastest) | 2 | kunai | fast pressure, weak launch |
| **TETSU** 鉄 · *Iron Bulwark* | **120** (heaviest) | 2.32 | 2 | odachi | slow, enormous payoff |
| **YUZU** 柚 · *Foxfire* | 84 | 2.78 | **3** | tessen war fan | floaty multi-hit tricks |
| **KARASU** 烏 · *Crow Tengu* | 98 | 2.60 | 2 + **glide** | naginata | long reach, spacing |
| **AZUSA** 梓 · *Rain Archer* | 76 | 2.70 | 2 | yumi longbow | zoning, charged arrows |
| **HOZUKI** 鬼灯 · *Lantern Monk* | 96 | 2.56 | 2 | bo staff | disjointed pokes into spin |
| **SHUTEN** 酒呑 · *Ore Tyrant* | **135** (heaviest) | 2.05 | 2 | kanabo | grappler; SEIZE beats shields |
| **AZAMI** 薊 · *Chain Thistle* | 86 | 2.85 | 2 | kusarigama | tether — the chain drags you in |
| **HIBANA** 火花 · *Twin Spark* | **72** (lightest) | **3.45** (fastest) | 2 | twin blades | pure melee, no projectile |
| **AKANE** 茜 · *Shrine Flame* | 80 | 2.50 | 2 | gohei + ofuda | floaty; leaves standing wards |
| **NAMAZU** 鯰 · *Quake Carp* | 112 | 2.20 | 2 | tail fin | slippery (0.35 traction), earthquakes |
| **TAKUMI** 匠 · *Counter Blade* | 88 | 2.95 | 2 | deba knife | rapid slices, thrown skewers |
| **YUKI** 雪 · *Hollow Winter* | **70** (lightest) | 2.25 | **4** | frost claws | every hit **chills**, floats on Snowdrift |
| **NUMA** 沼 · *The Sunken Field* | 128 | 2.10 | **1** | kuwa hoe | **burrows** — untouchable, then erupts |
| **KAGE** 影 · *Second Shadow* | 82 | 3.00 | 2 | shadow blade | **swaps places** with you |
| **HACHI** 蜂 · *Iron Hornet* | 74 | 3.30 | 3 + **glide** | stinger | **drains** — every sting heals her |
| **ISHI** 石 · *Stone Mirror* | **140** (heaviest) | 1.98 | 2 | bronze mirror | **stores** what it blocks, spends it next hit |
| **KUGUTSU** 傀儡 · *Doll Hand* | 84 | 2.55 | 2 | strings | **summons a doll** that fights on its own |
| **TSUZUMI** 鼓 · *Beat Keeper* | 86 | 2.88 | 2 | hand drum | **hits on the beat for 1.45×** — plays the soundtrack |
| **KAGURA** 神楽 · *Twin Mask* | 88 | 2.76 | 2 | suzu bells | **two stances in one** — Sun 0.78×, Moon 1.38× |

### Specials

| | Neutral B | Side B | Up B | Down B |
|---|---|---|---|---|
| **Kaede** | **Shuriken** — 3-way spread | **Leaf Dash** — hitbox dash, also recovery | **Shunpo** — teleport in any direction | **Smoke Veil** — dodges a hit and warps behind the attacker |
| **Tetsu** | **Iai Wave** — hold to charge, fires a piercing slash wave (7→17 dmg) | **Kabuto Charge** — armoured rush, tanks weak hits | **Rising Crane** — vertical launcher | **Counter Stance** — nullifies a hit and ripostes at 1.35× |
| **Yuzu** | **Foxfire** — slow homing flame | **Tessen Spin** — 7-hit spin with drift control | **Kitsune Leap** — long diagonal leap | **Mirror Fan** — reflects projectiles back at 1.4× |
| **Karasu** | **Feather Storm** — 3 fanned feathers | **Gale Slash** — dashing thrust | **Updraft** — 6-hit spiral rise | **Wind Guard** — windbox that shoves opponents away |
| **Azusa** | **Draw Shot** — hold to charge an arrow (5→14 dmg, and faster the longer you hold) | **Skid Shot** — point-blank loose off a dash, also recovery | **Grapple Line** — vertical launcher | **Quiver Guard** — *swallows* a projectile instead of reflecting it and banks it as draw weight, so the next Draw Shot comes out pre-charged |
| **Hozuki** | **Shakuhachi** — a bellowed sound wave | **Staff Whirl** — 7-hit whirl with drift control | **Pilgrim Vault** — pole-vault launcher | **Hollow Bell** — a *vacuum*: drags them in and pops them off the floor at staff range |
| **Shuten** | **Tremor** — chargeable ground shockwave | **Seize** — *command grab that goes through shields* | **Oni Leap** | **Iron Hide** — armoured stationary slam |
| **Azami** | **Chain Snap** — a *tether*: hits at range, then hauls them to her | **Sickle Dash** | **Chain Climb** | **Chain Guard** — counter |
| **Hibana** | **Spark Flurry** — stationary 9-hit blender, no projectile | **Flash Step** | **Ascend** | **Parry** — 2-frame counter |
| **Akane** | **Ofuda** — two drifting talismans | **Shrine Step** | **Kagura Leap** | **Ward** — plants a talisman that *stays put* for 4s |
| **Namazu** | **Water Jet** — chargeable | **Slide** — low, long, slippery | **Breach** | **Silt Cloud** — smoke-veil dodge |
| **Takumi** | **Skewers** — 3-way thrown spread | **Knife Dash** | **Flip Serve** | **Order Up** — counter |
| **Shuten** | **Tremor** — charged ground shockwave | **Seize** — a *command grab* that goes straight through a held shield | **Oni Leap** — vertical launcher | **Iron Hide** — armoured slam that tanks weak hits |
| **Azami** | **Chain Snap** — a *tether*: hits at range, then hauls them to her | **Sickle Dash** — dashing cut, also recovery | **Chain Climb** — vertical launcher | **Chain Guard** — counter |
| **Hibana** | **Spark Flurry** — stationary 9-hit blender (she has no projectile at all) | **Flash Step** — dashing cut, also recovery | **Ascend** — vertical launcher | **Parry** — counter |
| **Akane** | **Ofuda** — two drifting talismans | **Shrine Step** — dashing cut, also recovery | **Kagura Leap** — long diagonal leap | **Ward** — plants a talisman that *hangs where she left it* for four seconds |
| **Tsuzumi** | **Pulse** — a slow, fat shockwave | **Snare Rush** — 6-hit dashing roll into a launcher | **Sky Roll** — vertical launcher | **Hold the Bar** — a wide two-sided shove |
| **Kagura** | **Bell Toll** — two bells that split apart as they fly | **Mask Dash** — dashing cut, also recovery | **Ascension** — long diagonal leap | **Turn the Mask** — *switches stance*, instantly and for free |

Every fighter also has 13 normals: jab, 3 tilts, dash attack, 3 smashes and
5 aerials. Down-airs are **spikes** — except Kagura, whose descent is a
5-hit drill instead, so she has no meteor. Multi-hit moves end on a dedicated
launching finisher, so they combo *and* close stocks.

### Two fighters that break the rules

**TSUZUMI** reads the soundtrack. Any hit she lands **on the beat** does
**1.45×**, and she is deliberately the weakest smash in the cast off it — the
character is a timing game played against the music rather than the opponent.
The drum on her back **flashes white on every quarter note**, so the window is
visible with the sound off, and a successful on-beat hit throws a bright ring.
Muting the game does not disable her: with no audio running she falls back to a
steady frame cadence.

**KAGURA** carries two masks and **Down-B flips between them, instantly and for
free**. Sun does **0.78×** damage, Moon does **1.38×** — the same thirteen
normals behave like two different characters, and switching mid-string is the
whole skill. She repaints completely on the switch (gold for Sun, violet for
Moon), including her swing trails, and the bare half of her face tells you which
mask is live from across the stage. Her smashes carry unusually high knockback
*growth* to compensate: without it she could not close a stock at all in Sun.

### Stale moves

Leaning on one button stops working. Each landed move goes into a 9-slot
queue, and the more copies of it already in there, the less it launches:

| repeats | 0 | 1 | 2 | 3 | 4 | 5+ |
|---|---|---|---|---|---|---|
| knockback | 100% | 92% | 85% | 79% | 75% | 72% |

**Damage is untouched** — spam still builds percent, it just stops closing
stocks. Mixing in other moves pushes the stale one out of the queue and it
returns to full. Projectiles stale by type, so shuriken spam decays too, and a
stock reset clears the queue. A multi-hit string is logged once when it ends,
so a nine-hit flurry never stales itself mid-combo.

### Ultras

The bar along the bottom of each HUD panel is the **ultra meter**. It fills
from damage — and about half again as fast from damage *taken* as from damage
dealt, so it is a comeback resource. It is deliberately slow: roughly **180
damage dealt or 120 taken** for a full bar, which is once or twice in a match
rather than something you cycle. At full it flashes `ULTRA`, and
**Shield + Special** on the ground spends the whole thing.

Every ultra is **invulnerable through its startup**, which is what makes it
worth the meter: it beats whatever the opponent committed to first. An ultra
builds no meter for the user, so it can never pay for itself.

| | Ultra | |
|---|---|---|
| **Kaede** | **Thousand Leaves** | 10-hit flurry into a launcher |
| **Tetsu** | **Falling Mountain** | one 38-damage cleave, 22-frame startup |
| **Yuzu** | **Nine-Tail Blaze** | 9-hit spin that also scatters five flames |
| **Karasu** | **Tengu Gale** | wide spin plus a six-feather fan |
| **Azusa** | **Rain of Arrows** | a six-arrow volley — no melee hitbox at all |
| **Hozuki** | **Bell of Nine Hells** | 9-hit ring centred on himself |
| **Shuten** | **Oni Feast** | 40 damage, armoured, 24-frame startup — the slowest and hardest |
| **Azami** | **Thousand Chains** | 10-hit chain barrage |
| **Hibana** | **Ember Storm** | 14 hits, fastest startup, smallest box |
| **Akane** | **Great Seal** | upward pillar that leaves three wards standing |
| **Namazu** | **Great Quake** | 8-hit floor-wide shake into a launcher |
| **Takumi** | **Full Course** | 12 cuts, then the whole knife |
| **Yuki** | **The Long Winter** | 11 hits, all of them chilling |
| **Numa** | **The Field Claims** | one 22-damage eruption, 20-frame startup |
| **Kage** | **Moonless** | 11 hits from a shadow that will not stay put |
| **Hachi** | **The Whole Nest** | 16 stings, the fastest startup in the cast |
| **Ishi** | **The Kiln Opens** | 36 damage, 22-frame startup — spends everything stored |
| **Kugutsu** | **Full Company** | no hitbox at all — fields three elite dolls |
| **Tsuzumi** | **Full Measure** | 12 hits, and each one still checks the beat |
| **Kagura** | **Both Faces** | one strike, scaled by whichever mask is showing |

**Nothing kills early.** Single-hit ultras KO from roughly 60–80%; the
multi-hit ones need 105–120% on the finisher, though they chip 30–44 damage in
first, which lands them around 65–90% in practice. Every one of them kills
*later* than that character's own fully charged forward smash — what you buy
with the meter is the damage, the invulnerable startup, and the fact that it
comes out when a smash could not. Run `node tools/ko-table.js` for live numbers.

---

## Visual effects

Everything that flashes, flies or bursts is drawn with
[pixelfx](https://github.com/patch-gg/pixelfx), a library of code-drawn pixel
art effects: no images, each effect a function of time that draws into a
colour buffer and an additive light buffer. The 30 the game uses are bundled
into `index.html` itself (section 0 of the script), so it still loads nothing.

| Event | Effect | |
|---|---|---|
| a clean hit / a launching hit | `impacts/hit-spark` / `impacts/crit-hit` | aimed along the launch, sparks bounce on the real deck; ice-tinted for chill moves, green for drains |
| weapon swings | `melee/sword-slash`, `spin-slash`, `thrust` | sized from each move's hitbox, tinted with the fighter's accent, tipped to the swing's direction |
| up smashes, Yuki's claws | `melee/uppercut`, `claw-swipe` | the big arcs are kept for smashes |
| stomps, quakes, hard landings, Numa's eruption | `impacts/heavy-landing` | |
| fire / ripple moves | `impacts/blunt-hit` | fire palette / the fighter's accent |
| shield hit, counter, armour clank | `shield-block`, `parry`, `ricochet` | |
| shield break | `crit-hit` (ice) + `status/stunned` | dizzy stars stay over the head for the whole stun |
| K.O. | `explosions/plasma-explosion` | in the fallen fighter's colour |
| respawn | `spawn/respawn-beam` | wraps the fighter's real silhouette |
| Shunpo, Changeling swap | `arcane/blink-out` / `blink-in` | |
| smash / Iai charge | `arcane/spell-charge` | follows the hand while held |
| ultra, Kagura's mask flip | `arcane/mana-burst` | |
| smoke veil, silt cloud, grab escape, doll summon, fox leap | `spawn/poof` | |
| arrows, foxfire, frost, mud | `projectiles/arrow`, `fire/fireball`, `ice/ice-lance` | ride the projectile and turn with its heading; `water/splash`, `snowflake-burst` where they land |
| boss phase / boss down | `explosions/implosion` + `status/rage` / `big-explosion` | the rage aura stays on for the rest of the fight |
| results | `ui/confetti`, `explosions/firework-burst` | not when the boss wins |

How it is wired (section 6b, the **VFX layer**):

- **Two passes.** Effects draw into one 480×270 frame twice a render: `back`
  (far halves of rings, floor marks) before the fighters, `front` after them.
  Each pass lands the colour buffer as ordinary pixels and then the light
  buffer with `'lighter'`, so glow brightens whatever arena it is over.
- **Game clock.** One 1/60 s step per update: global hit-stop and pause
  freeze effects with everything else, and a hit spark holds its contact
  frame through up to 4 frames of the hit's own hitlag.
- **Real bodies.** Effects that wrap a body (respawn, blink, stun, rage) get
  the fighter's own silhouette, captured by running the puppet renderer once
  with `fillRect` recorded instead of painted — not pixelfx's stock mannequin.
- **Own seeds.** Effects draw their seeds from their own counter, never from
  `Math.random`, so they cannot change what the CPU does.
- **Budget.** At most 48 live; frequent ones carry a per-effect cap. Measured
  over mashed CPU-vs-CPU matches the layer costs ~1–2.5 ms a frame.

The tiny 1–2px particles (running dust, ember trails, frost breath) and the
leaves, snow, rain and ash of each arena are still the game's own: pixelfx's
weather effects are whole 320×180 scenes with their own sky and floor, not
overlays for an arena that already has a backdrop.

**Changing effects.** The list lives in `tools/build-pixelfx.mjs`. With a
pixelfx checkout next to this repo (`git clone
https://github.com/patch-gg/pixelfx ../pixelfx && cd ../pixelfx && npm
install`), edit the list and run `node tools/build-pixelfx.mjs`; it rewrites
only the block between the `@pixelfx-bundle` markers. Then
`node tools/vfx-sheet.js` stages every mapped event between two still fighters
in a real arena and writes a contact sheet to `shots/vfx-sheet.png` — judge
changes there, at the size they actually play at.

---

## Arenas

Pick one with `ARENA` on the title screen. Each has its own layout, deck
palette and baked backdrop.

| | Layout | |
|---|---|---|
| **Sunset Shrine** | 260-wide deck, two side platforms, one high centre | the original: torii, maples, low sun |
| **Moonlit Bridge** | widest deck (304), platforms pushed out to the edges | night, bamboo, a great moon over the river |
| **Iron Forge** | narrow deck (180) plus two low side ledges — edge-guarding stage | cavern furnaces, hanging chains, a lava channel |
| **Bamboo Grove** | three low platforms in a row, no high centre — nowhere to camp | bright morning, light shafts, ground mist |
| **Storm Deck** | two tall towers at the edges — vertical play, brutal edge-guarding | rain over open water, lightning in the cloud |
| **Ash Field** | **no platforms at all** — a flat, wide ground fight | dead grey plain, venting cone, falling ash |
| **Snowfall Pass** | wide upper shelf over the deck — the fight has an upstairs | pale winter light, snow-capped ridges, pines |
| **Castle Keep** | **split deck with a pit down the middle** — cross it or fight over it | tiered roofs at dusk, lit windows, lanterns |
| **Sunken Shrine** | six scattered platforms — constant platform play | drowned torii, light shafts, weed and bubbles |

Each arena carries its own **weather**: leaves, snow, rising bubbles, embers,
rain or ash. Falling autumn leaves inside a submerged shrine looked like a bug.

---

## Duo Boss

`MODE` on the title screen has four settings, with a one-line description of
the highlighted one underneath:

| Mode | |
|---|---|
| `VS CPU` | one player against the computer |
| `2 PLAYER` | two players, one keyboard |
| `BOSS + CPU` | you and a CPU ally against a random boss |
| **`BOSS 2 PLAYER`** | **two players team up against a random boss** |

In both boss modes the two fighters are on one team — **no friendly fire** —
against one of **ten bosses, picked at random**.

A boss has a **health bar** instead of a percent, takes only ~16% of normal
knockback so it stays a wall rather than a juggle, and fights in **three
phases**. Crossing a phase threshold makes it briefly invulnerable, blows
everyone back, and unlocks more of its attack rotation while cutting the gap
between attacks — so it escalates rather than just lasting longer.

**Phases restyle the boss.** Its robe takes on its own accent colour, metal and
trim burn toward white, the eyes go hot, and an aura of rings and embers builds
around it — derived from the base palette, so the change costs no extra art.
A glance tells you which phase you are in without reading the bar.

### Difficulty

Boss damage and health are two named dials (`BOSS_DMG`, `BOSS_HP`) tuned
against a **measured** win rate rather than by feel: two level-5 CPU allies —
a stand-in for two decent players — currently win **5 of 10** fights, with most
losses ending inside the boss's last third of health. Real players should win
more often than that, but not for free.

| Boss | | Boss | |
|---|---|---|---|
| **GASHADOKURO** | Starving Bone, 620hp | **TSUCHIGUMO** | Earth Spider, 560hp |
| **ONRYO** | Drowned Grudge, 520hp | **UMIBOZU** | Black Tide, 700hp |
| **RAIJIN** | Thunder Drum, 600hp | **KAMAITACHI** | Sickle Wind, 420hp |
| **YAMATA** | Eight Coils, 660hp | **HINOENMA** | Ember Widow, 500hp |
| **NURARIHYON** | Night Parade, 480hp | **DAIDARA** | Mountain Walker, 800hp |

The nine boss attacks — `sweep` `slam` `charge` `spin` `pulse` `volley` `beam`
`rain` `seize` — come from one parameterised kit. Each boss tunes the numbers,
picks a projectile, and chooses which attacks appear in each phase, so all ten
rotations are distinct while a fix to a boss attack lands in one place.

Roughly, from centre stage with no DI: raw forward smashes KO around
**95–130%**, fully charged ones around **30–60%**, up-smashes **105–125%**.
Near the ledge, halve those. Run `node tools/ko-table.js` for the live table.

---

## Stage

A Battlefield-style dojo: one main platform, two side platforms and one top
platform, under a torii gate at sunset — pagoda, mountains, stone lanterns,
maple canopies, and leaves that drift in two parallax layers.

Blast zones sit ~250px above, ~260px below and ~318px to each side of centre.
While you're in hitstun, gravity is reduced and fall speed is capped
("launch float"), so getting knocked off is a recovery problem rather than an
instant loss — spikes deliberately ignore that rule.

---

## Project layout

```
index.html                      the entire game
AI_ASSET_PIPELINE.md            swapping in AI-generated art (see below)
art/pose-reference/             exported conditioning sheets + ART.load metas
shots/                          rendered screenshots
tools/                          dev/verification scripts (Node, no deps; build-pixelfx needs a pixelfx checkout)
```

### Tools

All run with plain `node`, no packages. They boot the real game against a
mocked DOM and a small software rasteriser, so everything is tested against the
shipping code rather than a copy.

| command | what it does |
|---|---|
| `node tools/smoke-test.js [frames]` | random-input fuzz; fails on any throw or non-finite draw coordinate |
| `node tools/match-test.js` | plays a full match per matchup; asserts every character can actually win |
| `node tools/ko-table.js` | balance table of true KO percentages per move |
| `node tools/screenshots.js` | renders the game to `shots/*.png` |
| `node tools/export-pose-sheets.js` | exports sprite-sheet conditioning images (`CELL=64` to change cell size) |
| `node tools/vfx-sheet.js [filter]` | contact sheet of every pixelfx effect the game fires, staged in an arena → `shots/vfx-sheet.png` |
| `node tools/build-pixelfx.mjs` | re-bundles pixelfx's core and the listed effects into `index.html` |

### Tuning

The knobs worth touching, all in `index.html`:

* `KBS` / `VKB` — knockback scale, and the extra multiplier on upward launches
  (gravity is steep in a 270px-tall world, so vertical needs the boost).
* `BLAST` — blast-zone rectangle.
* `vic.hitstun = kb * 0.30 + 4` and the launch-float block in `physics()`.
* `CHARS[n]` — per-fighter stats and the full move tables. Damage, angle, base
  and growth knockback, startup/active/recovery frames and hitbox rect are all
  data; changing a number changes the game with no other edits.

## AI-generated art

The game is deliberately asset-free, but it has a working sprite-override path
so art generated with the tools in `../AI_TOOLS.md` can be dropped in without
touching engine code. See **[AI_ASSET_PIPELINE.md](AI_ASSET_PIPELINE.md)** —
it covers the `ART.load` hook, the pose-sheet exporter that produces
grid-correct ControlNet conditioning images, which tool to use for each asset
slot, and which categories from that list this project should ignore.

---

## Credits

Visual effects: [pixelfx](https://github.com/patch-gg/pixelfx), MIT License,
Copyright (c) 2026 Patch. Parts of it adapt Sprite Fusion's open-source pixel
art VFX (https://www.spritefusion.com/pixel-art-vfx), MIT License, Copyright
(c) 2026 Hugo Duprez. Both notices travel with the bundled code in `index.html`.
