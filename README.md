# TechnomancerDev.github.io
Portfolio of Mauricio Riqué Rovelo, technomancer.dev

## Adding work

Make a folder in `content/art`, `content/games`, `content/programming` or `content/exhibitions`. The folder name becomes the page address. Put the images and videos inside it, with an `index.md`:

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

Only `title` is required.

- `cover.*` is the main image. Without one, the first file is used.
- Images that the text does not place appear below it, in file name order.
- Newer years come first. `order: 1` moves a work to the top of the list.
- `loop.mp4` or `loop.webm` plays silently in place of the cover, which becomes its first frame.
- `loop-large.mp4` is a sharper copy for large screens, used where the work opens the home page.
- `opening: true` makes the work the background at the top of the home page. `opening: sideways` lays an upright work on its side there.
- `.glb` models turn the top of the work's page into a 3D poster. The first work with models also leads the home page.
- `theme: night` gives the work's page a dark ground.
- `link` can be repeated.
- A Unity web build in a `play` folder gets a "Play in browser" button.
- `draft: true` keeps the entry off the published site.

Exhibitions also take `venue`, `city`, `dates` and `works`, for example `works: art/my-piece, games/my-game`. Each listed work then links back to the exhibition.

The categories, site name and links are in `content/site.json`. The home page text is `content/home.md` and the biography is `content/info.md`.

## Preview

`npm run dev` shows the site at http://localhost:4173 with drafts included. Pushing to `main` builds and publishes it without drafts.
