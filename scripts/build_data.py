"""Turn raw GitHub + Hugging Face pulls into the compact files the site reads."""
import json, math, datetime, os, sys

RAW = sys.argv[1] if len(sys.argv) > 1 else "raw"
OUT = sys.argv[2] if len(sys.argv) > 2 else "out/data"
os.makedirs(OUT, exist_ok=True)
today = datetime.date.today()

def days_since(d):
    try:
        return (today - datetime.date.fromisoformat(d[:10])).days
    except Exception:
        return 9999

OSI = {"MIT", "Apache-2.0", "GPL-2.0", "GPL-3.0", "AGPL-3.0", "LGPL-2.1", "LGPL-3.0", "BSD-2-Clause",
       "BSD-3-Clause", "MPL-2.0", "ISC", "Unlicense", "CC0-1.0", "0BSD", "EPL-2.0", "Zlib", "BSL-1.0"}

# ---------- GitHub ----------
repos = json.load(open(f"{RAW}/github.json"))
out_repos = []
for r in repos:
    age = days_since(r["created"])
    idle = days_since(r["pushed"])
    stars, forks = r["stars"], r["forks"]
    # Star-inflation check: very high stars with almost no forks, or explosive stars on a young repo.
    ratio = forks / max(stars, 1)
    suspicious = (stars > 20000 and ratio < 0.012) or (stars > 100000 and age < 365 and ratio < 0.03)
    score = math.log10(stars + 1) * 20
    score += 10 if idle <= 30 else 6 if idle <= 90 else 2 if idle <= 365 else -8 if idle <= 730 else -20
    score += min(math.log10(forks + 1) * 3, 12)
    if r["archived"]:
        score -= 25
    if not r["license"] or r["license"] == "NOASSERTION":
        score -= 3
    if suspicious:
        score -= 30
    cats = r.get("cats") or {}
    primary = min(cats, key=cats.get) if cats else None
    out_repos.append({
        "i": r["id"], "d": r["desc"], "s": stars, "f": forks, "l": r["license"], "lg": r["lang"],
        "p": r["pushed"], "c": sorted(cats, key=cats.get), "pc": primary,
        "t": r["topics"][:8], "h": r["homepage"][:120] if r["homepage"] else "",
        "a": 1 if r["archived"] else 0, "x": 1 if suspicious else 0,
        "osi": 1 if r["license"] in OSI else 0, "sc": round(score, 1),
    })
out_repos.sort(key=lambda r: -r["sc"])
json.dump(out_repos, open(f"{OUT}/repos.json", "w"), separators=(",", ":"))

# ---------- Hugging Face ----------
hf = json.load(open(f"{RAW}/hf.json"))
OPEN_MODEL_LICENSES = {"mit", "apache-2.0", "bsd-3-clause", "cc-by-4.0", "openrail", "openrail++",
                       "creativeml-openrail-m", "bigscience-openrail-m", "gpl-3.0", "cc0-1.0", "bsd"}
out_models = []
for m in hf["models"]:
    if m["bad"]:
        continue
    idle = days_since(m["updated"])
    score = math.log10(m["likes"] + 1) * 12 + math.log10(m["downloads"] + 1) * 6
    score += 8 if idle <= 60 else 4 if idle <= 180 else 0 if idle <= 540 else -6
    score += min(math.log10((m.get("trending") or 0) + 1) * 6, 12)
    lic = (m["license"] or "")
    lic = lic if isinstance(lic, str) else str(lic)
    out_models.append({
        "i": m["id"], "k": m["task"], "lk": m["likes"], "dl": m["downloads"],
        "pa": m["params"], "g": 1 if m["gguf"] else 0, "gs": m.get("ggufSize"),
        "li": lic, "open": 1 if lic.lower() in OPEN_MODEL_LICENSES else 0,
        "u": m["updated"], "gt": 1 if m["gated"] else 0, "la": m["langs"], "b": m["base"],
        "sc": round(score, 1),
    })
out_models.sort(key=lambda m: -m["sc"])
json.dump(out_models, open(f"{OUT}/models.json", "w"), separators=(",", ":"))

import re
# Keep a Space under a task only when its name matches that task.
SPACE_OK = {"chat": r"chat|llm|gpt|assistant|instruct", "tts": r"tts|voice|speech|kokoro|chatterbox",
            "asr": r"whisper|asr|transcri|speech", "image": r"image|flux|diffusion|sdxl|img",
            "video": r"video|wan|ltx|hunyuan", "segment": r"background|rembg|remove|segment|matting",
            "music": r"music|audio|song", "imgedit": r"upscal|edit|esrgan|restore", "indic": r"."}
SPACE_BAD = {"chat": r"tts|image|voice|leaderboard|chatterbox|prompt-generator"}
seen, spaces = set(), []
for s in sorted(hf["spaces"], key=lambda s: -s["likes"]):
    name = s["id"].lower()
    if not re.search(SPACE_OK.get(s["task"], "."), name) or re.search(SPACE_BAD.get(s["task"], "^$"), name):
        continue
    key = (s["id"], s["task"])
    if key in seen:
        continue
    seen.add(key)
    spaces.append({"i": s["id"], "lk": s["likes"], "k": s["task"]})
json.dump(spaces, open(f"{OUT}/spaces.json", "w"), separators=(",", ":"))

meta = {
    "updated": today.isoformat(),
    "repos": len(out_repos), "models": len(out_models), "spaces": len(spaces),
    "flagged": sum(r["x"] for r in out_repos),
    "excludedModels": sum(1 for m in hf["models"] if m["bad"]),
}
json.dump(meta, open(f"{OUT}/meta.json", "w"))
print(meta)
