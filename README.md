# How Things Work 🌍

An interactive picture book about how the world works, for young kids (about 3 to 6 years) and a grown-up who explains.

**Try it: https://how-things-work-ez0.pages.dev**

Start at the solar system, zoom in to a planet, and from Earth on to day and night, the seasons, the weather and more. Works with fingers on a tablet or phone, and with a mouse.

## Ideas behind it

- **Made for exploring together.** The page shows, you explain. There is no voice and no explanatory text.
- **Pictures first.** Kids who cannot read yet can use everything. Words are only short names, numbers go up to 12.
- **Everything moves, and everything can be touched.** Drag the earth, turn the clock, let the rocket fly.
- **Stop anywhere.** Tap a step to go there and hold it, press play to go on.
- **Simplified, but not wrong.** Sizes, distances and speeds are not to scale, but the reasons are real: the seasons come from the tilt of the earth, not from its distance to the sun.
- **No ads, no accounts, no tracking.**

## What is in it

| Where | What |
| --- | --- |
| Solar system | Eight planets that move together, with their big moons and a close-up each |
| Earth | Satellites, and a rocket to launch |
| Rocket | Fly it to the moon and on to any planet |
| Moon | Why the moon changes its shape |
| Time | Day and night with a clock, the seasons, years and birthdays |
| Nature | The journey of water, the lives of a tree and of flowers |

Names follow the language of the browser: English, German, French, Italian, Romansh, Spanish and Dutch.

## Controls

- **Tap** a planet, a topic or a small picture to go there
- **Drag** planets, the earth, the moon or the clock to move time; in the weather and plants views, swipe sideways
- **Pinch or scroll** to zoom, all the way into the next world and back out
- **Fullscreen:** the button in the solar system. On an iPhone: Share → *Add to Home Screen*

## The adventure

The button with the child starts a small game: walk through a meadow by tapping, and discover the tree, the cloud, the moon and the rocket. What you learn there helps: the flower is thirsty, and clouds bring rain. Everything that was found goes into the album at the top and stays on the device.

It is made for 3 to 5 years, so tapping is all it takes, also in the views it opens. Older kids should get the same world with words, tasks and more depth. That part does not exist yet.

## Run it

```sh
npm install
npm run dev
```

`npm test` runs the tests, `npm run typecheck` checks the types, `npm run build` does both and puts the finished page into `dist/`.

## Contributing

Contributions are very welcome, also if you do not write code:

- **Ideas and mistakes:** open an issue. What did your kids ask? What did they not understand? Is something wrong?
- **Languages:** add yours, or correct one. Romansh, Spanish and Dutch especially could use a look by someone who speaks them.
- **New views, topics and things to discover:** for bigger things, please open an issue first so we can talk about it.

Please keep to the ideas above: understandable without reading, friendly, and correct.

### Finding your way around

TypeScript and Vite, no libraries on the page itself. Everything is drawn on a canvas.

| Folder | What |
| --- | --- |
| `src/core` | Navigation, input, sound, buttons, languages, math |
| `src/content` | Planets, coasts and cities, seasons, topics |
| `src/drawing` | How things look: globes, rocket, trees, animals, the child |
| `src/scenes` | One file per view of the free exploration |
| `src/game` | The adventure: meadow, discoveries, saved progress |
| `test` | Tests that run the whole page with a real canvas |

- **A view** is a class that implements `Scene` from `src/core/types.ts`. `createDial` handles time that goes in circles: playing, dragging, and flying to a step.
- **Add a view:** write the class, register it in `src/main.ts`, and add it to a topic in `src/content/topics.ts`. It then gets its tab by itself.
- **Add a language:** start with `LANGUAGES` in `src/core/language.ts`. The type check then names every place that needs a word.
- **What fingers may do** at which age is in `src/core/controls.ts`.

## License

[MIT](LICENSE)
