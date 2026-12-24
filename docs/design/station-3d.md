# The station (1.0, "Descent")

Albert, 2026-12-24: a complete overhaul. Fully 3D, inside the station, moving; take from Iron Nest; engaging systems;
no HUD, no text, no overlays; cinematic realism, believable physics, environmental storytelling. "Cool systems that
make it fun to guess or know what's going on." Not Godot: three.js, playable in a browser and as a Windows app.

## The idea
You never see the dive. Robbie is out there on a cable, following the metal plates you gave him, and all you have is
machines. You guess, you act on the guess, and later you find out whether you were right.

## Knowing
| Machine | Tells you | Costs |
| --- | --- | --- |
| Chart table | His track, drawn by a pen as he swims. A hit jolts the pen and leaves a blot. The sheet keeps every lost Robbie's track, so the dead slowly draw the map. | Nothing |
| Hydrophone | What is near, and in which direction: turn the wheel, listen, watch the needle. Clearest standing next to it. | Being there |
| Ping and scope | Walls and shapes around him, for a few seconds. | Power, and noise: eels come to it, lurkers strike at it, and so does the big one |
| Tension needle and drum | Swimming, held back, dragged, slack. | Nothing |
| The rack's pilot lamps | Which rule he is following (amber) and which don't apply (dim red). | Nothing |
| The end of the cable | What killed him: bitten, burnt, crushed, frayed. | A Robbie |

## The sea by ear
Jellyfish crackle like frying glass over a thin whine. Eels click in quickening runs. Something in the rock breathes: in,
then out. The valve clanks once a second. A shellback scrapes. The beacon is a slow bell, and it always comes from
where the way out is.

## Acting
- **The plates** (before): left socket "when", right socket "do", top row first. An empty left socket means always.
  Flip a "when" plate for "not". A bar comes down over them once he is gone.
- **The winch lever** (during): away lets him swim, middle brakes him, towards you hauls him home along the way he
  came. Braking against him loads the cable; so does hauling him out of something's mouth. It snaps at the top.
- **The ping** (during): also a tool. A lurker that strikes at a ping has to rest before it can strike at him.

## Keeping the station alive
The flywheel is the only power: crank it, close the knife switch. It runs down. Pipes burst: steam blinds and shoves
you, pressure falls, and without pressure the winch won't pull. Turn the red wheel under the leak.
Noise builds up out there. When the big one comes the water trembles and the window darkens: open the switch and stay
quiet, or it hits the station.

## The story, never told
Five hooks, one coat. Tallies on the cabin wall. Chalk drawings by whoever was here before. Forty-five lamps on a board,
one for every Robbie; each loss puts one out. Cable ends pile up on the shelf below. Each sector won lights a beacon you
can see from the window. When all eight are lit the station goes dark by itself, and everyone you lost is out there,
looking in; their lamps come back on.

## How it is made
- `tools/blender/` builds every model in Python with Blender (`station.py`, `parts.py`) and works out the light
  (`bake.py`): eight groups of lamps, each baked alone with its bounces into the vertices, so any group can flicker,
  fail or return and the whole room answers.
- `web/src/gfx/` draws it (three.js): wear and dirt from vertex masks, baked light mixed live with four real beams
  and the player's lamp, haze, water, and the ocean behind the glass, which is computed per pixel.
- `web/src/sim/` is the old game's dive, translated exactly (`test/golden.mjs` replays its 108 recorded dives), plus
  `live.js`: the cable and the ping.
- `web/src/game/` is the station: machines, sound (all synthesised), physics (Rapier), events.
