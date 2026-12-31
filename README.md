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

## Run it

Open `index.html` in a browser. There is nothing to install and nothing to build.

## Contributing

Contributions are very welcome, also if you do not write code:

- **Ideas and mistakes:** open an issue. What did your kids ask? What did they not understand? Is something wrong?
- **Languages:** add yours, or correct one. Romansh, Spanish and Dutch especially could use a look by someone who speaks them.
- **New views and topics:** the human body, vehicles, the sea, how plants eat … For bigger things, please open an issue first so we can talk about it.

Please keep to the ideas above: understandable without reading, friendly, and correct.

### Finding your way around

Everything is drawn on a canvas in `main.js`, in plain JavaScript without libraries. `index.html` has the buttons and styles.

- **A view** is an object with `layout`, `draw`, `down`, `move` and `up`, for example `weatherScene`. `createDial` handles time that goes in circles: playing, dragging, and flying to a step.
- **Add a view:** write the object, add it to `SCENES`, and add a line to a topic in `TOPICS`. It then gets its tab by itself.
- **Add a topic:** add an entry to `TOPICS`. It then gets its button on Earth.
- **Add a language:** add it to `PLANET_NAMES` and `MOON_NAMES`, and to all `labels` in `TOPICS`.

## License

[MIT](LICENSE)
