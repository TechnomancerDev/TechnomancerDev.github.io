# TechnomancerDev.github.io
Portfolio of Mauricio Riqué Rovelo, technomancer.dev

## Adding work

Make a folder in `content/art`, `content/3d`, `content/games`, `content/tools` or `content/practice` (professional work). The folder name becomes the page address. Put the images and videos inside it, with an `index.md`:

```
content/games/my-game/
  index.md
  cover.jpg
  01.jpg
  02.mp4
```

```
---
title: My Game
year: 2025
medium: PC
role: Gameplay programmer
tools: Unity 6, C#
context: Game jam
video: https://vimeo.com/123456789
link: itch.io | https://example.itch.io/my-game
---
Text about the work.

![Caption for this image](01.jpg)
```

Only `title` is required. `studio:` and `team:` credit who made the work with you, and `published-for:` who it was published for.

- `cover.*` is the main image. Without one, the first file is used.
- Images that the text does not place appear below it, in file name order.
- Newer years come first. `order: 1` moves a work to the top of the list.
- `loop.mp4` or `loop.webm` plays silently in place of the cover, which becomes its first frame.
- `loop-large.mp4` is a sharper copy for large screens.
- More silent loops can sit among the images as `01-loop.mp4`, with `01-loop-large.mp4` and `01-loop-poster.webp` (its first frame).
- `listing: 01-loop.mp4` shows that file, instead of the main one, on the home page and the section pages. Name several, like `listing: loop.mp4, 01.webp`, to show them side by side at the same height.
- `opening: true` makes the work the background at the top of the home page. `opening: sideways` lays an upright work on its side there. `panel: 0.658` keeps the name and menu inside the first 65.8% of it.
- `.glb` models turn the top of the work's page into a 3D poster. The first work with models also leads the home page.
- `theme: night`, `theme: neon` or `theme: blood` gives the work's page a dark ground.
- `front: true` puts the models in front of the title. Otherwise they cut through it.
- `pair: inverted` shows a second copy of the model with its colours inverted, and `pair: #e0224c` one in that colour. `shade` colours the first.
- `size: 0.75` shows the models at 75% of their usual size, and `size: 1.2` at 120%.
- An `offer.webp` image slides in at the bottom left of the work's page, like an ad. `offer-after: 4` is how many seconds it waits at first, and `offer-again: 15` how soon it comes back once closed. `offer:` is its text for screen readers.
- `credit:` adds a small caption under the main photo, for example `credit: Photo by Name`. Links work as in the text.
- `link` can be repeated.
- A Unity web build in a `play` folder gets a "Play in browser" button.
- `game:` takes the address of a game hosted elsewhere. Its cover shows with a Play button, and the game loads in its place only when clicked. `game-note:` is a line under it. If the other site frames its game with margins, `game-crop: 1600 1000 84 105.75 1432 805.5` opens that site at 1600 × 1000 and shows only the 1432 × 805.5 area at 84, 105.75, scaled to fill the box.
- `draft: true` keeps the entry off the published site.

Any work can also take `venue`, `city`, `country`, `dates` and `works`, for example `works: art/my-piece, games/my-game`. Each listed work then links back to it.

The categories, site name and links are in `content/site.json`. The home page text is `content/home.md` and the biography is `content/info.md`.

## Languages

English is the main site. Every other language has a file in `content/languages`, like `es.json` for Spanish at `/es/` and `tzo.json` for Tsotsil at `/tzo/`. It holds the language's name for the switch and its words for menus, labels and buttons, each next to the English it replaces.

A page's translation sits beside it: `index.es.md` next to `index.md`, `info.es.md` next to `info.md`. It holds the translated text and only the lines that change, such as `title`, `medium`, `role`, `team` and `context`. A `link` is matched to the English one by its address, so `link: Ver en itch.io | https://…` only changes the label. Pictures, years, tools and everything else come from the English file.

Anything a page leaves out shows in the language its file names as `fallback` (Tsotsil falls back to Spanish), and then in English. A language stays off the site until every word in its `.json` file is filled in.

## Preview

`npm run dev` shows the site at http://localhost:4173 with drafts included. Pushing to `main` builds and publishes it without drafts.
