# Free Tools Guide

Find the best free GitHub tools and Hugging Face models for your work, ranked and checked against your computer.

**Live site:** https://aichallenge20m-ui.github.io/free-tools-guide/

- 8,000+ GitHub projects (500+ stars) in 12 work categories, ranked by a guide score (stars, recent activity, forks; archived and inflated-star projects pushed down)
- 2,000+ Hugging Face models across 10 tasks, with a memory check against your computer
- Guided setups ("recipes") for private AI chat, image generation, voiceover and transcription
- Ready-made bundles of tools that work together

## How it's built

A static site (no build step) that reads JSON files in `data/`.

| Path | What it is |
| --- | --- |
| `index.html`, `assets/` | The site: `content.js` holds the hand-written categories, recipes and setup steps; `app.js` does routing, the hardware check and ranking |
| `scripts/fetch_github.py` | Pulls repos from the GitHub search API by topic |
| `scripts/fetch_hf.py` | Pulls models and Spaces from the Hugging Face API |
| `scripts/build_data.py` | Scores, filters and writes `data/*.json` |
| `.github/workflows/refresh.yml` | Re-runs the three scripts every Monday and commits new data |

Run locally: `python -m http.server` in this folder, then open http://localhost:8000.

## Custom domain

To serve from your own domain, add a `CNAME` file containing the domain, and at your DNS provider point a CNAME record to `aichallenge20m-ui.github.io`.
