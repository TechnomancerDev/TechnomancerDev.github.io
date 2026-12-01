# TechnomancerDev.github.io
Portfolio Website for technomancer.dev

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
featured: true
video: https://vimeo.com/123456789
link: itch.io | https://example.itch.io/my-game
---
Text about the work.

![Caption for this image](01.jpg)
```

Only `title` is required.

- `cover.*` is the thumbnail. Without one, the first file is used.
- Images that the text does not place appear below it, in file name order.
- `featured: true` puts the work on the home page. `lead: true` makes it the large image at the top.
- `link` can be repeated.
- A Unity web build in a `play` folder gets a "Play in browser" button.
- `draft: true` keeps the entry off the published site.

Exhibitions also take `venue`, `city`, `dates` and `works`, for example `works: art/my-piece, games/my-game`. Each listed work then links back to the exhibition.

The categories, site name and links are in `content/site.json`. The home page text is `content/home.md` and the biography is `content/info.md`.

## Preview

`npm run dev` shows the site at http://localhost:4173 with drafts included. Pushing to `main` builds and publishes it without drafts.
