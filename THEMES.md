# Making a new am.vibe theme

The booth itself (app.js, app.css, index.html) is the same for every theme. A theme is one folder,
`themes/<name>/`, holding `theme.js`, `theme.css` and its pictures. To start theme 2, copy
`themes/analog/` to `themes/<name>/`, then work through this list.

## 0. Give it an address

- Add it to `AMV_THEMES` at the top of index.html, with the background to fetch first:
  `name: {phone: "bg-phone.webp", desk: "bg.webp"}`.
- Copy `analog/index.html` to `<name>/index.html` and change `#analog` to `#<name>`, so
  amphotobooth.com/vibe/<name> opens it. (amphotobooth.com/vibe on its own opens analog.)
- In the theme's theme.js, set `B = "themes/<name>/"` and `id: "<name>"`.

Offline is automatic: when a theme opens, the booth saves every picture it uses.
A roll or a film choice from one theme is never carried into another (each starts fresh).

Anything a theme leaves out falls back to something sensible, so a half-finished theme still runs.

## 1. Look and pictures

| What | Where | Analog's version |
|---|---|---|
| Table / background | `theme.css` (body background) | walnut.webp (desktop), walnut-m.webp (phone) |
| Camera bodies, landscape and portrait | `camera-*-1024/2048/3072.webp` + `CAMS` in theme.js | silver film camera |
| Shutter strip: plate, shoot button, upload button, lever, dial, socket | `plate-3slice`, `sh-shoot`, `sh-upload`, `sh-lever`, `sh-dial`, `sh-socket` | silver plate, red button |
| Film canisters on the camera | `films` in theme.js, `roll-*.webp` | mono, clear, golden, cinema |
| Film looks (the colour of each film) | `lab.develop` in theme.js | b&w, true colour, warm, cool |
| Choose-your-print pictures | `prints` in theme.js (b&w + colour of each) | strip, grid, hero |
| Welcome scene | `scenes.welcome` + its pictures | coffee, prints, canisters, camera |
| Customize scene (light table) | `scenes.lightTable` + `dev-*.webp` | light table, loupe, negatives |
| Light-table / envelope canister, one per film | `devCanister` in theme.js | dev-canister(-clear/-golden/-cinema) |
| Develop scene (envelope) | `scenes.envelope` + `env-*.webp`, `pr-*.webp` | envelope, DEVELOPED stamp, flowers |
| Stickers and their tabs | `stickers` in theme.js, `stk-*.webp` | film, flowers, desk, labels, boys |
| Print colours (paper, film, holes, brand, date) | `print` in theme.js | black film, orange date |
| Share-to-socials background | `shareBackground` in theme.js (portrait picture) | walnut-m.webp. Leave out for plain dark |
| Pictures shown before the first screen | `bootPictures` / `warmPictures` | |

Required ids inside the scenes (the app looks for them):
`#welGo` (welcome start button), `#dvPaper` with `canvas#dvChrome` (light table),
`#prPaper > img#prImg` and `#prDate` (envelope).

## 2. Words

Every word the booth shows is in `copy` in theme.js, grouped by screen: the BETA band, the three tabs,
choose your print, shoot, customize, develop, drawers, toasts and messages. Change any of them for the theme's voice.

- `{n}`, `{left}`, `{film}`, `{print}`, `{max}`, `{v}` are filled in by the app. Keep them in.
- `\n` starts a new line.
- A word left out of a theme keeps the booth's own wording, so nothing shows blank.

The theme's name also appears in `label` ("analog / 001") and in `tickerItems` ("AM.VIBE ANALOG").

## 3. What every theme gets for free (shared code, don't copy)

Camera and upload flow, the 4-photo count, customize (move & zoom, stickers, caption, change film),
the 4x6 print file (1800 x 2700), share to socials (one tall picture that fits stories, posts and chats),
"start a new roll?" safety, desktop and phone sizing, the opening fade, the new-version card, home-screen app.

## 4. Before it goes live

- Check every screen on a phone (390 wide), a small phone (375 x 667), an iPad and a desktop.
- Develop a roll in every film, save the print, share to socials, and try a single strip.
- Bump the version (app.js `VERSION`, version.json, the `?v=` links in index.html).

Stable point to come back to: the GitHub branch `analog-stable-v0.10.27` (analog exactly as it was live on 9 Dec 2026).
