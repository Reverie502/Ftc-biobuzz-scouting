# Alliance Scout

A lightweight scouting notebook for FTC drive teams. Record what you see, compare partners using the matches you have, and keep a portable copy of your event notes.

The season checklist follows official FIRST terminology: BIOBUZZ™ is the 2026–2027 FTC game; its yellow scoring elements are POLLEN and its red and blue scoring elements are NECTAR. The game overview describes robots collecting and launching these elements. See the [official season materials](https://ftc-resources.firstinspires.org/ftc/game) and [BIOBUZZ competition manual](https://ftc-resources.firstinspires.org/ftc/game/cm-html).

## What it does

- Checks off driving and launching yellow POLLEN, red NECTAR, and blue NECTAR; records autonomous and match performance, endgame results, and written notes.
- Keeps multiple observations grouped by event and team, with averages for comparison.
- Lets you copy an observation as plain text or download every saved observation as a true `.xlsx` workbook.
- Stores data in this browser only. There is no account, server, or automatic sync between devices.

**Keep a backup:** browser data is local to this device and browser. Download the Excel sheet before clearing site data or changing devices.

## Run locally

The app is static and has no install step. From the repository root, serve the `public` directory:

```sh
python3 -m http.server 8000 --directory public
```

Open `http://localhost:8000`. Clipboard access is available on localhost and on the deployed HTTPS site.

Run the focused checks with:

```sh
npm test
```

## GitHub Pages

The GitHub Actions workflow publishes the contents of `public/` to GitHub Pages. Pushes to `main` deploy the default-branch version; the initial project branch is also configured to deploy so the first release can be verified before it is merged. After the branch is integrated, `main` is the ongoing deployment source.

The repository's Pages publishing source must be set to **GitHub Actions**. The workflow requires `pages: write` and `id-token: write` permissions and uses the `github-pages` deployment environment.

## Project layout

```text
public/                  Static app served by GitHub Pages
  app.js                 Form, team list, and comparison interface
  storage.js             Browser persistence and team summaries
  xlsx.js                Dependency-free Excel workbook export
  index.html
  styles.css
tests/                   Node's built-in test runner checks
.github/workflows/       GitHub Pages deployment
```
