# Making Oslo, a snow globe

I built the original globe and room with Opus 5.6. I then used Astra 6.3 in Codex to rework and improve the project, from rendering the first films to making the tour playable in the browser. [My first post](https://x.com/burconsult/status/2135171653176848402) shows the earlier version.

## Initial prompt

*Reconstructed from my original brief.*

> Create a photorealistic 3D snow globe of Oslo, featuring the city’s most iconic landmarks in miniature, with realistic glass, warm lighting and gently falling snow. Everything should be made with code.

## Follow-up prompts for the film

> I want to post this on X, render a video tour of the snowglobe and the room in 1080p

> OK, but make it longer, add the tram ride, ski jump and a view of all the landmarks, can you render it with the blur effects and all the visual stuff?

> Do a globe shake as well

## What changed

The film became a tour that plays live in the browser. Pause anywhere and you can move the camera, inspect a model or take a photo. The tram follows its own track through the streets, and you can see the headlamps moving across the snow. At the ski jump you can watch a demonstration or try to beat the hill record yourself.

The last shot came from looking at the knitted band on the base. Its eight-pointed rose is a small grid of stitches. The scene assigns 3,800 of the snowflakes to points on that same grid. Each flake springs toward its stitch at a slightly different time, catches the light and falls back into the city. You can keep that moment on a postcard, stamped with the same rose.

## For anyone building on it

Open [the standalone page](../../index.html) locally. [The shot list](../../src/views.js) controls the itinerary. [The rose](../../src/rose.js) is shared by the snowfall, base, header and postmark. Change the stitch pattern, run `npm run build`, then open `index.html?tour=57.6` to try the new finale.
