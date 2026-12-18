/* Silly Spaces site script. No dependencies, no build step. */
(function () {
  "use strict";

  var root = document.documentElement;
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---- Always light. Clear any dark choice an older version of the site
     saved, so nobody is stuck with it. ---- */
  try { localStorage.removeItem("ss-theme"); } catch (e) {}
  root.removeAttribute("data-theme");

  /* ---- Nav: hairline once you scroll, mobile menu ---- */
  var nav = document.querySelector(".nav");
  var links = document.querySelector(".nav-links");
  var menuBtn = document.querySelector(".menu-btn");

  function onScroll() {
    if (nav) nav.classList.toggle("is-scrolled", window.scrollY > 8);
  }
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });

  var lockedY = 0;
  function closeMenu() {
    if (!links || !links.classList.contains("open")) return;
    links.classList.remove("open");
    document.body.classList.remove("menu-open");
    document.body.style.top = "";
    window.scrollTo(0, lockedY);
    if (menuBtn) menuBtn.setAttribute("aria-expanded", "false");
  }
  var bench = document.querySelector(".nav-bench");
  if (bench) {
    bench.addEventListener("click", function () {
      bench.classList.remove("is-glow");
      void bench.offsetWidth;
      bench.classList.add("is-glow");
    });
    bench.addEventListener("animationend", function (e) {
      if (e.animationName === "bench-glow") bench.classList.remove("is-glow");
    });
  }

  if (menuBtn && links) {
    menuBtn.addEventListener("click", function () {
      var open = !links.classList.contains("open");
      if (!open) { closeMenu(); return; }
      lockedY = window.scrollY;
      links.classList.add("open");
      document.body.style.top = -lockedY + "px";
      document.body.classList.add("menu-open");
      menuBtn.setAttribute("aria-expanded", "true");
    });
    links.querySelectorAll("a").forEach(function (a) { a.addEventListener("click", closeMenu); });
    window.addEventListener("resize", function () { if (window.innerWidth > 734) closeMenu(); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeMenu(); });
  }

  /* ---- Hero people: fade in one by one in a shuffled order as soon as each
     picture has loaded. They used to wait for the logo film to finish, which
     on a phone meant five seconds or more of empty page. ---- */
  var placing = /(?:\?|&)place=1(?:&|$)/.test(location.search);
  function revealPeople() {
    if (revealPeople.done) return;
    revealPeople.done = true;
    var figs = Array.prototype.slice.call(document.querySelectorAll(".scene-fig"));
    if (!figs.length) return;
    if (reduce || placing) {
      figs.forEach(function (el) { el.classList.add("is-in"); });
      return;
    }
    var i, j, tmp;
    for (i = figs.length - 1; i > 0; i--) {
      j = Math.floor(Math.random() * (i + 1));
      tmp = figs[i]; figs[i] = figs[j]; figs[j] = tmp;
    }
    figs.forEach(function (el, n) {
      var img = el.tagName === "IMG" ? el : el.querySelector("img");
      function show() {
        setTimeout(function () { el.classList.add("is-in"); }, 120 + n * 90 + Math.random() * 60);
      }
      if (!img || img.complete) show();
      else {
        img.addEventListener("load", show, { once: true });
        img.addEventListener("error", show, { once: true });
      }
    });
  }
  revealPeople();

  /* ---- Filmed logo: play once, drop the black, and hold the settled
     mark once the last heartbeat has finished. ---- */
  if (!reduce) {
    document.querySelectorAll(".logo-anim").forEach(function (video) {
      var mark = video.closest(".mark");
      var canvas = mark && mark.querySelector(".logo-canvas");
      if (!mark || !canvas) return;
      var ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx) return;
      var held = false;
      var easing = false;
      var running = false;
      var easeFrom = 2.62;
      var holdAt = 3;
      var span = holdAt - easeFrom;
      // ease-out cubic starts at normal speed and arrives at rest, so the
      // last heartbeat slows into the settled logo instead of cutting off
      var wall = span * 3;
      var easeAt = 0;
      var hiddenAt = 0;
      video.loop = false;
      video.muted = true;
      video.playsInline = true;
      // letters spring widest near the start; this crop keeps that and the rest
      var crop = { x: 280, y: 140, w: 1360, h: 800 };
      // brightest channel of the settled blue and pink, and the video's noise floor
      var KEY_FULL = 236, KEY_LOW = 18;
      function size() {
        var rect = mark.getBoundingClientRect();
        var dpr = Math.min(window.devicePixelRatio || 1, 2);
        var w = Math.max(1, Math.round(rect.width * dpr));
        var h = Math.max(1, Math.round(rect.height * dpr));
        if (canvas.width !== w || canvas.height !== h) {
          canvas.width = w;
          canvas.height = h;
        }
      }
      function draw() {
        if (video.readyState < 2) return;
        size();
        ctx.drawImage(video, crop.x, crop.y, crop.w, crop.h, 0, 0, canvas.width, canvas.height);
        var img = ctx.getImageData(0, 0, canvas.width, canvas.height);
        var d = img.data;
        var lit = 0;
        // The film is the logo on black, so every edge and trail pixel is part
        // logo, part black. Turn the black share into transparency and lift the
        // colour back up, so edges and trails stay blue and pink on the light
        // page instead of showing a dark outline.
        for (var i = 0; i < d.length; i += 4) {
          var m = Math.max(d[i], d[i + 1], d[i + 2]);
          if (m <= KEY_LOW) { d[i + 3] = 0; continue; }
          lit++;
          if (m >= KEY_FULL) continue;
          var k = KEY_FULL / m;
          d[i] = Math.min(255, d[i] * k);
          d[i + 1] = Math.min(255, d[i + 1] * k);
          d[i + 2] = Math.min(255, d[i + 2] * k);
          d[i + 3] = Math.round((m - KEY_LOW) / (KEY_FULL - KEY_LOW) * 255);
        }
        ctx.putImageData(img, 0, 0);
        if (lit > 40) mark.classList.add("is-video");
      }
      function frame() {
        if (held) { running = false; return; }
        if (video.readyState >= 2) {
          if (!easing && video.currentTime >= easeFrom) {
            easing = true;
            easeAt = performance.now();
          }
          if (easing) {
            var t = Math.min(1, (performance.now() - easeAt) / (wall * 1000));
            var rate = (span * 3 * (1 - t) * (1 - t)) / wall;
            if (t >= 1 || video.currentTime >= holdAt) {
              held = true;
              running = false;
              video.playbackRate = 1;
              video.pause();
              draw();
              return;
            }
            video.playbackRate = Math.max(0.07, rate);
          }
          draw();
        }
        requestAnimationFrame(frame);
      }
      function start() {
        if (held || running) return;
        running = true;
        requestAnimationFrame(frame);
      }
      video.addEventListener("loadeddata", function () { draw(); start(); });
      video.addEventListener("canplay", draw);
      video.addEventListener("playing", start);
      var play = video.play();
      if (play && play.then) play.then(start, draw);
      window.addEventListener("resize", function () {
        if (mark.classList.contains("is-video")) draw();
      });
      document.addEventListener("visibilitychange", function () {
        if (held) return;
        if (document.hidden) {
          hiddenAt = performance.now();
          video.pause();
        } else {
          if (easing && hiddenAt) easeAt += performance.now() - hiddenAt;
          hiddenAt = 0;
          video.play();
          start();
        }
      });
    });
  }

  /* ---- Place mode (?place=1): drag people around, Shift-drag to rotate. ---- */
  if (placing && (document.querySelector(".scene-fig") || document.querySelector(".join-arrow"))) {
    root.classList.add("is-placing");
    var viewport = document.querySelector('meta[name="viewport"]');
    if (viewport) {
      viewport.setAttribute("content", "width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover");
    }
    var figs = Array.prototype.slice.call(document.querySelectorAll(".scene-fig"));
    var names = ["surgeon", "quebec", "paddle", "helmet", "grand", "matthew", "aidan", "kolbe", "amari", "julie", "paintbrush", "cake"];
    function figName(el) {
      for (var i = 0; i < names.length; i++) {
        if (el.classList.contains("scene-fig-" + names[i])) return names[i];
      }
      return "";
    }
    function figSel(el) {
      var n = figName(el);
      if (!n) return "";
      var section = el.closest("section[id]");
      return (section ? "#" + section.id + " " : "") + ".scene-fig-" + n;
    }
    function readVar(el, name, fallback) {
      var v = getComputedStyle(el).getPropertyValue(name).trim();
      var n = parseFloat(v);
      return isNaN(n) ? fallback : n;
    }
    function apply(el, x, y, rot, s) {
      var maxS = el.classList.contains("scene-fig-cake") ? 2.4 : 1.6;
      el.style.setProperty("--fig-x", x.toFixed(0) + "px");
      el.style.setProperty("--fig-y", y.toFixed(0) + "px");
      el.style.setProperty("--fig-rot", rot.toFixed(1) + "deg");
      el.style.setProperty("--fig-s", Math.max(0.35, Math.min(maxS, s)).toFixed(2));
    }
    function dumpThought(fig) {
      var n = figName(fig);
      var thought = fig.querySelector(".fig-thought");
      if (!n || !thought) return "";
      var sel = figSel(fig);
      var cloud = thought.querySelector(".thought-cloud");
      var words = thought.querySelector(".thought-cloud-text");
      var lines = [
        sel + " .fig-thought { --thought-x: " + readVar(thought, "--thought-x", 0).toFixed(0) + "px; --thought-y: " + readVar(thought, "--thought-y", 0).toFixed(0) + "px; }",
        cloud ? sel + " .thought-cloud { --cloud-x: " + readVar(cloud, "--cloud-x", 0).toFixed(0) + "px; --cloud-y: " + readVar(cloud, "--cloud-y", 0).toFixed(0) + "px; --cloud-w: " + readVar(cloud, "--cloud-w", 196).toFixed(0) + "px; }" : "",
        words ? sel + " .thought-cloud-text { --text-x: " + readVar(words, "--text-x", 0).toFixed(0) + "px; --text-y: " + readVar(words, "--text-y", 0).toFixed(0) + "px; }" : ""
      ];
      return lines.filter(Boolean).join("\n");
    }
    function dumpArrow(sel) {
      var el = document.querySelector(sel);
      if (!el) return "";
      return sel + " { --arrow-x: " + readVar(el, "--arrow-x", 0).toFixed(0) + "px; --arrow-y: " + readVar(el, "--arrow-y", 0).toFixed(0) + "px; }";
    }
    function dumpCss() {
      var rules = figs.map(function (el) {
        var sel = figSel(el);
        if (!sel) return "";
        var line = sel + " { --fig-x: " + readVar(el, "--fig-x", 0).toFixed(0) + "px; --fig-y: " + readVar(el, "--fig-y", 0).toFixed(0) + "px; --fig-rot: " + readVar(el, "--fig-rot", 0).toFixed(1) + "deg; --fig-s: " + readVar(el, "--fig-s", 1).toFixed(2) + "; }";
        var thought = dumpThought(el);
        return thought ? line + "\n" + thought : line;
      }).filter(Boolean);
      var nextArrow = dumpArrow(".join-arrow-next");
      var prevArrow = dumpArrow(".join-arrow-prev");
      if (nextArrow) rules.push(nextArrow);
      if (prevArrow) rules.push(prevArrow);
      rules = rules.join("\n");
      if (window.matchMedia("(max-width: 734px)").matches) {
        return "@media (max-width: 734px) {\n  " + rules.replace(/\n/g, "\n  ") + "\n}";
      }
      return rules;
    }
    var rotateMode = false;
    var sizeMode = false;
    var hud = document.createElement("div");
    hud.className = "place-hud";
    hud.innerHTML = "<p>Drag a person or a join arrow.</p><button type=\"button\" class=\"btn btn-ghost place-rotate\" aria-pressed=\"false\">Rotate</button><button type=\"button\" class=\"btn btn-ghost place-size\" aria-pressed=\"false\">Size</button><button type=\"button\" class=\"btn btn-ghost place-copy\">Copy CSS</button><pre></pre>";
    document.body.appendChild(hud);
    var pre = hud.querySelector("pre");
    var copyBtn = hud.querySelector(".place-copy");
    var rotateBtn = hud.querySelector(".place-rotate");
    var sizeBtn = hud.querySelector(".place-size");
    function paintHud() { pre.textContent = dumpCss(); }
    paintHud();
    function setMode(mode) {
      rotateMode = mode === "rotate" ? !rotateMode : false;
      sizeMode = mode === "size" ? !sizeMode : false;
      rotateBtn.setAttribute("aria-pressed", rotateMode ? "true" : "false");
      sizeBtn.setAttribute("aria-pressed", sizeMode ? "true" : "false");
      rotateBtn.textContent = rotateMode ? "Rotating" : "Rotate";
      sizeBtn.textContent = sizeMode ? "Sizing" : "Size";
    }
    rotateBtn.addEventListener("click", function () { setMode("rotate"); });
    sizeBtn.addEventListener("click", function () { setMode("size"); });
    copyBtn.addEventListener("click", function () {
      var text = dumpCss();
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () { copyBtn.textContent = "Copied"; setTimeout(function () { copyBtn.textContent = "Copy CSS"; }, 1400); });
      }
    });
    function applyPiece(piece, x, y, w) {
      piece.style.setProperty("--cloud-x", x.toFixed(0) + "px");
      piece.style.setProperty("--cloud-y", y.toFixed(0) + "px");
      piece.style.setProperty("--cloud-w", Math.max(80, Math.min(360, w)).toFixed(0) + "px");
    }
    figs.forEach(function (el) {
      var thought = el.querySelector(".fig-thought");
      if (thought) {
        el.classList.add("is-in");
        thought.classList.add("is-on");
      }
      el.addEventListener("click", function (e) { e.preventDefault(); });
      el.addEventListener("pointerdown", function (e) {
        if (e.button !== 0) return;
        if (e.target.closest(".fig-thought")) return;
        e.preventDefault();
        e.stopPropagation();
        var startX = e.clientX, startY = e.clientY;
        var ox = readVar(el, "--fig-x", 0), oy = readVar(el, "--fig-y", 0), orot = readVar(el, "--fig-rot", 0), os = readVar(el, "--fig-s", 1);
        var rotate = e.shiftKey || rotateMode;
        var sizing = sizeMode;
        el.classList.add("is-dragging");
        el.setPointerCapture(e.pointerId);
        function move(ev) {
          if (sizing) {
            apply(el, ox, oy, orot, os + (startY - ev.clientY) * 0.008);
          } else if (rotate) {
            apply(el, ox, oy, orot + (ev.clientX - startX) * 0.3, os);
          } else {
            apply(el, ox + (ev.clientX - startX), oy + (ev.clientY - startY), orot, os);
          }
          paintHud();
        }
        function up() {
          el.classList.remove("is-dragging");
          el.removeEventListener("pointermove", move);
          el.removeEventListener("pointerup", up);
          paintHud();
        }
        el.addEventListener("pointermove", move);
        el.addEventListener("pointerup", up);
      });
      if (!thought) return;
      Array.prototype.forEach.call(thought.querySelectorAll(".thought-cloud"), function (piece) {
        piece.addEventListener("pointerdown", function (e) {
          if (e.button !== 0) return;
          if (e.target.closest(".thought-cloud-text")) return;
          e.preventDefault();
          e.stopPropagation();
          var startX = e.clientX, startY = e.clientY;
          var ox = readVar(piece, "--cloud-x", 0);
          var oy = readVar(piece, "--cloud-y", 0);
          var ow = readVar(piece, "--cloud-w", 196);
          var s = readVar(el, "--fig-s", 1);
          var sizing = sizeMode;
          piece.classList.add("is-dragging");
          piece.setPointerCapture(e.pointerId);
          function move(ev) {
            if (sizing) {
              applyPiece(piece, ox, oy, ow + (startY - ev.clientY) * 0.45);
            } else {
              applyPiece(piece, ox + (ev.clientX - startX) * s, oy + (ev.clientY - startY) * s, ow);
            }
            paintHud();
          }
          function up() {
            piece.classList.remove("is-dragging");
            piece.removeEventListener("pointermove", move);
            piece.removeEventListener("pointerup", up);
            paintHud();
          }
          piece.addEventListener("pointermove", move);
          piece.addEventListener("pointerup", up);
        });
      });
      var words = thought.querySelector(".thought-cloud-text");
      if (words) {
        words.addEventListener("pointerdown", function (e) {
          if (e.button !== 0) return;
          e.preventDefault();
          e.stopPropagation();
          var startX = e.clientX, startY = e.clientY;
          var ox = readVar(words, "--text-x", 0);
          var oy = readVar(words, "--text-y", 0);
          var s = readVar(el, "--fig-s", 1);
          words.classList.add("is-dragging");
          words.setPointerCapture(e.pointerId);
          function move(ev) {
            words.style.setProperty("--text-x", (ox + (ev.clientX - startX) * s).toFixed(0) + "px");
            words.style.setProperty("--text-y", (oy + (ev.clientY - startY) * s).toFixed(0) + "px");
            paintHud();
          }
          function up() {
            words.classList.remove("is-dragging");
            words.removeEventListener("pointermove", move);
            words.removeEventListener("pointerup", up);
            paintHud();
          }
          words.addEventListener("pointermove", move);
          words.addEventListener("pointerup", up);
        });
      }
    });
    Array.prototype.forEach.call(document.querySelectorAll(".join-arrow"), function (arrow) {
      arrow.addEventListener("pointerdown", function (e) {
        if (e.button !== 0) return;
        e.preventDefault();
        e.stopPropagation();
        var startX = e.clientX, startY = e.clientY;
        var ox = readVar(arrow, "--arrow-x", 0);
        var oy = readVar(arrow, "--arrow-y", 0);
        arrow.classList.add("is-dragging");
        arrow.setPointerCapture(e.pointerId);
        function move(ev) {
          arrow.style.setProperty("--arrow-x", (ox + (ev.clientX - startX)).toFixed(0) + "px");
          arrow.style.setProperty("--arrow-y", (oy + (ev.clientY - startY)).toFixed(0) + "px");
          paintHud();
        }
        function up() {
          arrow.classList.remove("is-dragging");
          arrow.removeEventListener("pointermove", move);
          arrow.removeEventListener("pointerup", up);
          paintHud();
        }
        arrow.addEventListener("pointermove", move);
        arrow.addEventListener("pointerup", up);
      });
    });
  }

  /* ---- Hero logo: the two letters ease apart a touch as the hero
     scrolls out of view. --p is 0 at the top and 1 once the hero is gone. ---- */
  var heroMark = document.querySelector(".hero .mark");
  var hero = document.querySelector(".hero");
  if (heroMark && hero && !reduce) {
    var ticking = false;
    function setP() {
      var p = Math.min(1, Math.max(0, window.scrollY / (hero.offsetHeight * 0.7 || 1)));
      heroMark.style.setProperty("--p", p.toFixed(3));
      ticking = false;
    }
    window.addEventListener("scroll", function () {
      if (!ticking) { ticking = true; requestAnimationFrame(setP); }
    }, { passive: true });
    setP();
  }

  /* ---- Header brand appears once the big logo has scrolled under the bar.
     An observer, not a scroll handler, so it costs nothing per frame. ---- */
  var bigLogo = document.querySelector("main .mark.hero-logo");
  if (nav) {
    if (bigLogo && "IntersectionObserver" in window) {
      new IntersectionObserver(function (entries) {
        nav.classList.toggle("show-brand", !entries[0].isIntersecting);
      }, { rootMargin: "-" + nav.offsetHeight + "px 0px 0px 0px", threshold: 0 }).observe(bigLogo);
    } else {
      nav.classList.add("show-brand");
    }
  }

  /* ---- Scroll reveal ---- */
  var revealEls = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window && !reduce) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); }
      });
    }, { rootMargin: "0px 0px -4% 0px", threshold: 0 });
    revealEls.forEach(function (el) { io.observe(el); });
  } else {
    revealEls.forEach(function (el) { el.classList.add("in"); });
  }

  /* ---- Join: form on the left, sphere on the right. The focused one is bigger. ---- */
  (function () {
    var section = document.getElementById("join");
    var viewport = document.getElementById("join-viewport");
    if (!section || !viewport) return;
    var panels = [
      document.getElementById("join-panel-form"),
      document.getElementById("join-panel-sphere")
    ];
    var n = panels.length;
    var label = section.querySelector(".join-now");
    var title = document.getElementById("join-title");
    var sub = document.getElementById("join-sub");
    var eyebrow = document.getElementById("join-eyebrow");
    var titles = ["The Silly Space Network", "Connection Sphere"];
    var subs = [
      "One day, I\u2019ll get you a metal card if you fill this out and swing by the spaces a couple times.",
      "Make sure to fill out the adjacent form and every month you\u2019ll be emailed a silly question to test your connective strength with our other members."
    ];
    var dots = section.querySelectorAll(".join-pager span");
    var page = 0;
    var ready = false;
    var motion = 0;
    var phoneQ = window.matchMedia("(max-width: 734px)");
    var track = viewport.querySelector(".join-track");
    function clearMotion(el) {
      el.style.transition = "";
      el.style.transform = "";
      el.style.height = "";
      el.style.filter = "";
      el.style.position = "";
      el.style.top = "";
      el.style.left = "";
      el.style.right = "";
      el.style.width = "";
    }
    function clearTrack() {
      if (!track) return;
      track.style.transition = "";
      track.style.height = "";
      track.style.position = "";
    }
    function go(p) {
      var next = ((p % n) + n) % n;
      var animate = ready && !reduce && phoneQ.matches && next !== page && track && panels.every(Boolean);
      var first = null;
      var startTrack = 0;
      if (animate) {
        var origin = track.getBoundingClientRect().top;
        startTrack = track.getBoundingClientRect().height;
        first = panels.map(function (el) {
          var box = el.getBoundingClientRect();
          var filter = getComputedStyle(el).filter;
          return {
            top: box.top - origin,
            height: box.height,
            filter: !filter || filter === "none" ? "blur(0px)" : filter
          };
        });
      }
      page = next;
      panels.forEach(function (el, i) {
        if (el) el.classList.toggle("is-on", i === page);
      });
      section.classList.toggle("is-sphere", page === 1);
      if (title) title.textContent = titles[page];
      if (sub) sub.textContent = subs[page];
      if (eyebrow) eyebrow.hidden = page !== 0;
      if (label) label.textContent = titles[page];
      dots.forEach(function (dot, i) { dot.classList.toggle("is-on", i === page); });
      if (!animate) {
        panels.forEach(function (el) { if (el) clearMotion(el); });
        clearTrack();
        return;
      }
      var token = ++motion;
      panels.forEach(function (el) {
        clearMotion(el);
        el.style.transition = "none";
      });
      clearTrack();
      void track.offsetWidth;
      var originNow = track.getBoundingClientRect().top;
      var endTrack = track.getBoundingClientRect().height;
      var last = panels.map(function (el) {
        var box = el.getBoundingClientRect();
        return { top: box.top - originNow, height: box.height };
      });
      var ease = "cubic-bezier(0.4, 0, 0.2, 1)";
      track.style.position = "relative";
      track.style.height = startTrack + "px";
      panels.forEach(function (el, i) {
        el.style.position = "absolute";
        el.style.left = "0";
        el.style.right = "0";
        el.style.width = "100%";
        el.style.transition = "none";
        el.style.top = first[i].top + "px";
        el.style.height = first[i].height + "px";
        el.style.filter = first[i].filter;
      });
      requestAnimationFrame(function () {
        requestAnimationFrame(function () {
          if (token !== motion) return;
          track.style.transition = "height 0.7s " + ease;
          track.style.height = endTrack + "px";
          panels.forEach(function (el, i) {
            el.style.transition = "top 0.7s " + ease + ", height 0.7s " + ease + ", filter 0.55s ease";
            el.style.top = last[i].top + "px";
            el.style.height = last[i].height + "px";
            el.style.filter = "";
          });
        });
      });
      setTimeout(function () {
        if (token !== motion) return;
        panels.forEach(clearMotion);
        clearTrack();
      }, 950);
    }
    panels.forEach(function (el, i) {
      if (!el) return;
      el.addEventListener("click", function () {
        if (i !== page) go(i);
      });
    });
    dots.forEach(function (dot, i) {
      dot.addEventListener("click", function () { go(i); });
    });
    var cardBtns = section.querySelectorAll(".join-card");
    var cardList = section.querySelector(".join-cards");
    function closeCards() {
      cardBtns.forEach(function (c) {
        c.classList.remove("is-open");
        c.setAttribute("aria-selected", "false");
      });
    }
    cardBtns.forEach(function (btn) {
      btn.addEventListener("click", function (e) {
        e.stopPropagation();
        var open = btn.classList.contains("is-open");
        closeCards();
        if (!open) {
          btn.classList.add("is-open");
          btn.setAttribute("aria-selected", "true");
        }
      });
    });
    document.addEventListener("click", function (e) {
      if (!cardList || cardList.contains(e.target)) return;
      closeCards();
    });
    section.addEventListener("keydown", function (e) {
      if (e.key === "Escape") closeCards();
    });
    if (location.hash === "#sphere" || location.hash === "#join-sphere") go(1);
    else go(0);
    ready = true;

    var sphere = section.querySelector(".join-sphere");
    var maxBtn = document.getElementById("sphere-max");
    var spherePanel = document.getElementById("join-panel-sphere");
    if (sphere && maxBtn && spherePanel) {
      var sphereHome = sphere.parentNode;
      var sphereEntered = false;
      function sphereOpen() {
        return sphere.classList.contains("is-max");
      }
      function sphereLabel() {
        var open = sphereOpen();
        maxBtn.setAttribute("aria-label", open ? "Close" : "Full screen");
        maxBtn.setAttribute("aria-pressed", open ? "true" : "false");
      }
      function sphereRestore() {
        sphereEntered = false;
        if (document.fullscreenElement === sphere && document.exitFullscreen) document.exitFullscreen();
        sphere.classList.remove("is-max");
        document.body.classList.remove("sphere-max");
        if (sphere.parentNode !== sphereHome) sphereHome.appendChild(sphere);
        sphereLabel();
      }
      function sphereMax() {
        if (!spherePanel.classList.contains("is-on")) go(1);
        document.body.appendChild(sphere);
        sphere.classList.add("is-max");
        document.body.classList.add("sphere-max");
        sphereLabel();
        var req = sphere.requestFullscreen || sphere.webkitRequestFullscreen;
        if (!req) return;
        var pending = req.call(sphere);
        if (pending && pending.then) pending.then(function () { sphereEntered = true; }, function () {});
      }
      maxBtn.addEventListener("click", function (e) {
        e.stopPropagation();
        if (sphereOpen()) sphereRestore();
        else sphereMax();
      });
      document.addEventListener("fullscreenchange", function () {
        if (sphereEntered && !document.fullscreenElement) sphereRestore();
      });
      document.addEventListener("keydown", function (e) {
        if (e.key === "Escape" && sphere.classList.contains("is-max") && document.fullscreenElement !== sphere) sphereRestore();
      });
    }
  })();

  /* ---- Phone: every person stands in the hero, not down the page. ---- */
  (function () {
    var phone = window.matchMedia("(max-width: 734px)");
    var left = document.querySelector(".hero .scene-col-left");
    var right = document.querySelector(".hero .scene-col-right");
    var stage = document.querySelector("#events .events-stage");
    var anchor = stage && stage.querySelector(":scope > .wrap");
    var join = document.querySelector("#join");
    var names = ["aidan", "kolbe", "amari", "julie", "paintbrush"];
    var network = { amari: true, julie: true, paintbrush: true };
    var people = names.map(function (name) {
      return document.querySelector(".scene-fig-" + name);
    }).filter(Boolean);
    if (!left || !right || !stage || !people.length) return;
    function place() {
      people.forEach(function (el, i) {
        if (phone.matches) (i % 2 ? right : left).appendChild(el);
        else if (network[names[i]] && join) join.insertBefore(el, join.firstElementChild);
        else stage.insertBefore(el, anchor);
      });
    }
    place();
    if (phone.addEventListener) phone.addEventListener("change", place);
  })();

  /* ---- Paintbrush man fades in with the other Hangouts people. ---- */
  (function () {
    var el = document.querySelector(".scene-fig-paintbrush");
    if (!el) return;
    if (reduce || placing) {
      el.classList.add("is-in");
      return;
    }
    function show() { el.classList.add("is-in"); }
    function inView() {
      var r = el.getBoundingClientRect();
      return r.bottom > 40 && r.top < window.innerHeight - 20;
    }
    function check() {
      if (!inView()) return;
      show();
      window.removeEventListener("scroll", check);
    }
    window.addEventListener("scroll", check, { passive: true });
    requestAnimationFrame(check);
  })();

  /* ---- Left tab opens on a choice, then the matching sheet. ---- */
  (function () {
    var panel = document.getElementById("join-panel-form");
    var door = document.getElementById("join-door");
    if (!panel || !door) return;
    function play(box) {
      if (!box || reduce) return;
      box.classList.remove("is-opening");
      void box.offsetWidth;
      box.classList.add("is-opening");
    }
    function open(sheet) {
      panel.dataset.sheet = sheet;
      var box = sheet === "member" ? document.getElementById("member-gate")
        : sheet === "new" ? document.getElementById("join-form")
        : door;
      play(box);
      if (sheet === "member") {
        var card = document.getElementById("member-card");
        var code = document.getElementById("member-code");
        if (code && (!card || card.hidden)) code.focus();
      } else if (sheet === "new") {
        var name = document.getElementById("join-name");
        if (name) name.focus();
      }
    }
    door.addEventListener("click", function (e) {
      var pick = e.target.closest("[data-sheet]");
      if (!pick || !door.contains(pick)) return;
      open(pick.getAttribute("data-sheet"));
    });
    panel.addEventListener("click", function (e) {
      if (e.target.closest("[data-door]")) open("door");
    });
    function arm() {
      if (panel.dataset.sheet === "door") play(door);
    }
    if ("IntersectionObserver" in window) {
      var watch = new IntersectionObserver(function (entries) {
        if (!entries.some(function (en) { return en.isIntersecting; })) return;
        arm();
        watch.disconnect();
      }, { threshold: 0.35 });
      watch.observe(panel);
    } else {
      arm();
    }
  })();

  /* ---- Member sign-in. The code is their name. ---- */
  (function () {
    var form = document.getElementById("member-in");
    var card = document.getElementById("member-card");
    var miss = document.getElementById("member-miss");
    var code = document.getElementById("member-code");
    if (!form || !card || !code) return;
    var members = {
      umen: { name: "\u00fcmen", letter: "B", puppet: "Elmo", tie: "katsuma", pct: "65%", note: "They\u2019ve been to three Silly Spaces together. Their least-favorite letters both have a round shape. Both puppets are fuzzy little monsters with a huge mood." },
      katsuma: { name: "katsuma", letter: "Q", puppet: "Oscar The Grouch", tie: "Eric", pct: "79%", note: "They\u2019ve been to three Silly Spaces together, and they both spent time at MDHS. Their least-favorite letters make the same K sound. Both puppets are messy and a little feral." },
      rachtot: { name: "rachtot", letter: "F", puppet: "Muscular Pink Flower (Like the sunflower from plants vs zombies)", tie: "julie pooly", pct: "60%", note: "They were both at F\u2019ing the Front, and they both spent time at 101. Their least-favorite letters are both used as grades. Their puppets went all in on pink." },
      eric: { name: "Eric", letter: "K (fake c)", puppet: "Animal From Sesame Street", tie: "katsuma", pct: "79%", note: "They\u2019ve been to three Silly Spaces together, and they both spent time at MDHS. Their least-favorite letters make the same K sound. Both puppets are messy and a little feral." },
      maya: { name: "M Diddy P", letter: "I", puppet: "", tie: "rachtot", pct: "25%", note: "They were both at F\u2019ing the Front, and they both spent time at 101." },
      julie: { name: "julie pooly", letter: "G", puppet: "A Forest Green Rabbit in a Pink Romper with a Matcha", tie: "rachtot", pct: "60%", note: "They were both at F\u2019ing the Front, and they both spent time at 101. Their least-favorite letters are both used as grades. Their puppets went all in on pink." },
      haran: { name: "Haran", letter: "Q", puppet: "A Pirate with a Humming Bird on Shoulder", tie: "katsuma", pct: "38%", note: "They have the same least-favorite letter." },
      darren: { name: "THE GAME", letter: "L (cus he doesn\u2019t take L\u2019s)", puppet: "An All Black Mysterious Construction Entity", tie: "Bug Eyes", pct: "31%", note: "They were both at F\u2019ing the Front. Their puppets feel like they belong in the same story." },
      meranda: { name: "Bug Eyes", letter: "K", puppet: "Orange and Lorax-like", tie: "Eric", pct: "67%", note: "They were both at F\u2019ing the Front. They have the same least-favorite letter. Both puppets go heavy on orange." }
    };
    var byName = {};
    Object.keys(members).forEach(function (id) {
      var member = members[id];
      byName[key(id)] = member;
      byName[key(member.name)] = member;
    });
    function key(value) {
      return String(value || "").trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z]/g, "");
    }
    function show(member) {
      var pairs = [{ q: "What\u2019s your least favourite letter?", a: member.letter }];
      if (member.puppet) pairs.push({ q: "What Would a Puppet of You Look Like?", a: member.puppet });
      var qa = document.getElementById("member-qa");
      qa.replaceChildren();
      pairs.forEach(function (pair) {
        var row = document.createElement("p");
        row.className = "member-stat";
        var label = document.createElement("span");
        label.textContent = pair.q;
        var answer = document.createElement("b");
        answer.textContent = pair.a;
        row.append(label, answer);
        qa.appendChild(row);
      });
      document.getElementById("member-name").textContent = member.name;
      var link = document.getElementById("member-link");
      var label = link.querySelector("span");
      link.replaceChildren(label);
      var who = document.createElement("div");
      who.className = "member-who";
      var person = document.createElement("b");
      person.textContent = member.tie;
      var pct = document.createElement("i");
      pct.textContent = member.pct;
      who.append(person, pct);
      var note = document.createElement("small");
      note.textContent = member.note;
      link.append(who, note);
      form.hidden = true;
      card.hidden = false;
      if (miss) miss.hidden = true;
    }
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var member = byName[key(code.value)];
      if (!member) {
        if (miss) miss.hidden = false;
        return;
      }
      show(member);
    });
    var out = document.getElementById("member-out");
    var month = document.getElementById("member-month");
    var snow = document.getElementById("member-snow");
    var sent = document.getElementById("member-sent");
    var signed = null;
    if (out) {
      out.addEventListener("click", function () {
        card.hidden = true;
        form.hidden = false;
        code.value = "";
        signed = null;
        if (snow) snow.value = "";
        if (sent) sent.hidden = true;
        if (miss) miss.hidden = true;
        code.focus();
      });
    }
    var showMember = show;
    show = function (member) {
      signed = member;
      if (sent) sent.hidden = true;
      showMember(member);
    };
    if (month && snow) {
      var posting = false;
      month.addEventListener("submit", function (e) {
        e.preventDefault();
        if (!signed || posting) return;
        var answer = snow.value.trim();
        if (!answer) return;
        posting = true;
        var btn = month.querySelector('button[type="submit"]');
        var label = btn ? btn.textContent : "";
        if (btn) { btn.disabled = true; btn.textContent = "Sending\u2026"; }
        if (sent) sent.hidden = true;
        var data = new URLSearchParams();
        data.set("entry.2005620554", signed.name);
        data.set("entry.839337160", answer);
        // The sheet still requires email and where-we-met, so a member
        // answer is marked there instead of being dropped.
        data.set("entry.1045781291", "member@sillyspaces.com");
        data.set("entry.1974083101", "Member");
        fetch("https://docs.google.com/forms/d/e/1FAIpQLSduNueIhu_vV0TZPLxF0hxtZ26TMj40Pc4doNe0KVIPYaIk5Q/formResponse", {
          method: "POST",
          mode: "no-cors",
          body: data
        }).then(function () {
          month.reset();
          if (sent) { sent.hidden = false; sent.textContent = "Sent."; }
        }).catch(function () {
          if (sent) {
            sent.hidden = false;
            sent.textContent = "That didn\u2019t send. Try again.";
          }
        }).then(function () {
          posting = false;
          if (btn) { btn.disabled = false; btn.textContent = label; }
        });
      });
    }
  })();

  /* ---- Join form: posts into the Silly Space Friend Forum Google Form
     without leaving the site. ---- */
  var form = document.getElementById("join-form");
  if (form) {
    function formNote(html) {
      var note = form.querySelector(".form-note") || form.appendChild(document.createElement("p"));
      note.className = "form-note";
      note.innerHTML = html;
    }
    var sending = false;
    form.addEventListener("submit", function (e) {
      var honey = form.querySelector(".honey");
      if (honey && honey.value) {
        e.preventDefault();
        return;
      }
      if (!window.fetch || !window.URLSearchParams) return;
      e.preventDefault();
      if (sending) return;
      sending = true;
      var btn = form.querySelector('button[type="submit"]');
      var label = btn ? btn.textContent : "";
      if (btn) { btn.disabled = true; btn.textContent = "Sending\u2026"; }
      var data = new FormData(form);
      data.delete("company");
      fetch(form.getAttribute("action"), { method: "POST", mode: "no-cors", body: new URLSearchParams(data) })
        .then(function () { window.location.href = "/thanks.html"; })
        .catch(function () {
          sending = false;
          if (btn) { btn.disabled = false; btn.textContent = label; }
          formNote('That didn\u2019t send. Try again, or message <a href="https://instagram.com/silly.spaces" target="_blank" rel="noopener">@silly.spaces</a>.');
        });
    });
  }

  /* ---- Partners: search, kind chips, one open logo at a time ---- */
  (function () {
    var box = document.getElementById("partners");
    if (!box) return;
    var q = document.getElementById("partner-q");
    var list = box.querySelector(".partner-list");
    var none = box.querySelector(".partner-none");
    var chips = box.querySelectorAll(".partner-kinds [data-kind]");
    if (!q || !list) return;
    var items = list.querySelectorAll(":scope > li:not(.partner-ghost)");
    var details = list.querySelectorAll(":scope > li > details.partner");

    function fold(s) {
      return (s || "").toLowerCase()
        .replace(/['’`]/g, "'")
        .replace(/[^a-z0-9]+/g, " ")
        .replace(/\s+/g, " ")
        .trim();
    }

    function sizeOpen() {
      var panel = list.querySelector(":scope > li > details.partner[open] .partner-panel");
      if (panel) list.style.setProperty("--open-h", Math.ceil(panel.getBoundingClientRect().height) + "px");
      else list.style.removeProperty("--open-h");
    }
    var ro = typeof ResizeObserver === "function" ? new ResizeObserver(sizeOpen) : null;
    function watchPanel() {
      if (ro) ro.disconnect();
      var panel = list.querySelector(":scope > li > details.partner[open] .partner-panel");
      if (ro && panel) ro.observe(panel);
      sizeOpen();
      requestAnimationFrame(sizeOpen);
    }

    function apply() {
      var query = fold(q.value).split(" ").filter(Boolean);
      var kinds = [];
      chips.forEach(function (c) {
        if (c.getAttribute("aria-pressed") === "true") kinds.push(c.getAttribute("data-kind"));
      });
      var shown = 0;
      items.forEach(function (li) {
        var kind = li.getAttribute("data-kind") || "";
        var hay = fold(li.getAttribute("data-q") || li.textContent);
        var okKind = !kinds.length || kinds.indexOf(kind) !== -1;
        var okQ = !query.length || query.every(function (w) { return hay.indexOf(w) !== -1; });
        var on = okKind && okQ;
        li.hidden = !on;
        if (on) shown += 1;
        else {
          var d = li.querySelector("details");
          if (d) d.open = false;
        }
      });
      list.classList.toggle("is-empty", shown === 0);
      if (none) none.hidden = shown !== 0;
      watchPanel();
    }

    function foldMore(more, on) {
      if (!more) return;
      var btn = more.querySelector(".partner-more-btn");
      var extra = more.querySelector(".partner-extra");
      more.classList.toggle("is-open", !!on);
      if (btn) btn.setAttribute("aria-expanded", on ? "true" : "false");
      if (extra) extra.hidden = !on;
    }

    details.forEach(function (d) {
      var more = d.querySelector(".partner-more");
      var panel = d.querySelector(".partner-panel");
      var moreBtn = more && more.querySelector(".partner-more-btn");
      if (panel) {
        panel.addEventListener("click", function (e) { e.stopPropagation(); });
      }
      if (moreBtn) {
        moreBtn.addEventListener("click", function (e) {
          e.preventDefault();
          e.stopPropagation();
          foldMore(more, !more.classList.contains("is-open"));
          watchPanel();
        });
      }
      d.addEventListener("toggle", function () {
        if (d.open) {
          details.forEach(function (other) {
            if (other !== d) other.open = false;
          });
        } else {
          foldMore(more, false);
        }
        watchPanel();
      });
    });

    window.addEventListener("resize", watchPanel);
    q.addEventListener("input", apply);
    chips.forEach(function (c) {
      c.addEventListener("click", function () {
        var on = c.getAttribute("aria-pressed") !== "true";
        c.setAttribute("aria-pressed", on ? "true" : "false");
        apply();
      });
    });
    apply();
  })();

  /* ---- FAQ: animate open and close instead of snapping ---- */
  document.querySelectorAll(".faq details").forEach(function (d) {
    var summary = d.querySelector("summary");
    var answer = d.querySelector(".answer");
    if (!summary || !answer || reduce) return;
    var anim = null;
    summary.addEventListener("click", function (e) {
      var link = e.target.closest("a");
      if (link) {
        e.preventDefault();
        e.stopPropagation();
        var href = link.getAttribute("href");
        if (!href) return;
        if (link.target === "_blank") window.open(href, "_blank", "noopener,noreferrer");
        else location.href = href;
        return;
      }
      e.preventDefault();
      if (anim) anim.cancel();
      var opening = !d.open;
      if (opening) d.open = true;
      var start = opening ? 0 : answer.offsetHeight;
      var end = opening ? answer.scrollHeight : 0;
      answer.style.height = start + "px";
      answer.style.overflow = "hidden";
      anim = answer.animate([{ height: start + "px", opacity: opening ? 0 : 1 }, { height: end + "px", opacity: opening ? 1 : 0 }],
        { duration: 560, easing: "cubic-bezier(0.22, 1, 0.36, 1)" });
      anim.onfinish = function () {
        answer.style.height = "";
        answer.style.overflow = "";
        if (!opening) d.open = false;
        anim = null;
      };
    });
  });

  /* ---- Lightbox on event pages: the photo grid opens it at the clicked photo ---- */
  var lb = document.getElementById("lightbox");
  var grid = document.querySelector(".photo-grid");
  if (lb && grid && typeof lb.showModal === "function") {
    var photosWrap = lb.querySelector(".lb-photos");
    var dots = lb.querySelector(".lb-dots");
    var imgs = Array.prototype.map.call(grid.querySelectorAll(".photo"), function (b) { return b.getAttribute("data-src"); });
    var idx = 0;
    imgs.forEach(function (src) {
      var im = document.createElement("img"); im.src = src; im.alt = ""; photosWrap.appendChild(im);
      dots.appendChild(document.createElement("i"));
    });
    lb.querySelectorAll(".lb-arrow").forEach(function (a) { a.hidden = imgs.length < 2; });
    function show(i) {
      idx = (i + imgs.length) % imgs.length;
      photosWrap.querySelectorAll("img").forEach(function (im, k) { im.classList.toggle("on", k === idx); });
      dots.querySelectorAll("i").forEach(function (dot, k) { dot.classList.toggle("on", k === idx); });
    }
    grid.querySelectorAll(".photo").forEach(function (b) {
      b.addEventListener("click", function () { show(parseInt(b.getAttribute("data-index"), 10) || 0); lb.showModal(); });
    });
    var photoParam = /(?:\?|&)photo=(\d+)/.exec(location.search);
    if (photoParam) {
      show(parseInt(photoParam[1], 10) || 0);
      lb.showModal();
    }
    lb.querySelector(".prev").addEventListener("click", function () { show(idx - 1); });
    lb.querySelector(".next").addEventListener("click", function () { show(idx + 1); });
    lb.querySelector(".lb-close").addEventListener("click", function () { lb.close(); });
    lb.addEventListener("click", function (e) { if (e.target === lb) lb.close(); });
    lb.addEventListener("keydown", function (e) {
      if (e.key === "ArrowLeft") show(idx - 1);
      if (e.key === "ArrowRight") show(idx + 1);
    });
    var touchX = null;
    photosWrap.addEventListener("touchstart", function (e) { touchX = e.touches[0].clientX; }, { passive: true });
    photosWrap.addEventListener("touchend", function (e) {
      if (touchX === null) return;
      var dx = e.changedTouches[0].clientX - touchX; touchX = null;
      if (Math.abs(dx) > 40) show(dx < 0 ? idx + 1 : idx - 1);
    }, { passive: true });
  }

  /* ---- FAQ hides itself, and its links, until it has questions ---- */
  var faq = document.getElementById("faq");
  if (faq && !faq.querySelector("details")) {
    faq.hidden = true;
    document.querySelectorAll('a[href$="#faq"]').forEach(function (a) { var li = a.closest("li"); (li || a).hidden = true; });
  }

  /* ---- Bounty fliers hide their links when there is nothing up ---- */
  var bounty = document.getElementById("bounty");
  if (bounty && !bounty.querySelector(".bounty-flier")) {
    bounty.hidden = true;
    document.querySelectorAll('a[href$="#bounty"]').forEach(function (a) { var li = a.closest("li"); (li || a).hidden = true; });
  }

  /* ---- Bounty fliers: zoom off the pin, then mail from the open flier ---- */
  var zoom = document.getElementById("bounty-zoom");
  if (bounty && zoom && typeof zoom.showModal === "function") {
    var zoomImg = zoom.querySelector("img");
    var help = zoom.querySelector(".bounty-zoom-help");
    var closeBtn = zoom.querySelector(".bounty-zoom-close");
    var source = null;
    var closing = false;
    var zoomEnd = null;
    var easeZoom = "transform 0.7s cubic-bezier(0.22, 1, 0.36, 1)";
    function invert(from, to) {
      var dx = (from.left + from.width / 2) - (to.left + to.width / 2);
      var dy = (from.top + from.height / 2) - (to.top + to.height / 2);
      var sx = from.width / Math.max(to.width, 1);
      var sy = from.height / Math.max(to.height, 1);
      return "translate(" + dx + "px," + dy + "px) scale(" + sx + "," + sy + ")";
    }
    function clearZoomEnd() {
      if (zoomEnd) {
        zoomImg.removeEventListener("transitionend", zoomEnd);
        zoomEnd = null;
      }
    }
    function readyHelp() {
      zoom.classList.add("is-in");
      if (help) help.removeAttribute("tabindex");
    }
    function openFlier(btn) {
      var thumb = btn.querySelector("img");
      if (!thumb) return;
      source = btn;
      closing = false;
      clearZoomEnd();
      zoom.classList.remove("is-in");
      zoomImg.src = btn.getAttribute("data-src") || thumb.currentSrc || thumb.src;
      zoomImg.alt = thumb.alt || "";
      if (help) {
        help.href = btn.getAttribute("data-mail") || "mailto:sillyspacesww@gmail.com";
        help.setAttribute("tabindex", "-1");
      }
      btn.classList.add("is-open");
      zoom.showModal();
      if (closeBtn) closeBtn.focus();
      var from = thumb.getBoundingClientRect();
      var to = zoomImg.getBoundingClientRect();
      if (reduce || to.width < 2) {
        readyHelp();
        return;
      }
      zoomImg.style.transition = "none";
      zoomImg.style.transform = invert(from, to);
      zoomImg.getBoundingClientRect();
      zoomImg.style.transition = easeZoom;
      zoomImg.style.transform = "none";
      zoomEnd = function (e) {
        if (e.propertyName && e.propertyName !== "transform") return;
        clearZoomEnd();
        readyHelp();
      };
      zoomImg.addEventListener("transitionend", zoomEnd);
    }
    function closeFlier() {
      if (closing || !zoom.open) return;
      closing = true;
      clearZoomEnd();
      zoom.classList.remove("is-in");
      if (help) help.setAttribute("tabindex", "-1");
      var thumb = source && source.querySelector("img");
      function finish() {
        zoom.close();
        zoomImg.style.transition = "";
        zoomImg.style.transform = "";
        if (source) source.classList.remove("is-open");
        source = null;
        closing = false;
      }
      if (!thumb || reduce) { finish(); return; }
      var from = zoomImg.getBoundingClientRect();
      var to = thumb.getBoundingClientRect();
      zoomImg.style.transition = "transform 0.55s cubic-bezier(0.22, 1, 0.36, 1)";
      zoomImg.style.transform = invert(to, from);
      zoomEnd = function (e) {
        if (e.propertyName && e.propertyName !== "transform") return;
        clearZoomEnd();
        finish();
      };
      zoomImg.addEventListener("transitionend", zoomEnd);
    }
    bounty.querySelectorAll(".bounty-flier").forEach(function (btn) {
      btn.addEventListener("click", function () { openFlier(btn); });
    });
    if (closeBtn) closeBtn.addEventListener("click", function (e) { e.stopPropagation(); closeFlier(); });
    if (help) help.addEventListener("click", function (e) { e.stopPropagation(); });
    zoomImg.addEventListener("click", closeFlier);
    zoom.addEventListener("click", function (e) { if (e.target === zoom) closeFlier(); });
    zoom.addEventListener("cancel", function (e) {
      e.preventDefault();
      closeFlier();
    });
  }

  /* ---- Auto-hide upcoming events once their date has passed ---- */
  var today = new Date(); today.setHours(0, 0, 0, 0);
  document.querySelectorAll("#event-carousel .slide[data-kind='up'][data-date]").forEach(function (card) {
    var d = new Date(card.getAttribute("data-date") + "T23:59:59");
    if (d < today) card.remove();
  });
  // a slide with no date yet (still ??/??/??) has no data-date, so count what is left
  var emptyMsg = document.getElementById("no-events");
  if (emptyMsg) emptyMsg.hidden = document.querySelectorAll("#event-carousel .slide").length > 0;

  /* ---- Events carousel: looping row, upcoming starts in the middle ---- */
  var carousel = document.getElementById("event-carousel");
  if (carousel) {
    var viewport = carousel.querySelector(".car-viewport");
    var track = carousel.querySelector(".car-track");
    /* Upcoming hangouts share one card, the Elmo banner, and take turns. */
    var rotFrames = [];
    (function () {
      var ups = Array.prototype.filter.call(track.children, function (el) {
        return el.classList.contains("slide") && el.getAttribute("data-kind") === "up";
      });
      if (ups.length < 2) return;
      var host = ups[0];
      if (!host.querySelector(".up-stack")) {
        var photo = host.querySelector(".ph");
        if (photo) {
          var stack = document.createElement("div");
          stack.className = "up-stack";
          var behind = document.createElement("div");
          behind.className = "up-behind";
          behind.innerHTML = "<img src=\"/assets/coming-soon-elmo.png\" alt=\"\" decoding=\"async\">";
          photo.parentNode.insertBefore(stack, photo);
          stack.appendChild(behind);
          stack.appendChild(photo);
          host.classList.add("has-behind");
        }
      }
      host.classList.add("is-rotator");
      rotFrames = ups.map(function (el) {
        var img = el.querySelector(".ph img");
        var cap = el.querySelector(".cap");
        return {
          href: el.getAttribute("href") || "",
          date: el.getAttribute("data-date") || "",
          desc: el.getAttribute("data-desc") || "",
          tags: el.getAttribute("data-tags") || "",
          src: img ? img.getAttribute("src") || "" : "",
          cap: cap ? cap.innerHTML : ""
        };
      });
      rotFrames.sort(function (a, b) {
        return (a.href.indexOf("vandalised-bench") >= 0 ? 0 : 1) - (b.href.indexOf("vandalised-bench") >= 0 ? 0 : 1);
      });
      var stack = host.querySelector(".up-stack");
      var front = host.querySelector(".ph");
      if (stack && front) {
        front.classList.add("up-card", "is-front");
        front.setAttribute("data-frame", "0");
        var f;
        for (f = rotFrames.length - 1; f >= 1; f--) {
          var ban = document.createElement("div");
          ban.className = "up-card up-banner is-back";
          ban.style.setProperty("--peek", String(f));
          ban.setAttribute("data-frame", String(f));
          var im = document.createElement("img");
          im.alt = "";
          im.decoding = "async";
          im.src = rotFrames[f].src;
          ban.appendChild(im);
          stack.insertBefore(ban, front);
        }
        var elmo = stack.querySelector(".up-behind");
        if (elmo) elmo.style.setProperty("--peek", String(rotFrames.length));
      }
      ups.slice(1).forEach(function (el) { el.remove(); });
    })();
    var real = Array.prototype.filter.call(track.children, function (el) { return el.classList.contains("slide"); });
    var n = real.length;
    var detail = document.getElementById("car-detail");
    var dragged = false;
    var upAt = 0;
    for (var u = 0; u < n; u++) {
      if (real[u].getAttribute("data-kind") === "up") { upAt = u; break; }
    }
    // Three copies of the row: clones | real | clones. Stepping off either
    // end jumps back into the middle copy so the loop never runs out.
    var current = n > 1 ? n + upAt : 0;
    if (n > 1) {
      function markClone(clone) {
        clone.setAttribute("data-clone", "");
        clone.setAttribute("aria-hidden", "true");
        if (clone.tabIndex >= 0) clone.tabIndex = -1;
        return clone;
      }
      var i;
      for (i = 0; i < n; i++) track.appendChild(markClone(real[i].cloneNode(true)));
      for (i = n - 1; i >= 0; i--) track.insertBefore(markClone(real[i].cloneNode(true)), track.firstChild);
    }
    var glowCache = {};
    function glowFrom(img) {
      var src = img.currentSrc || img.src;
      if (glowCache[src]) return glowCache[src];
      var size = 32;
      var canvas = document.createElement("canvas");
      canvas.width = canvas.height = size;
      var ctx = canvas.getContext("2d");
      if (!ctx) return "rgba(180,160,120,0.4)";
      try {
        ctx.drawImage(img, 0, 0, size, size);
        var data = ctx.getImageData(0, 0, size, size).data;
      } catch (e) {
        return "rgba(180,160,120,0.4)";
      }
      var counts = {}, sums = {}, i, r, g, b, max, min, sat, key, best = null, nBest = 0;
      for (i = 0; i < data.length; i += 4) {
        r = data[i]; g = data[i + 1]; b = data[i + 2];
        max = Math.max(r, g, b); min = Math.min(r, g, b);
        if (max < 32 || min > 228) continue;
        sat = max === min ? 0 : (max - min) / Math.max(max, 1);
        if (sat < 0.16) continue;
        key = (r >> 4) + "," + (g >> 4) + "," + (b >> 4);
        counts[key] = (counts[key] || 0) + sat * sat;
        if (!sums[key]) sums[key] = [0, 0, 0, 0];
        sums[key][0] += r; sums[key][1] += g; sums[key][2] += b; sums[key][3] += 1;
      }
      for (key in counts) if (counts[key] > nBest) { nBest = counts[key]; best = key; }
      if (!best) return glowCache[src] = "rgba(180,160,120,0.4)";
      r = sums[best][0] / sums[best][3];
      g = sums[best][1] / sums[best][3];
      b = sums[best][2] / sums[best][3];
      var avg = (r + g + b) / 3;
      r = Math.round(Math.max(0, Math.min(255, avg + (r - avg) * 1.3)));
      g = Math.round(Math.max(0, Math.min(255, avg + (g - avg) * 1.3)));
      b = Math.round(Math.max(0, Math.min(255, avg + (b - avg) * 1.3)));
      return glowCache[src] = "rgba(" + r + "," + g + "," + b + ",0.5)";
    }
    function paintGlow(slide) {
      var img = slide.querySelector("img");
      if (!img || slide.classList.contains("no-photos")) return;
      function apply() {
        if (!img.naturalWidth) return;
        slide.style.setProperty("--glow", glowFrom(img));
      }
      if (img.complete) apply();
      else img.addEventListener("load", apply);
    }
    Array.prototype.forEach.call(track.children, paintGlow);
    function slides() { return track.children; }
    function paintDetail(slide) {
      if (!detail || !slide) return;
      var cap = slide.querySelector(".cap");
      var kind = slide.getAttribute("data-kind") || "";
      if (slide.classList.contains("is-swapped")) {
        detail.innerHTML = "<span class=\"kicker up\">Upcoming</span><h3>Coming soon</h3>";
        return;
      }
      if (!cap) { detail.innerHTML = ""; return; }
      detail.innerHTML = cap.innerHTML;
      var kicker = detail.querySelector(".kicker");
      if (kicker) kicker.classList.add(kind);
      if (kind === "past") {
        detail.querySelectorAll(".tag").forEach(function (el) { el.classList.add("pink"); });
      }
    }
    function trackX() {
      var m = /translate3d\(([-\d.]+)px/.exec(track.style.transform || "");
      return m ? parseFloat(m[1]) : 0;
    }
    var wrapTimer = 0;
    function wrapIfClone() {
      if (n < 2) return false;
      if (current < n) { current += n; move(true); return true; }
      if (current >= n * 2) { current -= n; move(true); return true; }
      return false;
    }
    function move(jump) {
      if (current < 0) current = 0;
      if (current > slides().length - 1) current = slides().length - 1;
      var slide = slides()[current];
      if (!slide) return;
      viewport.scrollLeft = 0;
      if (jump) track.classList.add("is-jump");
      Array.prototype.forEach.call(slides(), function (el, i) {
        var dist = Math.abs(i - current);
        el.classList.toggle("is-active", dist === 0);
        el.style.setProperty("--slide-s", dist === 0 ? "1" : dist === 1 ? "0.75" : "0.5");
      });
      var list = slides();
      var wide = list.length ? list[0].offsetWidth : 0;
      var gap = parseFloat(getComputedStyle(track).gap) || 0;
      function scaleAt(i) {
        var dist = Math.abs(i - current);
        return dist === 0 ? 1 : dist === 1 ? 0.75 : 0.5;
      }
      var centerFrom = 0;
      var si;
      for (si = 0; si < current; si++) centerFrom += wide * scaleAt(si) + gap;
      centerFrom += wide * scaleAt(current) / 2;
      var view = viewport.getBoundingClientRect();
      var next = trackX() + (view.left + view.width / 2) - centerFrom - track.getBoundingClientRect().left;
      track.style.transform = "translate3d(" + Math.round(next) + "px,0,0)";
      if (jump) {
        track.getBoundingClientRect();
        track.classList.remove("is-jump");
      }
      paintDetail(slide);
      clearTimeout(wrapTimer);
      if (!jump && n > 1 && (current < n || current >= n * 2)) {
        wrapTimer = setTimeout(wrapIfClone, reduce ? 0 : 720);
      }
    }
    function step(dir) {
      if (n < 2) return;
      wrapIfClone();
      current += dir;
      move(false);
    }
    track.addEventListener("transitionend", function (e) {
      if (e.target !== track || e.propertyName !== "transform") return;
      wrapIfClone();
    });
    var prevBtn = carousel.querySelector(".prev");
    var nextBtn = carousel.querySelector(".next");
    if (prevBtn) prevBtn.addEventListener("click", function () { step(-1); });
    if (nextBtn) nextBtn.addEventListener("click", function () { step(1); });
    if (n < 2) carousel.querySelectorAll(".car-nav").forEach(function (b) { b.hidden = true; });
    var startX = null;
    viewport.addEventListener("pointerdown", function (e) {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      startX = e.clientX;
      dragged = false;
    });
    viewport.addEventListener("pointerup", function (e) {
      if (startX === null) return;
      var dx = e.clientX - startX;
      startX = null;
      if (Math.abs(dx) > 40) { dragged = true; step(dx < 0 ? 1 : -1); }
    });
    viewport.addEventListener("pointercancel", function () { startX = null; });
    track.addEventListener("click", function (e) {
      if (dragged) { e.preventDefault(); dragged = false; return; }
      var slide = e.target.closest(".slide");
      if (!slide) return;
      if (slide.classList.contains("has-behind") && slide.classList.contains("is-active")) {
        var swapped = slide.classList.contains("is-swapped");
        var hitBehind = !!e.target.closest(".up-behind");
        var hitPhoto = !!e.target.closest(".ph");
        if (hitBehind || (swapped && hitPhoto)) {
          e.preventDefault();
          var on = !swapped;
          Array.prototype.forEach.call(track.children, function (el) {
            if (el.classList.contains("has-behind")) el.classList.toggle("is-swapped", on);
          });
          paintDetail(slides()[current]);
          return;
        }
      }
      var idx = Array.prototype.indexOf.call(track.children, slide);
      if (slide.hasAttribute("data-clone") || !slide.classList.contains("is-active")) {
        e.preventDefault();
        if (idx >= 0 && idx !== current) { current = idx; move(false); }
      }
    });
    carousel.addEventListener("keydown", function (e) {
      if (e.key === "ArrowLeft") { e.preventDefault(); step(-1); }
      if (e.key === "ArrowRight") { e.preventDefault(); step(1); }
    });
    carousel.goToQuiet = function (el) {
      var idx = real.indexOf(el);
      if (idx < 0) return;
      current = n > 1 ? idx + n : 0;
      move(false);
    };
    carousel.goTo = function (el) {
      carousel.goToQuiet(el);
      carousel.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" });
    };
    window.addEventListener("resize", function () { move(true); });
    move(true);
    if (rotFrames.length > 1) {
      var rotAt = 0;
      function showUpcoming(i) {
        var frame = rotFrames[i];
        if (detail && !reduce) detail.classList.add("is-fading");
        Array.prototype.forEach.call(track.querySelectorAll(".slide.is-rotator"), function (el) {
          el.setAttribute("href", frame.href);
          if (frame.date) el.setAttribute("data-date", frame.date);
          else el.removeAttribute("data-date");
          el.setAttribute("data-desc", frame.desc);
          el.setAttribute("data-tags", frame.tags);
          var cap = el.querySelector(".cap");
          if (cap) cap.innerHTML = frame.cap;
          Array.prototype.forEach.call(el.querySelectorAll(".up-card"), function (card) {
            var fi = parseInt(card.getAttribute("data-frame"), 10);
            var dist = (fi - i + rotFrames.length) % rotFrames.length;
            var frontish = dist === 0;
            card.classList.toggle("is-front", frontish);
            card.classList.toggle("is-back", !frontish);
            card.classList.toggle("up-banner", !frontish);
            card.classList.toggle("ph", frontish);
            if (frontish) card.style.removeProperty("--peek");
            else card.style.setProperty("--peek", String(dist));
          });
        });
        var shown = slides()[current];
        if (shown && shown.classList.contains("is-rotator")) paintDetail(shown);
        if (detail && !reduce) setTimeout(function () { detail.classList.remove("is-fading"); }, 320);
      }
      var rotTimer = 0;
      function armRot() {
        clearInterval(rotTimer);
        rotTimer = setInterval(function () {
          rotAt = (rotAt + 1) % rotFrames.length;
          showUpcoming(rotAt);
        }, 30000);
      }
      armRot();
      track.addEventListener("click", function (e) {
        var ban = e.target.closest(".up-banner");
        if (!ban) return;
        var slide = ban.closest(".slide");
        if (!slide || !slide.classList.contains("is-active")) return;
        e.preventDefault();
        e.stopPropagation();
        var idx = parseInt(ban.getAttribute("data-frame"), 10);
        if (isNaN(idx)) return;
        rotAt = idx;
        showUpcoming(rotAt);
        armRot();
      }, true);
    }
  }

  /* ---- Calendar toggle: closed by default so Upcoming stays one card ---- */
  var calToggle = document.querySelector(".cal-toggle");
  var calBox = document.getElementById("calendar");
  if (calToggle && calBox) {
    var calAnim = null;
    calToggle.addEventListener("click", function () {
      var opening = calBox.hidden;
      if (calAnim) calAnim.cancel();
      calToggle.setAttribute("aria-expanded", String(opening));
      calToggle.textContent = opening ? "Hide the calendar" : "Show the calendar";
      if (reduce) { calBox.hidden = !opening; return; }
      if (opening) calBox.hidden = false;
      var end = opening ? calBox.scrollHeight : 0, start = opening ? 0 : calBox.offsetHeight;
      calAnim = calBox.animate([{ height: start + "px", opacity: opening ? 0 : 1 }, { height: end + "px", opacity: opening ? 1 : 0 }],
        { duration: 560, easing: "cubic-bezier(0.22, 1, 0.36, 1)" });
      calAnim.onfinish = function () { if (!opening) calBox.hidden = true; calAnim = null; };
    });
  }

  /* ---- Calendar: one month at a time, built from the event cards and the
     gallery, so it needs no data of its own. Dots mark days with events;
     the list under the grid names them and jumps to the card or opens
     the photos. ---- */
  var cal = document.getElementById("calendar");
  if (cal) {
    var events = [];
    document.querySelectorAll("#event-carousel .slide[data-kind='up'][data-date]:not([data-clone])").forEach(function (c) {
      events.push({ date: c.getAttribute("data-date"), title: c.querySelector("h3").textContent.trim(), kind: "up", el: c });
    });
    if (typeof rotFrames !== "undefined" && rotFrames) rotFrames.forEach(function (frame) {
      if (!frame.date) return;
      if (events.some(function (e) { return e.kind === "up" && e.date === frame.date; })) return;
      var holder = document.createElement("div");
      holder.innerHTML = frame.cap;
      var heading = holder.querySelector("h3");
      events.push({ date: frame.date, title: heading ? heading.textContent.trim() : "Upcoming", kind: "up", el: document.querySelector("#event-carousel .slide.is-rotator") });
    });
    document.querySelectorAll("#event-carousel .slide[data-kind='past'][data-date]:not([data-clone])").forEach(function (g) {
      events.push({ date: g.getAttribute("data-date"), title: g.querySelector("h3").textContent.trim(), kind: "past", el: g });
    });
    var byDay = {};
    events.forEach(function (e) { (byDay[e.date] = byDay[e.date] || []).push(e); });
    var now = new Date();
    var view = new Date(now.getFullYear(), now.getMonth(), 1);
    var grid = cal.querySelector(".cal-grid"), list = cal.querySelector(".cal-list"), title = cal.querySelector(".cal-title");
    var months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
    function pad(n) { return (n < 10 ? "0" : "") + n; }
    function iso(y, m, d) { return y + "-" + pad(m + 1) + "-" + pad(d); }
    function render() {
      var y = view.getFullYear(), m = view.getMonth();
      title.textContent = months[m] + " " + y;
      grid.innerHTML = "";
      ["S", "M", "T", "W", "T", "F", "S"].forEach(function (d) {
        var h = document.createElement("span"); h.className = "cal-dow"; h.textContent = d; grid.appendChild(h);
      });
      var first = new Date(y, m, 1).getDay(), days = new Date(y, m + 1, 0).getDate();
      for (var i = 0; i < first; i++) { var pad_ = document.createElement("span"); pad_.className = "cal-pad"; grid.appendChild(pad_); }
      var todayKey = iso(now.getFullYear(), now.getMonth(), now.getDate());
      for (var d = 1; d <= days; d++) {
        var key = iso(y, m, d), evs = byDay[key] || [];
        var cell = document.createElement(evs.length ? "button" : "span");
        cell.className = "cal-day" + (key === todayKey ? " today" : "") + (evs.length ? " has " + evs[0].kind : "");
        if (evs.length) { cell.type = "button"; cell.setAttribute("aria-label", evs.map(function (e) { return e.title; }).join(", ")); }
        cell.innerHTML = "<b>" + d + "</b>";
        if (evs.length) {
          cell.addEventListener("click", (function (ev) { return function () { open(ev); }; })(evs[0]));
        }
        grid.appendChild(cell);
      }
      list.innerHTML = "";
      var monthEvents = events.filter(function (e) { return e.date.slice(0, 7) === y + "-" + pad(m + 1); })
        .sort(function (a, b) { return a.date < b.date ? -1 : 1; });
      if (!monthEvents.length) {
        var li = document.createElement("li"); li.className = "cal-none"; li.textContent = "Nothing this month."; list.appendChild(li);
      }
      monthEvents.forEach(function (e) {
        var li = document.createElement("li"), btn = document.createElement("button");
        btn.type = "button"; btn.className = "cal-item " + e.kind;
        btn.innerHTML = "<span class=\"dot " + e.kind + "\"></span><span class=\"d\">" + months[m].slice(0, 3) + " " + parseInt(e.date.slice(8), 10) + "</span> " + e.title;
        btn.addEventListener("click", function () { open(e); });
        li.appendChild(btn); list.appendChild(li);
      });
    }
    function open(e) {
      if (e.kind === "past" && e.el.getAttribute("href")) { window.location.href = e.el.getAttribute("href"); return; }
      var box = document.getElementById("event-carousel");
      if (box && box.goTo) box.goTo(e.el);
      else e.el.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" });
    }
    cal.querySelectorAll(".cal-nav").forEach(function (b) {
      b.addEventListener("click", function () { view.setMonth(view.getMonth() + parseInt(b.getAttribute("data-dir"), 10)); render(); });
    });
    render();
  }

  /* ---- Share button on event pages: the system share sheet where the
     browser has one (every phone), otherwise copy the link and say so. ---- */
  var share = document.querySelector(".share-btn");
  if (share) {
    var shareLabel = share.querySelector("span");
    var shareText = shareLabel.textContent;
    var shareTimer;
    function shareDone(msg) {
      clearTimeout(shareTimer);
      shareLabel.textContent = msg;
      share.classList.add("is-done");
      shareTimer = setTimeout(function () {
        shareLabel.textContent = shareText;
        share.classList.remove("is-done");
      }, 1800);
    }
    share.addEventListener("click", function () {
      var data = { title: share.getAttribute("data-share-title"), url: share.getAttribute("data-share-url") };
      if (navigator.share) {
        /* A cancelled sheet rejects; that is not an error worth showing. */
        navigator.share(data).catch(function () {});
      } else if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(data.url).then(function () { shareDone("Link copied"); }, function () { prompt("Copy this link", data.url); });
      } else {
        prompt("Copy this link", data.url);
      }
    });
  }
})();
