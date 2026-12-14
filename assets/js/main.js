/* Uplook website motion: scroll progress, reveals, hero parallax, the scroll story, and small toys. */
(() => {
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const root = document.documentElement;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (t) => t * t * (3 - 2 * t);

  // ---------- Reveal on scroll ----------
  const revealIO = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      e.target.classList.add("in");
      revealIO.unobserve(e.target);
      e.target.querySelectorAll(".count").forEach(countUp);
      if (e.target.classList.contains("tile-guard")) startPause(e.target);
      if (e.target.classList.contains("tile-focus")) startFocus(e.target);
    });
  }, { threshold: 0.18, rootMargin: "0px 0px -6% 0px" });
  document.querySelectorAll(".reveal, .tile").forEach((el) => revealIO.observe(el));

  const ctaIO = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting || e.target.classList.contains("in")) return;
      e.target.classList.add("in");
      // She sleeps until the sun is up.
      if (ctaLumi) setTimeout(() => ctaLumi.setMood("happy", { hops: true }), 1300);
    });
  }, { threshold: 0.35 });
  const ctaLumi = window.Lumi && Lumi.mount(document.querySelector(".cta-lumi"), { mood: "sleepy" });
  document.querySelectorAll(".cta").forEach((el) => ctaIO.observe(el));

  function countUp(el) {
    const to = Number(el.dataset.to || 0);
    const fmt = new Intl.NumberFormat("en-US");
    if (reduceMotion) { el.textContent = fmt.format(to); return; }
    const start = performance.now();
    const dur = 1600;
    const step = (now) => {
      const t = clamp((now - start) / dur);
      el.textContent = fmt.format(Math.round(to * (1 - Math.pow(1 - t, 3))));
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  function startPause(tile) {
    const out = tile.querySelector(".pause-count");
    if (!out) return;
    let n = 10;
    setInterval(() => { n = n <= 0 ? 10 : n - 1; out.textContent = n; }, 1000);
  }

  function startFocus(tile) {
    const out = tile.querySelector(".ring-time");
    if (!out || reduceMotion) return;
    const start = performance.now();
    const step = (now) => {
      const t = clamp((now - start) / 2600);
      const secs = Math.round(lerp(25 * 60, 4 * 60 + 10, 1 - Math.pow(1 - t, 3)));
      out.textContent = `${String(Math.floor(secs / 60)).padStart(2, "0")}:${String(secs % 60).padStart(2, "0")}`;
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  // ---------- Marquee: duplicate the track for a seamless loop ----------
  document.querySelectorAll(".marquee").forEach((m) => {
    const track = m.querySelector(".marquee-track");
    const copy = track.cloneNode(true);
    copy.setAttribute("aria-hidden", "true");
    m.appendChild(copy);
  });

  // ---------- Sparkle burst ----------
  function burst(host, count = 14, spread = 150) {
    if (!host || reduceMotion) return;
    const colors = ["#F7C548", "#FF7A3D", "#FCE7A1", "#3CC47C", "#FF6B5B", "#FFFFFF"];
    for (let i = 0; i < count; i++) {
      const p = document.createElement("i");
      const a = (Math.PI * 2 * i) / count + Math.random() * 0.5;
      const r = spread * (0.6 + Math.random() * 0.6);
      p.style.setProperty("--tx", `${Math.cos(a) * r}px`);
      p.style.setProperty("--ty", `${Math.sin(a) * r - 30}px`);
      p.style.setProperty("--c", colors[i % colors.length]);
      if (i % 4 === 0) p.className = "heart";
      p.style.animationDelay = `${Math.random() * 80}ms`;
      host.appendChild(p);
      p.addEventListener("animationend", () => p.remove());
    }
  }

  // ---------- Hero: Lumi says hi ----------
  const stage = document.querySelector(".lumi-stage");
  const heroLumi = window.Lumi && Lumi.mount(stage);
  if (heroLumi) {
    // Once she is in full view, the phone lights up and she sits on it.
    const arriveIO = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      arriveIO.disconnect();
      setTimeout(() => { if (!stage.classList.contains("cheering")) heroLumi.setMood("guarding"); }, 1400);
    }, { threshold: 0.8 });
    arriveIO.observe(stage);
    if (window.matchMedia("(pointer: fine)").matches) {
      window.addEventListener("pointermove", (e) => {
        const r = stage.getBoundingClientRect();
        heroLumi.lookAt((e.clientX - r.left - r.width / 2) / 420, (e.clientY - r.top - r.height * 0.35) / 320);
      }, { passive: true });
    }
  }
  if (stage) {
    let timer;
    stage.addEventListener("click", () => {
      stage.classList.remove("cheering");
      void stage.offsetWidth;
      stage.classList.add("cheering");
      burst(stage.querySelector(".burst"), 16, 170);
      clearTimeout(timer);
      if (heroLumi) heroLumi.setMood("happy");
      timer = setTimeout(() => {
        stage.classList.remove("cheering");
        if (heroLumi) heroLumi.setMood("guarding");
      }, heroLumi ? 2400 : 1600);
    });
  }

  // ---------- Hero parallax (scroll + pointer) ----------
  const hero = document.querySelector(".hero");
  const layers = hero ? [...hero.querySelectorAll("[data-depth]")] : [];
  let mx = 0, my = 0;
  if (hero && !reduceMotion && window.matchMedia("(pointer: fine)").matches) {
    hero.addEventListener("pointermove", (e) => {
      const r = hero.getBoundingClientRect();
      mx = (e.clientX - r.left) / r.width - 0.5;
      my = (e.clientY - r.top) / r.height - 0.5;
      requestTick();
    });
    hero.addEventListener("pointerleave", () => { mx = 0; my = 0; requestTick(); });
  }

  // ---------- The story: day → dusk → night → look up ----------
  const story = document.querySelector(".story");
  const scene = story && story.querySelector(".story-sticky");
  const poses = story ? [...story.querySelectorAll(".pose")] : [];
  const captions = story ? [...story.querySelectorAll(".story-captions li")] : [];
  const meter = story && story.querySelector(".story-meter");
  const meterLabel = meter && meter.querySelector(".meter-label");
  const meterValue = meter && meter.querySelector(".meter-value");
  const storyBurst = story && story.querySelector(".story-mascot .burst");

  const VARS = ["--sky1", "--sky2", "--sky3", "--back", "--bush", "--front1"];
  const PAL = {
    day:    ["#A7DBF6", "#D3EEF8", "#FBE6D6", "#C5E6A6", "#9BCF78", "#ABD98A"],
    dusk:   ["#7E6FB8", "#C99AB8", "#F4B393", "#A9B98A", "#829A78", "#93A57E"],
    eve:    ["#2D2B6E", "#463E8E", "#7A5CB0", "#3F4F86", "#2F5C63", "#356272"],
    night:  ["#12173A", "#1E2456", "#2C2F6B", "#26325A", "#1D3F4B", "#22404F"],
    bright: ["#8ED3FA", "#CDEEFB", "#FFE9C9", "#C9EBA4", "#8FD06A", "#A4DB7E"],
  };
  const STOPS = [[0, PAL.day], [0.2, PAL.day], [0.4, PAL.dusk], [0.52, PAL.eve], [0.62, PAL.night], [0.79, PAL.night], [0.88, PAL.bright], [1, PAL.bright]];
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const mix = (a, b, t) => { const x = hex(a), y = hex(b); return `rgb(${x.map((v, i) => Math.round(lerp(v, y[i], t))).join(",")})`; };
  const ramp = (p, pts) => {
    for (let i = 0; i < pts.length - 1; i++) {
      const [p0, v0] = pts[i], [p1, v1] = pts[i + 1];
      if (p <= p1) return lerp(v0, v1, smooth(clamp((p - p0) / (p1 - p0 || 1))));
    }
    return pts[pts.length - 1][1];
  };

  // Her star goes out with the scrolling. At night the still with the phone in her paws takes over.
  const storyMascot = story && story.querySelector(".story-mascot");
  const storyLumi = window.Lumi && Lumi.mount(storyMascot);
  if (storyLumi) poses[2].classList.add("still");
  const STORY_MOODS = [["calm", 1], ["dim", 0.35], ["dim", 0], ["happy", 1]];

  let lastStep = -1;
  function renderStory() {
    if (!story) return;
    const r = story.getBoundingClientRect();
    const total = story.offsetHeight - window.innerHeight;
    const p = clamp(-r.top / total);

    for (let i = 0; i < STOPS.length - 1; i++) {
      const [p0, a] = STOPS[i], [p1, b] = STOPS[i + 1];
      if (p <= p1 || i === STOPS.length - 2) {
        const t = smooth(clamp((p - p0) / (p1 - p0)));
        VARS.forEach((v, k) => scene.style.setProperty(v, mix(a[k], b[k], t)));
        break;
      }
    }
    scene.style.setProperty("--sun-o", ramp(p, [[0, 1], [0.3, 1], [0.5, 0], [0.8, 0], [0.9, 1], [1, 1]]).toFixed(3));
    const darkness = ramp(p, [[0, 0], [0.48, 0], [0.62, 1], [0.8, 1], [0.88, 0], [1, 0]]);
    scene.style.setProperty("--moon-o", darkness.toFixed(3));
    scene.style.setProperty("--stars-o", darkness.toFixed(3));
    scene.style.setProperty("--cloud-o", lerp(0.92, 0.18, darkness).toFixed(3));
    scene.style.setProperty("--p", p.toFixed(4));

    const step = p < 0.27 ? 0 : p < 0.5 ? 1 : p < 0.8 ? 2 : 3;
    if (step !== lastStep) {
      poses.forEach((img) => img.classList.toggle("on", Number(img.dataset.pose) === step));
      captions.forEach((li) => li.classList.toggle("on", Number(li.dataset.step) === step));
      if (storyLumi) {
        storyMascot.classList.toggle("scrolling", step === 2);
        storyLumi.setMood(STORY_MOODS[step][0]);
        storyLumi.setGlow(STORY_MOODS[step][1]);
      }
      if (step === 3 && lastStep === 2) burst(storyBurst, 22, 230);
      lastStep = step;
    }
    scene.style.setProperty("--m-scale", step === 2 ? 0.93 : step === 3 ? 1.06 : 1);
    scene.style.setProperty("--m-glow", step === 2 ? 0.08 : step === 3 ? 0.85 : 0.5);

    if (meter) {
      if (step === 3) {
        meter.classList.add("good"); meter.classList.remove("bad");
        meterLabel.textContent = "Earned by looking up";
        meterValue.textContent = "+32 Glow";
      } else {
        meter.classList.remove("good");
        meter.classList.toggle("bad", p > 0.5);
        meterLabel.textContent = "Screen time today";
        const mins = Math.round(ramp(p, [[0, 12], [0.2, 12], [0.78, 291], [1, 291]]));
        meterValue.textContent = `${Math.floor(mins / 60)}h ${String(mins % 60).padStart(2, "0")}m`;
      }
    }
  }

  // ---------- Section-linked bits ----------
  const howPath = document.querySelector(".how-path path");
  const how = document.querySelector(".how");
  const phone = document.querySelector(".phone");
  const showcase = document.querySelector(".showcase");
  let tiltX = 0, tiltY = 0;
  if (showcase && !reduceMotion && window.matchMedia("(pointer: fine)").matches) {
    showcase.addEventListener("pointermove", (e) => {
      const r = phone.getBoundingClientRect();
      tiltX = clamp((e.clientX - (r.left + r.width / 2)) / r.width, -1, 1);
      tiltY = clamp((e.clientY - (r.top + r.height / 2)) / r.height, -1, 1);
      requestTick();
    });
    showcase.addEventListener("pointerleave", () => { tiltX = 0; tiltY = 0; requestTick(); });
  }

  const nav = document.querySelector(".nav");
  const bar = document.querySelector(".scroll-progress");

  function render() {
    ticking = false;
    const y = window.scrollY;
    const vh = window.innerHeight;
    const max = document.documentElement.scrollHeight - vh;
    if (bar) bar.style.setProperty("--progress", max > 0 ? (y / max).toFixed(4) : 0);
    if (nav) nav.classList.toggle("scrolled", y > 30);

    if (!reduceMotion) {
      layers.forEach((el) => {
        const d = Number(el.dataset.depth);
        el.style.translate = `${(mx * d * -40).toFixed(1)}px ${(y * d * 0.35 + my * d * -24).toFixed(1)}px`;
      });
    }

    renderStory();

    if (how && howPath) {
      const r = how.getBoundingClientRect();
      const t = clamp((vh - r.top) / (vh + r.height));
      howPath.style.setProperty("--dash", (-t * 400).toFixed(1));
    }

    if (phone && showcase) {
      const r = showcase.getBoundingClientRect();
      const t = reduceMotion ? 1 : smooth(clamp((vh - r.top) / (vh * 0.85)));
      phone.style.setProperty("--rx", `${(lerp(22, 4, t) - tiltY * 8).toFixed(2)}deg`);
      phone.style.setProperty("--ry", `${(lerp(-28, -8, t) + tiltX * 14).toFixed(2)}deg`);
      phone.style.setProperty("--rz", `${lerp(8, 2, t).toFixed(2)}deg`);
      phone.style.setProperty("--ty", `${lerp(120, 0, t).toFixed(1)}px`);
    }
  }

  let ticking = false;
  function requestTick() {
    if (!ticking) { ticking = true; requestAnimationFrame(render); }
  }
  window.addEventListener("scroll", requestTick, { passive: true });
  window.addEventListener("resize", requestTick);
  render();

  // ---------- Calculator ----------
  const range = document.getElementById("hours");
  if (range) {
    const out = document.getElementById("hours-out");
    const days = document.getElementById("days");
    const back = document.getElementById("back");
    let shown = Number(days.textContent);
    let anim;
    const update = () => {
      const h = Number(range.value);
      out.textContent = Number.isInteger(h) ? h : h.toFixed(1);
      range.style.setProperty("--fill", `${((h - range.min) / (range.max - range.min)) * 100}%`);
      const target = Math.round((h * 365) / 24);
      back.textContent = `${Math.round(target / 3)} days`;
      cancelAnimationFrame(anim);
      if (reduceMotion) { shown = target; days.textContent = target; return; }
      const from = shown, start = performance.now();
      const step = (now) => {
        const t = clamp((now - start) / 450);
        shown = Math.round(lerp(from, target, 1 - Math.pow(1 - t, 3)));
        days.textContent = shown;
        if (t < 1) anim = requestAnimationFrame(step);
      };
      anim = requestAnimationFrame(step);
    };
    range.addEventListener("input", update);
    update();
  }
})();
