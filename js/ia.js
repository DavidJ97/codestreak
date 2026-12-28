/* ============================================================================
   ia.js — « 30 jours d'IA » : la leçon du jour
   ----------------------------------------------------------------------------
   Déroulé, environ 4 minutes : rappels éventuels → problème à manipuler →
   explication → deux questions → fin. Une question ratée revient à la fin.

   Les questions sont ensuite reposées au bon moment grâce à FSRS, l'algorithme
   de répétition espacée proposé dans Anki (js/vendor/ts-fsrs.umd.js, MIT).

   Sauvegarde (clé « ia ») : { fait: {jour: date}, derniere: date, cartes: {id: carte FSRS} }
   ========================================================================== */

const IADaily = (() => {
  const RAPPELS = 2, REVISION = 6;
  const J = () => window.IA.jours;
  const fsrs = FSRS.fsrs({ enable_short_term: false }); // une carte ne revient jamais le jour même
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const $ = (id) => document.getElementById(id);
  const aujourdhui = () => Streak._internals.todayKey();
  let ui, S = null; // S = leçon en cours

  const lire = () => ({ fait: {}, derniere: null, cartes: {}, ...Storage.get("ia", {}) });
  const ecrire = (d) => Storage.set("ia", d);
  const prochain = () => { const f = lire().fait; const i = J().findIndex((_, k) => !(k in f)); return i; };
  const faitAujourdhui = () => lire().derniere === aujourdhui();
  const probleme = (j) => j.scene || { type: "ordre", lignes: true, but: "Remets les lignes en ordre pour que les tests passent.", ...lignes(j.defi) };

  /** Un défi : les lignes du corps à remettre en ordre, l'en-tête reste fixe. */
  function lignes(d) {
    const l = d.solution.split("\n"), k = l.findIndex((x) => x.startsWith("def "));
    const etapes = l.slice(k + 1).filter((x) => x.trim());
    return { tete: l.slice(0, k + 1).join("\n").replace(/\n{2,}/g, "\n\n"), etapes };
  }

  /* ---------- Répétition espacée ---------- */
  function noter(id, juste) {
    const d = lire(), c = d.cartes[id] ? { ...d.cartes[id], due: new Date(d.cartes[id].due), last_review: d.cartes[id].last_review && new Date(d.cartes[id].last_review) } : FSRS.createEmptyCard();
    d.cartes[id] = fsrs.next(c, new Date(), juste ? FSRS.Rating.Good : FSRS.Rating.Again).card;
    ecrire(d);
  }
  const question = (id) => { const [j, q] = id.split("-").map(Number); return J()[j]?.q?.[q]; };
  function dues(max, forcer = false) {
    const fin = new Date(); fin.setHours(23, 59, 59);
    return Object.entries(lire().cartes).filter(([id, c]) => question(id) && (forcer || new Date(c.due) <= fin))
      .sort((a, b) => new Date(a[1].due) - new Date(b[1].due)).slice(0, max).map(([id]) => id);
  }

  /* ======================================================================
     ACCUEIL
     ====================================================================== */
  const jourAffiche = () => { const p = prochain(); return p < 0 ? J().length : p; };
  const libelle = () => prochain() < 0 ? "Réviser" : faitAujourdhui() ? "Prendre de l'avance" : "Résoudre";

  /** En-tête : le jour, le titre, puis la machine. */
  function entete() {
    const p = prochain(), fait = faitAujourdhui(), n = fait && p > 0 ? p - 1 : p;
    const cta = (plus) => `<button class="btn ${plus}" data-action="ia-lancer">${libelle()}</button>`;
    return `
      <header class="ia-tete"><div>
        <p>${p < 0 ? "30 jours sur 30" : fait ? "Demain" : `Jour ${n + 1} sur ${J().length}`}</p>
        <h1>${p < 0 ? "Garde ce que tu as appris" : J()[p].t}</h1></div>${cta("ia-cta-large")}</header>
      <section id="ia-machine" aria-label="La leçon du jour"></section>
      ${cta("ia-cta")}`;
  }
  function machine() {
    const p = prochain(), fait = faitAujourdhui();
    World.mount($("ia-machine"), {
      mode: p < 0 ? "fini" : fait ? "fait" : "attente", day: jourAffiche(), done: Object.keys(lire().fait).length,
      title: p < 0 ? "Révision du jour" : J()[p].t, onDrop: () => ouvrir(p),
    });
  }

  function tour() {
    Tour.mount($("tour"), { faits: Object.keys(lire().fait).map(Number), prochain: prochain(), titres: J().map((j) => j.t) });
  }

  /** Le parcours : 30 blocs, éteints, prêts ou incandescents. */
  function plan() {
    const d = lire(), p = prochain();
    return `<section class="ia-plan"><div class="section-head"><h2>30 jours d'IA</h2><span>${Object.keys(d.fait).length} sur ${J().length}</span></div>
      <div class="ia-sems">${window.IA.semaines.map((w, i) => {
        const a = i * 7, l = J().slice(a, a + 7), ici = p >= a && p < a + 7;
        return `<article class="ia-sem"><h3>${w.nom}<span>${l.filter((_, q) => a + q in d.fait).length}/${l.length}</span></h3>
          <ol>${l.map((x, q) => { const g = a + q, ok = g in d.fait;
            return `<li><button data-action="ia-ouvrir" data-i="${g}" class="${ok ? "ok" : g === p ? "ici" : ""}" ${ok || g === p ? "" : "disabled"} aria-label="Jour ${g + 1} : ${esc(x.t)}${ok ? ", terminé" : ""}" title="${esc(x.t)}">${g + 1}</button></li>`; }).join("")}</ol>
          <p>${ici ? J()[p].t : l.every((_, q) => a + q in d.fait) ? "Semaine terminée" : l[0].t}</p></article>`;
      }).join("")}</div></section>`;
  }

  /* ======================================================================
     LEÇON
     ====================================================================== */
  function ouvrir(i) {
    const revision = i < 0, r = revision ? (dues(REVISION).length ? dues(REVISION) : dues(REVISION, true)) : dues(RAPPELS).filter((id) => !id.startsWith(i + "-"));
    const j = J()[i], etapes = r.map((id) => ({ type: "q", id, rappel: true }));
    if (!revision) {
      etapes.push({ type: "scene" }, { type: "idee" });
      (j.q || []).slice(0, 2).forEach((_, q) => etapes.push({ type: "q", id: `${i}-${q}` }));
    }
    etapes.push({ type: "fin" });
    S = { i, j, revision, etapes, k: 0, erreurs: 0, vues: new Set() };
    Chat.setContext("30 jours d'IA", revision ? "Révision" : j.t);
    ui.setChrome({ focus: true });
    if (j?.defi) AtelierRunner.preload();
    etape();
  }

  const fermer = () => { S = null; App.goPage("home"); };

  /** Une étape = un écran : contenu au centre, une seule action en bas. */
  function etape() {
    const e = S.etapes[S.k], pct = (S.k / (S.etapes.length - 1)) * 100;
    ui.view.innerHTML = `
      <div class="ia-haut"><button data-action="ia-fermer">Quitter</button><div class="ia-prog" role="progressbar" aria-label="Avancement" aria-valuenow="${Math.round(pct)}"><i style="width:${pct}%"></i></div></div>
      <div class="ia-corps ${e.type}" id="ia-corps"></div><div class="ia-bas" id="ia-bas"></div>`;
    window.scrollTo(0, 0);
    ({ q: ecranQuestion, scene: ecranScene, idee: ecranIdee, fin: ecranFin })[e.type](e);
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches && S.k) $("ia-corps").animate([{ opacity: 0, transform: "translateX(28px)" }, { opacity: 1, transform: "none" }], { duration: 260, easing: "cubic-bezier(.2,.8,.2,1)" });
  }
  const suivant = () => { S.k++; etape(); };

  function bas({ etat = "", msg = "", action, nom, second = "" }) {
    $("ia-bas").className = "ia-bas " + etat;
    $("ia-bas").innerHTML = `<div><p role="status">${msg}</p>${second}<button class="btn" id="ia-ok">${nom}</button></div>`;
    $("ia-ok").addEventListener("click", action);
  }

  function ecranScene() {
    const c = probleme(S.j), corps = $("ia-corps");
    corps.innerHTML = `<h1>${c.but}</h1>${S.j.defi ? `<div class="ia-consigne">${S.j.defi.consigne}</div>` : ""}<div id="ia-scene"></div>`;
    const sc = Scenes.monter($("ia-scene"), S.j.defi ? { ...c, melange: melangeLignes(c.etapes) } : c), moi = S;
    let essais = 0;
    const reussi = (msg) => { $("ia-scene").inert = true; bas({ etat: "ok", msg, nom: "Continuer", action: suivant }); };
    const rate = (msg) => {
      essais++; S.erreurs++;
      pret("ko", msg + (essais === 2 && c.aide ? ` ${c.aide}` : ""), essais >= 3);
    };
    const verifier = async () => {
      if (!S.j.defi) { const r = sc.verifier(); return r.ok ? reussi(r.msg) : rate(r.msg); }
      $("ia-ok").disabled = true; $("ia-ok").textContent = "Exécution…";
      let r;
      try { r = await AtelierRunner.run({ avant: "", code: `${c.tete}\n${sc.suite().join("\n")}\n`, tests: S.j.defi.tests, noms: AtelierExport.testNames(S.j.defi.tests) }); }
      catch (e) { // hors ligne : on compare à la solution
        const v = sc.verifier(); if (S !== moi || !$("ia-ok")) return; return v.ok ? reussi("Ordre correct. Python n'a pas pu se charger pour lancer les tests.") : rate(v.msg);
      }
      if (S !== moi || !$("ia-ok")) return;
      const ko = r.tests.filter((t) => !t.ok);
      if (r.erreur) return rate(esc(r.erreur));
      return ko.length ? rate(`Test raté : ${esc(ko[0].nom.toLowerCase())}.`) : reussi(`${r.tests.length} tests Python réussis.`);
    };
    const pret = (etat = "", msg = "", aide = false) => {
      bas({ etat, msg, nom: "Vérifier", action: verifier, second: aide ? `<button class="btn btn-line" id="ia-sol">Montrer</button>` : "" });
      $("ia-sol")?.addEventListener("click", () => { sc.resoudre(); reussi("Voici une solution. Prends le temps de voir pourquoi elle marche."); });
    };
    pret();
  }
  /** Mélange des lignes qui n'est jamais déjà la solution. */
  const melangeLignes = (l) => { const o = Scenes.melange(l.length, 13); return o.every((x, i) => x === i) ? o.reverse() : o; };

  function ecranIdee() {
    const j = S.j, code = j.defi ? j.defi.solution : j.essai?.code;
    $("ia-corps").innerHTML = `<h1>${j.t}</h1><div class="ia-idee">${j.idee}</div>
      ${code ? `<details class="ia-code"><summary>${j.defi ? "Voir la fonction complète" : "Le même principe en Python"}</summary><pre><code>${ui.highlight(code, "python")}</code></pre>${j.defi ? "" : `<button class="btn btn-line btn-sm" id="ia-run">Exécuter</button><pre id="ia-out" hidden></pre>`}</details>` : ""}
      <p class="ia-src"><a href="${j.src}" target="_blank" rel="noopener">Approfondir dans le cours ouvert de Microsoft</a></p>`;
    $("ia-run")?.addEventListener("click", async (e) => {
      const o = $("ia-out"), b = e.target; o.hidden = false; o.textContent = "Python se charge…"; b.disabled = true;
      try { const r = await AtelierRunner.run({ avant: "", code }); o.textContent = r.erreur || r.sortie; } catch (x) { o.textContent = "Python n'a pas pu se charger. Vérifie ta connexion."; }
      b.disabled = false;
    });
    bas({ nom: "Continuer", action: suivant });
  }

  function ecranQuestion(e) {
    const [enonce, choix, pourquoi] = question(e.id), moi = S;
    const o = [0, 1, 2].sort(() => Math.random() - 0.5);
    $("ia-corps").innerHTML = `${e.rappel ? `<p class="ia-pos">Rappel du jour ${+e.id.split("-")[0] + 1}</p>` : ""}<h1>${enonce}</h1><div class="ia-choix">${o.map((c) => `<button data-c="${c}">${choix[c]}</button>`).join("")}</div>`;
    $("ia-bas").innerHTML = "";
    $("ia-corps").querySelectorAll("[data-c]").forEach((b) => b.addEventListener("click", () => {
      if (S !== moi) return;
      const juste = b.dataset.c === "0";
      $("ia-corps").querySelectorAll("[data-c]").forEach((x) => { x.disabled = true; if (x.dataset.c === "0") x.classList.add("juste"); });
      if (!juste) { b.classList.add("faux"); S.erreurs++; S.etapes.splice(-1, 0, { ...e }); } // reposée à la fin
      if (!S.vues.has(e.id)) { S.vues.add(e.id); noter(e.id, juste); }                      // seul le premier essai compte
      bas({ etat: juste ? "ok" : "ko", msg: `${juste ? "Exact." : "Pas tout à fait."} ${pourquoi}`, nom: "Continuer", action: suivant });
      $("ia-ok").focus({ preventScroll: true });
    }));
  }

  function ecranFin() {
    const d = lire(), avant = Streak.practicedToday(), deja = S.i in d.fait;
    let r;
    if (S.revision) r = Streak.award("ia-revision:" + aujourdhui(), 10);
    else { r = Streak.completeLesson("ia-" + (S.i + 1), !S.erreurs); if (!(S.i in d.fait)) { d.fait[S.i] = aujourdhui(); d.derniere = aujourdhui(); } }
    if (S.revision) d.derniere = aujourdhui();
    ecrire(d); ui.renderStats();
    const s = Streak.state, p = prochain(), n = s.streak;
    $("ia-corps").innerHTML = `<div class="ia-fin"><div id="ia-gain"></div><div class="ia-serie-fin"><span class="num" id="ia-n" data-rolled="1"></span><h1>jour${n > 1 ? "s" : ""} de suite</h1></div>
      <p>${S.revision ? "Révision terminée." : `${S.j.t} : acquis.`} ${r ? `+${r.xp} XP.` : ""}${r?.freezeEarned ? " Tu gagnes un jour de protection pour ta série." : ""}</p>
      ${p >= 0 && !S.revision ? `<p class="ia-demain"><span>Demain</span>${J()[p].t}</p>` : ""}
      ${S.j?.atelier ? `<button class="btn btn-line" data-action="at-open" data-id="${S.j.atelier}">Ouvrir le projet dans l'Atelier</button>` : ""}</div>`;
    // Le bloc du jour tombe sur la plateforme, puis la série roule d'un cran
    const roule = Glass.ticker({ digits: String(n).length, inline: true });
    roule.el.classList.add("striped"); $("ia-n").append(roule.el); roule.set(avant ? n : n - 1, avant ? n : n - 1);
    const cran = () => roule.set(n, avant ? n : n - 1);
    if (S.revision || deja) { cran(); $("ia-gain").remove(); }
    else { World.mount($("ia-gain"), { mode: "gain", day: S.i, done: S.i, title: S.j.t, onLanded: cran }); setTimeout(cran, 1600); }
    bas({ nom: "Terminer", action: fermer });
  }

  document.addEventListener("click", (e) => {
    const el = e.target.closest('[data-action^="ia-"]');
    if (!el) return;
    if (el.dataset.action === "ia-ouvrir") ouvrir(Number(el.dataset.i));
    if (el.dataset.action === "ia-fermer") fermer();
    if (el.dataset.action === "ia-lancer" && !World.drop()) ouvrir(prochain()); // le cube se dépose tout seul
  });
  document.addEventListener("keydown", (e) => { // 1 à 3 pour répondre
    if (!S || !/^[123]$/.test(e.key) || e.target.closest("input, textarea")) return;
    document.querySelectorAll(".ia-choix button")[e.key - 1]?.click();
  });

  return { init: (o) => { ui = o; }, entete, machine, tour, plan, ouvrir, lire, noter, dues };
})();
