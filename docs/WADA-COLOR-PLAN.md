# Sanzo Wada color re-theme plan

> **Status: PLAN ONLY. Not yet approved to execute.** This file is documentation. No code or colors were changed in this PR.

## Intro
Sanzo Wada's *A Dictionary of Color Combinations* (1933–34; reprinted by Seigensha in 2010) has 348 combinations of 2–4 colors, drawn from 159 named colors. The colors themselves are facts. We use only hex values from the open dataset, never scans, page photos, or book text from the Seigensha reprint.

- **Dataset:** `colors.json` from mattdesl/dictionary-of-colour-combinations (MIT). **Bill approved this MIT dataset on 2026-11-29.** The MIT license text ships next to the data.
- **Credit line** (CREDITS.md, and the in-game credits/About screen if there is one):
  > Color palettes from Sanzo Wada, *A Dictionary of Color Combinations* (Haishoku Sōkan, 1933; Seigensha reprint). Color data: "dictionary-of-colour-combinations" by Matt DesLauriers, from data compiled by Dain M. Blodorn Kim. MIT License. https://github.com/mattdesl/dictionary-of-colour-combinations

## Decisions (Bill, 2026-11-29)
- Full re-theme. **No** theme toggle.
- **No** swatch preview page.
- Status: **PLAN ONLY.** Execution needs Bill's separate OK.

## This repo: Launcher (wicz-games-app)
| Combo(s) | Colors | Files to touch |
|---|---|---|
| **#60** | Pale Lemon Yellow `#ffefae`, Dark Tyrian Blue `#12354e` | `launcher/index.html` `:root` vars (--bg→Dark Tyrian Blue, --tile→a lighter tint of it, --ring→Pale Lemon Yellow) and the tile shadow color |

### Guardrails
- The picture tiles must stay readable for a 4-year-old who can't read yet (high-contrast ring).
- No change to `capacitor.config.json` or the iOS assets.
- Changes touch palette constants only. Sprites stay deterministic, with no AI art.

## Dependency: sprite-forge palette command
This change depends on webwicz/sprite-forge shipping `palettes/wada/` (the verbatim `colors.json`, the MIT `LICENSE`, and `CREDITS.md`) and the `sprite-forge palette <game>` command. The command reads `palette: { source: "wada", combos: [...], roles: {...} }` from the game's config and writes **`src/palette.wada.json`** (only the picked colors, with role names) plus the credit line into this repo. There is no runtime dependency and no private npm package. Sprites stay deterministic: the palette only feeds color constants.

## Rollout and verification (when approved)
1. Land sprite-forge first. Then open one CloudAgent PR on this repo with the color constants, `src/palette.wada.json`, and the CREDITS update. Nothing is cloned locally.
2. Merge (squash) only when CI is green.
3. This repo is the Capacitor/iOS wrapper. It has no Cloudflare Worker, so there is no Access 302 check here; `web-check` must pass. The 302 checks apply to the game sites it links to.
4. Spot-check contrast (WCAG AA for text).
