# AI Asset Pipeline — MOMIJI CLASH

How the tools in [`AI_TOOLS.md`](../AI_TOOLS.md) (the *Awesome AI Tools for Game
Developers* list) map onto this project, and the exact mechanism for swapping
AI-generated art into the running game.

**Honest scope note.** Every tool in that list is an external service or model
(Scenario, Midjourney, Leonardo, Bark, Inworld…) requiring an account, API key
or a local GPU. None of them could be *called* from this environment, so the
game ships complete with procedural pixel art and zero asset dependencies.
What is built here instead is the part that makes those tools drop-in useful:

1. a **sprite-override system** in the engine (`ART.load`), tested and working;
2. a **pose-sheet exporter** that emits conditioning images matching the
   engine's exact frame grid, silhouette and origin;
3. per-slot **tool choices and prompts** drawn from the list.

---

## 1. The override hook (already in the engine)

`index.html` §3.5. Fighters are drawn by a procedural puppet renderer by
default. Register a sheet and the engine blits from it instead — no other code
changes:

```js
ART.load('kaede', 'art/kaede.png', {
  fw: 72, fh: 72,      // frame size
  ox: 36, oy: 56,      // the sprite pixel that sits on the fighter's origin (feet centre)
  fps: 6,              // loop speed for non-attack poses
  rows:   { idle: 0, walk: 1, run: 2, /* … */ },
  frames: { idle: 2, walk: 4, run: 4, /* … */ }
});
```

* Sheets must face **right**; leftward facing is mirrored at draw time.
* Any pose missing from `rows` falls back to `idle`, so a **partial sheet still
  works** — you can restyle `idle`/`walk`/`run` first and leave the rest
  procedural.
* Attack poses index by move progress, so a 3-frame `slash` row automatically
  spreads across that move's startup / active / recovery frames.
* Registering one character does not affect the others.

Verified by `tools/screenshots.js`, which registers a placeholder sheet mid-match
and confirms the alternate path renders (`shots/9-sprite-override.png`).

## 2. Generate conditioning sheets first

```
node tools/export-pose-sheets.js
```

Writes, for each fighter, into `art/pose-reference/`:

| file | purpose |
|---|---|
| `<id>.png` | 320×2560 transparent sheet, 32 poses × up to 4 frames, 80px cells |
| `<id>.meta.json` | the exact `ART.load` meta for that sheet — paste it straight in |
| `<id>-contact.png` | 8×4 contact sheet, one frame per pose, for review |

The exporter refuses to ship a clipped grid: it checks every cell border for ink
and tells you to raise `CELL` if a weapon overflows.

**This sheet is the thing you feed to the image tools.** Because it already has
the right grid, proportions and origin, an img2img / ControlNet pass restyles
the art *without* breaking the hitboxes the game was balanced around. Generating
sprites from a blank prompt instead means hand-fixing every anchor point.

## 3. Slot-by-slot tool choices

| Asset slot | Tool from the list | Prompt / notes |
|---|---|---|
| Fighter sprite sheets | **Stable Diffusion + ControlNet** (both Open Source, free) | ControlNet in *scribble* or *lineart* mode, conditioned on `<id>.png`, denoise ≈0.45 so the silhouette survives. `"32-bit pixel art sprite sheet, autumn ninja in indigo and maple-red, side view, transparent background, limited palette, no anti-aliasing"` |
| Fighter concepts / palettes | **Scenario.com**, **Leonardo AI** | Train a small style model on 10–20 autumn/ninja references first, then generate all ten fighters through it so the cast reads as one set. |
| Stage parallax layers | **Scenario.com** (background assets), **Midjourney** | One image per layer, each on its own: `"pixel art parallax layer, distant Japanese mountains at sunset, dithered bands, 480x270"`. Replaces the baked layers in `bakeBackground()`. |
| Stage tiles / platforms | **Charmed Tilemap Generator** | The dojo platform and beams are the only tiled surfaces; 16px tiles. |
| Wood / stone / cloth textures | **DreamTextures**, **Charmed Texture Generator** | Only if you move off flat colour; at 480×270 flat + dither usually reads better. |
| VFX sheets (hit sparks, smoke, embers) | **Stable Diffusion** | Currently procedural in §13. Generate as 5-frame strips on black, then screen-blend. |
| Announcer + KO calls | **Bark** (open source), **Coqui Studio**, **Replica Studios** | `"READY"`, `"GO"`, `"K.O."`, `"GAME"`. Bark can also emit the taiko hits and wind beds. |
| Character voice grunts | **Replica Studios**, **Coqui Studio** | 10 fighters × ~6 clips (swing, hurt, launch, KO, taunt, victory). |
| Lore / character bios | **Claude**, **MPT-7B-StoryWriter**, **GPT-4 32k** | Already used for the fighter titles and select-screen blurbs. |
| Move-set and balance ideation | **Ludo.ai** | Useful for generating candidate specials; the numbers still need `tools/ko-table.js` to validate. |
| Code assistance | **ChatGPT**, **Copilot**, **StarCoder** | The engine in `index.html` was written this way. |

### Categories from the list that this project should skip

* **Animation Video Mocap** (Plask, RadicalMotion) — outputs 3D skeletal
  animation. Nothing consumes it here; the puppet rig is 2D and eight-frame.
  Only indirectly useful as rotoscoping reference.
* **Speech Recognition** (Whisper, Wav2Vec2) — a platform fighter needs
  frame-accurate input. Voice control would add hundreds of ms of latency.
* **AI NPC / Conversational** (Inworld, eastworld, HuggingChat) — no dialogue in
  a versus fighter. Worth revisiting only for a story/arcade mode with a
  between-match rival.
* **3D asset generation** (Genie, Ready Player Me, Promethean AI) — wrong
  dimensionality.
* **C# / Unity libraries** (HF Unity API, UnityMLPySocket, Python.Net) — this is
  a dependency-free HTML5 build, not a Unity project.

## 4. Constraints any generated art must respect

The game renders into a **480×270 buffer** upscaled with nearest-neighbour, so:

* **One pixel means one pixel.** Generated art must be downsampled to the cell
  size with nearest-neighbour, never bilinear — soft edges look like mud.
* **No anti-aliasing, no gradients.** The sunset uses ordered dithering between
  flat bands; match that.
* **Keep the palette tight.** Each of the ten fighters uses 9 colours
  (`CHARS[n].pal`). Autumn range: `#d9482b #e0762f #e8a83a #c4552a #efc05a`
  against indigo/plum darks.
* **Silhouette is gameplay.** Fighters are ~20px tall against a busy background;
  the cast is distinguished by outline (hood+scarf / horned kabuto / ears+tails
  / beak+wings) before colour. Restyling must not soften those.
* **Respect the origin.** `oy` must land on the feet or the fighter will float
  above or sink into the platform.

## 5. End-to-end workflow

```bash
node tools/export-pose-sheets.js          # 1. conditioning sheets + meta
#    2. restyle art/pose-reference/kaede.png via ControlNet / Scenario
#    3. downsample to the same grid (nearest-neighbour), save art/kaede.png
#    4. add to index.html, using the emitted meta verbatim:
#         ART.load('kaede', 'art/kaede.png', { …kaede.meta.json… });
node tools/screenshots.js                 # 5. eyeball it in-engine
node tools/match-test.js                  # 6. confirm gameplay is untouched
```

Because art never changes hitboxes — those live in the move tables — step 6
should pass identically before and after. If it doesn't, the sheet's `ox`/`oy`
are wrong, not the balance.
