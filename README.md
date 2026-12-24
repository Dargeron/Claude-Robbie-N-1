# Robbie N+1

You are the last operator of a station at the bottom of Jupiter's ocean. You send small brass robots into the dark on a
cable, with their orders stamped on metal plates, and work out from your instruments what is happening to them.

First person, fully 3D, no text and no interface. Runs in a browser and as a Windows app (three.js).

    cd web && npm install
    npm test                       # the dive, the sectors and the sound
    node tools/build.mjs           # dist/web
    node tools/build.mjs --win     # and dist/Robbie-N1-windows.zip (needs the Electron zip, see CLAUDE.md)

Design: `docs/design/station-3d.md`. How to work on it: `CLAUDE.md`. The earlier Godot game is in the history
(tag `m-console`, version 0.10.0).
