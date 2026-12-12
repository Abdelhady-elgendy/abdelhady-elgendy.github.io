/* Needles — portfolio interactions. No build step, no framework: HTMX + vanilla JS.
   Background: the tally, one thin needle for every day of Rust since June 2023. */
(() => {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fine = matchMedia("(pointer: fine)").matches;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  htmx.config.globalViewTransitions = true;
  htmx.config.scrollIntoViewOnBoost = false;

  /* ---------- the tally: one needle for every day of Rust since 1 June 2023, today's is lit ---------- */
  const since = new Date("2023-06-01T00:00:00+02:00");
  const rustDays = () => Math.max(1, Math.floor((Date.now() - since) / 864e5));
  const mouse = { x: -1e4, y: -1e4, on: false };

  const tally = (() => {
    const cv = $("#tally");
    if (!cv || !cv.getContext) return { start() {}, sweep() {}, sync() {}, poke() {} };
    const ctx = cv.getContext("2d");
    const live = fine && !reduce, R = 190, SWEEP = 1400, FADE = 700;
    const wrap = (d) => d - Math.PI * Math.round(d / Math.PI); // a needle is a line: shortest turn, within ±90°
    const hash = (i, s) => { let h = Math.imul(i + 1, 374761393) ^ Math.imul(s + 1, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
    let W = 0, H = 0, dpr = 1, n = 0, nd = [], raf = 0, started = false, sw = null;

    const build = () => {
      n = rustDays();
      dpr = Math.min(devicePixelRatio || 1, 2);
      W = cv.clientWidth || innerWidth; H = cv.clientHeight || innerHeight;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      const cols = Math.max(1, Math.round(Math.sqrt(n * W / H))), rows = Math.ceil(n / cols);
      const cw = W / cols, ch = H / rows, base = Math.min(26, Math.max(9, Math.min(cw, ch) * .58));
      nd = Array.from({ length: n }, (_, i) => {
        const rest = (hash(i, 3) - .5) * .32;
        return { x: (i % cols + .5 + (hash(i, 1) - .5) * .24) * cw, y: ((i / cols | 0) + .5 + (hash(i, 2) - .5) * .24) * ch,
          rest, a: rest, b: 0, len: base * (.85 + hash(i, 4) * .25) * (i === n - 1 ? 1.25 : 1), al: (n > 1 ? .2 + .28 * i / (n - 1) : .48) * (W < 640 ? .75 : 1) };
      });
      kick();
    };

    const line = (o) => {
      const s = Math.sin(o.a) * o.len / 2, c = Math.cos(o.a) * o.len / 2;
      ctx.beginPath(); ctx.moveTo(o.x - s, o.y + c); ctx.lineTo(o.x + s, o.y - c); ctx.stroke();
    };
    // ease one needle toward the pointer (or back to rest); true while it is still moving
    const aim = (o) => {
      let ta = o.rest, tb = 0;
      if (live && mouse.on) {
        const dx = mouse.x - o.x, dy = mouse.y - o.y;
        if (dx < R && dx > -R && dy < R && dy > -R) {
          const d = Math.hypot(dx, dy);
          if (d < R) { const w = (1 - d / R) ** 2; ta = o.rest + w * wrap(Math.atan2(dx, -dy) - o.rest); tb = w * .45; }
        }
      }
      const da = wrap(ta - o.a);
      o.a += da * .12; o.b += (tb - o.b) * .12;
      return Math.abs(da) > .002 || Math.abs(tb - o.b) > .003;
    };

    const draw = (t) => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
      const st = sw ? t - sw.t0 : 0;
      if (sw && st > SWEEP + FADE) sw = null;
      let busy = !!sw;
      const shown = sw && sw.intro ? Math.min(n, Math.floor(st / SWEEP * n)) : n; // intro: the count climbs to today
      ctx.lineCap = "round"; ctx.lineWidth = 1.1; ctx.strokeStyle = "rgb(194,26,26)";
      for (let i = 0; i < shown && i < n - 1; i++) {
        const o = nd[i];
        if (aim(o)) busy = true;
        let boost = 0;
        if (sw) { const dt = st - i / n * SWEEP; if (dt >= 0 && dt < FADE) boost = (1 - dt / FADE) * .8; }
        ctx.globalAlpha = Math.min(1, o.al + o.b + boost);
        ctx.lineWidth = 1.1 + boost;
        line(o);
      }
      if (shown >= n) {
        const o = nd[n - 1];
        if (aim(o)) busy = true;
        ctx.globalAlpha = 1; ctx.strokeStyle = "#ff4d4d"; ctx.lineWidth = 1.6;
        ctx.shadowBlur = 12 * dpr; ctx.shadowColor = "rgba(255,60,60,.9)";
        line(o);
        ctx.shadowBlur = 0; ctx.shadowColor = "transparent";
      }
      ctx.globalAlpha = 1;
      return busy;
    };

    const frame = (t) => { raf = 0; if (!document.hidden && draw(t)) raf = requestAnimationFrame(frame); };
    function kick() { if (!raf && started && !document.hidden) raf = requestAnimationFrame(frame); }
    const sweep = (intro) => {
      if (reduce || (!started && !intro)) return;
      if (sw && sw.intro && performance.now() - sw.t0 < SWEEP) return; // let the intro finish counting
      sw = { t0: performance.now(), intro: !!intro }; kick();
    };
    const start = () => { if (started) return; started = true; reduce ? kick() : sweep(true); };

    let rt = 0;
    addEventListener("resize", () => {
      clearTimeout(rt);
      rt = setTimeout(() => {
        const w = cv.clientWidth || innerWidth, h = cv.clientHeight || innerHeight;
        if (!fine && w === W && Math.abs(h - H) < 150) return; // touch address bar showing/hiding
        build();
      }, 150);
    });
    document.addEventListener("visibilitychange", () => { if (!document.hidden) kick(); });
    build();
    return { start, sweep: () => sweep(false), sync: () => { if (rustDays() !== n) build(); }, poke: () => { if (live) kick(); } };
  })();

  addEventListener("pointermove", (e) => { mouse.x = e.clientX; mouse.y = e.clientY; mouse.on = true; tally.poke(); }, { passive: true });
  document.addEventListener("pointerout", (e) => { if (!e.relatedTarget) { mouse.on = false; tally.poke(); } });
  addEventListener("blur", () => { mouse.on = false; tally.poke(); });

  /* ---------- boot intro (once per visit) ---------- */
  const boot = $("#boot");
  if (boot) {
    const finish = () => { boot.classList.add("done"); sessionStorage.setItem("booted", "1"); setTimeout(() => boot.remove(), 900); tally.start(); };
    if (sessionStorage.getItem("booted") || reduce) { boot.remove(); setTimeout(tally.start, 300); }
    else {
      const out = $("#boot-out");
      const lines = [
        ["$ ", "whoami"], ["", "Needles. Rust maximalist."],
        ["$ ", "cargo run --release portfolio"], ["", "   Compiling needles v2026.12 (#880808)"],
        ["", "    Finished release [optimized] in 0.42s"],
      ];
      let li = 0;
      const typeLine = () => {
        if (li >= lines.length) return setTimeout(finish, 450);
        const [pre, txt] = lines[li++];
        const row = document.createElement("div");
        row.innerHTML = `<span class="text-[#ff4d4d]">${pre}</span><span></span>`;
        out.appendChild(row);
        const span = row.lastChild; let k = 0;
        const speed = pre ? 38 : 9;
        const step = () => { span.textContent = txt.slice(0, ++k); k < txt.length ? setTimeout(step, speed) : setTimeout(typeLine, pre ? 220 : 160); };
        step();
      };
      setTimeout(typeLine, 300);
      boot.addEventListener("click", finish);
      addEventListener("keydown", finish, { once: true });
    }
  } else setTimeout(tally.start, 300);

  /* ---------- per-content init (runs on first load and after every HTMX swap) ---------- */
  const io = new IntersectionObserver((es) => es.forEach((e) => {
    if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
  }), { threshold: .12 });

  const glyphs = "!<>-_\\/[]{}—=+*^?#01ABCDEF";
  const scramble = (el) => {
    const final = el.dataset.scramble || el.textContent;
    if (reduce) { el.textContent = final; return; }
    let f = 0;
    const run = () => {
      el.textContent = [...final].map((c, i) => (i < f / 3 ? c : c === " " ? " " : glyphs[Math.random() * glyphs.length | 0])).join("");
      if (f++ < final.length * 3) requestAnimationFrame(run); else el.textContent = final;
    };
    run();
  };

  const init = (scope) => {
    $$(".reveal", scope).forEach((el) => io.observe(el));
    $$("[data-scramble]", scope).forEach((el) => {
      setTimeout(() => scramble(el), sessionStorage.getItem("booted") ? 150 : 3400);
      el.addEventListener("mouseenter", () => scramble(el));
    });

    // rotating words
    $$("[data-rotate]", scope).forEach((el) => {
      const words = el.dataset.rotate.split("|"); let i = 0;
      setInterval(() => {
        el.animate([{ opacity: 1, filter: "blur(0)", transform: "none" }, { opacity: 0, filter: "blur(8px)", transform: "translateY(-10px)" }], { duration: 300, fill: "forwards" })
          .onfinish = () => {
            el.textContent = words[i = (i + 1) % words.length];
            el.animate([{ opacity: 0, filter: "blur(8px)", transform: "translateY(10px)" }, { opacity: 1, filter: "blur(0)", transform: "none" }], { duration: 400, fill: "forwards" });
          };
      }, 2600);
    });

    // 3D tilt + spotlight border
    $$(".card", scope).forEach((c) => {
      c.addEventListener("pointermove", (e) => {
        const r = c.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
        c.style.setProperty("--cx", x + "px"); c.style.setProperty("--cy", y + "px");
        if (fine && !reduce && !c.dataset.flat)
          c.style.transform = `perspective(1000px) rotateX(${(.5 - y / r.height) * 7}deg) rotateY(${(x / r.width - .5) * 9}deg) translateZ(0)`;
      });
      c.addEventListener("pointerleave", () => (c.style.transform = ""));
    });

    // magnetic buttons
    if (fine && !reduce) $$(".magnetic", scope).forEach((b) => {
      b.addEventListener("pointermove", (e) => {
        const r = b.getBoundingClientRect();
        b.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * .3}px, ${(e.clientY - r.top - r.height / 2) * .4}px)`;
      });
      b.addEventListener("pointerleave", () => (b.style.transform = ""));
    });

    // count-up numbers (the target is read on every frame: it may change while counting)
    $$("[data-count]", scope).forEach((el) => {
      const dec = +(el.dataset.dec || 0);
      const ob = new IntersectionObserver(([e]) => {
        if (!e.isIntersecting) return; ob.disconnect();
        const t0 = performance.now(), dur = 1600;
        const f = (t) => { const p = Math.min(1, (t - t0) / dur), v = +el.dataset.count * (1 - Math.pow(1 - p, 4));
          el.textContent = v.toFixed(dec); if (p < 1) requestAnimationFrame(f); else el.counted = true; };
        requestAnimationFrame(f);
      });
      ob.observe(el);
    });

    // language bars grow in
    $$("[data-bar]", scope).forEach((el) => {
      const ob = new IntersectionObserver(([e]) => { if (e.isIntersecting) { el.style.width = el.dataset.bar + "%"; ob.disconnect(); } });
      ob.observe(el);
    });

    // hovering the "days writing Rust" card sends a light through the tally
    $$("[data-rust-days]", scope).forEach((el) => el.closest(".card")?.addEventListener("pointerenter", () => tally.sweep()));

    liveGitHub(scope);
    langStats(scope);
  };

  /* ---------- live data ---------- */
  const clock = () => {
    const now = new Date(), days = rustDays();
    $$("[data-rust-days]").forEach((el) => (el.textContent = days.toLocaleString("en")));
    tally.sync(); // midnight: one more needle
    $$("[data-clock]").forEach((el) => (el.textContent = now.toLocaleTimeString("en-GB", { timeZone: "Europe/Paris", hour: "2-digit", minute: "2-digit", second: "2-digit" })));
  };
  setInterval(clock, 1000);

  async function liveGitHub(scope) {
    const els = $$("[data-gh]", scope);
    if (!els.length) return;
    // storage that never throws (blocked storage reads as empty); no value = read
    const keep = (area, k, v) => {
      try { const s = window[area]; if (v === undefined) return JSON.parse(s.getItem(k) || "null"); s.setItem(k, JSON.stringify(v)); } catch { return null; }
    };
    // what the page knew when it was committed: the fallback when GitHub refuses and nothing is remembered
    const base = {};
    els.forEach((el) => {
      const k = el.dataset.gh, v = el.dataset.known;
      if (k === "pushed" && v && !isNaN(Date.parse(v))) base.pushed = v;
      if (k === "repos" && /^\d+$/.test(v || "")) base.repos = +v;
    });
    // a last push only moves forward: the latest timestamp wins; the repo count comes from the first answer that has one
    const merge = (...ds) => ({
      repos: ds.map((d) => d && d.repos).find((n) => n != null),
      pushed: ds.map((d) => d && d.pushed).filter((t) => t && !isNaN(Date.parse(t))).sort((a, b) => Date.parse(a) - Date.parse(b)).pop(),
    });
    const show = (d) => d && els.forEach((el) => {
      const k = el.dataset.gh;
      if (k === "pushed" && d.pushed) {
        const h = Math.round((Date.now() - new Date(d.pushed)) / 36e5);
        el.textContent = h < 1 ? "less than an hour ago" : h < 48 ? `${h} h ago` : `${Math.round(h / 24)} days ago`;
      } else if (d[k] != null) el.textContent = d[k];
    });
    let last = keep("localStorage", "gh-last"), data = keep("sessionStorage", "gh");
    if (!data) {
      show(merge(last, base)); // the last good answer or the page's own, while GitHub is asked (it may refuse: 60 calls an hour per IP)
      try {
        const res = await fetch("https://api.github.com/users/notneedles/repos?per_page=100&sort=pushed");
        const r = res.ok ? await res.json() : null;
        if (Array.isArray(r)) keep("sessionStorage", "gh", data = { repos: r.length, pushed: r.map((x) => x.pushed_at).filter(Boolean).sort().pop() });
      } catch {}
    }
    if (data) keep("localStorage", "gh-last", last = merge(data, last)); // remembered only from a live answer
    show(merge(data, last, base));
  }

  // language percentages from the profile README (rewritten daily there); the values typed into the page are the fallback
  async function langStats(scope) {
    const card = $("[data-lang-rust]", scope), grid = $("[data-langs]", scope);
    if (!card && !grid) return;
    const keep = (v) => { try { if (v === undefined) return JSON.parse(sessionStorage.getItem("langs") || "null"); sessionStorage.setItem("langs", JSON.stringify(v)); } catch { return null; } };
    const ok = (rows) => Array.isArray(rows) && rows.length > 0 && rows.every((r) => r && typeof r.name === "string" && r.name && Number.isFinite(r.pct) && r.pct >= 0 && r.pct <= 100)
      && rows.reduce((s, r) => s + r.pct, 0) <= 100.5 ? rows : null;
    const parse = (txt) => {
      const lines = txt.split(/\r?\n/), at = lines.findIndex((l) => l.trim() === "needles@github:~$ cat languages.txt"), rows = [];
      if (at < 0) return null;
      for (const l of lines.slice(at + 1)) {
        if (!l.trim()) break;
        const m = l.match(/^\s*(\S.*?)\s+(\d+(?:\.\d+)?)%/);
        if (!m) return null;
        rows.push({ name: m[1], pct: +m[2] });
      }
      return ok(rows);
    };
    let rows = ok(keep());
    if (!rows) {
      try {
        const res = await fetch("https://raw.githubusercontent.com/notneedles/notneedles/main/README.md");
        rows = res.ok ? parse(await res.text()) : null;
      } catch {}
      if (!rows) return;
      keep(rows);
    }
    const rust = rows.find((r) => r.name === "Rust");
    if (card && rust) { card.dataset.count = rust.pct.toFixed(1); if (card.counted) card.textContent = rust.pct.toFixed(1); }
    if (grid) [...grid.children].forEach((row, i) => {
      const r = rows[i];
      if (!r) { row.style.display = "none"; return; }
      const [name, pct] = $$("span", row), bar = $("[data-bar]", row);
      if (name) name.textContent = r.name;
      if (pct) pct.textContent = r.pct.toFixed(1) + "%";
      if (bar) { bar.dataset.bar = r.pct; if (bar.style.width) bar.style.width = r.pct + "%"; } // already grown: go straight to the new width
    });
  }

  htmx.onLoad(init);
  clock();

  /* ---------- project modal (content loaded by HTMX) ---------- */
  document.addEventListener("htmx:beforeRequest", (e) => {
    const m = $("#modal");
    if (m && e.detail.target.id === "modal-body" && !m.open) m.showModal();
  });
  document.addEventListener("click", (e) => {
    const m = $("#modal");
    if (m && e.target === m) m.close();
    if (e.target.closest("[data-close]")) e.target.closest("dialog")?.close();
  });

  /* ---------- command palette: Ctrl/⌘ + K ---------- */
  const commands = [
    { k: "home", d: "Back to the top", run: () => go("index.html", "#top") },
    { k: "work", d: "Selected projects", run: () => go("index.html", "#work") },
    { k: "cv", d: "Open the CV (print-ready)", run: () => go("cv.html") },
    { k: "print cv", d: "Save the CV as PDF", run: () => go("cv.html?print=1") },
    { k: "partners", d: "How I work with partners", run: () => go("index.html", "#partners") },
    { k: "contact", d: "Get in touch", run: () => go("index.html", "#contact") },
    { k: "telegram", d: "Message @notneedles", run: () => open("https://t.me/notneedles", "_blank") },
    { k: "github", d: "github.com/notneedles", run: () => open("https://github.com/notneedles", "_blank") },
    { k: "tally", d: "Count the days: one needle each", run: () => tally.sweep() },
    { k: "rust", d: "Rewrite it in Rust", run: () => crabs() },
  ];
  const go = (page, hash = "") => {
    const here = location.pathname.endsWith(page) || (page === "index.html" && /\/$/.test(location.pathname));
    if (here && hash) { $(hash)?.scrollIntoView({ behavior: "smooth" }); return; }
    location.href = page + hash;
  };
  const pal = $("#palette");
  if (pal) {
    const input = $("input", pal), list = $("ul", pal);
    let sel = 0, shown = commands;
    const render = () => {
      const q = input.value.trim().toLowerCase();
      shown = commands.filter((c) => (c.k + " " + c.d).toLowerCase().includes(q));
      sel = Math.min(sel, Math.max(0, shown.length - 1));
      list.innerHTML = shown.map((c, i) => `<li data-i="${i}" class="flex items-center justify-between rounded-xl px-4 py-3 cursor-pointer ${i === sel ? "bg-[#880808]/40 text-white" : "text-white/60"}">
        <span class="mono">› ${c.k}</span><span class="text-xs">${c.d}</span></li>`).join("") || `<li class="px-4 py-3 text-white/40 mono">command not found: ${input.value}</li>`;
    };
    const openPal = () => { input.value = ""; sel = 0; render(); pal.showModal(); input.focus(); };
    input.addEventListener("input", () => { sel = 0; render(); });
    input.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown") { sel = (sel + 1) % shown.length; render(); e.preventDefault(); }
      if (e.key === "ArrowUp") { sel = (sel - 1 + shown.length) % shown.length; render(); e.preventDefault(); }
      if (e.key === "Enter" && shown[sel]) { pal.close(); shown[sel].run(); }
    });
    list.addEventListener("click", (e) => { const li = e.target.closest("li[data-i]"); if (li) { pal.close(); shown[+li.dataset.i].run(); } });
    addEventListener("keydown", (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); pal.open ? pal.close() : openPal(); }
    });
    document.addEventListener("click", (e) => { if (e.target.closest("[data-palette]")) openPal(); if (e.target === pal) pal.close(); });
  }

  /* ---------- easter egg: type "rust" anywhere ---------- */
  let buf = "";
  addEventListener("keydown", (e) => {
    if (e.target.matches("input, textarea")) return;
    buf = (buf + e.key.toLowerCase()).slice(-4);
    if (buf === "rust") crabs();
  });
  function crabs() {
    if (reduce) return;
    for (let i = 0; i < 40; i++) {
      const c = document.createElement("div");
      c.className = "crab"; c.textContent = "🦀";
      c.style.left = Math.random() * 100 + "vw";
      c.style.animationDuration = 2.5 + Math.random() * 2.5 + "s";
      c.style.animationDelay = Math.random() * 1.2 + "s";
      document.body.appendChild(c);
      setTimeout(() => c.remove(), 6500);
    }
    const t = $("#toast");
    if (t) { t.classList.remove("opacity-0", "translate-y-4"); setTimeout(() => t.classList.add("opacity-0", "translate-y-4"), 3200); }
  }

  /* ---------- CV: ?print=1 opens the print dialog ---------- */
  if (/print=1/.test(location.search) && $(".sheet")) setTimeout(() => print(), 900);
})();
