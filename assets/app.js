/* Needles — portfolio interactions. No build step, no framework: HTMX + vanilla JS. */
(() => {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fine = matchMedia("(pointer: fine)").matches;
  const root = document.documentElement;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  htmx.config.globalViewTransitions = true;
  htmx.config.scrollIntoViewOnBoost = false;

  /* ---------- pointer spotlight ---------- */
  const mouse = { x: innerWidth / 2, y: innerHeight / 3, on: false };
  addEventListener("pointermove", (e) => {
    mouse.x = e.clientX; mouse.y = e.clientY; mouse.on = true;
    root.style.setProperty("--mx", e.clientX + "px");
    root.style.setProperty("--my", e.clientY + "px");
  }, { passive: true });
  addEventListener("pointerleave", () => (mouse.on = false));

  /* ---------- particle constellation ---------- */
  const cv = $("#field");
  if (cv && !reduce) {
    const ctx = cv.getContext("2d");
    let W, H, dpr, pts = [];
    const resize = () => {
      dpr = Math.min(devicePixelRatio || 1, 2);
      W = cv.width = innerWidth * dpr; H = cv.height = innerHeight * dpr;
      cv.style.width = innerWidth + "px"; cv.style.height = innerHeight + "px";
      const n = Math.min(110, Math.floor((innerWidth * innerHeight) / 14000));
      pts = Array.from({ length: n }, () => ({
        x: Math.random() * W, y: Math.random() * H,
        vx: (Math.random() - .5) * .25 * dpr, vy: (Math.random() - .5) * .25 * dpr,
        r: (Math.random() * 1.4 + .4) * dpr,
      }));
    };
    resize(); addEventListener("resize", resize);
    const link = 130;
    const tick = () => {
      ctx.clearRect(0, 0, W, H);
      const mx = mouse.x * dpr, my = mouse.y * dpr;
      for (const p of pts) {
        p.x += p.vx; p.y += p.vy;
        if (p.x < 0 || p.x > W) p.vx *= -1;
        if (p.y < 0 || p.y > H) p.vy *= -1;
        if (mouse.on) {
          const dx = p.x - mx, dy = p.y - my, d = Math.hypot(dx, dy);
          if (d < 140 * dpr) { p.x += dx / d * 1.2; p.y += dy / d * 1.2; }
        }
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7);
        ctx.fillStyle = "rgba(255,90,90,.75)"; ctx.fill();
      }
      for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) {
        const a = pts[i], b = pts[j], d = Math.hypot(a.x - b.x, a.y - b.y);
        if (d < link * dpr) {
          ctx.strokeStyle = `rgba(194,26,26,${(1 - d / (link * dpr)) * .35})`;
          ctx.lineWidth = dpr * .7; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
        }
      }
      requestAnimationFrame(tick);
    };
    tick();
  }

  /* ---------- boot intro (once per visit) ---------- */
  const boot = $("#boot");
  if (boot) {
    const finish = () => { boot.classList.add("done"); sessionStorage.setItem("booted", "1"); setTimeout(() => boot.remove(), 900); };
    if (sessionStorage.getItem("booted") || reduce) boot.remove();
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
  }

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

    // count-up numbers
    $$("[data-count]", scope).forEach((el) => {
      const target = +el.dataset.count, dec = +(el.dataset.dec || 0);
      const ob = new IntersectionObserver(([e]) => {
        if (!e.isIntersecting) return; ob.disconnect();
        const t0 = performance.now(), dur = 1600;
        const f = (t) => { const p = Math.min(1, (t - t0) / dur), v = target * (1 - Math.pow(1 - p, 4));
          el.textContent = v.toFixed(dec); if (p < 1) requestAnimationFrame(f); };
        requestAnimationFrame(f);
      });
      ob.observe(el);
    });

    // language bars grow in
    $$("[data-bar]", scope).forEach((el) => {
      const ob = new IntersectionObserver(([e]) => { if (e.isIntersecting) { el.style.width = el.dataset.bar + "%"; ob.disconnect(); } });
      ob.observe(el);
    });

    liveGitHub(scope);
  };

  /* ---------- live data ---------- */
  const since = new Date("2023-06-01T00:00:00+02:00");
  const clock = () => {
    const now = new Date();
    $$("[data-rust-days]").forEach((el) => (el.textContent = Math.floor((now - since) / 864e5).toLocaleString("en")));
    $$("[data-clock]").forEach((el) => (el.textContent = now.toLocaleTimeString("en-GB", { timeZone: "Europe/Paris", hour: "2-digit", minute: "2-digit", second: "2-digit" })));
  };
  setInterval(clock, 1000);

  async function liveGitHub(scope) {
    const els = $$("[data-gh]", scope);
    if (!els.length) return;
    let data = JSON.parse(sessionStorage.getItem("gh") || "null");
    if (!data) {
      try {
        const [u, r] = await Promise.all([
          fetch("https://api.github.com/users/notneedles").then((x) => x.json()),
          fetch("https://api.github.com/users/notneedles/repos?per_page=100").then((x) => x.json()),
        ]);
        const pushed = r.map((x) => x.pushed_at).sort().pop();
        data = { repos: u.public_repos, stars: r.reduce((s, x) => s + x.stargazers_count, 0), pushed };
        sessionStorage.setItem("gh", JSON.stringify(data));
      } catch { return; }
    }
    els.forEach((el) => {
      const k = el.dataset.gh;
      if (k === "pushed" && data.pushed) {
        const h = Math.round((Date.now() - new Date(data.pushed)) / 36e5);
        el.textContent = h < 1 ? "less than an hour ago" : h < 48 ? `${h} h ago` : `${Math.round(h / 24)} days ago`;
      } else if (data[k] != null) el.textContent = data[k];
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
