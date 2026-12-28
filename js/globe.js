/* ============================================================================
   globe.js — Le tour du monde : ta progression sur un globe
   ----------------------------------------------------------------------------
   Une leçon terminée = une escale. Le voyage part de Montréal et compte 30
   villes, une par jour du parcours « 30 jours d'IA ».

   Le globe est dessiné par cobe (js/vendor/cobe.js, licence MIT). Ici, on
   ajoute les escales, le trajet, le glisser-tourner et les étiquettes.
   Sans WebGL, le globe est masqué et le tableau de bord reste utilisable.
   ========================================================================== */

const Tour = (() => {
  const VILLES = [
    ["Montréal", 45.5, -73.57], ["New York", 40.71, -74.01], ["La Havane", 23.11, -82.37], ["Port-au-Prince", 18.54, -72.34], ["Bogotá", 4.71, -74.07],
    ["Lima", -12.05, -77.04], ["Santiago", -33.45, -70.67], ["Buenos Aires", -34.6, -58.38], ["Rio de Janeiro", -22.91, -43.17], ["Dakar", 14.72, -17.47],
    ["Abidjan", 5.36, -4.01], ["Kinshasa", -4.44, 15.27], ["Le Cap", -33.92, 18.42], ["Nairobi", -1.29, 36.82], ["Le Caire", 30.04, 31.24],
    ["Athènes", 37.98, 23.73], ["Lisbonne", 38.72, -9.14], ["Paris", 48.86, 2.35], ["Berlin", 52.52, 13.4], ["Copenhague", 55.68, 12.57],
    ["Oslo", 59.91, 10.75], ["Istanbul", 41.01, 28.98], ["Mumbai", 19.08, 72.88], ["Bangkok", 13.76, 100.5], ["Pékin", 39.9, 116.41],
    ["Séoul", 37.57, 126.98], ["Tokyo", 35.68, 139.69], ["Sydney", -33.87, 151.21], ["Honolulu", 21.31, -157.86], ["Vancouver", 49.28, -123.12],
  ];
  const RAD = Math.PI / 180, RAYON = 0.8, HAUT = 0.015;
  const BRAISE = [1, 0.42, 0.12], BLANC = [1, 1, 1], ETEINT = [0.36, 0.48, 0.85];

  /** Distance à vol d'oiseau, en km (formule de haversine). */
  function km([, a, b], [, c, d]) {
    const h = Math.sin((c - a) * RAD / 2) ** 2 + Math.cos(a * RAD) * Math.cos(c * RAD) * Math.sin((d - b) * RAD / 2) ** 2;
    return 12742 * Math.asin(Math.sqrt(h));
  }
  const parcouru = (n) => Math.round(VILLES.slice(1, n).reduce((s, v, i) => s + km(VILLES[i], v), 0));

  /** Ville → position à l'écran (0 à 1) pour l'orientation donnée ; même calcul que cobe. */
  function projette([, lat, lng], phi, theta) {
    const a = lat * RAD, o = lng * RAD - Math.PI, r = RAYON + HAUT;
    const x = -Math.cos(a) * Math.cos(o) * r, y = Math.sin(a) * r, z = Math.cos(a) * Math.sin(o) * r;
    const [cp, sp, ct, st] = [Math.cos(phi), Math.sin(phi), Math.cos(theta), Math.sin(theta)];
    return { x: (cp * x + sp * z + 1) / 2, y: (1 - (sp * st * x + ct * y - cp * st * z)) / 2, devant: -sp * ct * x + st * y + cp * ct * z > 0.06 };
  }
  /** Orientation qui place une ville face à nous. */
  const face = ([, lat, lng]) => [Math.PI * 1.5 - lng * RAD, Math.max(-0.55, Math.min(0.7, lat * RAD * 0.75))];
  /** Le chemin le plus court entre deux angles. */
  const court = (de, vers) => de + Math.atan2(Math.sin(vers - de), Math.cos(vers - de));

  /**
   * @param {HTMLElement} root
   * @param {{faits:number[], prochain:number, titres:string[]}} o  prochain vaut -1 à la fin
   */
  function mount(root, o) {
    const fait = new Set(o.faits), n = o.faits.length, fini = o.prochain < 0;
    let choix = fini ? VILLES.length - 1 : o.prochain;
    root.innerHTML = `
      <div class="to-tete"><h2>Tour du monde de l'IA</h2>
        <p class="to-km"><span class="num" data-roll="tour-km">${parcouru(n)}</span><small>km parcourus</small></p></div>
      <div class="to-globe"><canvas aria-hidden="true"></canvas><span class="to-nom" aria-hidden="true"></span><span class="to-nom depart" aria-hidden="true"></span></div>
      <div class="to-escale"><button type="button" data-pas="-1" aria-label="Escale précédente">‹</button>
        <div aria-live="polite"><p></p><strong></strong><small></small></div>
        <button type="button" data-pas="1" aria-label="Escale suivante">›</button></div>`;
    const boite = root.querySelector(".to-globe"), canvas = root.querySelector("canvas"), [nom, depart] = root.querySelectorAll(".to-nom");
    const calme = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const ici = n ? Math.max(...o.faits) : -1; // dernière escale atteinte

    let [phi, theta] = face(VILLES[choix]), but = null, elan = 0, tenu = null, globe = null, visible = true, t0 = performance.now();
    if (!calme) phi -= 1.1; // le globe arrive en tournant

    const points = () => VILLES.map(([, a, b], i) => ({ location: [a, b], size: i === choix ? 0.045 : fait.has(i) ? 0.032 : 0.016, color: fait.has(i) ? BRAISE : i === o.prochain ? BLANC : ETEINT }));
    const trajet = () => {
      const l = [];
      for (let i = 1; i < VILLES.length; i++) if (fait.has(i) && fait.has(i - 1)) l.push({ from: VILLES[i - 1].slice(1), to: VILLES[i].slice(1), color: BRAISE });
      return l;
    };
    const faits = trajet(), vol = ici >= 0 && o.prochain > 0 ? { from: VILLES[o.prochain - 1].slice(1), to: VILLES[o.prochain].slice(1), color: BLANC } : null;

    function affiche() {
      const [p, s, m] = root.querySelectorAll(".to-escale p, .to-escale strong, .to-escale small");
      p.textContent = `Jour ${choix + 1}, ${fait.has(choix) ? "escale atteinte" : choix === o.prochain ? "prochaine escale" : "à venir"}`;
      s.textContent = VILLES[choix][0]; m.textContent = o.titres[choix];
      nom.textContent = VILLES[choix][0];
      globe?.update({ markers: points() });
    }
    function choisir(i) { choix = (i + VILLES.length) % VILLES.length; elan = 0; const f = face(VILLES[choix]); but = [court(phi, f[0]), f[1]]; if (calme) { [phi, theta] = but; but = null; } affiche(); }
    root.querySelectorAll("[data-pas]").forEach((b) => b.addEventListener("click", () => choisir(choix + Number(b.dataset.pas))));

    const taille = () => Math.max(1, Math.round(boite.clientWidth));
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    try {
      if (!document.createElement("canvas").getContext("webgl")) throw new Error("WebGL absent");
      const w = taille();
      globe = createGlobe(canvas, {
        devicePixelRatio: dpr, width: w * dpr, height: w * dpr, phi, theta, dark: 1, diffuse: 1.7, mapSamples: 16000, mapBrightness: 7, mapBaseBrightness: 0.02,
        baseColor: [0.3, 0.45, 1], markerColor: BRAISE, glowColor: [0.16, 0.3, 0.95], markers: points(), arcs: faits, arcColor: BRAISE, arcWidth: 0.55, arcHeight: 0.13, markerElevation: HAUT,
      });
    } catch (e) { boite.hidden = true; affiche(); return; }
    affiche();

    // Glisser pour tourner ; un simple toucher choisit la ville la plus proche
    boite.addEventListener("pointerdown", (e) => { tenu = { x: e.clientX, y: e.clientY, phi, theta, dx: 0, bouge: false }; but = null; elan = 0; });
    boite.addEventListener("pointermove", (e) => {
      if (!tenu) return;
      const dx = e.clientX - tenu.x, dy = e.clientY - tenu.y, w = taille();
      if (!tenu.bouge && Math.hypot(dx, dy) < 6) return;
      if (!tenu.bouge) { tenu.bouge = true; boite.setPointerCapture(e.pointerId); }
      const avant = phi; phi = tenu.phi + dx / w * 2.6; elan = phi - avant;
      if (e.pointerType !== "touch") theta = Math.max(-0.8, Math.min(0.8, tenu.theta + dy / w * 2));
    });
    const lache = (e) => {
      if (!tenu) return;
      if (!tenu.bouge && e.type === "pointerup") {
        const r = boite.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
        const pres = VILLES.map((v, i) => { const q = projette(v, phi, theta); return [q.devant ? Math.hypot(q.x - x, q.y - y) * r.width : 1e9, i]; }).sort((a, b) => a[0] - b[0])[0];
        if (pres[0] < 34) choisir(pres[1]);
      }
      tenu = null;
    };
    boite.addEventListener("pointerup", lache); boite.addEventListener("pointercancel", lache);

    const etiquette = (el, v) => { const q = projette(v, phi, theta), w = taille(); el.style.transform = `translate(${q.x * w}px, ${q.y * w}px) translate(-50%, calc(-100% - 12px))`; el.style.opacity = q.devant ? 1 : 0; };
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; }); io.observe(boite);
    const ro = new ResizeObserver(() => { const w = taille(); globe.update({ width: w * dpr, height: w * dpr }); }); ro.observe(boite);
    const premier = face(VILLES[choix]); if (!calme) but = [premier[0], premier[1]];

    let avant = t0;
    (function boucle(t) {
      if (!boite.isConnected) { io.disconnect(); ro.disconnect(); globe.destroy(); return; }
      requestAnimationFrame(boucle);
      if (!visible) return;
      const dt = Math.min(0.05, Math.max(0, (t - avant) / 1000)); avant = t;
      if (but) { const k = 1 - Math.exp(-3.4 * dt); phi += (but[0] - phi) * k; theta += (but[1] - theta) * k; if (Math.abs(but[0] - phi) + Math.abs(but[1] - theta) < 0.002) but = null; }
      else if (!tenu && Math.abs(elan) > 0.0002) { phi += elan; elan *= Math.exp(-3 * dt); }
      // Le prochain vol : un trait de lumière qui va de l'escale actuelle à la suivante
      const u = calme ? 1 : ((t - t0) / 2600) % 1.25;
      globe.update({ phi, theta, arcs: vol ? [...faits, { ...vol, progress: calme ? 1 : [Math.max(0, Math.min(1, u) - 0.35), Math.min(1, u)] }] : faits });
      etiquette(nom, VILLES[choix]);
      // L'escale actuelle, sauf si son étiquette toucherait l'autre
      const [qa, qb] = [VILLES[Math.max(0, ici)], VILLES[choix]].map((v) => projette(v, phi, theta)), w = taille();
      depart.hidden = ici < 0 || ici === choix || (Math.abs(qa.x - qb.x) * w < 130 && Math.abs(qa.y - qb.y) * w < 44);
      if (!depart.hidden) { depart.textContent = VILLES[ici][0]; etiquette(depart, VILLES[ici]); }
    })(t0);
  }

  return { mount, VILLES, projette, parcouru };
})();
