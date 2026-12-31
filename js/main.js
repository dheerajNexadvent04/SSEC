/* SSEC site interactions (all pages) */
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
        if (wasOpen && group.dataset.accordion !== "faq" && group.dataset.accordion !== "curriculum") return;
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

  /* ---------- Stats count-up ----------
     Each number counts from 0 to its data-count value when it scrolls into
     view, and again whenever the visitor scrolls away and comes back.
     A changing number doesn't move anything on screen, so it also runs when
     reduced motion is requested (only faster). */
  var counters = $$("[data-count]");
  function countUp(el) {
    var target = parseInt(el.dataset.count, 10) || 0;
    var dur = reduceMotion ? 600 : 1800, delay = reduceMotion ? 0 : 250;
    cancelAnimationFrame(el._raf);
    el.textContent = "0";
    var start = null;
    function step(t) {
      if (start === null) start = t + delay;
      var p = Math.max(0, Math.min((t - start) / dur, 1));
      el.textContent = Math.round(target * (1 - Math.pow(1 - p, 3))); /* ease-out */
      if (p < 1) el._raf = requestAnimationFrame(step);
    }
    el._raf = requestAnimationFrame(step);
  }
  if (counters.length && "IntersectionObserver" in window) {
    var countIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        var el = entry.target;
        if (entry.intersectionRatio >= 0.99) {          /* number fully on screen */
          if (!el._counted) { el._counted = true; countUp(el); }
        } else if (!entry.isIntersecting) {             /* fully off screen: reset */
          el._counted = false;
          cancelAnimationFrame(el._raf);
          el.textContent = "0";
        }
      });
    }, { threshold: [0, 1] });
    counters.forEach(function (el) { el.textContent = "0"; countIO.observe(el); });
  }

  /* ---------- Reveal on scroll ---------- */
  if ("IntersectionObserver" in window && !reduceMotion) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-visible");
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

  /* ---------- About: values slider ---------- */
  (function valuesSlider() {
    var root = $("[data-values]");
    if (!root) return;
    var slides = $$(".values__slide", root);
    var bar = $(".values__progress", root);
    var index = 0, timer = null;
    function go(i) {
      index = (i + slides.length) % slides.length;
      slides.forEach(function (s, n) {
        s.classList.toggle("is-active", n === index);
        s.setAttribute("aria-hidden", String(n !== index));
      });
      bar.style.width = (100 / slides.length) + "%";
      bar.style.left = (100 / slides.length * index) + "%";
      restart();
    }
    function restart() {
      clearTimeout(timer);
      if (!reduceMotion) timer = setTimeout(function () { go(index + 1); }, 7000);
    }
    $("[data-values-prev]", root).addEventListener("click", function () { go(index - 1); });
    $("[data-values-next]", root).addEventListener("click", function () { go(index + 1); });
    root.addEventListener("mouseenter", function () { clearTimeout(timer); });
    root.addEventListener("mouseleave", restart);
    root.addEventListener("focusin", function () { clearTimeout(timer); });
    go(0);
  })();

  /* ---------- Contact: enquiry form ---------- */
  (function enquiryForm() {
    var form = $("#enquiry-form");
    if (!form) return;
    var status = $(".enquiry-form__status", form);
    var submit = $(".enquiry-form__submit", form);
    var course = $("#e-course", form);
    var syncCourse = function () { course.classList.toggle("is-empty", !course.value); };
    // contact.html?course=Medical%20Laboratory%20Technology preselects the course
    var wanted = new URLSearchParams(location.search).get("course");
    if (wanted) {
      var opt = $$("option", course).filter(function (o) { return o.value === wanted; })[0];
      if (opt) course.value = opt.value;
    }
    course.addEventListener("change", syncCourse);
    syncCourse();

    function validate(field) {
      var wrap = field.closest(".e-field");
      var err = $(".field__error", wrap);
      var msg = "";
      if (field.validity.valueMissing) msg = "This field is required.";
      else if (field.validity.typeMismatch) msg = "Please enter a valid email address.";
      else if (field.validity.patternMismatch) msg = "Please enter a valid phone number.";
      wrap.classList.toggle("is-invalid", !!msg);
      if (msg && !err) { err = document.createElement("span"); err.className = "field__error"; wrap.appendChild(err); }
      if (err) err.textContent = msg;
      return !msg;
    }
    var fields = $$("input, select, textarea", form);
    fields.forEach(function (f) {
      f.addEventListener("blur", function () { if (f.value) validate(f); });
      f.addEventListener("input", function () { if (f.closest(".is-invalid")) validate(f); });
    });

    function show(msg, ok) {
      status.hidden = false;
      status.textContent = msg;
      status.classList.toggle("is-success", !!ok);
    }

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var firstBad = null;
      fields.forEach(function (f) { if (!validate(f) && !firstBad) firstBad = f; });
      if (firstBad) { firstBad.focus(); return; }
      var data = new FormData(form);
      var endpoint = form.dataset.endpoint;
      if (!endpoint) {
        // No backend configured yet: hand the enquiry to the visitor's email app
        var body = "Name: " + data.get("name") + "\nPhone: " + data.get("phone") + "\nEmail: " + data.get("email") +
          "\nCourse: " + (data.get("course") || "Not sure yet") + "\n\n" + data.get("message");
        location.href = "mailto:admissions@ssec.in?subject=" + encodeURIComponent("Course enquiry from " + data.get("name")) +
          "&body=" + encodeURIComponent(body);
        show("Your email app should open with your message ready to send. You can also call us on (+91) 7082422231.", true);
        return;
      }
      submit.disabled = true;
      fetch(endpoint, { method: "POST", body: data, headers: { Accept: "application/json" } })
        .then(function (res) {
          if (!res.ok) throw new Error("HTTP " + res.status);
          form.reset();
          setTimeout(syncCourse, 0);
          show("Thank you! Our admissions team will get back to you soon.", true);
        })
        .catch(function () {
          show("Sorry, your message could not be sent. Please call (+91) 7082422231 or email admissions@ssec.in.");
        })
        .then(function () { submit.disabled = false; });
    });
  })();

  /* ---------- Gallery: exposure carousel ----------
     A looping row of photos shot like a long exposure (WebGL2). At rest they sit
     still and sharp; drag, throw or swipe and each photo streaks inside its frame,
     more the faster it goes. Clicking a photo or the arrow keys bring one to the
     middle and its title rises in underneath; clicking the middle photo opens it
     in the lightbox. Without WebGL, or with reduced motion, the photo list stays
     as a plain scrolling row. */
  (function exposureCarousel() {
    var host = $("[data-exposure]");
    if (!host) return;
    var links = $$(".exposure__source [data-lightbox]", host);
    var canvas = $(".exposure__canvas", host);
    if (!links.length || !canvas || reduceMotion) return;
    var gl = canvas.getContext("webgl2", { antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: "high-performance" });
    if (!gl) return;

    var items = links.map(function (a) {
      var img = $("img", a);
      return { src: a.getAttribute("href"), alt: img.alt, title: a.dataset.title || img.alt, caption: a.dataset.caption || "" };
    });
    var STREAK = 0.7, GAP = 0.08, RADIUS = 4;
    /* the entry, in seconds: on-screen photos cut in one at a time in a half-size
       frame (the middle one last), the frame grows, then they spread to their places */
    var INTRO = { stagger: 0.22, dwell: 0.5, hold: 0.15, grow: 0.9, rest: 0.1, spread: 1.2 };
    var mod = function (n, m) { return ((n % m) + m) % m; };
    var clamp01 = function (v) { return Math.max(0, Math.min(1, v)); };
    var easeInOutCubic = function (t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
    var easeInOutQuart = function (t) { return t < 0.5 ? 8 * Math.pow(t, 4) : 1 - Math.pow(-2 * t + 2, 4) / 2; };
    var easeInOutQuartSlope = function (t) { return t < 0.5 ? 32 * Math.pow(t, 3) : 4 * Math.pow(-2 * t + 2, 3); };

    var VERTEX = "#version 300 es\n" +
      "in vec2 aPos; uniform vec2 uView; uniform vec2 uCard; uniform vec2 uCenter; out vec2 vUv; out vec2 vLocal;\n" +
      "void main() { vec2 local = (aPos - 0.5) * uCard; vec2 p = uCenter + local;\n" +
      "  gl_Position = vec4(p.x / (uView.x * 0.5), -p.y / (uView.y * 0.5), 0.0, 1.0); vUv = aPos; vLocal = local; }";
    /* A photo framed like object-fit: cover, with rounded corners. While it moves,
       each pixel gathers what passed over it (14 taps, older light fainter), so
       features trail behind their direction of travel; highlights burn in a little. */
    var FRAGMENT = "#version 300 es\nprecision highp float;\n" +
      "in vec2 vUv; in vec2 vLocal; uniform sampler2D uImage; uniform vec2 uImageSize; uniform vec2 uCard;\n" +
      "uniform float uStreak; uniform float uDir; uniform float uShow; uniform float uRadius; uniform float uPx; out vec4 outColor;\n" +
      "vec2 cover(vec2 uv, vec2 box, vec2 img) { float rb = box.x / box.y; float ri = img.x / img.y;\n" +
      "  vec2 s = rb > ri ? vec2(1.0, ri / rb) : vec2(rb / ri, 1.0); return (uv - 0.5) * s + 0.5; }\n" +
      "void main() {\n" +
      "  vec2 uv = cover(vUv, uCard, uImageSize);\n" +
      "  vec2 dx = dFdx(uv); vec2 dy = dFdy(uv);\n" +
      "  float autoLod = max(0.0, log2(max(length(dx * uImageSize), length(dy * uImageSize))));\n" +
      "  vec3 c;\n" +
      "  if (uStreak > 0.0005) {\n" +
      "    float jitter = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;\n" +
      "    float lod = max(autoLod, log2(uStreak * uImageSize.x / 14.0) - 0.5);\n" +
      "    vec3 sum = vec3(0.0); vec3 peak = vec3(0.0); float total = 0.0;\n" +
      "    for (int k = 0; k < 14; k++) {\n" +
      "      float f = max(0.0, (float(k) + jitter + 0.5) / 14.0);\n" +
      "      vec3 s = textureLod(uImage, uv + vec2(uDir * f * uStreak, 0.0), lod).rgb;\n" +
      "      float w = exp(-2.5 * f); sum += s * w; total += w; peak = max(peak, s * (1.0 - 0.6 * f));\n" +
      "    }\n" +
      "    c = mix(sum / total, peak, 0.25) * (1.0 + uStreak * 0.7);\n" +
      "  } else { c = textureGrad(uImage, uv, dx, dy).rgb; }\n" +
      "  vec2 q = abs(vLocal) - (uCard * 0.5 - uRadius);\n" +
      "  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - uRadius;\n" +
      "  float a = clamp(0.5 - d * uPx, 0.0, 1.0) * uShow;\n" +
      "  outColor = vec4(c * a, a);\n" +
      "}";

    /* ---- GL resources (rebuilt if the browser drops and restores the context) ---- */
    var program, vao, buffer, uniforms;
    function u(name) {
      if (!(name in uniforms)) uniforms[name] = gl.getUniformLocation(program, name);
      return uniforms[name];
    }
    function setupGL() {
      function shader(type, src) { var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; }
      program = gl.createProgram();
      gl.attachShader(program, shader(gl.VERTEX_SHADER, VERTEX));
      gl.attachShader(program, shader(gl.FRAGMENT_SHADER, FRAGMENT));
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return false;
      uniforms = {};
      vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      buffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1, 1]), gl.STATIC_DRAW);
      var aPos = gl.getAttribLocation(program, "aPos");
      gl.enableVertexAttribArray(aPos);
      gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
      gl.bindVertexArray(null);
      return true;
    }
    if (!setupGL()) return; /* shaders unsupported: keep the plain row */

    var n = items.length;
    /* the row loops, so short lists repeat to fill the screen on both sides */
    var slots = n * Math.ceil(11 / n);

    /* each photo is decoded, uploaded with mipmaps, then drawn once into a single
       pixel so its first real draw mid-throw doesn't stall a frame */
    function upload(photo) {
      photo.tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, photo.tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, photo.img);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.useProgram(program);
      gl.bindVertexArray(vao);
      gl.viewport(0, 0, 1, 1);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindVertexArray(null);
      photo.ready = true;
    }
    var photos = items.map(function (it) {
      var photo = { tex: null, w: 1, h: 1, ready: false, loaded: false, img: new Image() };
      photo.img.decoding = "async";
      photo.img.onload = function () {
        var done = function () {
          if (gl.isContextLost()) return;
          photo.w = photo.img.naturalWidth; photo.h = photo.img.naturalHeight; photo.loaded = true;
          upload(photo);
          wake();
        };
        photo.img.decode ? photo.img.decode().then(done, done) : done();
      };
      photo.img.src = it.src;
      return photo;
    });

    canvas.addEventListener("webglcontextlost", function (e) { e.preventDefault(); photos.forEach(function (p) { p.ready = false; }); });
    canvas.addEventListener("webglcontextrestored", function () {
      if (!setupGL()) return;
      photos.forEach(function (p) { if (p.loaded) upload(p); });
      wake();
    });

    /* ---- The visible text, keyboard and screen-reader controls ---- */
    var titleEl = $(".exposure__title", host), captionEl = $(".exposure__caption", host);
    var srEl = $("[data-ex-sr]", host), textBox = $(".exposure__text", host);
    function showText(i) {
      var it = items[i];
      /* fresh spans restart the rise animation */
      titleEl.innerHTML = "<span></span>"; titleEl.firstChild.textContent = it.title;
      captionEl.innerHTML = it.caption ? "<span></span>" : "";
      if (it.caption) captionEl.firstChild.textContent = it.caption;
      srEl.textContent = it.alt + ", " + (i + 1) + " of " + n;
    }
    var nav = $(".exposure__nav", host);
    items.forEach(function (it, i) {
      var li = document.createElement("li"), b = document.createElement("button");
      b.type = "button";
      b.textContent = "Show " + it.title;
      b.addEventListener("click", function () { go(i); });
      li.appendChild(b); nav.appendChild(li);
    });
    host.tabIndex = 0;
    host.setAttribute("aria-roledescription", "carousel");
    host.classList.add("is-ready");
    var hint = $(".exposure__hint", host);
    if (hint && window.matchMedia("(pointer: coarse)").matches) hint.textContent = "Swipe to explore · Tap the centre photo to open it";

    /* ---- Motion state ---- */
    var row = { pos: 0, target: 0, vel: 0 };   /* position in photos (fractional while moving) */
    var drag = null, seeking = false;          /* seeking: heading for a target (click, keys, wheel) */
    var view = { w: 1, h: 1, dpr: 1 };
    var shown = -1, speed = 0, quiet = 0, dir = -1, lastPos = 0;
    var entry = null, entryWanted = 0, entryDone = false, entryTime = 0, allReadyAt = 0;
    function growAt() { return entry ? (entry.count - 1) * INTRO.stagger + INTRO.dwell + INTRO.hold : 0; }
    function spreadAt() { return growAt() + INTRO.grow + INTRO.rest; }
    function entryEnd() { return spreadAt() + INTRO.spread; }

    function measure() {
      /* phones give the photo 78% of the width; wider screens less, so neighbours show */
      var short = view.h < 420; /* phone held sideways: smaller photo and title (matches the CSS) */
      var cardH = Math.min(view.h * (short ? 0.56 : 0.62), view.w * (view.w < 600 ? 0.78 : 0.6) * 1.25);
      var cardW = cardH * 0.8;
      /* photo and text are centred together: the row sits above the middle by half the text's height */
      var title = titleSize();
      return { cardW: cardW, cardH: cardH, pitch: cardW * (1 + GAP), y: -(52 + 0.95 * title) / 2 };
    }
    function titleSize() { return view.h < 420 ? 24 : Math.min(68, Math.max(32, view.w * 0.042)); }
    function streakFor(pxPerSecond) { return Math.min(1, Math.abs(pxPerSecond) / 3000) * (0.05 + STREAK * 0.28); }

    /* where a photo is drawn: its place in the row or, during the entry, where the entry has it */
    function place(off, x) {
      var resting = { x: x, scale: 1, show: 1, streak: streakFor(speed), dir: dir, order: -1 };
      if (entryDone) return resting;
      if (!entry) { resting.show = 0; return resting; }
      var seq = entry.order.get(Math.round(off));
      if (seq === undefined) { resting.show = entryTime >= entryEnd() ? 1 : 0; return resting; }
      var grow = easeInOutCubic(clamp01((entryTime - growAt()) / INTRO.grow));
      var p = clamp01((entryTime - spreadAt()) / INTRO.spread);
      return {
        x: x * easeInOutQuart(p),
        scale: 0.5 + 0.5 * grow,
        show: entryTime >= seq * INTRO.stagger ? 1 : 0,
        streak: streakFor((x * easeInOutQuartSlope(p)) / INTRO.spread),
        dir: Math.sign(x) || 1,
        order: seq
      };
    }

    function resize() {
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.round(canvas.clientWidth * dpr));
      canvas.height = Math.max(1, Math.round(canvas.clientHeight * dpr));
      view = { w: canvas.clientWidth, h: canvas.clientHeight, dpr: canvas.width / Math.max(1, canvas.clientWidth) };
      var m = measure();
      var textTop = view.h / 2 + m.y + m.cardH / 2 + 20;
      textBox.style.top = textTop + "px";
      /* the hint only shows when there's comfortable room under the caption */
      if (hint) {
        var title = titleSize();
        var textBottom = textTop + 0.95 * title + 8 + 24;
        hint.style.display = view.h - textBottom < 64 ? "none" : "";
      }
      wake();
    }

    function draw() {
      var m = measure();
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(program);
      gl.bindVertexArray(vao);
      gl.uniform2f(u("uView"), view.w, view.h);
      gl.uniform1f(u("uRadius"), RADIUS);
      gl.uniform1f(u("uPx"), view.dpr);
      gl.uniform1i(u("uImage"), 0);
      gl.activeTexture(gl.TEXTURE0);
      var list = [];
      for (var k = 0; k < slots; k++) {
        var off = mod(k - row.pos + slots / 2, slots) - slots / 2;
        var x = off * m.pitch, photo = photos[k % n];
        if (Math.abs(x) > view.w / 2 + m.cardW || !photo.ready) continue;
        var at = place(off, x);
        if (at.show > 0) { at.photo = photo; list.push(at); }
      }
      list.sort(function (a, b) { return a.order - b.order; }); /* later arrivals on top */
      list.forEach(function (c) {
        gl.uniform2f(u("uCenter"), c.x, m.y);
        gl.uniform2f(u("uCard"), m.cardW * c.scale, m.cardH * c.scale);
        gl.uniform2f(u("uImageSize"), c.photo.w, c.photo.h);
        gl.uniform1f(u("uShow"), c.show);
        gl.uniform1f(u("uStreak"), c.streak);
        gl.uniform1f(u("uDir"), c.dir);
        gl.bindTexture(gl.TEXTURE_2D, c.photo.tex);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
      });
      gl.bindVertexArray(null);
    }

    function frame(dt, now) {
      if (!entryDone && !entry && entryWanted) {
        if (!allReadyAt && photos.every(function (p) { return p.ready; })) allReadyAt = now;
        if ((allReadyAt && now - allReadyAt > 150) || now - entryWanted > 2500) {
          /* the stack: every photo that will be on screen, outermost first, the middle one last */
          var m0 = measure();
          var reach = Math.min(Math.floor((slots - 1) / 2), Math.ceil((view.w / 2 + m0.cardW / 2) / m0.pitch));
          var order = new Map();
          for (var d = reach; d >= 1; d--) { order.set(d, order.size); order.set(-d, order.size); }
          order.set(0, order.size);
          entry = { start: now, order: order, count: order.size };
          row.pos = row.target = lastPos = row.vel = 0;
          seeking = false;
        }
      }
      if (entry) {
        entryTime = (now - entry.start) / 1000;
        if (entryTime > entryEnd()) {
          entry = null;
          entryDone = true;
          host.classList.add("is-entered");
          showText(shown < 0 ? 0 : shown);
        }
      }

      if (entry) {
        /* the row holds still; the entry moves the photos */
      } else if (!drag && seeking) {
        var k = 60; /* critically damped spring: quick, no overshoot */
        row.vel += (k * (row.target - row.pos) - 2 * Math.sqrt(k) * row.vel) * dt;
        row.pos += row.vel * dt;
      } else if (!drag) {
        row.pos += row.vel * dt; /* momentum, eased out by friction */
        row.vel *= Math.exp(-dt * 3.2);
      }
      if (Math.abs(row.pos - lastPos) > 1e-5) dir = row.pos > lastPos ? -1 : 1;
      speed += ((Math.abs(row.pos - lastPos) * measure().pitch) / dt - speed) * (1 - Math.exp(-dt * 10));
      lastPos = row.pos;

      var settled = !drag && (seeking ? Math.abs(row.target - row.pos) < 0.0004 && Math.abs(row.vel) < 0.002 : Math.abs(row.vel) < 0.004);
      if (settled) {
        if (seeking) row.pos = row.target;
        row.vel = 0;
        seeking = false;
      }
      quiet = settled && speed < 2 ? quiet + dt : 0;

      var index = mod(Math.round(row.pos), slots) % n;
      if (index !== shown) {
        shown = index;
        if (entryDone) showText(index);
      }
      draw();
      return quiet < 0.3 || (!!entryWanted && !entryDone); /* keep running until streaks settle */
    }

    /* runs while on screen and the tab is visible; sleeps once nothing moves */
    var raf = 0, last = 0, onScreen = true;
    function tick(now) {
      var dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
      last = now;
      raf = frame(dt, now) && onScreen && !document.hidden ? requestAnimationFrame(tick) : 0;
      if (!raf) last = 0;
    }
    function wake() { if (!raf && onScreen && !document.hidden) raf = requestAnimationFrame(tick); }

    new ResizeObserver(resize).observe(canvas);
    new IntersectionObserver(function (entries) {
      var e = entries[0];
      onScreen = e.isIntersecting;
      if (e.intersectionRatio >= 0.3 && !entryWanted) entryWanted = performance.now();
      wake();
    }, { threshold: [0, 0.3] }).observe(host);
    document.addEventListener("visibilitychange", wake);

    function step(d) {
      if (entry) return;
      row.target = Math.round(seeking ? row.target : row.pos) + d;
      seeking = true;
      wake();
    }
    function go(index) { /* the shortest way round to a copy of that photo */
      if (entry) return;
      var here = Math.round(seeking ? row.target : row.pos), best = Infinity;
      for (var k = 0; k < slots; k++) {
        if (k % n !== index) continue;
        var off = mod(k - here + slots / 2, slots) - slots / 2;
        if (Math.abs(off) < Math.abs(best)) best = off;
      }
      row.target = here + best;
      seeking = true;
      wake();
    }
    function openCurrent() { if (entryDone && shown >= 0) links[shown].click(); }

    host.addEventListener("keydown", function (e) {
      if (e.target !== host) return;
      if (e.key === "ArrowRight") { e.preventDefault(); step(1); }
      if (e.key === "ArrowLeft") { e.preventDefault(); step(-1); }
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openCurrent(); }
    });

    /* ---- Drag, throw, click ---- */
    canvas.addEventListener("pointerdown", function (e) {
      if (e.button !== 0 || entry) return;
      try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
      drag = { x: e.clientX, t: performance.now(), moved: 0, id: e.pointerId };
      row.vel = 0;
      seeking = false;
      wake();
    });
    canvas.addEventListener("pointermove", function (e) {
      if (!drag || e.pointerId !== drag.id) return;
      var now = performance.now();
      var dt = Math.max(1, now - drag.t) / 1000;
      var dx = e.clientX - drag.x;
      var d = -dx / measure().pitch;
      row.pos += d;
      row.vel = row.vel * 0.5 + (d / dt) * 0.5;
      drag.moved += Math.abs(dx);
      drag.x = e.clientX; drag.t = now;
      wake();
    });
    function onUp(e) {
      if (!drag || e.pointerId !== drag.id) return;
      var click = drag.moved < 6 && e.type === "pointerup";
      if (performance.now() - drag.t > 90) row.vel = 0; /* a pause before letting go means no throw */
      drag = null;
      if (click) {
        /* the photo under the pointer comes to the middle; the middle one opens */
        var m = measure(), b = canvas.getBoundingClientRect();
        var x = e.clientX - b.left - view.w / 2;
        var y = e.clientY - b.top - view.h / 2 - m.y;
        var frac = row.pos - Math.round(row.pos);
        var off = Math.round(x / m.pitch + frac);
        if (Math.abs(x - (off - frac) * m.pitch) <= m.cardW / 2 && Math.abs(y) <= m.cardH / 2) {
          if (off === 0 && Math.abs(frac) < 0.02) { host.focus({ preventScroll: true }); openCurrent(); }
          else { row.target = Math.round(row.pos) + off; seeking = true; }
        }
      } else {
        row.vel = Math.max(-20, Math.min(20, row.vel)); /* cap a flick */
      }
      wake();
    }
    canvas.addEventListener("pointerup", onUp);
    canvas.addEventListener("pointercancel", onUp);
    /* sideways scrolling (trackpad swipe, or Shift + wheel) moves the row;
       up/down scrolling is left to the page so the carousel never traps it */
    canvas.addEventListener("wheel", function (e) {
      var delta = e.shiftKey && !e.deltaX ? e.deltaY : Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : 0;
      if (!delta) return;
      e.preventDefault();
      if (entry) return;
      if (!seeking) row.target = row.pos;
      row.target += (delta * (e.deltaMode === 1 ? 16 : 1)) / measure().pitch;
      seeking = true;
      wake();
    }, { passive: false });

    /* hover cursor: zoom-in over the middle photo, grab elsewhere */
    canvas.addEventListener("pointermove", function (e) {
      if (drag || !entryDone) return;
      var m = measure(), b = canvas.getBoundingClientRect();
      var x = e.clientX - b.left - view.w / 2, y = e.clientY - b.top - view.h / 2 - m.y;
      var centre = Math.abs(x) <= m.cardW / 2 && Math.abs(y) <= m.cardH / 2 && !seeking && Math.abs(row.vel) < 0.01;
      canvas.style.cursor = centre ? "zoom-in" : "";
    });

    resize();
  })();

  /* ---------- Gallery: lightbox ---------- */
  (function lightbox() {
    var box = $("#lightbox");
    if (!box || typeof box.showModal !== "function") return;
    var photos = $$("[data-lightbox]");
    var img = $(".lightbox__img", box);
    var count = $(".lightbox__count", box);
    var index = 0, opener = null;
    function show(i) {
      index = (i + photos.length) % photos.length;
      var src = photos[index].getAttribute("href");
      img.src = src;
      img.alt = $("img", photos[index]).alt;
      count.textContent = (index + 1) + " / " + photos.length;
    }
    photos.forEach(function (a, i) {
      a.addEventListener("click", function (e) {
        e.preventDefault();
        /* the gallery carousel opens photos through these hidden links:
           return focus to the carousel rather than the hidden link */
        opener = document.activeElement !== document.body ? document.activeElement : a;
        show(i);
        box.showModal();
        document.documentElement.style.overflow = "hidden";
      });
    });
    box.addEventListener("close", function () {
      document.documentElement.style.overflow = "";
      var back = opener && opener.isConnected && opener.getClientRects().length ? opener : photos[index];
      back.focus({ preventScroll: true });
    });
    $("[data-lb-prev]", box).addEventListener("click", function () { show(index - 1); });
    $("[data-lb-next]", box).addEventListener("click", function () { show(index + 1); });
    $("[data-lb-close]", box).addEventListener("click", function () { box.close(); });
    box.addEventListener("click", function (e) { if (e.target === box) box.close(); });
    box.addEventListener("keydown", function (e) {
      if (e.key === "ArrowLeft") show(index - 1);
      if (e.key === "ArrowRight") show(index + 1);
    });
    var startX = null;
    box.addEventListener("touchstart", function (e) { startX = e.touches[0].clientX; }, { passive: true });
    box.addEventListener("touchend", function (e) {
      if (startX === null) return;
      var dx = e.changedTouches[0].clientX - startX;
      if (Math.abs(dx) > 50) show(index + (dx < 0 ? 1 : -1));
      startX = null;
    });
  })();

  /* ---------- Footer year ---------- */
  var y = $("[data-year]");
  if (y) y.textContent = new Date().getFullYear();
})();
