/* Lumi as a live cut-out puppet, the same one as in the app (Shared/Design/LumiView.swift): body, head, tail, star
   and phone are images that only move, turn and squash; her eyes and mouth are drawn.
   Lumi.mount(host) puts her over the host's still image, which stays as the fallback. It returns null under
   Reduce Motion. Units are pixels of the parts sheet; the still images are a 720 x 784 window of it. */
window.Lumi = (() => {
  const FACES = {
    calm: { lid: .13, arch: .9, gazeY: .05, pupil: 1.08, smile: .8 },
    happy: { arch: .5, gazeX: .12, gazeY: -.5, pupil: 1.12, smile: 1, open: 1, tilt: .06, wag: 2.2 },
    guarding: { lid: .47, arch: .04, gazeY: .12, pupil: .95, wag: .25 },
    sleepy: { lid: .2, arch: .5, gazeY: .2, smile: .8, tilt: -.11, wag: .3, shut: 1 },
    dim: { lid: .36, arch: .8, gazeX: -.1, gazeY: .45, pupil: 1.02, smile: -.35, tilt: -.05, wag: .1 },
    surprised: { gazeX: .5, gazeY: .25, pupil: .9, round: 1, tilt: .05, wag: 0 },
  };
  const REST = { lid: 0, arch: .5, gazeX: 0, gazeY: 0, pupil: 1, smile: 0, open: 0, round: 0, tilt: 0, wag: 1, shut: 0 };
  const face = (name) => ({ ...REST, ...FACES[name] });

  const W = 720, H = 784, SIDE = 640, TOP = 240, BOTTOM = 40;
  const GROUND = [416, 776];
  const SEAT = 100, AWAY = 900, CROUCH = .2, AIR = .46, ARRIVAL = 1.5;
  const INK = "#07071A", TAU = Math.PI * 2;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const ease = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
  const toward = (from, to, rate, dt) => from + (to - from) * (1 - Math.exp(-rate * dt));

  let parts;
  const loadParts = () => parts ||= Promise.all(["body", "head", "tail", "phone", "star", "ember"].map(async (name) => {
    const img = new Image();
    img.src = `assets/img/lumi-part-${name}.webp`;
    await img.decode();
    return [name, img];
  })).then(Object.fromEntries);

  class Puppet {
    constructor(mood, glow) {
      this.mood = mood; this.face = face(mood);
      this.glow = this.glowTarget = glow;
      this.time = this.since = this.tail = this.seat = this.light = 0;
      this.phoneX = AWAY; this.hop = null; this.hops = false;
      this.look = [0, 0]; this.lookNow = [0, 0];
    }

    /** hops: while happy, jump again every few seconds. */
    setMood(mood, { hops = false } = {}) {
      this.hops = hops;
      if (mood === this.mood) return;
      if (this.mood === "guarding" || mood === "happy") this.hop = { time: 0, from: this.seat, to: 0 };
      this.mood = mood; this.since = 0;
    }

    step(dt) {
      const before = this.since;
      this.time += dt; this.since += dt;
      let target = face(this.mood), phone = AWAY, lit = false;
      if (this.mood === "guarding") {
        // The phone lights up beside her, she notices, then she sits on it.
        phone = 0;
        if (this.since < ARRIVAL) { target = face("surprised"); phone = 560; }
        else if (before < ARRIVAL) this.hop = { time: 0, from: this.seat, to: SEAT };
        lit = this.since > .3 && this.since < ARRIVAL + .6;
      }
      this.light = toward(this.light, lit ? 1 : 0, 14, dt);
      this.phoneX = toward(this.phoneX, phone, phone === 0 ? 11 : 7, dt);
      for (const k in target) this.face[k] = toward(this.face[k], target[k], k === "shut" ? 5 : 9, dt);
      this.glow = toward(this.glow, this.glowTarget, 3, dt);
      this.lookNow = this.lookNow.map((v, i) => toward(v, this.look[i], 8, dt));
      this.tail += dt * TAU * .32 * (.35 + this.face.wag);

      if (this.mood === "happy" && this.hops && Math.floor(this.since / 3.2) !== Math.floor(before / 3.2)) {
        this.hop = { time: 0, from: this.seat, to: 0 };
      }
      if (this.hop) {
        this.hop.time += dt;
        if (this.hop.time >= CROUCH + AIR) this.seat = this.hop.to;
        if (this.hop.time > 1.5) this.hop = null;
      }
    }

    /** Height above the ground and squash: crouch, jump, land, settle. */
    pose() {
      if (!this.hop) return [this.seat, 0];
      const { time: t, from, to } = this.hop;
      if (t < CROUCH) return [from, -.1 * ease(t / CROUCH)];
      if (t < CROUCH + AIR) {
        const u = (t - CROUCH) / AIR;
        return [from + (to - from) * u + 520 * u * (1 - u), -.1 + .17 * ease(u / .25) - .07 * ease((u - .4) / .4)];
      }
      const u = t - CROUCH - AIR;
      return [to, -.11 * Math.exp(-7 * u) * Math.sin(14 * u)];
    }

    draw(g, img) {
      const { time, face: f } = this;
      const [height, squash] = this.pose();
      const breathTime = this.mood === "sleepy" ? 4.4 : 3.1;
      const breath = Math.sin(time * TAU / breathTime), lateBreath = Math.sin((time - .22) * TAU / breathTime);
      const stretch = 1 + squash + .014 * breath;
      g.save();
      g.translate(...GROUND);

      const air = clamp((height - this.seat) / 150);
      g.fillStyle = `rgba(20,40,20,${.2 - .09 * air})`;
      g.beginPath(); g.ellipse(0, 4, (this.seat > 50 ? 330 : 290) * (1 - .25 * air), 20, 0, 0, TAU); g.fill();
      if (this.phoneX < AWAY - 20) this.drawPhone(g, img);

      g.translate(0, -height);
      g.scale(stretch ** -.6, stretch);

      const beat = time % 1.9;
      const flick = this.mood === "guarding" ? .16 * Math.exp(-5 * beat) * Math.sin(beat * 16) : 0;
      g.save();
      g.translate(-232, -112);
      g.rotate(.1 * Math.sin(this.tail) * (.5 + .5 * Math.min(1.6, f.wag)) + flick + .04);
      g.scale(.9, .9);
      g.drawImage(img.tail, -196, -322, 212, 357);
      g.restore();
      g.drawImage(img.body, -294, -454, 588, 460);

      g.translate(0, -262 - 4 * lateBreath + squash * 60);
      g.rotate(f.tilt + .012 * Math.sin(time * TAU / 6.2) + this.lookNow[0] * .04);
      g.scale(.97, .97);
      g.drawImage(img.head, -300, -500, 600, 534);
      this.drawStar(g, img);
      const p = ((time + 1.5) % 3.7) / (this.mood === "guarding" ? .48 : .2);
      const shut = Math.max(clamp(f.shut), p < 1 ? Math.sin(Math.PI * p) : 0);
      const gaze = [clamp(f.gazeX + this.lookNow[0] * .8, -.9, .9), clamp(f.gazeY + this.lookNow[1] * .5, -.7, .6)];
      const eyeY = -245 + (f.gazeY < 0 ? f.gazeY * 16 : 0);
      this.drawEye(g, -124, eyeY, -1, shut, gaze);
      this.drawEye(g, 124, eyeY, 1, shut, gaze);
      this.drawMouth(g);
      g.restore();
    }

    /** The star fades to a grey ember with her energy; at full glow light spills around it. */
    drawStar(g, img) {
      g.save();
      g.globalAlpha = .55;
      g.drawImage(img.ember, -60, -414, 128, 116);
      if (this.glow > .01) {
        g.globalAlpha = this.glow * (.38 + .12 * Math.sin(this.time * TAU / 2.4));
        g.globalCompositeOperation = "screen";
        const halo = g.createRadialGradient(4, -356, 10, 4, -356, 108);
        halo.addColorStop(0, "#FFD97A"); halo.addColorStop(1, "rgba(255,217,122,0)");
        g.fillStyle = halo;
        g.beginPath(); g.ellipse(4, -356, 110, 110, 0, 0, TAU); g.fill();
        g.globalCompositeOperation = "source-over";
        g.globalAlpha = this.glow;
        g.drawImage(img.star, -60, -414, 128, 116);
      }
      g.restore();
    }

    drawPhone(g, img) {
      g.save();
      let alpha = clamp((AWAY - this.phoneX) / 200);
      if (this.mood !== "guarding") alpha *= Math.max(0, 1 - this.since / .25);
      const buzz = this.seat < 50 && Math.sin(this.time * 9) > 0 ? Math.sin(this.time * 70) * 3 * this.light : 0;
      g.translate(this.phoneX + buzz, 0);
      g.scale(.98, .98);
      g.globalAlpha = alpha;
      g.drawImage(img.phone, -348, -216, 696, 222);
      if (this.light > .02) {
        g.globalAlpha = alpha * this.light;
        g.fillStyle = "#8FB4FF";
        g.beginPath(); g.moveTo(-262, -191); g.lineTo(262, -191); g.lineTo(300, -72); g.lineTo(-300, -72); g.fill();
        const bar = (x, y, w, h, r, color) => { g.fillStyle = color; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
        bar(-120, -158, 240, 50, 16, "#fff");
        bar(-104, -147, 28, 28, 14, "#FF6B5B");
        bar(-62, -146, 150, 10, 5, "#C9CBE0");
        bar(-62, -128, 100, 10, 5, "#C9CBE0");
      }
      g.restore();
    }

    drawEye(g, px, py, side, shut, [gazeX, gazeY]) {
      const f = this.face, r = 74, height = r * (1 - shut);
      g.save();
      g.translate(px, py + 26 * shut);
      g.lineCap = "round"; g.strokeStyle = INK;
      if (height < 9) {
        g.lineWidth = 13;
        g.beginPath(); g.moveTo(-r * .86, -8); g.quadraticCurveTo(0, 34, r * .86, -8); g.stroke();
        g.restore();
        return;
      }
      g.scale(1, height / r);
      const top = -r + 2 * r * f.lid, bend = top - 4 * r * f.arch * f.lid, hasLid = f.lid > .015;
      const lid = (dy = 0) => { g.beginPath(); g.moveTo(-r * 1.3, top + dy); g.quadraticCurveTo(0, bend + dy, r * 1.3, top + dy); };
      const lidArea = (to, dy = 0) => { lid(dy); g.lineTo(r * 1.3, to); g.lineTo(-r * 1.3, to); g.closePath(); };
      const dot = (x, y, radius) => { g.beginPath(); g.arc(x, y, radius, 0, TAU); };

      g.save();
      if (hasLid) { lidArea(r * 1.4); g.clip(); }
      g.save();
      dot(0, 0, r); g.clip();
      g.fillStyle = "#F6BC45"; g.fill();
      g.fillStyle = "#DE9A2C"; lidArea(-r * 2, 15); g.fill();
      const x = gazeX * r * .42 - side * 5, y = gazeY * r * .5 + f.lid * 16;
      g.fillStyle = "#17101A"; dot(x, y, r * .58 * f.pupil); g.fill();
      g.fillStyle = "#fff"; dot(x + 16, y - 17 + f.lid * 26, 10.5); g.fill();
      g.fillStyle = "rgba(255,255,255,.75)"; dot(x - 15, y + 17, 5); g.fill();
      g.restore();
      g.lineWidth = 11; dot(0, 0, r); g.stroke();
      g.restore();
      if (hasLid) { dot(0, 0, r + 5.5); g.clip(); g.lineWidth = 13; lid(); g.stroke(); }
      g.restore();
    }

    drawMouth(g) {
      const { open: o, round, smile } = this.face;
      g.save();
      g.translate(0, -160);
      g.lineWidth = 7; g.lineCap = g.lineJoin = "round"; g.strokeStyle = "#2A1714";
      if (o > .04) {
        const mouth = () => {
          g.beginPath(); g.moveTo(-31 * o, 9); g.quadraticCurveTo(0, 17, 31 * o, 9);
          g.bezierCurveTo(29 * o, 9 + 62 * o, -29 * o, 9 + 62 * o, -31 * o, 9);
        };
        g.save();
        mouth(); g.fillStyle = "#6E2430"; g.fill(); g.clip();
        g.fillStyle = "#F07A6A"; g.beginPath(); g.ellipse(0, 58 * o, 25, 20, 0, 0, TAU); g.fill();
        g.restore();
        mouth(); g.stroke();
      }
      const flat = 1 - clamp(round);
      if (flat > .05) {
        const w = 33 * flat;
        g.beginPath();
        if (smile >= 0) {
          g.moveTo(-w, 0); g.quadraticCurveTo(-w * .55, 21 * smile, 0, 0); g.quadraticCurveTo(w * .55, 21 * smile, w, 0);
        } else {
          g.moveTo(-w * .8, -10 * smile); g.quadraticCurveTo(0, 18 * smile, w * .8, -10 * smile);
        }
        g.stroke();
      }
      if (round > .05) {
        g.beginPath(); g.ellipse(0, 9, 12 * round, 14 * round, 0, 0, TAU);
        g.fillStyle = "#E4705F"; g.fill(); g.stroke();
      }
      g.restore();
    }
  }

  function mount(host, { mood = "calm", glow = 1 } = {}) {
    if (!host || !host.animate || !CanvasRenderingContext2D.prototype.roundRect) return null;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return null;
    const canvas = document.createElement("canvas");
    canvas.className = "lumi-live";
    canvas.setAttribute("aria-hidden", "true");
    const puppet = new Puppet(mood, glow), g = canvas.getContext("2d");
    const fullW = W + SIDE * 2, fullH = H + TOP + BOTTOM;
    Object.assign(canvas.style, {
      left: `${-SIDE / W * 100}%`, top: `${-TOP / H * 100}%`, width: `${fullW / W * 100}%`, height: `${fullH / H * 100}%`,
    });
    let visible = false, last = 0, frame = 0, images;
    const size = () => {
      const scale = host.offsetWidth * Math.min(2, window.devicePixelRatio || 1) / W;
      canvas.width = Math.round(fullW * scale); canvas.height = Math.round(fullH * scale);
    };
    const tick = (now) => {
      // Small steps, so slow frames drop smoothness but not speed.
      const elapsed = clamp((now - last) / 1000, 0, .5), steps = Math.max(1, Math.ceil(elapsed * 60));
      last = now;
      for (let i = 0; i < steps; i++) puppet.step(elapsed / steps);
      const scale = canvas.width / fullW;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, canvas.width, canvas.height);
      g.setTransform(scale, 0, 0, scale, SIDE * scale, TOP * scale);
      puppet.draw(g, images);
      frame = visible ? requestAnimationFrame(tick) : 0;
    };
    const start = () => { if (images && visible && !frame) { last = performance.now(); frame = requestAnimationFrame(tick); } };
    loadParts().then((loaded) => {
      images = loaded;
      size();
      host.prepend(canvas);
      host.classList.add("is-live");
      new ResizeObserver(size).observe(host);
      new IntersectionObserver(([e]) => { visible = e.isIntersecting; start(); }).observe(host);
    }).catch(() => {});
    return {
      setMood: (next, options) => puppet.setMood(next, options),
      setGlow: (value) => { puppet.glowTarget = value; },
      /** Where her eyes drift, -1...1 each way. */
      lookAt: (x, y) => { puppet.look = [clamp(x, -1, 1), clamp(y, -1, 1)]; },
    };
  }

  return { mount };
})();
