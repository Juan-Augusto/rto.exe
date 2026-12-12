# RTO Demon — MVP v0.1

Snapshot: `index.mvp-v0.1.html` (identical to `index.html` at time of tagging). Keep it as the fallback; iterate in `index.html`.

## In the MVP
- Core loop: productivity = life; work tabs (Code typing, Slack pings, PR Review) fill it; scares and job-hunting drain it.
- Escape pipeline: apply -> recruiter screen -> technical -> offer -> resign (win). 7 days x 150s; day 7 without offer = RTO ending.
- 7 scares (lights, door, cat, whisper, face, fake manager msg, IDE glitch) unlocking by day.
- Defenses: salt, rubber duck, coffee (crash), headphones.
- Demon: stalker silhouette that creeps closer; uncanny SVG face (cursor-tracking pupils, stretching grin, out-of-sync jaw, asymmetric blinking); eyes in the dark; edge peeks; jumpscare w/ noise; heartbeat at low HP; drone; TTS whispers; demon-hijacked Slack pings.

## Known gaps / improvement ideas
- Never playtested for balance (drain/gain, scare frequency, interview difficulty).
- Visuals checked only via headless screenshots; animation motion not watched live.
- Mute: done (M key + header button, one flag shared by the MVP and the house via localStorage `rtoMuted` and postMessage `mute`). No volume slider yet.
- No save, no difficulty setting, only 3 endings.
- Face is flat SVG; could add skin texture, more expressions, mouth syncing to whispers on purpose.
- Content pools small (14 code lines, 6 reviews, 8 pings, ~13 interview questions).

---
# Final chapter: "The Last Night" (first-person, house.html)
Setting: after the offer/resign, the contract lapses at **midnight** (18:00 -> 00:00 compressed to ~6 real min). Survive the demon until then. One catch = jumpscare + retry from checkpoint.
Stack: Three.js r149 (vendored `lib/three.min.js`, classic script so file:// works), low-res (1/3) nearest-neighbour render, pencil-sketch canvas textures. Code in `js/house/*.js` (namespace `H`).

| Phase | Scope | Status |
|---|---|---|
| 1 | House map, first-person walk/sprint/crouch, collision, flashlight, clock, sketch look | built, screenshot + collision tested; mouse-look/feel not playtested |
| 2 | Demon AI: patrol / investigate noise / chase / search, A* on tile grid, vision cone + hearing (player.noise), face jumpscare on catch | built: AI logic unit-tested in node (A*, LOS, hearing, catch), 3D demon + jumpscare + retry-from-hour checkpoint verified headless; chase feel not playtested |
| 3 | Hiding: wardrobe / under bed / shower, E to hide, mouse peek, breath meter, demon checks spots (finds you by per-spot odds; always if it saw you hide; always if you run out of breath) | built: AI odds unit-tested (match per-spot risk), views screenshot-verified, dev flags + minimap markers; feel not playtested |
| 4 | Tools + noise objects: creaky doors, light switches, rubber duck, salt, coffee | built: logic unit-tested (tools.js), render-checked; feel not playtested |
| 5 | Objectives (return laptop/badge to front door), pressure director, fake-outs, checkpoints | todo |
| 6 | Integrate with MVP offer/resign handoff, sound, endings, balance | todo |

## Dev / test menu (house.html)
Open with ` (backquote) or F2. Flags persist in localStorage; URL override `?flags=god,freezeTime,timeScale=20,minimap` (+ `?menu` opens it).
Flags: god, noclip, playerSpeed, freezeTime, timeScale (1/5/20/60), skipGrace, freezeDemon, hideDemon, blind, deaf, demonSpeed, fullbright, noFlicker, minimap (demon cone, path, noise radius), runInMenu.
Hotkeys in-game: 1 god, 2 noclip, 3 freeze clock, 4 freeze demon, 5 blind, 6 deaf, 7 fullbright, 8 minimap, F3 debug text.
Buttons: jump to time, teleport player to a room, demon far/near/force patrol|chase|search/reset, trigger jumpscare, retry, reload, reset flags.
Code: `js/house/dev.js` (loaded before main.js); flag hooks in main.js, player.js (noclip, speedMul), demon.js (blind, deaf, demonSpeed), world.js (H.ambient).

## Checkpoint: alpha 0.1 (2026-12-07)
Frozen at `checkpoints/alpha-0.1/` (house.html + js/house + lib + CHECKPOINT.md). User: core mechanics playable, looks very good. Next: phase 3 hiding.

### Phase 3 notes (hiding)
Spots in `H.HIDES` (map.js): wardrobe (risk .45), under bed (.35), shower (.40). `js/house/hide.js` = enter/exit/breath; AI `check` state in demon.js. Rules: hide only works facing a spot within 1.5 m of its entrance (E). Door creak = noise burst (demons within ~4.5 m hear it). Flashlight forced off while hidden. Breath: -6/s when demon < 8 m, -35/s while it is looking into your spot, +22/s otherwise; 0 = gasp -> found. Demon checks spots after losing you (nearest first, chance = dev slider), occasionally while patrolling (more as night goes on). If it was looking at you or chasing in sight when you hid, it knows the spot and always finds you.
Dev menu: find-chance multiplier, demon check chance, hiding always safe, infinite breath, "make it check a spot", teleports to each spot, spots drawn on minimap.

### Peek (hiding)
Hold **Q** while hidden: look out, wide arc, silent (no noise), restores breath (+16/s even with demon close). Risk = being seen: demon in view cone and close while you peek gains awareness, learns your spot, comes and finds you. Peek while it looks into your spot = found. Entering/leaving the spot is what makes noise.

### Phase 4 notes (tools + noise objects) - `js/house/tools.js`
- **Doors** (6 interior doorways, all start shut): closed = blocks walking + sight. Click (or E) opens/closes: loud (noise .5) and creak; crouch+click = quiet (.1). Can't close while you or the demon stand in the doorway. Demon stalls 0.9 s at a shut door, then opens it (creak, volume by distance = your warning). Sound still travels through shut doors.
- **Light switches** (E at wall switch in each room, incl. hall): lit room = demon sight range x1.15, dark room x0.75. Click = small noise (.2).
- **Duck** (R): thrown along view up to 9 m, squeaks 3x (noise .9, range ~11 m path), demon investigates (not while chasing/checking). Demon smashes it on arrival.
- **Salt** (T): tile under you, demon cannot path through it for 30 s (blinks last 5 s). No path = demon stands still.
- **Coffee** (V): 12 s speed x1.35 and footsteps x1.6 louder, then 6 s crash x0.85.
- Pickups scattered: 4 ducks, 4 salt, 3 coffee (click). Start with 1 duck, 1 salt. HUD bottom-left shows counts.
- Dev: "Items never used up", Give items, Open/Shut all doors.

## Checkpoint: alpha 0.2
Frozen in `checkpoints/alpha-0.2/` (phases 1-4 + dev menu). Title screen shows ALPHA 0.2. Next: phase 5.

### Phase 5 (revised): work phase fused into the 3D house - `js/house/work.js`
Plan changed by user: before objectives, put the MVP 2D game on the office PC inside the 3D house.
- `house.html` starts in **work phase**: clock shows WORK and is frozen, 3D demon dormant. Walk to the desk in the office, click to sit: `index.html?embed=1` fills a monitor-style overlay (iframe, bezel, scanlines, vignette) and plays exactly as the MVP. Esc or the Stand button leaves; the MVP is **paused** whenever you stand.
- MVP scares ping the 3D room (office lamp flickers, creak). Monitor + glow light in the office.
- MVP win ("Close the laptop") -> `startNight()`: resignation banner, clock 18:00, demon spawns far, the Last Night begins. MVP lose/restart stays inside the PC.
- `?phase=night` skips straight to the night (old behaviour). Dev menu: "Back to work phase" / "Skip to the night".
- Embed hooks in index.html: `EMBED`, `HOLD` (pause), `post()` -> parent messages `pause` (in), `scare`/`stand`/`won` (out).
- Later objectives (laptop/badge/VPN token) + pressure director become phase 6.

## Checkpoint: alpha 1.3 (full MVP)
Frozen in `checkpoints/alpha-1.3/`: work phase fused with the last night. Title screen shows ALPHA 1.3. Now: polish.

### Polish: work-phase 3D cues (`W.cue` in work.js)
While seated, 2D scares now touch the house: **door** = a shut door in the house slowly opens by itself (60% the office door behind you) + creak + footsteps, stays open when you stand; **lights** = office lamp flickers then goes out (flip the switch to fix); **face** = monitor flares red + thump; **glitch/fake** = screen glitches + hiss; **whisper** = flicker + breath of noise + footsteps. Ambient: footsteps pass outside every ~30-60 s, more often on later days (scare messages carry the day). Doors/lights keep animating while seated.

### Polish: sound pass (main.js audio section)
- All 3D sound goes through a master bus with a low-pass: world is **muffled while hiding** (450 Hz), slightly dull while seated.
- **Stereo panning** for positional sounds (demon footsteps, door creaks, duck squeaks, outside footsteps). Demon footsteps are heavier (extra sub thud) and muffled when it has no line of sight.
- **Ambient bed**: room-tone drone (41/61/82 Hz + brown noise) that rises with menace, demon proximity and chase. Quiet during the work phase.
- **Chase pulse**: dissonant saw stabs, faster as the demon closes in. **Breathing** while hidden, ragged and loud when breath < 35. Old-house creaks/thumps every 12-32 s.
- Not touched: the 2D game's own audio inside the PC frame. Headless test only proves no errors; judge by ear.

## Checkpoint: alpha 1.4
Frozen in `checkpoints/alpha-1.4/`. Title screen shows ALPHA 1.4. Next (user priorities): real-input demon playtest, balance presets, then mid-night checkpoints / objectives.

### Difficulty presets (after alpha 1.4)
Title screen buttons Easy / Normal / Hard (also dev menu, or `?diff=hard`; saved in localStorage). New flags/sliders: sight x, hearing x, breath drain x, grace period (s). Normal = original tuning.
| | demon speed | sight | hearing | grace | find odds | spot checks | breath drain |
|---|---|---|---|---|---|---|---|
| easy | .85 | .8 | .8 | 25 s | x.6 | .45 | x.7 |
| normal | 1 | 1 | 1 | 15 s | x1 | .65 | x1 |
| hard | 1.15 | 1.2 | 1.2 | 8 s | x1.3 | .85 | x1.3 |
Numbers are first guesses; tune after playtests.

### Checkpoints (after alpha 1.4)
Every full hour of the night (18:00 start, then 19:00..23:00) saves a checkpoint at the first calm moment (not hiding, demon not chasing/checking and > 6 m away). A "CHECKPOINT hh:00" banner + chime shows. A catch now returns you to **where you were** at the checkpoint (not the office) with the clock, items, picked-up pickups, doors and lights as saved; demon respawns far away. Caught card shows the checkpoint time. Dev menu: "Save checkpoint here".

### Open arena (chase-test map)
`house.html?map=arena` (or title-screen "Open arena" button / dev menu Map). 36x26 single room, border wall only, 9 tall pillars + low tables/sofas to break line of sight or crouch behind. No doors, switches, hiding spots or PC: starts straight in the night. Duck/salt/coffee pickups scattered; checkpoints, difficulty presets, dev menu and minimap all work. Dev teleports: Center + 4 corners. Switching map reloads the page (map is chosen at load).

### Swivel chair + glances (work phase, `work.js`)
Design rule (user): Jaws. In the work phase the demon is only ever *half-seen*, never confronted. No "turn around and it is staring at you".
- Seated, put the mouse at the **left/right screen edge** (faint ◀ ▶) to turn the chair, all the way round to the office door. The monitor slides away while turned; you can't type while turned away; mouse back to the middle and the chair swings back. Torch off while seated.
- The **hallway is dark** in the work phase (hall light off; lights come on when the night starts). Scares can arm a **glance**: door scare -> office door opens, figure armed in the dark hall opposite the door; lights scare -> lamp dies, figure armed in the far corner; whisper -> hall (if door open) or corner. Chance 0.58 on day 1 up to 0.9.
- A glance is **only triggered if you happen to turn that way** (within ~30 deg). Then the room dims (fog thickens so the black shape keeps ~25% contrast), a faint whisper plays, the figure flickers in and out 3 times over ~2 s, and is gone. If you never look it vanishes silently after ~22 s. It never waits for you or stares.
- If the office door is open, ambient footsteps sometimes come with a dim figure walking past in the hall.
- Test helpers: `H.updateWork` is also called by `H.advance`. Headless Chrome fires no rAF during timeouts, so hook rAF (capture the callback) and call frames by hand before screenshots.
Door scare update: always the office door (shut by default). Loud creak (panned behind you) + thump + footsteps, then ~1.8 s later the glance is armed in the dark hall (guaranteed for this scare). If the door is already open it slams shut, then opens again 3.5 s later.

## Checkpoint: alpha 1.5
Frozen in `checkpoints/alpha-1.5/`. Title screen shows ALPHA 1.5. Next: better jumpscares/glances, then see the earlier list (objectives + pressure director, hiding variety, settings, etc.).
