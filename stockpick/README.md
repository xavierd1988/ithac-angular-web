# Café Dinelli Stock Pick

Paper portfolio (no real money) shown on https://ithacapp.com/stockpick.html.

- `robot.py` — every ~10 min reads the Café Dinelli Google Trends (`/api/google-trends?area=…`,
  4 areas × News/Finance/Tech), finds listed assets via Yahoo Finance search, then:
  new → buy $1,000 · still mentioned and rising → keep · falling → sell · gone → sell.
- `.github/workflows/stockpick.yml` runs it on GitHub Actions and force-pushes
  `state.json` + `stockpick.json` to the `stockpick-data` branch (single commit).
- The page (`stockpick.html/.js/.css` on `master`) reads
  `raw.githubusercontent.com/xavierd1988/ithac-angular-web/stockpick-data/stockpick.json`.
- Reset the game: delete the `stockpick-data` branch.
