# Muscle Map

A workout reference for your phone. Tap a muscle on the 3D figure (or pick one from the list),
choose an area such as inner chest, and get the exercises for it. Each exercise plays as a 3D
animation with the working muscles lit up, plus steps, a form tip and suggested sets and reps.

- 83 exercises across chest, back, shoulders, biceps, triceps, forearms, abs, glutes, quads, hamstrings and calves
- Drag to turn the figure, pinch to zoom, pause or slow the animation
- Works offline after the first visit; add it to your home screen to use it like an app

## Run locally

It is a static site with no build step. Serve the folder with any web server, for example:

    python3 -m http.server 8000

then open http://localhost:8000.

## Adding an exercise

Exercises live in `js/exercises.js`. Each one names its target muscles, its equipment and a
`pose(t)` function that returns the figure's pose for a point `t` in the rep. Open
`index.html?sheet=chest` (or any group id, or `all`) to see every exercise in that group at the
start, middle and end of the movement.

The 3D rendering uses [three.js](https://threejs.org) (MIT), bundled in `vendor/`.
