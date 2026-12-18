(() => {
  "use strict";
  const F = window.FTG;
  const $ = (s, el = document) => el.querySelector(s);
  const app = $("#app");
  const D = { repos: [], models: [], spaces: [], meta: {}, byId: new Map() };

  // ---------- small helpers ----------
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const num = (n) => n >= 1e6 ? (n / 1e6).toFixed(n >= 1e7 ? 0 : 1) + "M" : n >= 1e3 ? (n / 1e3).toFixed(n >= 1e4 ? 0 : 1) + "k" : String(n ?? 0);
  const gb = (x) => x == null ? "?" : x < 1 ? x.toFixed(1) : x < 10 ? x.toFixed(1).replace(/\.0$/, "") : Math.round(x);
  const params = (p) => !p ? "size unknown" : p >= 1e9 ? (p / 1e9).toFixed(p >= 1e10 ? 0 : 1).replace(/\.0$/, "") + "B params" : Math.round(p / 1e6) + "M params";
  const ago = (d) => {
    const days = Math.round((Date.now() - Date.parse(d)) / 864e5);
    if (isNaN(days)) return "";
    if (days < 2) return "today";
    if (days < 60) return days + " days ago";
    if (days < 730) return Math.round(days / 30) + " months ago";
    return Math.round(days / 365) + " years ago";
  };
  const store = {
    get(k, d) { try { const v = localStorage.getItem("ftg:" + k); return v ? JSON.parse(v) : d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem("ftg:" + k, JSON.stringify(v)); } catch { /* storage blocked */ } },
  };
  const repo = (ids) => { for (const id of [].concat(ids)) { const r = D.byId.get(id.toLowerCase()); if (r) return r; } return null; };
  const gh = (id) => "https://github.com/" + id;
  const hfm = (id) => "https://huggingface.co/" + id;
  const hfs = (id) => "https://huggingface.co/spaces/" + id;

  // ---------- machine ----------
  let M = store.get("machine", null);
  let prefs = store.get("prefs", { noCode: false, lang: "en", openOnly: false, role: null });
  const savePrefs = () => store.set("prefs", prefs);

  function gpuMem(m) { return m.mac ? m.ram * 0.7 : m.vram || 0; }
  function tierOf(m) {
    if (!m) return 1;
    if (m.mobile) return 0;
    const g = gpuMem(m);
    if (g >= 16) return 4;
    if (g >= 8 || (m.mac && m.ram >= 16)) return 3;
    if (g >= 4 || m.ram >= 16) return 2;
    if (m.ram >= 8) return 1;
    return 0;
  }
  const TIER_TEXT = [
    "Light: use free cloud tools in the browser",
    "Entry: small models run on the processor",
    "Mid: 7–8B chat models and basic image generation",
    "Strong: 7–14B models and SDXL-class images",
    "Workstation: 30B+ models and video generation",
  ];
  function machineLine(m) {
    if (!m) return "Not set";
    const parts = [m.mobile ? "Phone or tablet" : m.mac ? `Mac, ${m.ram} GB unified memory` : `${m.ram} GB RAM`];
    if (!m.mac && !m.mobile) parts.push(m.vram ? `${m.vram} GB graphics memory${m.gpu ? " (" + m.gpu + ")" : ""}` : "no graphics card");
    return parts.join(", ");
  }

  async function autoDetect() {
    const ua = navigator.userAgent;
    const mobile = /Android|iPhone|iPad|Mobile/i.test(ua);
    const mac = /Macintosh/.test(ua) && !mobile;
    let ram = navigator.deviceMemory || 8; // browsers cap this at 8
    let vendor = "";
    try {
      if (navigator.gpu) {
        const a = await navigator.gpu.requestAdapter();
        vendor = (a && a.info && (a.info.vendor || a.info.architecture)) || "";
      }
    } catch { /* WebGPU unavailable */ }
    const nvidia = /nvidia/i.test(vendor), amd = /amd|ati/i.test(vendor);
    return { ram: mac && ram >= 8 ? 16 : ram, vram: nvidia || amd ? 4 : 0, gpu: nvidia ? "NVIDIA (size unknown)" : amd ? "AMD (size unknown)" : "", mac, mobile, source: "estimate" };
  }
  function setMachine(m) { M = m; store.set("machine", m); renderChip(); route(); }

  // ---------- fit ----------
  const CPU_FRIENDLY = new Set(["tts", "asr", "embed", "segment"]);
  function need(model, format) {
    if (!model.pa) return null;
    const b = model.pa / 1e9;
    return format === "gguf" ? b * 0.6 * 1.2 : b * 2 * 1.2;
  }
  function fit(model, format) {
    const n = need(model, format);
    if (n == null) return { k: "unknown", need: null, label: "Size not listed" };
    const m = M || { ram: 8, vram: 0 };
    const g = gpuMem(m);
    if (m.mobile) return { k: "no", need: n, label: "Use the free online version" };
    if (g && n <= g * 0.9) return { k: "good", need: n, label: "Runs well" };
    if (format === "gguf" && n <= m.ram * 0.55) return { k: "slow", need: n, label: "Runs, but slowly" };
    if (CPU_FRIENDLY.has(model.k) && n <= m.ram * 0.4) return model.pa <= 1.2e9 ? { k: "good", need: n, label: "Runs well" } : { k: "slow", need: n, label: "Runs, but slowly" };
    if (model.k === "image" && n <= m.ram * 0.5) return { k: "slow", need: n, label: "Very slow without a graphics card" };
    return { k: "no", need: n, label: "Too big for this machine" };
  }
  function meter(f) {
    const m = M || { ram: 8, vram: 0 };
    const g = gpuMem(m);
    const cap = Math.max(g, m.ram * 0.55, f.need || 0, 1);
    const pct = (x) => Math.min(100, (x / cap) * 100).toFixed(1);
    const fast = g ? `<span class="m-fast" style="width:${pct(g * 0.9)}%"></span>` : "";
    const slowW = Math.max(m.ram * 0.55 - (g ? g * 0.9 : 0), 0);
    const slow = `<span class="m-slow" style="left:${g ? pct(g * 0.9) : 0}%;width:${pct(slowW)}%"></span>`;
    const mark = f.need != null ? `<span class="m-need" style="left:${pct(f.need)}%"></span>` : "";
    return `<div class="meter fit-${f.k}" role="img" aria-label="Needs about ${gb(f.need)} GB. ${esc(f.label)}.">
      <div class="m-track">${fast}${slow}${mark}</div>
      <div class="m-legend"><span>Needs about <b>${gb(f.need)} GB</b></span><span class="m-key">${g ? `<i class="k-fast"></i>graphics ${gb(g * 0.9)} GB` : ""}<i class="k-slow"></i>processor ${gb(m.ram * 0.55)} GB</span></div>
    </div>`;
  }
  const badge = (f) => `<span class="fit fit-${f.k}">${esc(f.label)}</span>`;

  // ---------- model selection ----------
  function langOk(mo) {
    if (!prefs.lang || prefs.lang === "en") return true;
    return (mo.la || []).includes(prefs.lang) || (mo.la || []).length > 20;
  }
  function modelsFor(task, format) {
    return D.models.filter((mo) => mo.k === task && (format !== "gguf" || (mo.g && /gguf/i.test(mo.i))) && langOk(mo) && (!prefs.openOnly || mo.open));
  }
  function pickModel(task, format) {
    const twoYears = Date.now() - 730 * 864e5;
    let list = modelsFor(task, format).filter((mo) => !mo.gt);
    const recent = list.filter((mo) => Date.parse(mo.u) > twoYears);
    if (recent.length) list = recent;
    const order = { good: 0, slow: 1, unknown: 2, no: 3 };
    const scored = list.map((mo) => ({ mo, f: fit(mo, format) }));
    const good = scored.filter((x) => x.f.k === "good");
    if (good.length) return good[0];
    const slow = scored.filter((x) => x.f.k === "slow");
    if (slow.length) return slow[0];
    scored.sort((a, b) => order[a.f.k] - order[b.f.k]);
    return scored[0] || null;
  }

  // ---------- layout ----------
  function renderChip() {
    const el = $("#machine-chip");
    if (!el) return;
    const t = tierOf(M);
    el.innerHTML = `<span class="tier t${t}">Tier ${t}</span><span class="chip-text">${esc(machineLine(M))}${M && M.source === "estimate" ? " (estimate)" : ""}</span>`;
  }
  function page(html, title) {
    app.innerHTML = html;
    document.title = title ? `${title} | Free Tools Guide` : "Free Tools Guide: free GitHub tools and AI models matched to your computer";
    window.scrollTo(0, 0);
    app.focus({ preventScroll: true });
  }

  function machinePanel(compact) {
    const t = tierOf(M);
    const presets = F.presets.map((p) => `<option value="${p.id}">${esc(p.name)}</option>`).join("");
    return `<section class="machine ${compact ? "compact" : ""}" aria-labelledby="mtitle">
      <div class="machine-now">
        <h2 id="mtitle">Your computer</h2>
        <p class="machine-line">${esc(machineLine(M))}${M && M.source === "estimate" ? ` <span class="muted">(estimated by your browser)</span>` : ""}</p>
        <p class="tier-line"><span class="tier t${t}">Tier ${t}</span> ${esc(TIER_TEXT[t])}</p>
      </div>
      <div class="machine-set">
        <label for="preset">Pick the closest setup</label>
        <select id="preset"><option value="">Choose…</option>${presets}</select>
        <details class="scan">
          <summary>Get the exact numbers with a one-line scan</summary>
          <p id="scan-how">Run one command and paste the line it prints. It only reads memory and graphics card details, and nothing is uploaded: you can read the whole command first.</p>
          <div class="os-tabs" role="tablist">
            <button role="tab" data-os="win" aria-selected="true">Windows</button>
            <button role="tab" data-os="mac" aria-selected="false">Mac</button>
            <button role="tab" data-os="linux" aria-selected="false">Linux</button>
          </div>
          <pre class="cmd" id="scan-cmd"></pre>
          <button class="btn-quiet" id="copy-cmd">Copy command</button>
          <label for="scan-code">Paste the result (starts with FTG1)</label>
          <div class="row"><input id="scan-code" placeholder="FTG1;ram=16;vram=4;gpu=…" autocomplete="off"><button class="btn" id="apply-code">Use these numbers</button></div>
          <p class="err" id="scan-err" role="alert"></p>
        </details>
      </div>
    </section>`;
  }
  const SCAN = {
    win: `$r=[math]::Round((Get-CimInstance Win32_ComputerSystem).TotalPhysicalMemory/1GB);$g='';$v=0;try{$n=(nvidia-smi --query-gpu=name,memory.total --format=csv,noheader,nounits -i 0) -split ',';$g=$n[0].Trim();$v=[math]::Round([int]$n[1]/1024)}catch{$c=Get-CimInstance Win32_VideoController|Sort-Object AdapterRAM -Descending|Select-Object -First 1;$g=$c.Name;$v=[math]::Round($c.AdapterRAM/1GB)};"FTG1;ram=$r;vram=$v;gpu=$g;os=win"`,
    mac: `echo "FTG1;ram=$(( $(sysctl -n hw.memsize) / 1073741824 ));vram=0;gpu=$(sysctl -n machdep.cpu.brand_string);os=mac"`,
    linux: `echo "FTG1;ram=$(free -g | awk '/Mem:/{print $2+1}');vram=$(nvidia-smi --query-gpu=memory.total --format=csv,noheader,nounits 2>/dev/null | head -1 | awk '{print int($1/1024)}');gpu=$(nvidia-smi --query-gpu=name --format=csv,noheader 2>/dev/null | head -1);os=linux"`,
  };
  function bindMachine() {
    const sel = $("#preset");
    if (!sel) return;
    sel.addEventListener("change", () => {
      const p = F.presets.find((x) => x.id === sel.value);
      if (p) setMachine({ ram: p.ram, vram: p.vram, gpu: p.gpu || "", mac: !!p.mac, mobile: !!p.mobile, source: "preset" });
    });
    const cmd = $("#scan-cmd");
    let os = /Mac/.test(navigator.platform) ? "mac" : /Linux/.test(navigator.platform) ? "linux" : "win";
    const showOs = () => {
      cmd.textContent = SCAN[os];
      $("#scan-how").textContent = (os === "win" ? "Open PowerShell (Start menu, type PowerShell), paste this and press Enter. " : "Open Terminal, paste this and press Enter. ") + "It only reads your memory and graphics card details, and nothing is uploaded: you can read the whole command first. Then paste the line it prints below.";
      document.querySelectorAll(".os-tabs button").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.os === os)));
    };
    document.querySelectorAll(".os-tabs button").forEach((b) => b.addEventListener("click", () => { os = b.dataset.os; showOs(); }));
    showOs();
    $("#copy-cmd").addEventListener("click", async (e) => {
      try { await navigator.clipboard.writeText(SCAN[os]); e.target.textContent = "Copied"; } catch { e.target.textContent = "Select the text and copy it"; }
    });
    $("#apply-code").addEventListener("click", () => {
      const raw = $("#scan-code").value.trim();
      const err = $("#scan-err");
      if (!raw.startsWith("FTG1")) { err.textContent = "That line doesn't start with FTG1. Run the command again and paste the full line it prints."; return; }
      const kv = Object.fromEntries(raw.split(";").slice(1).map((p) => { const i = p.indexOf("="); return [p.slice(0, i), p.slice(i + 1)]; }));
      const ram = parseInt(kv.ram, 10);
      if (!ram) { err.textContent = "Couldn't read the memory size from that line. Paste the whole line, starting with FTG1."; return; }
      setMachine({ ram, vram: parseInt(kv.vram, 10) || 0, gpu: (kv.gpu || "").slice(0, 60), mac: kv.os === "mac", mobile: false, source: "scan" });
    });
  }

  // ---------- pages ----------
  function catTop(cid) {
    return D.repos.filter((r) => r.pc === cid && !r.x && !r.a).slice(0, 3);
  }
  function catCount(cid) { return D.repos.filter((r) => r.c.includes(cid)).length; }

  function home() {
    const roles = F.roles.map((r) => `<a class="role" href="#/guide/${r.id}"><b>${esc(r.name)}</b><span>${esc(r.note)}</span></a>`).join("");
    const tasks = Object.entries(F.tasks).map(([id, t]) => `<a class="task-link" href="#/task/${id}">${esc(t.name)}</a>`).join("");
    const cats = F.categories.map((c) => `<a class="cat" href="#/cat/${c.id}">
        <span class="cat-head"><b>${esc(c.name)}</b><span class="count">${num(catCount(c.id))}</span></span>
        <span class="cat-blurb">${esc(c.blurb)}</span>
        <span class="cat-top">${catTop(c.id).map((r) => esc(r.i.split("/")[1])).join(", ")}</span></a>`).join("");
    page(`
      <section class="hero">
        <h1>Find the free tool that fits your work and your computer.</h1>
        <p class="lede">${num(D.meta.repos)} GitHub projects and ${num(D.meta.models)} Hugging Face models, sorted into categories, ranked, and checked against your machine. Start with who you are.</p>
        <div class="roles" role="list">${roles}</div>
      </section>
      <section class="band">
        <h2>Or start from a task</h2>
        <div class="task-links">${tasks}</div>
      </section>
      <section>
        <div class="sec-head"><h2>Browse by category</h2><a href="#/models">All AI models</a></div>
        <div class="cats">${cats}</div>
      </section>
      <section>
        <div class="sec-head"><h2>Ready-made bundles</h2><a href="#/bundles">See all</a></div>
        <div class="bundle-row">${F.bundles.map((b) => `<a class="bundle-link" href="#/bundles"><b>${esc(b.name)}</b><span>${esc(b.note)}</span></a>`).join("")}</div>
      </section>`);
  }

  function guide(roleId, step) {
    const role = F.roles.find((r) => r.id === roleId) || F.roles[0];
    prefs.role = role.id; savePrefs();
    const steps = ["Who you are", "What you want to do", "Your computer", "Your limits"];
    const s = Math.min(Math.max(parseInt(step || "2", 10), 2), 4);
    const nav = `<ol class="steps">${steps.map((name, i) => `<li class="${i + 1 < s ? "done" : i + 1 === s ? "now" : ""}" ${i + 1 === s ? 'aria-current="step"' : ""}>${esc(name)}</li>`).join("")}</ol>`;
    let body = "";
    if (s === 2) {
      body = `<h1>${esc(role.name)}: what do you want to do?</h1>
        <p class="lede">Guided tasks give you one recommended setup. Categories let you browse everything ranked.</p>
        <h2 class="small">Guided tasks</h2>
        <div class="task-links">${role.tasks.map((t) => `<a class="task-link" href="#/guide/${role.id}/3?task=${t}">${esc(F.tasks[t].name)}</a>`).join("")}</div>
        <h2 class="small">Browse categories</h2>
        <div class="cats slim">${role.cats.map((cid) => { const c = F.categories.find((x) => x.id === cid); return `<a class="cat" href="#/cat/${cid}"><span class="cat-head"><b>${esc(c.name)}</b><span class="count">${num(catCount(cid))}</span></span><span class="cat-blurb">${esc(c.blurb)}</span></a>`; }).join("")}</div>`;
    } else if (s === 3) {
      body = `<h1>Check your computer</h1>
        <p class="lede">The guide uses this to tell you what will run well, what will run slowly, and when a free online version is the better choice.</p>
        ${machinePanel(false)}
        <p class="next"><a class="btn" href="#/guide/${role.id}/4${location.hash.includes("?") ? "?" + location.hash.split("?")[1] : ""}">Continue</a></p>`;
    } else {
      body = `<h1>Any limits?</h1>
        <p class="lede">Leave these as they are if you're not sure. You can change them on the results page.</p>
        ${limitsForm()}
        <p class="next"><a class="btn" href="#/task/${new URLSearchParams(location.hash.split("?")[1] || "").get("task") || role.tasks[0]}">Show my recommendation</a></p>`;
    }
    page(`<div class="guide">${nav}${body}</div>`, "Guide");
    bindMachine(); bindLimits(false);
  }

  function limitsForm() {
    const langs = F.languages.map((l) => `<option value="${l.id}" ${prefs.lang === l.id ? "selected" : ""}>${esc(l.name)}</option>`).join("");
    return `<form class="limits" onsubmit="return false">
      <label class="check"><input type="checkbox" id="lim-nocode" ${prefs.noCode ? "checked" : ""}> No coding: installers and apps only</label>
      <label class="check"><input type="checkbox" id="lim-open" ${prefs.openOnly ? "checked" : ""}> Open licenses only (fine for business use)</label>
      <label class="sel">Language <select id="lim-lang">${langs}</select></label>
    </form>`;
  }
  function bindLimits(rerender) {
    const nc = $("#lim-nocode"), op = $("#lim-open"), lg = $("#lim-lang");
    if (!nc) return;
    const upd = () => { prefs.noCode = nc.checked; prefs.openOnly = op.checked; prefs.lang = lg.value; savePrefs(); if (rerender) route(); };
    [nc, op, lg].forEach((el) => el.addEventListener("change", upd));
  }

  const LEVEL = ["", "Installer, no coding", "A few commands", "Developer setup"];
  function toolsFor(task) {
    const t = tierOf(M);
    return task.tools.map((tool) => ({ ...tool, r: repo(tool.repo) })).filter((x) => x.r)
      .map((x) => ({ ...x, ok: t >= x.minTier && !(prefs.noCode && x.level > 1) }));
  }

  function taskPage(id) {
    const task = F.tasks[id];
    if (!task) return notFound();
    const tools = toolsFor(task);
    const okTools = tools.filter((x) => x.ok && !x.addon);
    const autoPick = pickModel(task.hfTask, task.modelFormat);
    const spaces = D.spaces.filter((s) => s.k === task.spaceTask).slice(0, 6);
    const cloudFirst = !okTools.length || tierOf(M) === 0 || (!okTools[0].ownModel && !okTools[0].model && autoPick && autoPick.f.k === "no");
    const main = okTools[0];
    // A tool can name its own model, or bring one with it (ownModel); otherwise pick the best fit.
    let pick = autoPick;
    if (main && main.model) {
      const mo = D.models.find((m) => m.i.toLowerCase() === main.model.toLowerCase());
      pick = mo ? { mo, f: mo.pa ? fit(mo, task.modelFormat) : main.light ? { k: "good", need: null, label: "Runs well (very small model)" } : fit(mo, task.modelFormat) } : null;
    }
    if (main && main.ownModel) pick = null;
    const modelId = pick ? pick.mo.i : "";

    const stepsHtml = (tool) => `<ol class="howto">${tool.steps.map((s) => `<li>${esc(s).replace("{model}", `<code>${esc(modelId)}</code>`)}</li>`).join("")}</ol>`;
    const repoMeta = (r) => `<span class="meta"><span title="GitHub stars">★ ${num(r.s)}</span><span>updated ${ago(r.p)}</span><span>${esc(r.l && r.l !== "NOASSERTION" ? r.l : "license not stated")}</span></span>`;

    let start;
    if (cloudFirst) {
      const sp = task.cloud ? { i: "x/" + task.cloud.name, lk: null, url: task.cloud.url } : spaces[0];
      start = `<div class="start cloud">
        <p class="start-label">Start here</p>
        <h2>Try it free in your browser</h2>
        <p>${tierOf(M) === 0 ? "On this device, a free online version is the best way to start." : okTools.length ? "The models for this task are too big for this computer, so start with a free online version." : "None of the apps for this task fit your computer and limits. A free online version runs on Hugging Face's servers instead."}</p>
        ${sp ? `<p><a class="btn" href="${sp.url || hfs(sp.i)}" target="_blank" rel="noopener">Open ${esc(sp.i.split("/")[1])} on Hugging Face</a>${sp.lk != null ? ` <span class="muted">♥ ${num(sp.lk)} likes</span>` : ""}</p>${task.cloud ? `<p class="muted">${esc(task.cloud.note)}</p>` : ""}` : ""}
      </div>`;
    } else {
      const f = pick ? pick.f : null;
      start = `<div class="start">
        <p class="start-label">Start here</p>
        <div class="start-grid">
          <div>
            <h2><a href="${gh(main.r.i)}" target="_blank" rel="noopener">${esc(main.r.i.split("/")[1])}</a></h2>
            <p class="pitch">${esc(main.pitch)}</p>
            ${repoMeta(main.r)}
            <p class="level">${esc(LEVEL[main.level])}${main.cpuOk ? ", works without a graphics card" : ", needs a graphics card"}</p>
          </div>
          ${pick ? `<div class="with-model">
            <p class="muted">With this model</p>
            <h3><a href="${hfm(pick.mo.i)}" target="_blank" rel="noopener">${esc(pick.mo.i)}</a></h3>
            <span class="meta"><span>${params(pick.mo.pa)}</span><span>♥ ${num(pick.mo.lk)}</span><span>${num(pick.mo.dl)} downloads/month</span><span>${esc(pick.mo.li || "license not stated")}</span></span>
            ${f.need != null ? meter(f) : ""} ${badge(f)}
          </div>` : main.ownModel ? `<div class="with-model"><p class="muted">Model</p><p>${esc(main.ownModel)}</p></div>` : ""}
        </div>
        <h3>Set it up</h3>
        ${stepsHtml(main)}
      </div>`;
    }

    const others = tools.filter((x) => x !== main).map((x) => `<li class="alt ${x.ok ? "" : "dim"}">
        <div><a href="${gh(x.r.i)}" target="_blank" rel="noopener"><b>${esc(x.r.i.split("/")[1])}</b></a> <span class="muted">${esc(x.r.i.split("/")[0])}</span>
        <p>${esc(x.pitch)}</p>${repoMeta(x.r)}
        <p class="level">${esc(LEVEL[x.level])}${!x.ok ? (tierOf(M) < x.minTier ? ". Needs a stronger computer (Tier " + x.minTier + "+)" : ". Hidden by your no-coding limit") : ""}${x.addon ? ". Add-on" : ""}</p></div>
        <details><summary>Setup steps</summary>${stepsHtml(x)}</details></li>`).join("");

    const ms = modelsFor(task.hfTask, task.modelFormat).slice(0, 60).map((mo) => ({ mo, f: fit(mo, task.modelFormat) }));
    const order = { good: 0, slow: 1, unknown: 2, no: 3 };
    ms.sort((a, b) => order[a.f.k] - order[b.f.k] || b.mo.sc - a.mo.sc);
    const modelRows = ms.slice(0, 20).map(({ mo, f }, i) => `<tr><td class="rank">${i + 1}</td>
      <td><a href="${hfm(mo.i)}" target="_blank" rel="noopener">${esc(mo.i)}</a>${mo.gt ? ' <span class="tag">sign-up to download</span>' : ""}</td>
      <td>${params(mo.pa)}</td><td>${badge(f)}</td><td class="n">${num(mo.lk)}</td><td class="n">${num(mo.dl)}</td><td>${esc(mo.li || "–")}</td></tr>`).join("");

    page(`<article class="task">
      <p class="crumb"><a href="#/">Home</a>${prefs.role ? ` / <a href="#/guide/${prefs.role}">${esc(F.roles.find((r) => r.id === prefs.role).name)}</a>` : ""}</p>
      <h1>${esc(task.name)}</h1>
      <p class="lede">${esc(task.why)}</p>
      <div class="context">
        <p><span class="tier t${tierOf(M)}">Tier ${tierOf(M)}</span> ${esc(machineLine(M))} <a href="#/machine">Change</a></p>
        ${limitsForm()}
      </div>
      ${start}
      ${others ? `<section><h2>Other good options</h2><ul class="alts">${others}</ul></section>` : ""}
      ${modelRows ? `<section><h2>${esc(F.hfTaskNames[task.hfTask])} ranked for your computer</h2>
        <p class="muted">${task.modelFormat === "gguf" ? "Sizes assume the common 4-bit download (Q4)." : "Sizes assume full-quality files; compressed versions need less."} Models that fit come first.</p>
        <div class="table-wrap"><table><thead><tr><th>#</th><th>Model</th><th>Size</th><th>On your computer</th><th class="n">Likes</th><th class="n">Downloads/mo</th><th>License</th></tr></thead><tbody>${modelRows}</tbody></table></div></section>` : ""}
      ${spaces.length ? `<section><h2>${esc(task.spacesTitle || "Try free in your browser")}</h2>${task.cloud ? `<p>To chat in the browser now: <a href="${task.cloud.url}" target="_blank" rel="noopener">${esc(task.cloud.name)}</a>. ${esc(task.cloud.note)}</p>` : ""}<ul class="spaces">${spaces.map((s) => `<li><a href="${hfs(s.i)}" target="_blank" rel="noopener">${esc(s.i.split("/")[1])}</a> <span class="muted">by ${esc(s.i.split("/")[0])}, ♥ ${num(s.lk)}</span></li>`).join("")}</ul></section>` : ""}
    </article>`, task.short);
    bindLimits(true);
  }

  function catPage(cid, tab) {
    const c = F.categories.find((x) => x.id === cid);
    if (!c) return notFound();
    const tabs = [["tools", "GitHub projects"]].concat(c.hf.map((k) => [k, F.hfTaskNames[k]]));
    const cur = tabs.find((t) => t[0] === tab) ? tab : "tools";
    const tabNav = tabs.length > 1 ? `<nav class="tabs" aria-label="${esc(c.name)} sections">${tabs.map(([k, n]) => `<a href="#/cat/${cid}/${k}" ${k === cur ? 'aria-current="page"' : ""}>${esc(n)}</a>`).join("")}</nav>` : "";
    page(`<article class="catpage">
      <p class="crumb"><a href="#/">Home</a> / Categories</p>
      <h1>${esc(c.name)}</h1>
      <p class="lede">${esc(c.blurb)}</p>
      ${tabNav}
      <div id="list"></div>
    </article>`, c.name);
    if (cur === "tools") repoList($("#list"), D.repos.filter((r) => r.c.includes(cid)));
    else modelList($("#list"), cur);
  }

  function repoList(el, all) {
    let q = "", sort = "sc", recent = false, osi = false, shown = 50;
    el.innerHTML = `<div class="filters">
      <input type="search" id="f-q" placeholder="Search names and descriptions" aria-label="Search">
      <label class="sel">Sort <select id="f-sort"><option value="sc">Guide score</option><option value="s">Stars</option><option value="p">Recently updated</option></select></label>
      <label class="check"><input type="checkbox" id="f-recent"> Updated this year</label>
      <label class="check"><input type="checkbox" id="f-osi"> Open-source license</label>
    </div><p class="muted" id="f-count"></p><ol class="repos" id="f-out"></ol><p><button class="btn-quiet" id="f-more">Show 50 more</button></p>`;
    const draw = () => {
      const yearAgo = Date.now() - 365 * 864e5;
      let rows = all.filter((r) => (!q || (r.i + " " + r.d + " " + r.t.join(" ")).toLowerCase().includes(q)) && (!recent || Date.parse(r.p) > yearAgo) && (!osi || r.osi));
      rows = rows.slice().sort((a, b) => sort === "p" ? Date.parse(b.p) - Date.parse(a.p) : b[sort] - a[sort]);
      $("#f-count").textContent = `${rows.length.toLocaleString()} projects`;
      $("#f-out").innerHTML = rows.slice(0, shown).map((r, i) => `<li>
        <span class="rank">${i + 1}</span>
        <div class="repo-body">
          <p class="repo-name"><a href="${gh(r.i)}" target="_blank" rel="noopener"><b>${esc(r.i.split("/")[1])}</b></a> <span class="muted">${esc(r.i.split("/")[0])}</span>
          ${r.a ? '<span class="tag warn">archived</span>' : ""}${r.x ? '<span class="tag warn" title="Stars are very high compared to forks and age, which can mean bought stars.">stars look inflated</span>' : ""}</p>
          <p class="repo-desc">${esc(r.d)}</p>
          <span class="meta"><span>★ ${num(r.s)}</span><span>updated ${ago(r.p)}</span>${r.lg ? `<span>${esc(r.lg)}</span>` : ""}<span>${esc(r.l && r.l !== "NOASSERTION" ? r.l : "license not stated")}</span></span>
        </div></li>`).join("") || `<li class="empty">No projects match. Clear the search or untick a filter.</li>`;
      $("#f-more").hidden = rows.length <= shown;
    };
    $("#f-q").addEventListener("input", (e) => { q = e.target.value.trim().toLowerCase(); shown = 50; draw(); });
    $("#f-sort").addEventListener("change", (e) => { sort = e.target.value; draw(); });
    $("#f-recent").addEventListener("change", (e) => { recent = e.target.checked; draw(); });
    $("#f-osi").addEventListener("change", (e) => { osi = e.target.checked; draw(); });
    $("#f-more").addEventListener("click", () => { shown += 50; draw(); });
    draw();
  }

  function modelList(el, task) {
    const format = task === "chat" ? "gguf" : "fp16";
    let fitsOnly = false, ggufOnly = task === "chat", q = "", shown = 50;
    el.innerHTML = `<div class="filters">
      <input type="search" id="m-q" placeholder="Search models" aria-label="Search models">
      <label class="check"><input type="checkbox" id="m-fit"> Only models that run on my computer</label>
      ${task === "chat" ? '<label class="check"><input type="checkbox" id="m-gguf" checked> Ready-to-run downloads (GGUF)</label>' : ""}
    </div>
    <p class="muted">Your computer: ${esc(machineLine(M))}. <a href="#/machine">Change</a></p>
    <div class="table-wrap"><table><thead><tr><th>#</th><th>Model</th><th>Size</th><th>On your computer</th><th class="n">Likes</th><th class="n">Downloads/mo</th><th>Updated</th><th>License</th></tr></thead><tbody id="m-out"></tbody></table></div>
    <p><button class="btn-quiet" id="m-more">Show 50 more</button></p>`;
    const draw = () => {
      let rows = D.models.filter((m) => m.k === task && (!ggufOnly || (m.g && /gguf/i.test(m.i))) && (!q || m.i.toLowerCase().includes(q)))
        .map((mo) => ({ mo, f: fit(mo, ggufOnly ? "gguf" : format) }));
      if (fitsOnly) rows = rows.filter((x) => x.f.k === "good" || x.f.k === "slow");
      $("#m-out").innerHTML = rows.slice(0, shown).map(({ mo, f }, i) => `<tr><td class="rank">${i + 1}</td>
        <td><a href="${hfm(mo.i)}" target="_blank" rel="noopener">${esc(mo.i)}</a>${mo.gt ? ' <span class="tag">sign-up to download</span>' : ""}</td>
        <td>${params(mo.pa)}</td><td>${badge(f)}</td><td class="n">${num(mo.lk)}</td><td class="n">${num(mo.dl)}</td><td>${ago(mo.u)}</td><td>${esc(mo.li || "–")}</td></tr>`).join("") || `<tr><td colspan="8" class="empty">No models match. Untick a filter or pick a stronger setup under Your computer.</td></tr>`;
      $("#m-more").hidden = rows.length <= shown;
    };
    $("#m-q").addEventListener("input", (e) => { q = e.target.value.trim().toLowerCase(); shown = 50; draw(); });
    $("#m-fit").addEventListener("change", (e) => { fitsOnly = e.target.checked; draw(); });
    const g = $("#m-gguf"); if (g) g.addEventListener("change", (e) => { ggufOnly = e.target.checked; draw(); });
    $("#m-more").addEventListener("click", () => { shown += 50; draw(); });
    draw();
  }

  function modelsPage(task) {
    const keys = Object.keys(F.hfTaskNames);
    const cur = keys.includes(task) ? task : "chat";
    page(`<article><p class="crumb"><a href="#/">Home</a> / AI models</p>
      <h1>Free AI models from Hugging Face</h1>
      <p class="lede">Ranked by likes, monthly downloads and recent updates, and checked against your computer. Explicit and "uncensored" models are left out.</p>
      <nav class="tabs" aria-label="Model types">${keys.map((k) => `<a href="#/models/${k}" ${k === cur ? 'aria-current="page"' : ""}>${esc(F.hfTaskNames[k])}</a>`).join("")}</nav>
      <div id="list"></div></article>`, "AI models");
    modelList($("#list"), cur);
  }

  function bundlesPage() {
    page(`<article><p class="crumb"><a href="#/">Home</a> / Bundles</p>
      <h1>Ready-made bundles</h1>
      <p class="lede">Sets of free tools that work well together for one goal.</p>
      ${F.bundles.map((b) => `<section class="bundle"><h2>${esc(b.name)}</h2><p>${esc(b.note)}</p><ol class="bundle-items">${b.items.map(([id, job]) => {
        const r = repo(id);
        return r ? `<li><span class="job">${esc(job)}</span><a href="${gh(r.i)}" target="_blank" rel="noopener"><b>${esc(r.i.split("/")[1])}</b></a><span class="meta"><span>★ ${num(r.s)}</span><span>updated ${ago(r.p)}</span></span></li>` : "";
      }).join("")}</ol></section>`).join("")}
    </article>`, "Bundles");
  }

  function machinePage() {
    page(`<article><p class="crumb"><a href="#/">Home</a> / Your computer</p>
      <h1>Your computer</h1>
      <p class="lede">Everything on this site is checked against these numbers. They're saved only in this browser.</p>
      ${machinePanel(false)}
      <section><h2>What the tiers mean</h2><ol class="tiers" start="0">${TIER_TEXT.map((t, i) => `<li><span class="tier t${i}">Tier ${i}</span> ${esc(t)}</li>`).join("")}</ol></section>
    </article>`, "Your computer");
    bindMachine();
  }

  function aboutPage() {
    page(`<article class="prose"><p class="crumb"><a href="#/">Home</a> / How this works</p>
      <h1>How this guide works</h1>
      <p>Every week the guide reads public data from GitHub and Hugging Face. Last update: <b>${esc(D.meta.updated)}</b>.</p>
      <h2>What's included</h2>
      <p>${num(D.meta.repos)} GitHub projects with at least 500 stars, found through GitHub topics in 12 work areas, plus ${num(D.meta.models)} of the most-used Hugging Face models across 10 tasks and ${num(D.meta.spaces)} free Spaces you can try in the browser.</p>
      <h2>How projects are ranked</h2>
      <p>The guide score starts from stars, then adds points for recent updates and forks and removes points for archived projects, missing licenses and suspicious star counts. ${num(D.meta.flagged)} projects are flagged because their stars look inflated compared to their forks and age. You can always sort by stars instead.</p>
      <h2>How models are checked against your computer</h2>
      <p>A model's memory need is estimated from its parameter count: about 0.72 GB per billion parameters for 4-bit downloads, and 2.4 GB per billion for full-quality files. If it fits in your graphics memory it runs well; if it fits in your RAM it runs, but slowly. Mac unified memory counts as about 70% graphics memory.</p>
      <h2>What's left out</h2>
      <p>${num(D.meta.excludedModels)} models marked explicit, "uncensored" or role-play are excluded. Nothing about your computer is uploaded: the check runs in your browser.</p>
    </article>`, "How it works");
  }

  function notFound() { page(`<article><h1>Page not found</h1><p>That link doesn't match any page. <a href="#/">Go to the start</a>.</p></article>`, "Not found"); }

  // ---------- router ----------
  function route() {
    const h = location.hash.replace(/^#\/?/, "").split("?")[0];
    const [a, b, c] = h.split("/");
    document.querySelectorAll(".topnav a").forEach((el) => el.toggleAttribute("aria-current", el.getAttribute("href") === "#/" + (a || "")));
    if (!a) return home();
    if (a === "guide") return guide(b, c);
    if (a === "task") return taskPage(b);
    if (a === "cat") return catPage(b, c);
    if (a === "models") return modelsPage(b);
    if (a === "bundles") return bundlesPage();
    if (a === "machine") return machinePage();
    if (a === "about") return aboutPage();
    notFound();
  }

  async function init() {
    try {
      const [repos, models, spaces, meta] = await Promise.all(["repos", "models", "spaces", "meta"].map((f) => fetch(`data/${f}.json`).then((r) => { if (!r.ok) throw new Error(f); return r.json(); })));
      Object.assign(D, { repos, models, spaces, meta });
      repos.forEach((r) => D.byId.set(r.i.toLowerCase(), r));
      $("#updated").textContent = meta.updated;
    } catch (e) {
      app.innerHTML = `<article><h1>The guide's data didn't load</h1><p>Check your connection and reload the page.</p></article>`;
      return;
    }
    if (!M) { M = await autoDetect(); store.set("machine", M); }
    renderChip();
    window.addEventListener("hashchange", route);
    route();
  }
  init();
})();
