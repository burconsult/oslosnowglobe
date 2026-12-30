# Making Oslo, a snow globe

I started with a working snow globe and room that I had built with Opus 5.6. [My first post](https://x.com/burconsult/status/2135171653176848402) shows that version. I used GPT-6.3 Astra in Codex to turn it into a film and then worked with Codex to make the tour playable inside the scene.

## Selected prompts

These are the creative prompts for the film, in order. Each request built on the code already in the project.

> I want to post this on X, render a video tour of the snowglobe and the room in 1080p

> OK, but make it longer, add the tram ride, ski jump and a view of all the landmarks, can you render it with the blur effects and all the visual stuff?

> Do a globe shake as well

## What changed

The film became a tour that plays live in the browser. Pause anywhere and you can move the camera, inspect a model or take a photo. The tram follows its own track through the streets, and you can see the headlamps moving across the snow. At the ski jump you can watch a demonstration or try to beat the hill record yourself.

The last shot came from looking at the knitted band on the base. Its eight-pointed rose is a small grid of stitches. The scene assigns 3,800 of the snowflakes to points on that same grid. Each flake springs toward its stitch at a slightly different time, catches the light and falls back into the city. You can keep that moment on a postcard, stamped with the same rose.

## For anyone building on it

Open [the standalone page](../../index.html) locally. [The shot list](../../src/views.js) controls the itinerary. [The rose](../../src/rose.js) is shared by the snowfall, base, header and postmark. Change the stitch pattern, run `npm run build`, then open `index.html?tour=57.6` to try the new finale.
