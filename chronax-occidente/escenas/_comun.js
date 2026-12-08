      // Ayudantes compartidos (ver escenas/_comun.js). Todo depende del tiempo de la línea de tiempo.
      const tl = gsap.timeline({ paused: true });
      const NEUTRAL = { x: 0, y: 0, xPercent: 0, yPercent: 0, scale: 1, scaleX: 1, scaleY: 1, rotation: 0, filter: "blur(0px)" };
      // cámara: el punto (px, py) de la imagen queda en (fx, fy) del cuadro con escala s
      const cam = (px, py, s, fx = 540, fy = 760) => ({ x: fx - px * s, y: fy - py * s, scale: s });
      const show = (sel, at, dur = 0.5, from = {}, ease = "power3.out") => {
        const to = { autoAlpha: 1, duration: dur, ease };
        for (const k in from) to[k] = k in NEUTRAL ? NEUTRAL[k] : 0;
        tl.fromTo(sel, { autoAlpha: 0, ...from }, to, at);
      };
      const hide = (sel, at, dur = 0.3, extra = {}, ease = "power2.in") => tl.to(sel, { autoAlpha: 0, duration: dur, ease, ...extra }, at);
      // trazo: los path con class="draw" y pathLength="100"
      const draw = (sel, at, dur = 1.2, ease = "power2.inOut") =>
        tl.fromTo(sel, { strokeDashoffset: 110 }, { strokeDashoffset: 0, duration: dur, ease }, at);
      // título por palabras: blur 6px -> 0 y opacidad, 0.07 s entre palabras
      const wordsIn = (sel, at, gap = 0.07, dur = 0.16) => {
        document.querySelectorAll(sel).forEach((el, i) => {
          tl.fromTo(el, { opacity: 0, filter: "blur(6px)" }, { opacity: 1, filter: "blur(0px)", duration: dur, ease: "power2.out" }, at + i * gap);
        });
      };
      const pinIn = (sel, at) => tl.fromTo(sel, { autoAlpha: 0, scale: 0.2 }, { autoAlpha: 1, scale: 1, duration: 0.45, ease: "back.out(1.6)" }, at);
