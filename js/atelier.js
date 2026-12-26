/* ============================================================================
   atelier.js — L'Atelier : coder de vrais projets Python dans l'app
   ----------------------------------------------------------------------------
   Deux écrans :
     - le projet : ses étapes, puis l'export GitHub et les lignes de CV ;
     - l'étape   : mini-leçon, consigne, éditeur, tests.

   Sauvegarde (clé « atelier ») :
     { [projet]: { code: {étape: brouillon}, ok: {étape: code validé}, vu: {étape: true} } }
   Le brouillon et le code validé sont séparés : retoucher une étape réussie ne
   casse pas les suivantes tant que la nouvelle version n'a pas passé ses tests.

   app.js fournit ses outils (setChrome, highlight, toast…) avec Atelier.init().
   Les boutons portent data-action="at-…" et sont gérés ici.
   ========================================================================== */

const Atelier = (() => {
  const XP_STEP = 15, XP_SEEN = 5, XP_PROJECT = 50;
  const KEYS = [["Tab", "    "], [":"], ["("], [")"], ["["], ["]"], ["{"], ["}"], ['"'], ["="], ["_"], ["."], [","], ["#"]];
  let ui, cur = null; // cur = { p, s, i, hints, busy, passed }

  /* ---------- Données ---------- */
  const all = () => Storage.get("atelier", {});
  const load = (id) => ({ code: {}, ok: {}, vu: {}, ...all()[id] });
  const save = (id, data) => Storage.set("atelier", { ...all(), [id]: data });
  const find = (id) => window.ATELIER.find((p) => p.id === id);
  const doneCount = (p) => { const ok = load(p.id).ok; return p.steps.filter((s) => s.id in ok).length; };
  const nextStep = (p) => { const ok = load(p.id).ok; return p.steps.findIndex((s) => !(s.id in ok)); };
  const before = (p, i) => { const ok = load(p.id).ok; return [p.imports, ...p.steps.slice(0, i).map((s) => ok[s.id])].join("\n\n\n"); };
  const files = (p) => AtelierExport.build(p, load(p.id).ok, { user: Storage.get("github", "") });
  const $ = (id) => document.getElementById(id);

  /* ---------- Cartes (accueil et écran Projets) ---------- */
  function card(p) {
    const n = doneCount(p), total = p.steps.length;
    const lesson = window.COURSES.python.lessons.find((l) => l.id === p.after);
    return `
      <button class="proj cs at-card" data-action="at-open" data-id="${p.id}">
        <div class="proj-top">
          <span class="chip cc-chip">${icon(p.icon, 13)}${p.level}</span>
          <span class="chip">${p.duration}</span>
          ${n === total ? `<span class="chip done">${icon("check", 13)}Prêt à publier</span>` : ""}
        </div>
        <h3>${p.title}</h3>
        <p>${p.pitch}</p>
        <div class="proj-foot"><span>${n}/${total} étapes</span>
          <span>${n ? "" : `Conseillé après « ${lesson.title} »`}</span></div>
        <div class="bar cc"><span style="width:${(n / total) * 100}%"></span></div>
      </button>`;
  }

  const section = () => `
    <section class="at-section">
      <div class="section-head"><div><h2>Atelier Python</h2>
        <p class="section-sub">Code un vrai projet ici, des tests vérifient chaque étape, puis exporte ton dépôt GitHub.</p></div></div>
      <div class="proj-grid">${window.ATELIER.map(card).join("")}</div>
    </section>`;

  /* ======================================================================
     ÉCRAN PROJET
     ====================================================================== */
  function openProject(id) {
    const p = find(id), st = load(id), next = nextStep(p), n = doneCount(p);
    cur = null;
    Chat.setContext("Python", `Atelier : ${p.title}`);
    ui.setChrome({ nav: "projects", crumb: `Atelier · <b>${p.title}</b>` });
    ui.view.innerHTML = `
      <button class="back" data-action="projects">${icon("arrow-left", 18)}Tous les projets</button>
      <section class="unit cs at-card">
        <span class="unit-glyph">${icon(p.icon, 180)}</span>
        <span class="eyebrow">Atelier · ${p.level} · ${p.duration}</span>
        <h1>${p.title}</h1>
        <p>${p.pitch}</p>
        <div class="unit-meta"><div class="bar"><span style="width:${(n / p.steps.length) * 100}%"></span></div><span>${n}/${p.steps.length}</span></div>
      </section>
      ${next >= 0 ? `<button class="btn at-go" data-action="at-step" data-id="${id}" data-i="${next}">${n ? "Continuer" : "Commencer"} : ${p.steps[next].title}${icon("arrow-right", 18)}</button>` : publish(p)}
      <section><div class="section-head"><h2>Étapes</h2></div>
        <ol class="at-steps">${p.steps.map((s, i) => {
          const ok = s.id in st.ok, open = ok || i === next;
          return `<li><button data-action="at-step" data-id="${id}" data-i="${i}" class="${ok ? "ok" : open ? "now" : ""}" ${open ? "" : "disabled"}>
            <span class="at-num">${ok ? icon("check", 16) : open ? i + 1 : icon("lock", 14)}</span><span>${s.title}</span></button></li>`;
        }).join("")}</ol>
      </section>
      <section class="card"><span class="eyebrow">Pourquoi ce projet</span><p>${p.why}</p></section>`;
    if (next < 0) finalCheck(p);
  }

  /** Bloc affiché quand toutes les étapes sont réussies. */
  function publish(p) {
    const repo = AtelierExport.slug(p), user = Storage.get("github", "");
    const cmds = `cd ${repo}\ngit init -b main\ngit add .\ngit commit -m "Première version"\ngh repo create ${repo} --public --source=. --push`;
    return `
      <section class="card at-pub">
        <h2>Publie ton projet</h2>
        <p id="at-final" role="status" class="at-final">Vérification du projet complet…</p>
        <div class="field"><label for="at-user">Ton nom d'utilisateur GitHub</label>
          <div class="input-wrap">${icon("users", 18)}<input id="at-user" value="${ui.escapeHtml(user)}" autocomplete="off" autocapitalize="off" spellcheck="false"></div>
          <small>Sert au badge des tests dans le README.</small></div>
        <button class="btn" data-action="at-zip" data-id="${p.id}">${icon("folder", 18)}Télécharger le dépôt (.zip)</button>
        <div><h3>Sur ordinateur</h3>
          <p>Décompresse l'archive, puis lance ces commandes avec Git et GitHub CLI installés :</p>
          <pre class="ex-code">${cmds}</pre>
          <button class="btn btn-sm btn-line" data-action="at-copy" data-text="${ui.escapeHtml(cmds)}">${icon("copy", 14)}Copier les commandes</button></div>
        <details class="step-doc at-files"><summary>${icon("file", 14)}Voir et copier chaque fichier</summary><div id="at-files"></div></details>
      </section>
      <section class="card at-pub">
        <h2>Pour ton CV</h2>
        <p>Avant de l'ajouter, relis tout ton code et écris au moins deux tests à toi : les tests fournis viennent de l'app, et on te demandera ce que tu as fait.</p>
        ${["fr", "en"].map((l) => `<div class="at-cv"><p lang="${l}">${AtelierExport.cvLine(p, l)}</p>
          <button class="icon-btn" data-action="at-copy" data-text="${ui.escapeHtml(AtelierExport.cvLine(p, l))}" aria-label="Copier la ligne ${l === "fr" ? "en français" : "en anglais"}">${icon("copy", 18)}</button></div>`).join("")}
        <h3>Questions d'entrevue à préparer</h3>
        <ul class="plain">${p.interview.map((q) => `<li>${q}</li>`).join("")}</ul>
      </section>`;
  }

  function renderFiles(p) {
    $("at-files").innerHTML = Object.entries(files(p)).map(([path, text]) => `
      <div class="at-file"><code>${path}</code>
        <button class="btn btn-sm btn-line" data-action="at-copy" data-text="${ui.escapeHtml(text)}">${icon("copy", 14)}Copier</button></div>`).join("");
  }

  /** Relance tous les tests ensemble : une étape retouchée peut casser une suivante. */
  async function finalCheck(p) {
    renderFiles(p);
    $("at-user").addEventListener("input", (e) => {
      Storage.set("github", e.target.value.trim().replace(/[^\w-]/g, ""));
      renderFiles(p);
    });
    const box = $("at-final"), tests = p.steps.map((s) => s.tests).join("\n\n\n");
    try {
      const r = await AtelierRunner.run({ avant: before(p, p.steps.length), code: "", tests, noms: AtelierExport.testNames(tests) });
      if (!box.isConnected) return;
      const ko = r.tests.filter((t) => !t.ok);
      const good = !r.erreur && !ko.length;
      box.className = "at-final " + (good ? "ok" : "ko");
      box.textContent = good ? `${r.tests.length} tests réussis sur ${r.tests.length}.`
        : r.erreur || `${ko.length} test à corriger : ${ko.map((t) => t.nom).join(" ; ")}`;
    } catch (e) {
      if (box.isConnected) box.textContent = "Python n'a pas pu se charger : le projet complet n'a pas été revérifié.";
    }
  }

  /* ======================================================================
     ÉCRAN ÉTAPE
     ====================================================================== */
  function openStep(id, i) {
    const p = find(id), s = p.steps[i], st = load(id);
    if (i > 0 && !(p.steps[i - 1].id in st.ok)) return openProject(id);
    cur = { p, s, i, hints: 0, busy: false };
    Chat.setContext("Python", `${p.title} : ${s.title}`);
    ui.setChrome({ focus: true });
    AtelierRunner.preload();
    const code = st.code[s.id] ?? st.ok[s.id] ?? s.starter;
    ui.view.innerHTML = `
      <div class="lesson-top">
        <button class="icon-btn" data-action="at-open" data-id="${id}" aria-label="Quitter l'étape">${icon("x", 22)}</button>
        <div class="segments" aria-hidden="true">${p.steps.map((x) => `<span class="${x.id in st.ok ? "on" : ""}"></span>`).join("")}</div>
        <span class="tag">${i + 1}/${p.steps.length}</span>
        <button class="icon-btn" data-action="toggle-chat" aria-label="Ouvrir le tuteur IA">${icon("sparkles", 20)}</button>
      </div>
      <article class="at-step">
        <span class="eyebrow">${p.title}</span>
        <h1>${s.title}</h1>
        <div class="at-text">${s.notion}</div>
        <div class="card at-text at-task"><h2>À toi</h2>${s.task}</div>

        <div class="ide cs at-card">
          <div class="ide-bar">
            <span class="ide-file"><span class="lamp"></span>${p.module}.py</span>
            <button class="btn btn-sm tool" data-action="at-reset" aria-label="Remettre le code de départ">${icon("rotate", 14)}</button>
            <button class="btn btn-sm run" data-action="at-run">${icon("play", 14)}Exécuter</button>
          </div>
          <div class="at-scroll"><div class="at-edit">
            <pre class="language-python" aria-hidden="true"><code id="at-hl"></code></pre>
            <textarea id="at-code" spellcheck="false" autocomplete="off" autocapitalize="off" autocorrect="off" wrap="off" aria-label="Ton code Python"></textarea>
          </div></div>
          <div class="at-keys" aria-label="Symboles">${KEYS.map(([k, v]) => `<button data-action="at-key" data-text="${ui.escapeHtml(v || k)}">${ui.escapeHtml(k)}</button>`).join("")}</div>
          <details class="at-demo"><summary>Essai lancé par « Exécuter »</summary>
            <textarea id="at-essai" spellcheck="false" autocapitalize="off" wrap="off" rows="${s.demo.split("\n").length + 1}" aria-label="Code d'essai">${ui.escapeHtml(s.demo)}</textarea></details>
          <div class="console" id="at-console" hidden><div class="console-head">Console</div><pre id="at-out"></pre></div>
        </div>

        <section id="at-results" class="at-results" aria-live="polite"></section>

        <section class="at-help">
          <ul id="at-hints"></ul>
          <div class="chips">
            <button class="btn btn-sm btn-line" id="at-hint" data-action="at-hint">${icon("help", 14)}Un indice</button>
            <button class="btn btn-sm btn-line" data-action="at-ask">${icon("sparkles", 14)}Demander au tuteur</button>
          </div>
        </section>
      </article>
      <div class="dock" id="at-dock"></div>`;
    const ta = $("at-code");
    ta.value = code;
    ta.addEventListener("input", onEdit);
    ta.addEventListener("keydown", onKey);
    paint();
    dock();
  }

  function paint() { $("at-hl").innerHTML = ui.highlight($("at-code").value + "\n", "python"); }

  function onEdit() {
    const st = load(cur.p.id);
    st.code[cur.s.id] = $("at-code").value;
    save(cur.p.id, st);
    paint();
    if (cur.passed) { cur.passed = false; dock(); } // code modifié : à revérifier
  }

  /** Remplace la sélection en gardant l'annulation (Ctrl+Z) quand le navigateur le permet. */
  function insert(text) {
    const ta = $("at-code");
    ta.focus();
    if (!document.execCommand || !document.execCommand("insertText", false, text)) {
      ta.setRangeText(text, ta.selectionStart, ta.selectionEnd, "end");
      onEdit();
    }
  }

  function onKey(e) {
    const ta = e.target;
    if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); check(); }
    else if (e.key === "Enter" && !e.isComposing) {
      // Même indentation que la ligne courante, un cran de plus après « : »
      e.preventDefault();
      const line = ta.value.slice(0, ta.selectionStart).split("\n").pop();
      insert("\n" + line.match(/^ */)[0] + (/:\s*(#.*)?$/.test(line) ? "    " : ""));
    } else if (e.key === "Tab" && !e.shiftKey) { e.preventDefault(); insert("    "); }
  }

  function dock(state = "", text = "") {
    const d = $("at-dock"), last = cur.i === cur.p.steps.length - 1;
    d.className = "dock " + state;
    d.innerHTML = `<div class="dock-inner"><span class="hint">${text || "Les tests vérifient ton code"}</span><div class="actions">${cur.passed
      ? (last ? `<button class="btn btn-good" data-action="at-open" data-id="${cur.p.id}">Publier le projet ${icon("arrow-right", 18)}</button>`
        : `<button class="btn btn-good" data-action="at-step" data-id="${cur.p.id}" data-i="${cur.i + 1}">Étape suivante ${icon("arrow-right", 18)}</button>`)
      : `<button class="btn" data-action="at-check" ${cur.busy ? "disabled" : ""}>${cur.busy ? "Vérification…" : "Vérifier"}</button>`}</div></div>`;
  }

  function print(r) {
    $("at-console").hidden = false;
    $("at-console").classList.toggle("error", Boolean(r.erreur));
    $("at-out").textContent = [r.sortie.trimEnd(), r.erreur].filter(Boolean).join("\n") || "(aucune sortie)";
  }

  /** Lance Python ; renvoie null si l'utilisateur a changé d'écran entre-temps. */
  async function python(extra) {
    const me = cur;
    if (me.busy) return null;
    me.busy = true;
    dock("", "Python se charge la première fois…");
    let r;
    try { r = await AtelierRunner.run({ avant: before(me.p, me.i), code: $("at-code").value, ...extra }); }
    catch (e) { r = { sortie: "", tests: [], erreur: "Python n'a pas pu se charger. Vérifie ta connexion, puis réessaie." }; }
    me.busy = false;
    if (cur !== me || !$("at-dock")) return null;
    return r;
  }

  async function execute() {
    const r = await python({ essai: $("at-essai").value });
    if (r) { print(r); dock(cur.passed ? "ok" : ""); }
  }

  async function check() {
    const { p, s, i } = cur, code = $("at-code").value;
    // Les tests d'une étape peuvent réutiliser les données d'exemple des précédentes
    const tests = p.steps.slice(0, i + 1).map((x) => x.tests).join("\n\n\n");
    const r = await python({ tests, noms: AtelierExport.testNames(s.tests) });
    if (!r) return;
    const box = $("at-results");
    if (r.erreur) {
      print(r); box.innerHTML = "";
      dock("ko", "Ton code s'arrête sur une erreur");
      $("at-console").scrollIntoView({ block: "center" });
      return;
    }
    $("at-console").hidden = true;
    const ko = r.tests.filter((t) => !t.ok).length;
    box.innerHTML = `<h2>Tests</h2><ul>${r.tests.map((t) => `
      <li class="${t.ok ? "ok" : "ko"}">${icon(t.ok ? "check-circle" : "x-circle", 20)}<div><span>${ui.escapeHtml(t.nom)}</span>
        ${t.detail ? `<pre>${ui.escapeHtml(t.detail)}</pre>` : ""}</div></li>`).join("")}</ul>`;
    if (ko) {
      dock("ko", `${r.tests.length - ko} test${r.tests.length - ko > 1 ? "s" : ""} sur ${r.tests.length}`);
      box.scrollIntoView({ block: "center" });
      return;
    }
    // Étape réussie
    const st = load(p.id);
    st.ok[s.id] = st.code[s.id] = code;
    save(p.id, st);
    let gain = Streak.award(`${p.id}:${s.id}`, st.vu[s.id] ? XP_SEEN : XP_STEP)?.xp || 0;
    if (nextStep(p) < 0) gain += Streak.award(p.id, XP_PROJECT)?.xp || 0;
    ui.renderStats();
    ui.view.querySelectorAll(".segments span")[cur.i].classList.add("on");
    cur.passed = $("at-code").value === code;
    dock("ok", gain ? `Étape réussie, +${gain} XP` : "Étape réussie");
    box.scrollIntoView({ block: "center" });
  }

  function hint() {
    const { p, s } = cur, li = document.createElement("li");
    if (cur.hints < s.hints.length) li.textContent = s.hints[cur.hints];
    else {
      li.innerHTML = `Une solution possible (l'étape rapportera ${XP_SEEN} XP). Lis-la, puis réécris-la de mémoire.<pre class="ex-code">${ui.highlight(s.solution, "python")}</pre>`;
      const st = load(p.id); st.vu[s.id] = true; save(p.id, st);
    }
    $("at-hints").append(li);
    cur.hints++;
    const b = $("at-hint");
    if (cur.hints === s.hints.length) b.innerHTML = `${icon("eye", 14)}Voir une solution`;
    if (cur.hints > s.hints.length) b.remove();
  }

  /* ---------- Copie et téléchargement ---------- */
  async function copy(text) {
    try { await navigator.clipboard.writeText(text); ui.toast("Copié."); }
    catch (e) { ui.toast("Copie refusée par le navigateur."); }
  }

  async function download(p) {
    try {
      const data = await AtelierExport.zip(p, files(p)), filename = AtelierExport.slug(p) + ".zip";
      if (window.claude?.use) { // version publiée comme artifact
        const d = await window.claude.use("downloads");
        if (!d) throw new Error("indisponible");
        await d.save({ filename, data });
      } else {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(data); a.download = filename; a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 60000);
      }
    } catch (e) {
      const d = ui.view.querySelector(".at-files");
      if (d) d.open = true;
      ui.toast("Téléchargement non terminé. Tu peux copier les fichiers un par un.");
    }
  }

  /* ---------- Clics ---------- */
  document.addEventListener("click", (e) => {
    const el = e.target.closest('[data-action^="at-"]');
    if (!el) return;
    const { id, i, text } = el.dataset;
    switch (el.dataset.action) {
      case "at-open": openProject(id); break;
      case "at-step": openStep(id, Number(i)); break;
      case "at-run": execute(); break;
      case "at-check": check(); break;
      case "at-hint": hint(); break;
      case "at-key": insert(text); break;
      case "at-copy": copy(text); break;
      case "at-zip": download(find(id)); break;
      case "at-reset": $("at-code").select(); insert(cur.s.starter); break; // annulable avec Ctrl+Z
      case "at-ask":
        Chat.send(`Je code « ${cur.p.title} », étape « ${cur.s.title} ». Voici mon code :\n\n\`\`\`python\n${$("at-code").value}\n\`\`\`\n\n` +
          `Aide-moi à trouver ce qui bloque avec une question ou un indice, sans me donner la solution complète.`);
        break;
    }
  });
  // Les boutons de symboles ne doivent pas fermer le clavier du téléphone
  document.addEventListener("pointerdown", (e) => { if (e.target.closest(".at-keys button")) e.preventDefault(); });

  return { init: (tools) => { ui = tools; }, section, doneCount, nextStep };
})();
