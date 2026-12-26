/* ============================================================================
   ia-scenes.js — Les problèmes à manipuler de « 30 jours d'IA »
   ----------------------------------------------------------------------------
   Règle visuelle : les BLOCS ambre se déplacent, la LUMIÈRE cobalt réagit (css/ia.css).

   Scenes.monter(boite, reglages) dessine le problème et renvoie
     { verifier() -> { ok, msg }, resoudre() }
   verifier() explique ce qui cloche ; resoudre() montre une solution.
   Tout se fait au doigt ou à la souris, et aussi au clavier.
   ========================================================================== */

const Scenes = (() => {
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const borne = (v, a, b) => Math.min(b, Math.max(a, v));
  const calme = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  const melange = (n, graine = 7) => { // ordre mélangé mais stable d'une visite à l'autre
    const a = [...Array(n).keys()];
    for (let i = n - 1; i > 0; i--) { graine = (graine * 16807) % 2147483647; const j = graine % (i + 1); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  };

  /** Glisser au doigt, à la souris ou au stylet. fin(e, bougé) : bougé = false pour un simple toucher. */
  function glisser(el, { debut, bouge, fin }) {
    el.style.touchAction = "none";
    el.addEventListener("pointerdown", (e) => {
      if (e.button) return;
      e.preventDefault(); el.focus?.({ preventScroll: true });
      const x0 = e.clientX, y0 = e.clientY; let actif = false;
      el.setPointerCapture(e.pointerId); debut?.(e);
      const m = (ev) => { if (!actif && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 6) return; actif = true; bouge?.(ev, ev.clientX - x0, ev.clientY - y0); };
      const f = (ev) => { el.removeEventListener("pointermove", m); el.removeEventListener("pointerup", f); el.removeEventListener("pointercancel", f); fin?.(ev, actif && ev.type !== "pointercancel"); };
      el.addEventListener("pointermove", m); el.addEventListener("pointerup", f); el.addEventListener("pointercancel", f);
    });
  }
  /** Position du pointeur dans les coordonnées d'un SVG. */
  const dansSvg = (svg, e) => { const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse()); return [p.x, p.y]; };

  /** Exécute un changement du DOM en animant le trajet des éléments. */
  function anime(els, changer) {
    const avant = els.map((e) => e.getBoundingClientRect());
    changer();
    if (calme()) return;
    els.forEach((e, i) => {
      const b = e.getBoundingClientRect(), dx = avant[i].left - b.left, dy = avant[i].top - b.top;
      if (dx || dy) e.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: "none" }], { duration: 260, easing: "cubic-bezier(.2,.8,.2,1)" });
    });
  }

  /**
   * Des cartes qu'on glisse d'une zone à l'autre. Un toucher choisit la carte,
   * un second toucher choisit la zone (deux zones : la carte change de côté).
   */
  function cartes(boite, zones, change) {
    const toutes = [...boite.querySelectorAll(".sc-carte")];
    let choisie = null;
    const choisir = (c) => { choisie?.classList.remove("choisie"); choisie = c; c?.classList.add("choisie"); };
    const poser = (c, z) => { anime(toutes, () => z.append(c)); toutes.forEach((x) => x.classList.remove("faux")); choisir(null); change?.(); };
    const toucher = (c) => { if (zones.length === 2) poser(c, zones.find((z) => !z.contains(c))); else choisir(choisie === c ? null : c); };
    toutes.forEach((c) => {
      glisser(c, {
        bouge(e, dx, dy) {
          c.classList.add("tenue"); c.style.transform = `translate(${dx}px,${dy}px)`;
          c.style.pointerEvents = "none"; const z = document.elementFromPoint(e.clientX, e.clientY)?.closest(".sc-zone"); c.style.pointerEvents = "";
          zones.forEach((x) => x.classList.toggle("survol", x === z));
        },
        fin(e, bouge) {
          const z = zones.find((x) => x.classList.contains("survol"));
          zones.forEach((x) => x.classList.remove("survol"));
          const depuis = c.getBoundingClientRect();
          c.classList.remove("tenue"); c.style.transform = "";
          if (!bouge) { if (e.type === "pointerup") toucher(c); return; }
          if (z && !z.contains(c)) { const autres = toutes.filter((x) => x !== c); anime(autres, () => z.append(c)); toutes.forEach((x) => x.classList.remove("faux")); choisir(null); change?.(); }
          const b = c.getBoundingClientRect();
          if (!calme()) c.animate([{ transform: `translate(${depuis.left - b.left}px,${depuis.top - b.top}px)` }, { transform: "none" }], { duration: 200, easing: "ease-out" });
        },
      });
      c.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toucher(c); } });
    });
    zones.forEach((z) => z.addEventListener("click", (e) => { if (choisie && !e.target.closest(".sc-carte")) poser(choisie, z); }));
    // Clavier : le nom de la zone est un bouton
    boite.querySelectorAll("[data-zone]").forEach((b) => b.addEventListener("click", () => { if (choisie) poser(choisie, zones[+b.dataset.zone]); }));
    return { toutes, poser, zoneDe: (c) => zones.findIndex((z) => z.contains(c)) };
  }
  const carte = (texte, i, plus = "") => `<button type="button" class="sc-carte" data-i="${i}">${esc(texte)}${plus}</button>`;
  const curseur = (id, nom, min, max, pas, val) => `<label class="sc-curseur"><span>${nom}</span><output id="${id}-v">${val}</output><input type="range" id="${id}" min="${min}" max="${max}" step="${pas}" value="${val}"></label>`;
  const svg = (contenu, h = 260, nom = "") => `<svg class="sc-svg" viewBox="0 0 360 ${h}" role="group" aria-label="${esc(nom)}">${contenu}</svg>`;
  /** Rend une poignée SVG déplaçable aussi avec les flèches du clavier. */
  function poignee(s, el, lire, ecrire) {
    let d = [0, 0];
    glisser(el, { debut(e) { const p = dansSvg(s, e), q = lire(); d = [q[0] - p[0], q[1] - p[1]]; }, bouge(e) { const p = dansSvg(s, e); ecrire(p[0] + d[0], p[1] + d[1]); } });
    el.setAttribute("tabindex", "0"); el.setAttribute("role", "button");
    el.addEventListener("keydown", (e) => {
      const v = { ArrowLeft: [-8, 0], ArrowRight: [8, 0], ArrowUp: [0, -8], ArrowDown: [0, 8] }[e.key];
      if (v) { e.preventDefault(); const q = lire(); ecrire(q[0] + v[0], q[1] + v[1]); }
    });
  }

  const T = {};

  /* ---------- Jour 1 : choisir ce que le modèle lit ---------- */
  T.corpus = (b, c) => {
    b.innerHTML = `
      <p class="sc-phrase">${c.mot} <b id="sc-pred"></b></p><div class="sc-barres" id="sc-b"></div>
      <h3>Phrases lues par le modèle</h3><div class="sc-zone sc-lignes">${c.lus.map((x) => `<span class="sc-fixe">${x}</span>`).join("")}</div>
      <h3>À faire lire</h3><div class="sc-zone sc-lignes">${c.choix.map((x, i) => carte(x, i)).join("")}</div>`;
    const z = [...b.querySelectorAll(".sc-zone")];
    const compte = () => {
      const n = {};
      [...z[0].children].forEach((x) => { const m = x.textContent.split(" "); m.forEach((w, i) => { if (w === c.mot && m[i + 1]) n[m[i + 1]] = (n[m[i + 1]] || 0) + 1; }); });
      return n;
    };
    const noms = [...new Set([...c.lus, ...c.choix].map((x) => x.split(" ")).filter((m) => m[0] === c.mot).map((m) => m[1]))];
    b.querySelector("#sc-b").innerHTML = noms.map((n) => `<div class="sc-barre"><span>${n}</span><i><u data-n="${n}"></u></i><output></output></div>`).join("");
    const maj = () => {
      const n = compte(), total = Object.values(n).reduce((a, x) => a + x, 0) || 1;
      b.querySelectorAll(".sc-barre").forEach((x) => { const u = x.querySelector("u"), p = (n[u.dataset.n] || 0) / total; u.style.width = p * 100 + "%"; x.querySelector("output").textContent = Math.round(p * 100) + " %"; });
      const tri = Object.entries(n).sort((x, y) => y[1] - x[1]);
      b.querySelector("#sc-pred").textContent = tri[1] && tri[0][1] === tri[1][1] ? "?" : tri[0][0];
    };
    const k = cartes(b, z, maj); maj();
    return {
      verifier: () => { const n = compte(), a = n[c.cible] || 0, m = Math.max(...Object.entries(n).filter(([x]) => x !== c.cible).map(([, v]) => v));
        return a > m ? { ok: true, msg: `« ${c.cible} » suit « ${c.mot} » ${a} fois : c'est la nouvelle prédiction.` } : { msg: a === m ? "Égalité : il manque une phrase." : `« ${c.cible} » suit « ${c.mot} » ${a} fois seulement.` }; },
      resoudre: () => k.toutes.forEach((x) => { if (x.textContent.startsWith(`${c.mot} ${c.cible}`)) k.poser(x, z[0]); }),
    };
  };

  /* ---------- Jour 2 : assembler un mot avec des morceaux ---------- */
  T.pieces = (b, c) => {
    b.innerHTML = `<p class="sc-mot" aria-label="${c.mot}">${[...c.mot].map((l) => `<span>${l}</span>`).join("")}</p>
      <div class="sc-zone sc-lignes sc-rail" aria-label="Ton assemblage"></div><h3>Morceaux connus du modèle</h3><div class="sc-zone sc-lignes sc-pieces">${c.choix.map((x, i) => carte(x, i)).join("")}</div>`;
    const z = [...b.querySelectorAll(".sc-zone")], lettres = [...b.querySelectorAll(".sc-mot span")];
    const lu = () => [...z[0].children].map((x) => x.textContent);
    const maj = () => { const t = lu().join(""); let bon = 0; while (bon < t.length && t[bon] === c.mot[bon]) bon++;
      lettres.forEach((l, i) => { l.className = i < bon ? "pris" : i < t.length ? "faux" : ""; }); };
    const k = cartes(b, z, maj);
    return {
      verifier: () => { const p = lu(); if (p.join("") !== c.mot) return { msg: "Les morceaux ne forment pas encore le mot." };
        return p.length <= c.minimum ? { ok: true, msg: `${p.length} tokens : ${p.join(" + ")}.` } : { msg: `Ça marche avec ${p.length} tokens, mais on peut faire mieux.` }; },
      resoudre: () => { [...z[0].children].forEach((x) => k.poser(x, z[1])); ["dé", "connexion", "s"].forEach((t) => k.poser(k.toutes.find((x) => x.textContent === t), z[0])); },
    };
  };

  /* ---------- Jour 3 : température ---------- */
  T.temperature = (b, c) => {
    b.innerHTML = `<p class="sc-phrase">${c.debut} <b>…</b></p>
      <div class="sc-barres">${c.mots.map(([m]) => `<div class="sc-barre"><span>${m}</span><i><u></u></i><output></output></div>`).join("")}</div>
      ${curseur("sc-t", "Température", 0.2, 2, 0.05, 0.4)}
      <h3>20 tirages</h3><div class="sc-tirages" id="sc-20"></div>`;
    const t = b.querySelector("#sc-t"), probas = () => { const e = c.mots.map(([, l]) => Math.exp(l / t.value)), s = e.reduce((a, x) => a + x); return e.map((x) => x / s); };
    const maj = () => {
      const p = probas(); b.querySelector("#sc-t-v").textContent = (+t.value).toFixed(2).replace(".", ",");
      b.querySelectorAll(".sc-barre").forEach((x, i) => { x.querySelector("u").style.width = p[i] * 100 + "%"; x.querySelector("output").textContent = Math.round(p[i] * 100) + " %"; });
      // Tirages réguliers plutôt qu'aléatoires, pour voir l'effet du réglage et non du hasard
      b.querySelector("#sc-20").innerHTML = Array.from({ length: 20 }, (_, i) => { let r = ((i * 7) % 20 + 0.5) / 20, j = 0; while (r > p[j] && j < p.length - 1) r -= p[j++]; return `<span class="t${j}">${c.mots[j][0]}</span>`; }).join("");
    };
    t.addEventListener("input", maj); maj();
    return {
      verifier: () => { const p = Math.round(probas()[0] * 100); return p >= c.cible[0] && p <= c.cible[1] ? { ok: true, msg: `« ${c.mots[0][0]} » sort ${p} % du temps : les autres mots ont leur chance.` } : { msg: p > c.cible[1] ? `Encore ${p} % : trop prévisible.` : `Seulement ${p} % : trop de hasard.` }; },
      resoudre: () => { t.value = 1.25; maj(); },
    };
  };

  /* ---------- Jours 4 et 30 : choisir ce qui tient ---------- */
  T.sac = (b, c) => {
    const cartesHtml = c.choix.map(([n, v], i) => carte(n, i, c.max > 10 ? `<small>${v}</small>` : "")).join("");
    b.innerHTML = `<div class="sc-jauge"><i id="sc-j"></i></div><p class="sc-compte" id="sc-n"></p><div class="sc-zone sc-pile" aria-label="Choisi"></div><h3>Disponible</h3><div class="sc-zone sc-lignes">${cartesHtml}</div>`;
    const z = [...b.querySelectorAll(".sc-zone")], pris = () => [...z[0].children].map((x) => c.choix[x.dataset.i]);
    const somme = () => pris().reduce((a, x) => a + x[1], 0);
    const maj = () => { const s = somme(); b.querySelector("#sc-j").style.width = Math.min(100, s / c.max * 100) + "%"; b.querySelector(".sc-jauge").classList.toggle("trop", s > c.max); b.querySelector("#sc-n").textContent = `${s} / ${c.max} ${c.unite}`; };
    const k = cartes(b, z, maj); maj();
    return {
      verifier: () => { const p = pris(), manque = c.choix.filter((x) => x[2]).length - p.filter((x) => x[2]).length, trop = p.filter((x) => !x[2]);
        if (somme() > c.max) return { msg: `Ça déborde de ${somme() - c.max} ${c.unite}.` };
        if (trop.length) return { msg: `« ${trop[0][0]} » n'aide pas ici.` };
        return manque ? { msg: `Il manque encore ${manque} élément${manque > 1 ? "s" : ""}.` } : { ok: true, msg: "Tout l'utile, rien de superflu." }; },
      resoudre: () => k.toutes.forEach((x) => { const bon = !!c.choix[x.dataset.i][2]; if (bon !== z[0].contains(x)) k.poser(x, z[bon ? 0 : 1]); }),
    };
  };

  /* ---------- Jour 5 : tracer une phrase dans un graphe ---------- */
  T.graphe = (b, c) => {
    const N = c.noeuds, l = 34;
    const lien = ([x, y]) => { const [x1, y1] = N[x], [x2, y2] = N[y], a = Math.atan2(y2 - y1, x2 - x1); return `<path data-l="${x}>${y}" d="M${x1 + Math.cos(a) * 46} ${y1 + Math.sin(a) * 30}L${x2 - Math.cos(a) * 50} ${y2 - Math.sin(a) * 34}" marker-end="url(#sc-f)"/>`; };
    b.innerHTML = `<h3>Phrases lues</h3><div class="sc-lignes">${c.lus.map((x) => `<span class="sc-fixe">${x}</span>`).join("")}</div>` + svg(`<defs><marker id="sc-f" viewBox="0 0 8 8" refX="6" refY="4" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0L8 4L0 8z" fill="context-stroke"/></marker></defs>
      <g class="sc-liens">${c.liens.map(lien).join("")}</g>${Object.entries(N).map(([n, [x, y]]) => `<g class="sc-noeud" data-n="${n}" tabindex="0" role="button" aria-label="${n}"><rect x="${x - 42}" y="${y - l / 2 - 4}" width="84" height="${l + 8}" rx="10"/><text x="${x}" y="${y + 5}">${n}</text></g>`).join("")}`, 260, "Mots reliés") + `<p class="sc-phrase" id="sc-p" aria-live="polite"></p>`;
    let ch = []; const s = b.querySelector("svg"), relie = (x, y) => c.liens.some((k) => k[0] === x && k[1] === y);
    const maj = () => { b.querySelectorAll(".sc-noeud").forEach((g) => g.classList.toggle("pris", ch.includes(g.dataset.n))); b.querySelectorAll("[data-l]").forEach((p) => { const [x, y] = p.dataset.l.split(">"); p.classList.toggle("pris", ch.some((n, i) => n === x && ch[i + 1] === y)); }); b.querySelector("#sc-p").textContent = ch.join(" ") || "Touche un prénom, puis suis les flèches"; };
    const ajoute = (n) => { if (ch.at(-1) === n) return; ch = ch.length && relie(ch.at(-1), n) ? [...ch, n] : [n]; maj(); };
    s.style.touchAction = "none"; let tient = false;
    s.addEventListener("pointerdown", (e) => { const g = e.target.closest(".sc-noeud"); if (g) { tient = true; ajoute(g.dataset.n); } });
    s.addEventListener("pointermove", (e) => { if (!tient) return; const g = document.elementFromPoint(e.clientX, e.clientY)?.closest?.(".sc-noeud"); if (g && ch.length && relie(ch.at(-1), g.dataset.n)) ajoute(g.dataset.n); });
    ["pointerup", "pointercancel", "pointerleave"].forEach((t) => s.addEventListener(t, () => { tient = false; }));
    s.addEventListener("keydown", (e) => { const g = e.target.closest(".sc-noeud"); if (g && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); ajoute(g.dataset.n); } });
    maj();
    return {
      verifier: () => { const p = ch.join(" "); return ch.length < 3 ? { msg: "Il faut un prénom, un verbe et une ville." } : c.lus.includes(p) ? { msg: "Cette phrase a été lue telle quelle." } : { ok: true, msg: `« ${p} » : plausible, jamais lue, peut-être fausse.` }; },
      resoudre: () => { ch = ["Ana", "habite", "Québec"]; maj(); },
    };
  };

  /* ---------- Jour 6 : orienter un vecteur ---------- */
  T.plan = (b, c) => {
    const O = [40, 236], R = 200, pt = (a, r = R) => [O[0] + r * Math.cos(a * Math.PI / 180), O[1] - r * Math.sin(a * Math.PI / 180)];
    let a = c.depart, r = 170; const decal = 14; // laisse voir la flèche au-delà de la verticale
    O[0] += decal * 4;
    const cos = (x) => Math.cos((a - x) * Math.PI / 180);
    b.innerHTML = svg(`<path class="sc-axe" d="M20 ${O[1]}H350M${O[0]} 14V250"/>${c.fixes.map(([n, x]) => { const [px, py] = pt(x); return `<line class="sc-fleche" x1="${O[0]}" y1="${O[1]}" x2="${px}" y2="${py}"/><circle class="sc-pt" cx="${px}" cy="${py}" r="6"/><text x="${px + 10}" y="${py - 8}">${n}</text>`; }).join("")}
      <path class="sc-arc" id="sc-arc"/><line class="sc-fleche mobile" id="sc-l" x1="${O[0]}" y1="${O[1]}"/><g id="sc-h" class="sc-poignee" aria-label="Déplacer ${c.mobile}"><circle r="26" class="sc-prise"/><circle r="13"/><text y="-20">${c.mobile}</text></g>`, 260, "Carte du sens") +
      `<div class="sc-barres">${c.fixes.map(([n]) => `<div class="sc-barre large"><span>${n}</span><i><u></u></i><output></output></div>`).join("")}</div>`;
    const s = b.querySelector("svg"), maj = () => {
      const [x, y] = pt(a, r); b.querySelector("#sc-h").setAttribute("transform", `translate(${x} ${y})`); const l = b.querySelector("#sc-l"); l.setAttribute("x2", x); l.setAttribute("y2", y);
      const [p, q] = [pt(c.fixes[0][1], 54), pt(a, 54)]; b.querySelector("#sc-arc").setAttribute("d", `M${p}A54 54 0 0 ${a > c.fixes[0][1] ? 0 : 1} ${q}`);
      b.querySelectorAll(".sc-barre").forEach((e, i) => { const v = cos(c.fixes[i][1]); e.querySelector("u").style.width = Math.max(0, v) * 100 + "%"; e.querySelector("output").textContent = v.toFixed(2).replace(".", ","); });
    };
    poignee(s, b.querySelector("#sc-h"), () => pt(a, r), (x, y) => { a = borne(Math.atan2(O[1] - y, x - O[0]) * 180 / Math.PI, 2, 110); r = borne(Math.hypot(x - O[0], y - O[1]), 90, 205); maj(); });
    maj();
    return {
      verifier: () => { const [x, y] = c.fixes.map((f) => cos(f[1])); return x < 0.95 ? { msg: `Cosinus avec ${c.fixes[0][0]} : ${x.toFixed(2).replace(".", ",")}. Vise 0,95 ou plus.` } : y > 0.35 ? { msg: `Encore trop proche de ${c.fixes[1][0]}.` } : { ok: true, msg: "Même direction : sens proche. La longueur de la flèche n'y change rien." }; },
      resoudre: () => { a = 26; maj(); },
    };
  };

  /* ---------- Ranger des cartes ---------- */
  T.tri = (b, c) => {
    const o = melange(c.cartes.length, 11);
    b.innerHTML = `<div class="sc-zone sc-lignes sc-main" aria-label="À ranger">${o.map((i) => carte(c.cartes[i][0], i)).join("")}</div>${c.score ? `<p class="sc-compte" id="sc-s"></p>` : ""}
      <div class="sc-bacs n${c.bacs.length}">${c.bacs.map((n, i) => `<div class="sc-bac"><button type="button" data-zone="${i + 1}">${n}</button><div class="sc-zone"></div></div>`).join("")}</div>`;
    if (c.code) b.classList.add("code");
    const z = [...b.querySelectorAll(".sc-zone")];
    const maj = () => { if (c.score) b.querySelector("#sc-s").textContent = `Score du système : ${z[1].children.length} / ${c.cartes.length}`; };
    const k = cartes(b, z, maj); maj();
    return {
      verifier: () => { if (z[0].children.length) return { msg: `Il reste ${z[0].children.length} carte${z[0].children.length > 1 ? "s" : ""} à ranger.` };
        const f = k.toutes.filter((x) => k.zoneDe(x) - 1 !== c.cartes[x.dataset.i][1]); f.forEach((x) => x.classList.add("faux"));
        return f.length ? { msg: `${f.length} carte${f.length > 1 ? "s" : ""} au mauvais endroit.` } : { ok: true, msg: c.score ? `Score : ${z[1].children.length} sur ${c.cartes.length}. « Deux semaines » vaut bien « 14 jours ».` : "Tout est à sa place." }; },
      resoudre: () => k.toutes.forEach((x) => { const v = z[c.cartes[x.dataset.i][1] + 1]; if (!v.contains(x)) k.poser(x, v); }),
    };
  };

  /* ---------- Jour 9 : couvrir tous les cas ---------- */
  T.couverture = (b, c) => {
    const pos = [[130, 128], [180, 118], [228, 132]], pts = c.groupes.flatMap((g) => g[1]);
    b.innerHTML = svg(`${pts.map(([x, y]) => `<circle class="sc-pt" cx="${x}" cy="${y}" r="7"/>`).join("")}${c.groupes.map(([n, p]) => `<text class="doux" x="${p.reduce((a, q) => a + q[0], 0) / p.length}" y="${Math.max(...p.map((q) => q[1])) + 28}" text-anchor="middle">${n}</text>`).join("")}
      ${pos.map((_, i) => `<g class="sc-poignee" data-p="${i}" aria-label="Exemple ${i + 1}"><circle class="sc-halo" r="${c.rayon}"/><circle r="13"/><text class="dedans" y="5">${i + 1}</text></g>`).join("")}`, 260, "Messages possibles") + `<p class="sc-compte" id="sc-n"></p>`;
    const s = b.querySelector("svg"), couvert = (p) => pos.some((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) <= c.rayon);
    const maj = () => { b.querySelectorAll("[data-p]").forEach((g, i) => g.setAttribute("transform", `translate(${pos[i]})`)); b.querySelectorAll(".sc-pt").forEach((e, i) => e.classList.toggle("pris", couvert(pts[i]))); b.querySelector("#sc-n").textContent = `${pts.filter(couvert).length} / ${pts.length} messages couverts`; };
    b.querySelectorAll("[data-p]").forEach((g, i) => poignee(s, g, () => pos[i], (x, y) => { pos[i] = [borne(x, 14, 346), borne(y, 14, 246)]; maj(); })); maj();
    return {
      verifier: () => { const n = pts.filter((p) => !couvert(p)).length; return n ? { msg: `${n} message${n > 1 ? "s" : ""} sans exemple proche.` } : { ok: true, msg: "Trois exemples variés couvrent les trois familles." }; },
      resoudre: () => { c.groupes.forEach((g, i) => { pos[i] = [0, 1].map((d) => g[1].reduce((a, q) => a + q[d], 0) / g[1].length); }); maj(); },
    };
  };

  /* ---------- Remettre en ordre (étapes ou lignes de code) ---------- */
  T.ordre = (b, c) => {
    const E = c.etapes, o = c.melange || melange(E.length, 5);
    b.innerHTML = `${c.tete ? `<pre class="sc-tete">${esc(c.tete)}</pre>` : ""}<ol class="sc-ordre${c.lignes ? " lignes" : ""}">${o.map((i) => `<li tabindex="0" role="button" aria-label="${esc(E[i].trim())}. Flèches haut et bas pour déplacer." data-i="${i}"><span class="sc-grip" aria-hidden="true"></span><span class="t">${esc(E[i])}</span></li>`).join("")}</ol>`;
    const ol = b.querySelector("ol"), li = [...ol.children], suite = () => [...ol.children].map((x) => E[x.dataset.i]);
    const net = () => li.forEach((x) => x.classList.remove("faux"));
    li.forEach((x) => {
      let y0 = 0;
      // Lignes de code : on glisse par la poignée, le reste de la ligne laisse défiler la page
      glisser(c.lignes ? x.querySelector(".sc-grip") : x, {
        debut: () => { y0 = 0; },
        bouge(e, dx, dy) {
          net(); x.classList.add("tenue");
          const s0 = window.scrollY, bord = e.clientY < 90 ? -12 : e.clientY > innerHeight - 150 ? 12 : 0; // près du bord, la page suit
          if (bord) { window.scrollBy(0, bord); y0 -= window.scrollY - s0; }
          x.style.transform = `translateY(${dy - y0}px)`;
          const autres = li.filter((q) => q !== x), m = x.getBoundingClientRect(), centre = m.top + m.height / 2;
          const p = x.previousElementSibling, s = x.nextElementSibling, passe = (v, place) => { const t = x.offsetTop; anime(autres, () => ol.insertBefore(v, place)); /* on bouge la voisine : déplacer x ferait perdre le doigt */ y0 += x.offsetTop - t; x.style.transform = `translateY(${dy - y0}px)`; };
          if (p) { const r = p.getBoundingClientRect(); if (centre < r.top + r.height / 2) return passe(p, s); }
          if (s) { const r = s.getBoundingClientRect(); if (centre > r.top + r.height / 2) passe(s, x); }
        },
        fin() { x.classList.remove("tenue"); x.style.transform = ""; },
      });
      x.addEventListener("keydown", (e) => {
        const v = e.key === "ArrowUp" ? x.previousElementSibling : e.key === "ArrowDown" ? x.nextElementSibling : null;
        if (v) { e.preventDefault(); net(); anime(li, () => ol.insertBefore(x, e.key === "ArrowUp" ? v : v.nextElementSibling)); x.focus(); }
      });
    });
    return {
      suite,
      verifier: () => { const f = [...ol.children].filter((x, i) => E[x.dataset.i] !== E[i]); f.forEach((x) => x.classList.add("faux")); return f.length ? { msg: `${f.length} étapes mal placées.` } : { ok: true, msg: "Chaque étape a ce dont elle a besoin." }; },
      resoudre: () => anime(li, () => E.forEach((_, i) => ol.append(li.find((x) => +x.dataset.i === i)))),
    };
  };

  /* ---------- Jour 13 : placer un seuil ---------- */
  T.seuil = (b, c) => {
    const X = (v) => 24 + v * 312; let v = 0.3;
    const pts = [...c.justes.map((p) => [p, 1]), ...c.fausses.map((p) => [p, 0])];
    b.innerHTML = svg(`<rect id="sc-g" class="sc-gauche" x="0" y="20" height="150" rx="0"/><line class="sc-axe" x1="24" x2="336" y1="170" y2="170"/><text class="doux" x="24" y="194">peu sûr</text><text class="doux" x="336" y="194" text-anchor="end">très sûr</text>
      ${pts.map(([p, j]) => j ? `<circle class="sc-juste" cx="${X(p)}" cy="126" r="10"/>` : `<path class="sc-faux" d="M${X(p) - 8} 62l16 16m0-16l-16 16"/>`).join("")}<text class="doux" x="336" y="46" text-anchor="end">réponses fausses</text><text class="doux" x="336" y="156" text-anchor="end">réponses justes</text>
      <g id="sc-h" class="sc-poignee" aria-label="Limite de confiance"><rect class="sc-prise" x="-24" y="14" width="48" height="166"/><path class="sc-tige" d="M0 20V170"/><circle cy="20" r="13"/></g>`, 204, "Réponses selon la confiance") + `<div class="sc-duo"><p>Transféré à une personne <b id="sc-a"></b></p><p>Envoyé automatiquement <b id="sc-e"></b></p></div>`;
    const env = () => pts.filter((p) => p[0] >= v), maj = () => { b.querySelector("#sc-h").setAttribute("transform", `translate(${X(v)} 0)`); b.querySelector("#sc-g").setAttribute("width", X(v)); b.querySelector("#sc-e").textContent = env().length; b.querySelector("#sc-a").textContent = pts.length - env().length; };
    poignee(b.querySelector("svg"), b.querySelector("#sc-h"), () => [X(v), 20], (x) => { v = borne((x - 24) / 312, 0, 1); maj(); }); maj();
    return {
      verifier: () => { const e = env(), f = e.filter((p) => !p[1]).length, j = e.length - f; return f ? { msg: `${f} réponse${f > 1 ? "s" : ""} fausse${f > 1 ? "s" : ""} serai${f > 1 ? "en" : ""}t envoyée${f > 1 ? "s" : ""}.` } : j < c.minimum ? { msg: "Aucune erreur, mais tu transfères des réponses justes pour rien." } : { ok: true, msg: "Aucune erreur envoyée. Une bonne réponse est transférée : c'est le prix de la prudence." }; },
      resoudre: () => { v = 0.585; maj(); },
    };
  };

  /* ---------- Jour 16 : découper un texte ---------- */
  T.decoupe = (b, c) => {
    const M = c.mots.split(" ");
    b.innerHTML = `<p class="sc-texte">${M.map((m, i) => `<span class="${i >= c.idee[0] && i <= c.idee[1] ? "idee" : ""}">${m}</span>`).join(" ")}</p>${curseur("sc-t", "Mots par morceau", 4, 10, 1, 5)}${curseur("sc-r", "Mots répétés", 0, 5, 1, 0)}<ol class="sc-morceaux" id="sc-m"></ol>`;
    const t = b.querySelector("#sc-t"), r = b.querySelector("#sc-r");
    const coupe = () => { const o = []; for (let d = 0, pas = Math.max(1, t.value - r.value); d < M.length; d += pas) { o.push([d, Math.min(M.length, d + +t.value) - 1]); if (d + +t.value >= M.length) break; } return o; };
    const bon = (x) => x[0] <= c.idee[0] && x[1] >= c.idee[1];
    const maj = () => { if (+r.value >= +t.value) r.value = t.value - 1; b.querySelector("#sc-t-v").textContent = t.value; b.querySelector("#sc-r-v").textContent = r.value;
      b.querySelector("#sc-m").innerHTML = coupe().map((x) => `<li class="${bon(x) ? "bon" : ""}">${M.slice(x[0], x[1] + 1).map((m, i) => `<span class="${x[0] + i >= c.idee[0] && x[0] + i <= c.idee[1] ? "idee" : ""}">${m}</span>`).join(" ")}</li>`).join(""); };
    [t, r].forEach((x) => x.addEventListener("input", maj)); maj();
    return {
      verifier: () => !coupe().some(bon) ? { msg: "La règle est encore coupée en deux." } : +t.value > c.max ? { msg: `Ça marche, mais essaie avec ${c.max} mots au plus par morceau.` } : { ok: true, msg: "La règle tient entière dans un morceau, sans tout alourdir." },
      resoudre: () => { t.value = 8; r.value = 3; maj(); },
    };
  };

  /* ---------- Jour 17 : question et zone de recherche ---------- */
  T.rayon = (b, c) => {
    let [x, y, r] = c.depart;
    b.innerHTML = svg(`<g id="sc-q"><circle class="sc-halo" id="sc-z"/></g>${c.bons.map((p) => `<rect class="sc-doc bon" x="${p[0] - 8}" y="${p[1] - 10}" width="16" height="20" rx="3"/>`).join("")}${c.autres.map((p) => `<rect class="sc-doc" x="${p[0] - 8}" y="${p[1] - 10}" width="16" height="20" rx="3"/>`).join("")}
      <g id="sc-h" class="sc-poignee" aria-label="Question"><circle class="sc-prise" r="24"/><circle r="13"/><text class="dedans" y="5">?</text></g><g id="sc-b" class="sc-poignee" aria-label="Taille de la zone"><circle class="sc-prise" r="22"/><circle r="8"/></g>`, 260, "Passages selon leur sens") + `<p class="sc-legende"><span class="bon">Vacances</span><span>Autres sujets</span></p><p class="sc-compte" id="sc-n"></p>`;
    const s = b.querySelector("svg"), dans = (p) => Math.hypot(p[0] - x, p[1] - y) <= r;
    const maj = () => { b.querySelector("#sc-q").setAttribute("transform", `translate(${x} ${y})`); b.querySelector("#sc-h").setAttribute("transform", `translate(${x} ${y})`); b.querySelector("#sc-b").setAttribute("transform", `translate(${x + r * 0.7071} ${y + r * 0.7071})`); b.querySelector("#sc-z").setAttribute("r", r);
      [...c.bons, ...c.autres].forEach((p, i) => b.querySelectorAll(".sc-doc")[i].classList.toggle("pris", dans(p))); b.querySelector("#sc-n").textContent = `${c.bons.filter(dans).length} bons passages, ${c.autres.filter(dans).length} hors sujet`; };
    poignee(s, b.querySelector("#sc-h"), () => [x, y], (a, d) => { x = borne(a, 14, 346); y = borne(d, 14, 246); maj(); });
    poignee(s, b.querySelector("#sc-b"), () => [x + r * 0.7071, y + r * 0.7071], (a, d) => { r = borne(((a - x) + (d - y)) / 1.4142, 18, 150); maj(); });
    maj();
    return {
      verifier: () => { const n = c.autres.filter(dans).length, m = c.bons.length - c.bons.filter(dans).length; return m ? { msg: `Il manque ${m} bon${m > 1 ? "s" : ""} passage${m > 1 ? "s" : ""}.` } : n ? { msg: `${n} passage${n > 1 ? "s" : ""} hors sujet dans la zone.` } : { ok: true, msg: "Une question bien placée et une zone juste : tout le signal, aucun bruit." }; },
      resoudre: () => { [x, y, r] = [243, 101, 42]; maj(); },
    };
  };

  /* ---------- Tirer des liens ---------- */
  function liens(b, { gauche, droite, centre }, ajouter) {
    const H = Math.max(gauche.length, droite.length) * 64 + 8, y = (i, n) => H / 2 + (i - (n - 1) / 2) * 64;
    const boite = (n, x, yy, w, id) => { const m = n.split(" "), l = [""]; m.forEach((q) => { if ((l.at(-1) + " " + q).trim().length > (centre ? 12 : 17)) l.push(q); else l[l.length - 1] = (l.at(-1) + " " + q).trim(); }); if (!l[0]) l.shift(); return `<g class="sc-borne" data-b="${id}" tabindex="0" role="button" aria-label="${esc(n)}"><rect x="${x}" y="${yy - 26}" width="${w}" height="52" rx="10"/>${l.map((q, i) => `<text x="${x + w / 2}" y="${yy + 5 + (i - (l.length - 1) / 2) * 15}">${esc(q)}</text>`).join("")}</g>`; };
    const w = centre ? 92 : 138, P = {};
    gauche.forEach((_, i) => { P["g" + i] = [4 + w, y(i, gauche.length)]; }); droite.forEach((_, i) => { P["d" + i] = [356 - w, y(i, droite.length)]; }); if (centre) P.c = [180, H / 2];
    b.innerHTML = svg(`<g id="sc-l"></g><path id="sc-t" class="sc-cable"/>${gauche.map((n, i) => boite(n, 4, y(i, gauche.length), w, "g" + i)).join("")}${droite.map((n, i) => boite(n, 356 - w, y(i, droite.length), w, "d" + i)).join("")}${centre ? `<g class="sc-borne centre" data-b="c" tabindex="0" role="button" aria-label="${centre}"><circle cx="180" cy="${H / 2}" r="30"/><text x="180" y="${H / 2 + 5}">${centre}</text></g>` : ""}`, H, "Relie les éléments");
    const s = b.querySelector("svg"); s.style.touchAction = "none"; let dep = null;
    const trait = (p, q) => `M${p}C${(p[0] + q[0]) / 2} ${p[1]} ${(p[0] + q[0]) / 2} ${q[1]} ${q}`;
    const marque = (id) => { dep = id; b.querySelectorAll("[data-b]").forEach((g) => g.classList.toggle("choisie", g.dataset.b === id)); };
    const essai = (id) => { if (dep && dep !== id && dep[0] !== id[0]) { ajouter(dep, id); marque(null); } else marque(dep === id ? null : id); };
    let tient = null, bouge = false;
    s.addEventListener("pointerdown", (e) => { const g = e.target.closest("[data-b]"); if (!g) return marque(null); tient = g.dataset.b; bouge = false; });
    s.addEventListener("pointermove", (e) => { if (!tient) return; const p = dansSvg(s, e), q = P[tient]; if (!bouge && Math.hypot(p[0] - q[0], p[1] - q[1]) < 10) return; bouge = true; b.querySelector("#sc-t").setAttribute("d", trait(q, p)); });
    const lache = (e) => { if (!tient) return; const g = document.elementFromPoint(e.clientX, e.clientY)?.closest?.("[data-b]"), d = tient; tient = null; b.querySelector("#sc-t").removeAttribute("d"); if (g && g.dataset.b !== d) { marque(d); essai(g.dataset.b); } else if (g) essai(d); };
    s.addEventListener("pointerup", lache); s.addEventListener("pointercancel", () => { tient = null; b.querySelector("#sc-t").removeAttribute("d"); });
    s.addEventListener("keydown", (e) => { const g = e.target.closest("[data-b]"); if (g && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); essai(g.dataset.b); } });
    return { dessine: (l, faux = []) => { b.querySelector("#sc-l").innerHTML = l.map(([p, q], i) => `<path class="sc-cable${faux.includes(i) ? " faux" : ""}" d="${trait(P[p], P[q])}"/><path class="sc-flux" d="${trait(P[p], P[q])}"/>`).join(""); } };
  }
  T.relier = (b, c) => {
    let l = [];
    const k = liens(b, c, (p, q) => { const [g, d] = p[0] === "g" ? [p, q] : [q, p]; l = [...l.filter((x) => x[0] !== g), [g, d]]; k.dessine(l); });
    const juste = ([g, d]) => c.paires[g.slice(1)] === +d.slice(1);
    return {
      verifier: () => { const f = l.map((x, i) => juste(x) ? -1 : i).filter((i) => i >= 0); k.dessine(l, f); return f.length ? { msg: `${f.length} lien${f.length > 1 ? "s" : ""} à revoir.` } : l.length < c.gauche.length ? { msg: "Relie chaque élément de gauche." } : { ok: true, msg: "Tous les liens sont justes." }; },
      resoudre: () => { l = c.paires.map((d, g) => ["g" + g, "d" + d]); k.dessine(l); },
    };
  };
  T.hub = (b, c) => {
    let l = []; const n = document.createElement("p"); n.className = "sc-compte";
    const maj = () => { k.dessine(l); n.textContent = `${l.length} câble${l.length > 1 ? "s" : ""} sur ${c.max}`; };
    const k = liens(b, c, (p, q) => { const i = l.findIndex((x) => x.includes(p) && x.includes(q)); if (i >= 0) l.splice(i, 1); else l.push([p, q]); maj(); });
    b.append(n); const r = document.createElement("button"); r.type = "button"; r.className = "sc-lien"; r.textContent = "Tout débrancher"; r.onclick = () => { l = []; maj(); }; b.append(r); maj();
    const a = (p, q) => l.some((x) => x.includes(p) && x.includes(q));
    return {
      verifier: () => { let m = 0; c.gauche.forEach((_, g) => c.droite.forEach((_, d) => { if (!a("g" + g, "d" + d) && !(a("g" + g, "c") && a("c", "d" + d))) m++; })); return m ? { msg: `${m} trajet${m > 1 ? "s" : ""} encore impossible${m > 1 ? "s" : ""}.` } : l.length > c.max ? { msg: `Ça marche avec ${l.length} câbles. Fais-le avec ${c.max}.` } : { ok: true, msg: "6 câbles au lieu de 9. Avec 10 apps et 10 outils : 20 au lieu de 100." }; },
      resoudre: () => { l = [...c.gauche.map((_, i) => ["g" + i, "c"]), ...c.droite.map((_, i) => ["c", "d" + i])]; maj(); },
    };
  };

  /* ---------- Jour 23 : jouer l'agent ---------- */
  T.agent = (b, c) => {
    const n = c.taille, t = 48, H = n * t + 8; let p, pas, vu;
    b.innerHTML = svg(`<g transform="translate(${(360 - n * t) / 2} 4)">${Array.from({ length: n * n }, (_, i) => `<rect class="sc-case" x="${(i % n) * t + 2}" y="${Math.floor(i / n) * t + 2}" width="${t - 4}" height="${t - 4}" rx="8"/>`).join("")}<g id="sc-d" class="sc-dossier" transform="translate(${c.but_case[0] * t + t / 2} ${c.but_case[1] * t + t / 2})"><path d="M-12-9h9l3 4h12v14h-24z"/></g><g id="sc-h" class="sc-poignee" aria-label="Agent"><circle r="15"/></g></g>`, H, "Bureau à explorer") +
      `<p class="sc-compte" id="sc-n"></p><div class="sc-croix">${[["Haut", 0, -1], ["Gauche", -1, 0], ["Bas", 0, 1], ["Droite", 1, 0]].map(([m, x, y]) => `<button type="button" data-x="${x}" data-y="${y}">${m}</button>`).join("")}</div>`;
    const mur = (x, y) => c.murs.some((m) => m[0] === x && m[1] === y), cases = b.querySelectorAll(".sc-case"), fini = () => p[0] === c.but_case[0] && p[1] === c.but_case[1];
    const maj = () => { [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([x, y]) => vu.add(`${p[0] + x},${p[1] + y}`));
      cases.forEach((e, i) => { const x = i % n, y = Math.floor(i / n), v = vu.has(`${x},${y}`); e.setAttribute("class", "sc-case" + (v ? mur(x, y) ? " mur" : " vue" : "")); });
      b.querySelector("#sc-d").style.display = vu.has(String(c.but_case)) ? "" : "none";
      b.querySelector("#sc-h").style.transform = `translate(${p[0] * t + t / 2}px,${p[1] * t + t / 2}px)`; b.querySelector("#sc-n").textContent = fini() ? `Trouvé en ${pas} actions` : `${c.max - pas} actions restantes`; };
    const debut = (garde) => { p = [...c.depart]; pas = 0; if (!garde) vu = new Set(); maj(); };
    const aller = (x, y) => { if (fini()) return; const q = [p[0] + x, p[1] + y]; if (q.some((v) => v < 0 || v >= n) || mur(...q)) return; p = q; pas++; maj(); if (pas >= c.max && !fini()) setTimeout(() => debut(true), 500); };
    b.querySelectorAll(".sc-croix button").forEach((e) => e.addEventListener("click", () => aller(+e.dataset.x, +e.dataset.y)));
    // Glisser l'agent dans une direction, case par case
    const h = b.querySelector("#sc-h"); let o = [0, 0];
    glisser(h, { debut: () => { o = [0, 0]; }, bouge(e, dx, dy) { const u = b.querySelector("svg").getBoundingClientRect().width / 360 * t, x = dx - o[0], y = dy - o[1]; if (Math.max(Math.abs(x), Math.abs(y)) < u * 0.7) return; const v = Math.abs(x) > Math.abs(y) ? [Math.sign(x), 0] : [0, Math.sign(y)]; o = [o[0] + v[0] * u, o[1] + v[1] * u]; aller(...v); } });
    h.setAttribute("tabindex", "0"); h.addEventListener("keydown", (e) => { const v = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (v) { e.preventDefault(); aller(...v); } });
    debut();
    return { verifier: () => fini() ? { ok: true, msg: `${pas} actions. À chaque tour : observer, choisir, agir.` } : { msg: "Le dossier n'est pas encore trouvé." }, resoudre: () => { p = [...c.but_case]; pas = 8; [[0, 3], [0, 2], [1, 2], [2, 2], [3, 2], [4, 2], [4, 1]].forEach((q) => vu.add(String(q))); maj(); } };
  };

  /* ---------- Jour 25 : limiter les accès ---------- */
  T.acces = (b, c) => {
    const y = (i) => 32 + i * 56, H = c.acces.length * 56 + 8;
    b.innerHTML = svg(`${c.acces.map((_, i) => `<path class="sc-acces" data-f="${i}" d="M92 ${H / 2}C140 ${H / 2} 130 ${y(i)} 176 ${y(i)}"/>`).join("")}<circle class="sc-agent" cx="60" cy="${H / 2}" r="34"/><text x="60" y="${H / 2 + 5}" class="clair">Agent</text>
      ${c.acces.map(([n], i) => `<g class="sc-bascule" data-a="${i}" tabindex="0" role="switch" aria-checked="true" aria-label="${n}"><rect x="176" y="${y(i) - 22}" width="180" height="44" rx="10"/><text x="190" y="${y(i) + 5}" text-anchor="start">${n}</text></g>`).join("")}`, H, "Accès de l'agent") + `<p class="sc-legende2">Touche un accès pour l'activer ou le couper.</p>`;
    const on = c.acces.map(() => true), maj = () => on.forEach((v, i) => { b.querySelector(`[data-a="${i}"]`).setAttribute("aria-checked", v); b.querySelector(`[data-f="${i}"]`).classList.toggle("coupe", !v); b.querySelector(`[data-f="${i}"]`).classList.remove("attaque"); });
    const bascule = (g) => { on[g.dataset.a] = !on[g.dataset.a]; maj(); };
    b.querySelectorAll("[data-a]").forEach((g) => { g.addEventListener("click", () => bascule(g)); g.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); bascule(g); } }); }); maj();
    return {
      verifier: () => { const m = c.acces.findIndex((x, i) => x[1] && !on[i]); if (m >= 0) return { msg: `Sans « ${c.acces[m][0].toLowerCase()} », la tâche est impossible.` };
        const d = c.acces.findIndex((x, i) => !x[1] && on[i]); if (d >= 0) { b.querySelector(`[data-f="${d}"]`).classList.add("attaque"); return { msg: `Un courriel piégé pourrait lui faire « ${c.acces[d][0].toLowerCase()} ».` }; }
        return { ok: true, msg: "Le courriel piégé peut toujours arriver, mais il ne peut plus rien casser." }; },
      resoudre: () => { c.acces.forEach((x, i) => { on[i] = !!x[1]; }); maj(); },
    };
  };

  /* ---------- Jour 27 : le coût qui s'accumule ---------- */
  T.cout = (b, c) => {
    b.innerHTML = `<div class="sc-colonnes" id="sc-c"></div><div class="sc-jauge"><i id="sc-j"></i></div><p class="sc-compte" id="sc-n"></p>${curseur("sc-e", "Étapes", 1, 8, 1, c.etapes)}${curseur("sc-k", "Tokens ajoutés par étape", 500, 3000, 100, c.contexte)}`;
    const e = b.querySelector("#sc-e"), k = b.querySelector("#sc-k"), f = (n) => n.toLocaleString("fr-CA"), total = () => +k.value * e.value * (+e.value + 1) / 2;
    const maj = () => { b.querySelector("#sc-e-v").textContent = e.value; b.querySelector("#sc-k-v").textContent = f(+k.value);
      b.querySelector("#sc-c").innerHTML = Array.from({ length: 8 }, (_, i) => `<div>${i < e.value ? Array.from({ length: i + 1 }, (_, j) => `<i class="${j === i ? "neuf" : ""}" style="height:${k.value / 3000 * 20}px"></i>`).join("") : ""}</div>`).join("");
      const t = total(); b.querySelector("#sc-j").style.width = Math.min(100, t / c.budget * 100) + "%"; b.querySelector(".sc-jauge").classList.toggle("trop", t > c.budget); b.querySelector("#sc-n").textContent = `${f(t)} tokens lus, budget ${f(c.budget)}`; };
    [e, k].forEach((x) => x.addEventListener("input", maj)); maj();
    return {
      verifier: () => +e.value < c.minEtapes ? { msg: `L'agent ne peut pas finir en ${e.value} étapes.` } : +k.value < c.minContexte ? { msg: "Pas assez de contexte pour bien travailler." } : total() > c.budget ? { msg: `Dépassement de ${f(total() - c.budget)} tokens.` } : { ok: true, msg: `${f(total())} tokens. Moins d'étapes et un contexte court, ensemble.` },
      resoudre: () => { e.value = 4; k.value = 1000; maj(); },
    };
  };

  return { monter: (b, c) => { b.className = `sc sc-${c.type}`; return T[c.type](b, c); }, melange };
})();
