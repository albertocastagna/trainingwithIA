/* ============================================================
   PRISMA® Studio — interações (GSAP + Lenis)
   ============================================================ */

(function () {
  "use strict";

  var reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  gsap.registerPlugin(ScrollTrigger);

  /* ---------- Helpers: split em chars / words ---------- */
  function splitChars(el) {
    var text = el.textContent;
    el.textContent = "";
    el.setAttribute("aria-label", text);
    var frag = document.createDocumentFragment();
    for (var i = 0; i < text.length; i++) {
      var span = document.createElement("span");
      span.className = "char";
      span.setAttribute("aria-hidden", "true");
      span.textContent = text[i] === " " ? " " : text[i];
      frag.appendChild(span);
    }
    el.appendChild(frag);
    return el.querySelectorAll(".char");
  }

  function splitWords(el) {
    var words = el.textContent.trim().split(/\s+/);
    el.setAttribute("aria-label", el.textContent.trim());
    el.textContent = "";
    var frag = document.createDocumentFragment();
    words.forEach(function (w, i) {
      var span = document.createElement("span");
      span.className = "word";
      span.setAttribute("aria-hidden", "true");
      span.textContent = w;
      frag.appendChild(span);
      if (i < words.length - 1) frag.appendChild(document.createTextNode(" "));
    });
    el.appendChild(frag);
    return el.querySelectorAll(".word");
  }

  /* ---------- Lenis smooth scroll ---------- */
  var lenis = null;
  if (!reducedMotion && typeof Lenis !== "undefined") {
    lenis = new Lenis({ duration: 1.15, smoothWheel: true });
    lenis.on("scroll", ScrollTrigger.update);
    gsap.ticker.add(function (time) {
      lenis.raf(time * 1000);
    });
    gsap.ticker.lagSmoothing(0);
  }

  function scrollToTarget(target) {
    if (lenis) {
      lenis.scrollTo(target, { offset: 0, duration: 1.4 });
    } else {
      var el = typeof target === "string" ? document.querySelector(target) : target;
      if (el) el.scrollIntoView({ behavior: "smooth" });
    }
  }

  /* Âncoras internas */
  document.querySelectorAll('a[href^="#"]').forEach(function (a) {
    a.addEventListener("click", function (e) {
      var href = a.getAttribute("href");
      if (href.length > 1 && document.querySelector(href)) {
        e.preventDefault();
        closeMenu();
        scrollToTarget(href);
      }
    });
  });

  /* ---------- Cursor customizado ---------- */
  var cursor = document.querySelector(".cursor");
  if (finePointer && cursor && !reducedMotion) {
    var dot = cursor.querySelector(".cursor__dot");
    var ring = cursor.querySelector(".cursor__ring");
    var label = cursor.querySelector(".cursor__label");

    var dotX = gsap.quickTo(dot, "x", { duration: 0.12, ease: "power2.out" });
    var dotY = gsap.quickTo(dot, "y", { duration: 0.12, ease: "power2.out" });
    var ringX = gsap.quickTo(ring, "x", { duration: 0.45, ease: "power3.out" });
    var ringY = gsap.quickTo(ring, "y", { duration: 0.45, ease: "power3.out" });
    var labX = gsap.quickTo(label, "x", { duration: 0.45, ease: "power3.out" });
    var labY = gsap.quickTo(label, "y", { duration: 0.45, ease: "power3.out" });

    window.addEventListener("mousemove", function (e) {
      dotX(e.clientX); dotY(e.clientY);
      ringX(e.clientX); ringY(e.clientY);
      labX(e.clientX); labY(e.clientY);
    });

    document.querySelectorAll("[data-hover]").forEach(function (el) {
      el.addEventListener("mouseenter", function () { cursor.classList.add("is-hover"); });
      el.addEventListener("mouseleave", function () { cursor.classList.remove("is-hover"); });
    });

    document.querySelectorAll("[data-cursor]").forEach(function (el) {
      el.addEventListener("mouseenter", function () {
        label.textContent = el.getAttribute("data-cursor");
        cursor.classList.add("is-label");
      });
      el.addEventListener("mouseleave", function () {
        cursor.classList.remove("is-label");
      });
    });
  } else if (cursor) {
    cursor.style.display = "none";
  }

  /* ---------- Botões magnéticos ---------- */
  if (finePointer && !reducedMotion) {
    document.querySelectorAll(".magnetic").forEach(function (btn) {
      var xTo = gsap.quickTo(btn, "x", { duration: 0.4, ease: "power3.out" });
      var yTo = gsap.quickTo(btn, "y", { duration: 0.4, ease: "power3.out" });
      btn.addEventListener("mousemove", function (e) {
        var r = btn.getBoundingClientRect();
        xTo((e.clientX - r.left - r.width / 2) * 0.35);
        yTo((e.clientY - r.top - r.height / 2) * 0.35);
      });
      btn.addEventListener("mouseleave", function () { xTo(0); yTo(0); });
    });
  }

  /* ---------- Menu fullscreen ---------- */
  var menu = document.querySelector(".menu");
  var burger = document.querySelector(".nav__burger");
  var menuOpen = false;
  var menuTl = gsap.timeline({ paused: true });

  menuTl
    .set(menu, { visibility: "visible", pointerEvents: "auto" })
    .to(".menu__bg", { y: "0%", duration: 0.7, ease: "power4.inOut" }, 0)
    .fromTo(
      ".menu__links a",
      { y: 60, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.6, stagger: 0.07, ease: "power3.out" },
      0.35
    )
    .fromTo(
      ".menu__footer",
      { opacity: 0 },
      { opacity: 1, duration: 0.4 },
      0.6
    );

  gsap.set(".menu__bg", { y: "-100%" });

  function openMenu() {
    menuOpen = true;
    document.body.classList.add("menu-open");
    menu.classList.add("is-open");
    if (lenis) lenis.stop();
    menuTl.timeScale(1).play();
  }
  function closeMenu() {
    if (!menuOpen) return;
    menuOpen = false;
    document.body.classList.remove("menu-open");
    if (lenis) lenis.start();
    menuTl.timeScale(1.6).reverse().eventCallback("onReverseComplete", function () {
      menu.classList.remove("is-open");
    });
  }
  if (burger) {
    burger.addEventListener("click", function () {
      menuOpen ? closeMenu() : openMenu();
    });
  }

  /* ---------- Preloader + entrada do hero ---------- */
  var heroChars = [];
  document.querySelectorAll(".hero__title [data-split]").forEach(function (el) {
    heroChars.push(splitChars(el));
  });

  var ctaChars = [];
  document.querySelectorAll(".cta__link [data-split]").forEach(function (el) {
    ctaChars.push(splitChars(el));
  });

  function heroIntro() {
    var tl = gsap.timeline();
    tl.to("#webgl", { opacity: 1, duration: 1.6, ease: "power2.out" }, 0);
    heroChars.forEach(function (chars, i) {
      tl.from(
        chars,
        {
          yPercent: 115,
          duration: 1,
          stagger: 0.035,
          ease: "power4.out",
        },
        0.15 + i * 0.12
      );
    });
    tl.fromTo(
      "[data-hero-fade]",
      { opacity: 0, y: 24 },
      { opacity: 1, y: 0, duration: 0.8, stagger: 0.12, ease: "power3.out" },
      0.7
    );
    return tl;
  }

  var preloader = document.querySelector(".preloader");
  var counterEl = document.querySelector(".preloader__counter");
  var barEl = document.querySelector(".preloader__bar span");

  if (reducedMotion) {
    preloader.style.display = "none";
    document.body.removeAttribute("data-loading");
    gsap.set("#webgl", { opacity: 1 });
    gsap.set(".hero__title .char", { yPercent: 0 });
    gsap.set("[data-hero-fade]", { opacity: 1 });
  } else {
    var progress = { v: 0 };
    var loadTl = gsap.timeline({
      onComplete: function () {
        document.body.removeAttribute("data-loading");
        heroIntro();
      },
    });
    loadTl
      .to(progress, {
        v: 100,
        duration: 1.8,
        ease: "power2.inOut",
        onUpdate: function () {
          var p = Math.round(progress.v);
          counterEl.textContent = p;
          barEl.style.width = p + "%";
        },
      })
      .to(".preloader__inner", { opacity: 0, y: -30, duration: 0.45, ease: "power2.in" })
      .to(preloader, {
        yPercent: -100,
        duration: 0.85,
        ease: "power4.inOut",
        onComplete: function () {
          preloader.style.display = "none";
        },
      }, "-=0.1");
  }

  /* ---------- Reveal genérico ---------- */
  if (!reducedMotion) {
    document.querySelectorAll("[data-reveal]").forEach(function (el) {
      gsap.to(el, {
        opacity: 1,
        y: 0,
        duration: 1,
        ease: "power3.out",
        scrollTrigger: { trigger: el, start: "top 88%" },
      });
    });
  }

  /* ---------- Manifesto: reveal palavra a palavra (scrub) ---------- */
  var manifesto = document.querySelector("[data-scrub-text]");
  if (manifesto) {
    var words = splitWords(manifesto);
    if (!reducedMotion) {
      gsap.to(words, {
        opacity: 1,
        stagger: 0.08,
        ease: "none",
        scrollTrigger: {
          trigger: manifesto,
          start: "top 80%",
          end: "bottom 45%",
          scrub: 0.6,
        },
      });
    } else {
      words.forEach(function (w) { w.style.opacity = 1; });
    }
  }

  /* ---------- Marquees reativos à velocidade do scroll ---------- */
  document.querySelectorAll("[data-marquee]").forEach(function (marquee) {
    var track = marquee.querySelector(".marquee__track");
    var dir = parseInt(marquee.getAttribute("data-direction"), 10) || 1;

    // duplica o conteúdo para loop contínuo
    track.innerHTML += track.innerHTML;

    var tween = gsap.to(track, {
      xPercent: -50 * dir,
      duration: 28,
      ease: "none",
      repeat: -1,
    });
    if (dir === -1) {
      gsap.set(track, { xPercent: -50 });
      tween.vars.xPercent = 0;
      tween.invalidate();
    }

    if (!reducedMotion) {
      ScrollTrigger.create({
        trigger: marquee,
        start: "top bottom",
        end: "bottom top",
        onUpdate: function (self) {
          var v = 1 + Math.min(Math.abs(self.getVelocity()) / 900, 3.5);
          gsap.to(tween, { timeScale: v, duration: 0.4, overwrite: true });
        },
      });
    }
  });

  /* ---------- Serviços: preview flutuante ---------- */
  var servicesSection = document.querySelector(".services");
  var preview = document.querySelector(".services__preview");
  if (finePointer && !reducedMotion && servicesSection && preview) {
    var pX = gsap.quickTo(preview, "x", { duration: 0.55, ease: "power3.out" });
    var pY = gsap.quickTo(preview, "y", { duration: 0.55, ease: "power3.out" });

    servicesSection.addEventListener("mousemove", function (e) {
      var rect = servicesSection.getBoundingClientRect();
      pX(e.clientX - rect.left + 30);
      pY(e.clientY - rect.top - 170);
    });

    document.querySelectorAll(".service").forEach(function (service) {
      var key = service.getAttribute("data-preview");
      service.addEventListener("mouseenter", function () {
        preview.querySelectorAll(".services__preview-img").forEach(function (img) {
          img.classList.toggle("is-active", img.classList.contains(key));
        });
        gsap.to(preview, { opacity: 1, scale: 1, duration: 0.45, ease: "power3.out" });
      });
      service.addEventListener("mouseleave", function () {
        gsap.to(preview, { opacity: 0, scale: 0.85, duration: 0.35, ease: "power3.in" });
      });
    });
  }

  /* ---------- Work: scroll horizontal pinado ---------- */
  var workTrack = document.querySelector(".work__track");
  var workSection = document.querySelector(".work");
  if (workTrack && workSection && !reducedMotion) {
    var getScrollAmount = function () {
      return -(workTrack.scrollWidth - window.innerWidth + 60);
    };

    var workTween = gsap.to(workTrack, {
      x: getScrollAmount,
      ease: "none",
      scrollTrigger: {
        trigger: workSection,
        start: "top top",
        end: function () { return "+=" + Math.abs(getScrollAmount()); },
        pin: ".work__pin",
        scrub: 1,
        invalidateOnRefresh: true,
        onUpdate: function (self) {
          gsap.set(".work__progress span", { scaleX: self.progress });
        },
      },
    });

    /* leve skew nas cartas conforme a velocidade */
    var proxy = { skew: 0 };
    var skewSetter = gsap.quickSetter(".project__visual", "skewX", "deg");
    var clamp = gsap.utils.clamp(-6, 6);
    ScrollTrigger.create({
      trigger: workSection,
      start: "top top",
      end: function () { return "+=" + Math.abs(getScrollAmount()); },
      onUpdate: function (self) {
        var skew = clamp(self.getVelocity() / -400);
        if (Math.abs(skew) > Math.abs(proxy.skew)) {
          proxy.skew = skew;
          gsap.to(proxy, {
            skew: 0,
            duration: 0.7,
            ease: "power3",
            overwrite: true,
            onUpdate: function () { skewSetter(proxy.skew); },
          });
        }
      },
    });
  }

  /* ---------- Processo: linha que desenha ---------- */
  if (!reducedMotion) {
    gsap.to(".process__line span", {
      scaleY: 1,
      ease: "none",
      scrollTrigger: {
        trigger: ".process__wrap",
        start: "top 75%",
        end: "bottom 55%",
        scrub: 0.5,
      },
    });
  } else {
    gsap.set(".process__line span", { scaleY: 1 });
  }

  /* ---------- Contadores ---------- */
  document.querySelectorAll("[data-counter]").forEach(function (el) {
    var target = parseInt(el.getAttribute("data-counter"), 10);
    if (reducedMotion) {
      el.textContent = target;
      return;
    }
    var obj = { v: 0 };
    ScrollTrigger.create({
      trigger: el,
      start: "top 85%",
      once: true,
      onEnter: function () {
        gsap.to(obj, {
          v: target,
          duration: 1.8,
          ease: "power3.out",
          onUpdate: function () { el.textContent = Math.round(obj.v); },
        });
      },
    });
  });

  /* ---------- CTA: chars sobem ao entrar ---------- */
  if (!reducedMotion) {
    ctaChars.forEach(function (chars, i) {
      gsap.from(chars, {
        yPercent: 115,
        duration: 0.9,
        stagger: 0.03,
        ease: "power4.out",
        scrollTrigger: {
          trigger: ".cta",
          start: "top 70%",
        },
        delay: i * 0.1,
      });
    });
  }

  /* ---------- Relógio do footer (São Paulo) ---------- */
  var timeEl = document.querySelector("[data-time]");
  if (timeEl) {
    var fmt = new Intl.DateTimeFormat("pt-BR", {
      timeZone: "America/Sao_Paulo",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
    var tick = function () { timeEl.textContent = fmt.format(new Date()) + " BRT"; };
    tick();
    setInterval(tick, 1000);
  }

  /* ---------- Refresh do ScrollTrigger após fontes ---------- */
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(function () { ScrollTrigger.refresh(); });
  }
  window.addEventListener("load", function () { ScrollTrigger.refresh(); });
})();
