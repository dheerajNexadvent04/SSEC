/* SSEC homepage interactions */
(function () {
  "use strict";

  document.documentElement.classList.add("js");
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var $ = function (sel, ctx) { return (ctx || document).querySelector(sel); };
  var $$ = function (sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); };

  /* ---------- Header: solid background after scrolling ---------- */
  var header = $(".site-header");
  function onScroll() { header.classList.toggle("is-scrolled", window.scrollY > 40); }
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });

  /* ---------- Mobile menu ---------- */
  var burger = $(".nav__burger");
  var menu = $("#nav-menu");
  function setMenu(open) {
    document.body.classList.toggle("nav-open", open);
    burger.setAttribute("aria-expanded", String(open));
    burger.setAttribute("aria-label", open ? "Close menu" : "Open menu");
  }
  burger.addEventListener("click", function () { setMenu(!document.body.classList.contains("nav-open")); });
  menu.addEventListener("click", function (e) {
    if (e.target.closest("a")) setMenu(false);
  });

  /* ---------- Courses dropdown (click / keyboard / touch) ---------- */
  var dropdown = $(".nav__dropdown");
  var ddToggle = $(".nav__dropdown-toggle");
  ddToggle.addEventListener("click", function () {
    var open = !dropdown.classList.contains("is-open");
    dropdown.classList.toggle("is-open", open);
    ddToggle.setAttribute("aria-expanded", String(open));
  });
  document.addEventListener("click", function (e) {
    if (!dropdown.contains(e.target)) {
      dropdown.classList.remove("is-open");
      ddToggle.setAttribute("aria-expanded", "false");
    }
  });

  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return;
    dropdown.classList.remove("is-open");
    ddToggle.setAttribute("aria-expanded", "false");
    if (document.body.classList.contains("nav-open")) setMenu(false);
  });

  /* ---------- Hero slider ---------- */
  (function heroSlider() {
    var hero = $("[data-hero-slider]");
    if (!hero) return;
    var slides = $$(".hero__slide", hero);
    var dots = $$(".hero__dots button", hero);
    var DURATION = 6000;
    var index = 0, timer = null, paused = false;
    hero.style.setProperty("--slide-ms", DURATION + "ms");

    function applyTheme() {
      var light = slides[index].dataset.theme === "light";
      hero.classList.toggle("is-light", light);
      document.body.classList.toggle("hero-light", light);
    }
    function go(i) {
      slides[index].classList.remove("is-active");
      dots[index].setAttribute("aria-selected", "false");
      index = (i + slides.length) % slides.length;
      slides[index].classList.add("is-active");
      // restart the progress bar animation on the active dot
      var bar = dots[index].firstElementChild;
      bar.style.animation = "none"; void bar.offsetWidth; bar.style.animation = "";
      dots[index].setAttribute("aria-selected", "true");
      applyTheme();
      schedule();
    }
    function schedule() {
      clearTimeout(timer);
      if (!paused && !reduceMotion) timer = setTimeout(function () { go(index + 1); }, DURATION);
    }
    dots.forEach(function (d, i) { d.addEventListener("click", function () { go(i); }); });

    // Swipe on touch screens
    var startX = null;
    hero.addEventListener("touchstart", function (e) { startX = e.touches[0].clientX; }, { passive: true });
    hero.addEventListener("touchend", function (e) {
      if (startX === null) return;
      var dx = e.changedTouches[0].clientX - startX;
      if (Math.abs(dx) > 50) go(index + (dx < 0 ? 1 : -1));
      startX = null;
    });

    // Pause when the tab is hidden or the hero is off-screen
    document.addEventListener("visibilitychange", function () {
      paused = document.hidden; hero.classList.toggle("is-paused", paused); schedule();
    });
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (entries) {
        paused = !entries[0].isIntersecting;
        hero.classList.toggle("is-paused", paused);
        schedule();
      }).observe(hero);
    }

    // Preload the other slides after first paint
    window.addEventListener("load", function () {
      slides.forEach(function (s) {
        var m = /url\(['"]?([^'")]+)/.exec(s.style.backgroundImage);
        if (m) { var img = new Image(); img.src = m[1]; }
      });
    });

    applyTheme();
    schedule();
  })();

  /* ---------- Accordions (Why SSEC, Careers, FAQ) ---------- */
  $$("[data-accordion]").forEach(function (group) {
    var items = Array.prototype.slice.call(group.children);
    var isCareers = group.dataset.accordion === "careers";
    var media = isCareers ? $(".careers__media", group.parentElement) : null;

    items.forEach(function (item) {
      var btn = item.querySelector("button");
      btn.addEventListener("click", function () {
        var wasOpen = item.classList.contains("is-open");
        // Careers + Why SSEC always keep one item open; FAQ items can all close
        if (wasOpen && group.dataset.accordion !== "faq") return;
        items.forEach(function (other) {
          other.classList.remove("is-open");
          other.querySelector("button").setAttribute("aria-expanded", "false");
        });
        if (!wasOpen) {
          item.classList.add("is-open");
          btn.setAttribute("aria-expanded", "true");
          if (media && item.dataset.image) swapImage(media, item.dataset.image, item.querySelector(".career__title").textContent);
        }
      });
    });
  });

  function swapImage(figure, src, label) {
    var current = figure.querySelector("img:not(.is-leaving)");
    if (current && current.getAttribute("src") === src) return;
    var next = new Image();
    next.src = src;
    next.alt = label;
    next.className = "is-leaving";
    figure.appendChild(next);
    var show = function () {
      requestAnimationFrame(function () {
        next.classList.remove("is-leaving");
        if (current) {
          current.classList.add("is-leaving");
          setTimeout(function () { current.remove(); }, 600);
        }
      });
    };
    if (next.complete) show(); else next.onload = show;
  }

  /* ---------- Marquees: duplicate content for a seamless loop ---------- */
  $$("[data-marquee] .marquee__track").forEach(function (track) {
    Array.prototype.slice.call(track.children).forEach(function (node) {
      var clone = node.cloneNode(true);
      clone.setAttribute("aria-hidden", "true");
      if (clone.tagName === "IMG") clone.alt = "";
      track.appendChild(clone);
    });
  });

  /* ---------- Course rows: drag to scroll with the mouse ---------- */
  $$("[data-drag-scroll]").forEach(function (el) {
    var down = false, moved = false, startX = 0, startLeft = 0;
    el.addEventListener("pointerdown", function (e) {
      if (e.pointerType !== "mouse" || e.button !== 0) return;
      down = true; moved = false; startX = e.clientX; startLeft = el.scrollLeft;
    });
    window.addEventListener("pointermove", function (e) {
      if (!down) return;
      var dx = e.clientX - startX;
      if (!moved && Math.abs(dx) > 5) { moved = true; el.classList.add("is-dragging"); }
      if (moved) el.scrollLeft = startLeft - dx;
    });
    window.addEventListener("pointerup", function () {
      if (!down) return;
      down = false;
      if (moved) {
        el.classList.remove("is-dragging");
        // swallow the click that ends a drag
        el.addEventListener("click", function stop(ev) { ev.preventDefault(); ev.stopPropagation(); }, { capture: true, once: true });
        setTimeout(function () { moved = false; }, 0);
      }
    });
  });

  /* ---------- Stats count-up ---------- */
  function countUp(el) {
    var target = parseInt(el.dataset.count, 10);
    if (reduceMotion || !target) return;
    var start = null, dur = 1400;
    function step(t) {
      if (!start) start = t;
      var p = Math.min((t - start) / dur, 1);
      el.textContent = Math.round(target * (1 - Math.pow(1 - p, 3)));
      if (p < 1) requestAnimationFrame(step);
    }
    el.textContent = "0";
    requestAnimationFrame(step);
  }

  /* ---------- Reveal on scroll ---------- */
  if ("IntersectionObserver" in window && !reduceMotion) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-visible");
        $$("[data-count]", entry.target).forEach(countUp);
        io.unobserve(entry.target);
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });
    $$(".reveal").forEach(function (el) { io.observe(el); });
  } else {
    $$(".reveal").forEach(function (el) { el.classList.add("is-visible"); });
  }

  /* ---------- Apply for Admission popup ---------- */
  (function applyPopup() {
    var dialog = $("#apply");
    if (!dialog || typeof dialog.showModal !== "function") return;
    var form = $("#apply-form", dialog);
    var done = $(".apply__done", dialog);
    var status = $(".apply__status", dialog);
    var submit = $(".apply__submit", dialog);
    var courseSelect = $("#f-course", form);
    var dob = $("#f-dob", form);
    var age = $("#f-age", form);
    var MAX_FILE_MB = 5;

    function open(course) {
      form.hidden = false;
      done.hidden = true;
      status.hidden = true;
      if (course) {
        var opt = $$("option", courseSelect).filter(function (o) { return o.value === course || o.textContent === course; })[0];
        if (opt) courseSelect.value = opt.value || opt.textContent;
        courseSelect.classList.toggle("is-empty", !courseSelect.value);
      }
      dialog.showModal();
      dialog.scrollTop = 0;
      document.documentElement.style.overflow = "hidden";
      setTimeout(function () { (course ? $("#f-dob", form) : courseSelect).focus({ preventScroll: true }); }, 50);
    }
    function close() {
      if (!dialog.open) return;
      if (reduceMotion) { dialog.close(); return; }
      dialog.classList.add("is-closing");
      setTimeout(function () { dialog.classList.remove("is-closing"); dialog.close(); }, 240);
    }
    dialog.addEventListener("close", function () { document.documentElement.style.overflow = ""; });
    dialog.addEventListener("cancel", function (e) { e.preventDefault(); close(); });

    document.addEventListener("click", function (e) {
      var trigger = e.target.closest("[data-apply]");
      if (trigger) { e.preventDefault(); open(trigger.dataset.course); return; }
      if (e.target.closest("[data-close]")) { close(); return; }
      // click on the backdrop closes the dialog
      if (e.target === dialog) {
        var r = dialog.getBoundingClientRect();
        var inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
        if (!inside) close();
      }
    });
    if (location.hash === "#apply") open();

    // Date placeholder colour + auto-calculate age
    function syncDob() {
      dob.classList.toggle("is-empty", !dob.value);
      if (!dob.value) return;
      var b = new Date(dob.value), n = new Date();
      var a = n.getFullYear() - b.getFullYear();
      var m = n.getMonth() - b.getMonth();
      if (m < 0 || (m === 0 && n.getDate() < b.getDate())) a--;
      if (a > 0 && a < 120) age.value = a;
    }
    // Grey placeholder text for empty selects
    $$("select", form).forEach(function (sel) {
      var sync = function () { sel.classList.toggle("is-empty", !sel.value); };
      sel.addEventListener("change", sync); sync();
      form.addEventListener("reset", function () { setTimeout(sync, 0); });
    });

    // Show the chosen file name next to the "Choose file" button
    $$('input[type="file"]', form).forEach(function (inp) {
      var label = document.createElement("span");
      label.className = "file-name";
      label.setAttribute("aria-hidden", "true");
      inp.insertAdjacentElement("afterend", label);
      var sync = function () { label.textContent = inp.files.length ? inp.files[0].name : ""; };
      inp.addEventListener("change", sync);
      form.addEventListener("reset", function () { setTimeout(sync, 0); });
    });

    dob.max = new Date().toISOString().split("T")[0];
    dob.addEventListener("change", syncDob);
    syncDob();

    // Validation
    function setError(field, msg) {
      var wrap = field.closest(".field");
      var err = wrap.querySelector(".field__error");
      wrap.classList.toggle("has-error", !!msg);
      field.setAttribute("aria-invalid", msg ? "true" : "false");
      if (msg) {
        if (!err) { err = document.createElement("span"); err.className = "field__error"; wrap.appendChild(err); }
        err.id = field.id + "-err";
        field.setAttribute("aria-describedby", err.id);
        err.textContent = msg;
      } else if (err) {
        err.remove();
        field.removeAttribute("aria-describedby");
      }
    }
    function validate(field) {
      var msg = "";
      if (field.type === "file" && field.files.length) {
        if (field.files[0].size > MAX_FILE_MB * 1024 * 1024) msg = "File must be under " + MAX_FILE_MB + " MB";
      } else if (field.validity.valueMissing) {
        msg = "This field is required";
      } else if (field.validity.patternMismatch) {
        msg = "Enter a valid phone number";
      } else if (!field.validity.valid) {
        msg = "Please check this value";
      }
      setError(field, msg);
      return !msg;
    }
    $$("input, select", form).forEach(function (f) {
      f.addEventListener("change", function () { validate(f); });
      f.addEventListener("blur", function () { if (f.closest(".has-error")) validate(f); });
    });

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var fields = $$("input, select", form);
      var firstBad = null;
      fields.forEach(function (f) { if (!validate(f) && !firstBad) firstBad = f; });
      if (firstBad) { firstBad.focus(); return; }

      var endpoint = form.dataset.endpoint;
      if (!endpoint) {
        // No backend connected yet: do not pretend the application was sent.
        console.warn("[SSEC] Apply form has no data-endpoint set; nothing was submitted.");
        status.innerHTML = 'Online applications are not connected yet. Please call <a href="tel:+917082422231">(+91) 7082422231</a> or email <a href="mailto:admissions@ssec.in">admissions@ssec.in</a> to apply.';
        status.hidden = false;
        return;
      }

      submit.disabled = true;
      submit.textContent = "Submitting…";
      status.hidden = true;
      fetch(endpoint, { method: "POST", body: new FormData(form), headers: { Accept: "application/json" } })
        .then(function (res) {
          if (!res.ok) throw new Error("HTTP " + res.status);
          form.reset();
          syncDob();
          form.hidden = true;
          done.hidden = false;
          dialog.scrollTop = 0;
        })
        .catch(function () {
          status.textContent = "Sorry, something went wrong while sending your application. Please try again, or call (+91) 7082422231.";
          status.hidden = false;
        })
        .finally(function () {
          submit.disabled = false;
          submit.textContent = "Submit";
        });
    });
  })();

  /* ---------- Video reels ---------- */
  (function videoReels() {
    var scroller = $("[data-reels]");
    if (!scroller) return;
    var reels = $$(".reel", scroller);
    var prevBtn = $("[data-reels-prev]");
    var nextBtn = $("[data-reels-next]");

    // Arrow buttons scroll by roughly one screen of cards
    function step() {
      var gap = 20, w = reels[0].getBoundingClientRect().width + gap;
      return Math.max(w, Math.floor(scroller.clientWidth * 0.8 / w) * w);
    }
    function syncArrows() {
      var max = scroller.scrollWidth - scroller.clientWidth - 2;
      prevBtn.disabled = scroller.scrollLeft <= 2;
      nextBtn.disabled = scroller.scrollLeft >= max;
    }
    prevBtn.addEventListener("click", function () { scroller.scrollBy({ left: -step(), behavior: reduceMotion ? "auto" : "smooth" }); });
    nextBtn.addEventListener("click", function () { scroller.scrollBy({ left: step(), behavior: reduceMotion ? "auto" : "smooth" }); });
    scroller.addEventListener("scroll", syncArrows, { passive: true });
    window.addEventListener("resize", syncArrows);
    syncArrows();

    // Inline muted video for each card (MP4 reels only)
    var inlineVideos = [];
    var modalOpen = false;
    function inlineVideo(reel) {
      if (reel._vid || reel.dataset.missing || !reel.dataset.video) return reel._vid || null;
      var vid = document.createElement("video");
      vid.className = "reel__preview";
      vid.muted = true; vid.loop = true; vid.playsInline = true;
      vid.setAttribute("muted", ""); vid.setAttribute("playsinline", "");
      vid.preload = "metadata";
      vid.setAttribute("aria-hidden", "true");
      vid.addEventListener("playing", function () { reel.classList.add("is-previewing"); });
      vid.addEventListener("error", function () {
        reel.dataset.missing = "1"; reel.classList.remove("is-previewing"); vid.remove(); reel._vid = null;
      });
      vid.src = reel.dataset.video;
      reel.insertBefore(vid, reel.firstChild);
      reel._vid = vid;
      inlineVideos.push(vid);
      return vid;
    }
    function playInline(reel) {
      if (modalOpen) return;
      var vid = inlineVideo(reel);
      if (vid) { var p = vid.play(); if (p && p.catch) p.catch(function () {}); }
    }
    function pauseInline(reel) { if (reel._vid) reel._vid.pause(); }
    // Every reel plays (muted, looping) whenever the reel row is on screen
    var inView = false;
    function playAll() { if (inView && !document.hidden) reels.forEach(playInline); }
    function pauseAll() { reels.forEach(pauseInline); }
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (entries) {
        inView = entries[0].isIntersecting;
        inView ? playAll() : pauseAll();
      }, { rootMargin: "150px 0px" }).observe(scroller);
    } else {
      inView = true; playAll();
    }
    document.addEventListener("visibilitychange", function () { document.hidden ? pauseAll() : playAll(); });

    // Full-screen player
    var modal = $("#reel-modal");
    if (!modal || typeof modal.showModal !== "function") return;
    var video = $(".reel-modal__video", modal);
    var frame = $(".reel-modal__frame", modal);
    var empty = $(".reel-modal__empty", modal);
    var title = $(".reel-modal__title", modal);
    var autoToggle = $("#reel-autoplay", modal);
    var current = 0;

    // Autoplay switch: on = start videos automatically and move to the next one at the end
    try { if (localStorage.getItem("ssec-reel-autoplay") === "off") autoToggle.checked = false; } catch (e) {}
    function autoOn() { return autoToggle.checked; }
    autoToggle.addEventListener("change", function () {
      try { localStorage.setItem("ssec-reel-autoplay", autoOn() ? "on" : "off"); } catch (e) {}
      if (autoOn() && !video.hidden && video.paused && video.getAttribute("src")) playModal();
    });
    function playModal() {
      video.muted = false;
      var p = video.play();
      // If the browser blocks sound, fall back to muted playback rather than not playing
      if (p && p.catch) p.catch(function () { video.muted = true; video.play().catch(function () {}); });
    }

    function showEmpty(reel) {
      video.hidden = true;
      empty.hidden = false;
      empty.style.backgroundImage = "url('" + reel.querySelector(".reel__poster").getAttribute("src") + "')";
    }
    function stop(full) {
      video.pause();
      if (full) { video.removeAttribute("src"); video.load(); }
      frame.innerHTML = "";
    }
    function show(i) {
      current = (i + reels.length) % reels.length;
      var reel = reels[current];
      stop();
      title.textContent = reel.dataset.title || "";
      empty.hidden = true;
      frame.hidden = true;
      video.hidden = false;
      if (reel.dataset.youtube) {
        stop(true);
        video.hidden = true;
        frame.hidden = false;
        frame.innerHTML = '<iframe src="https://www.youtube-nocookie.com/embed/' + encodeURIComponent(reel.dataset.youtube) +
          '?autoplay=' + (autoOn() ? 1 : 0) + '&playsinline=1&rel=0" title="' + (reel.dataset.title || "Video").replace(/"/g, "&quot;") +
          '" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>';
      } else if (reel.dataset.video && !reel.dataset.missing) {
        video.poster = reel.querySelector(".reel__poster").getAttribute("src");
        video.src = reel.dataset.video;
        if (autoOn()) playModal();
      } else {
        showEmpty(reel);
      }
    }
    video.addEventListener("error", function () {
      // Only a real "not found / unsupported" error for the clip that is showing now counts as missing
      var reel = reels[current];
      if (!video.error || video.error.code !== 4) return;
      if (!reel.dataset.video || video.currentSrc.indexOf(reel.dataset.video.replace(/^\.?\//, "")) === -1) return;
      reel.dataset.missing = "1";
      showEmpty(reel);
    });
    // Auto-advance to the next reel when one finishes (only with Autoplay on)
    video.addEventListener("ended", function () { if (autoOn()) show(current + 1); });

    reels.forEach(function (reel, i) {
      reel.addEventListener("click", function () {
        modalOpen = true;
        inlineVideos.forEach(function (v) { v.pause(); });
        modal.showModal();
        document.documentElement.style.overflow = "hidden";
        show(i);
      });
    });
    $("[data-reel-prev]", modal).addEventListener("click", function () { show(current - 1); });
    $("[data-reel-next]", modal).addEventListener("click", function () { show(current + 1); });
    $("[data-reel-close]", modal).addEventListener("click", function () { modal.close(); });
    modal.addEventListener("click", function (e) { if (e.target === modal) modal.close(); });
    modal.addEventListener("keydown", function (e) {
      if (e.key === "ArrowRight") { e.preventDefault(); show(current + 1); }
      if (e.key === "ArrowLeft") { e.preventDefault(); show(current - 1); }
    });
    modal.addEventListener("close", function () {
      stop(true);
      modalOpen = false;
      playAll();
      document.documentElement.style.overflow = "";
      reels[current].focus({ preventScroll: true });
    });
  })();

  /* ---------- Footer year ---------- */
  var y = $("[data-year]");
  if (y) y.textContent = new Date().getFullYear();
})();
