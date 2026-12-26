/* ============================================================================
   atelier-runner.js — Vérifie le code de l'Atelier avec de vrais tests
   ----------------------------------------------------------------------------
   Python (Pyodide) tourne dans un Web Worker, à côté de la page : une boucle
   infinie ne fige donc pas l'app. Après TIMEOUT, on arrête le worker et on le
   dit clairement. Si le navigateur refuse le worker, on se rabat sur la page.

   Les tests ont la syntaxe de pytest. Comme pytest n'est pas dans le
   navigateur, HARNESS en reproduit le strict nécessaire : pytest.raises,
   tmp_path et capsys. Le dépôt exporté, lui, utilise le vrai pytest.
   ========================================================================== */

const AtelierRunner = (() => {
  const PYODIDE_URL = "https://cdn.jsdelivr.net/npm/pyodide@0.26.4/";
  const TIMEOUT = 10000; // ms, une fois Python chargé

  const HARNESS = String.raw`
import ast, contextlib, io, json, os, pathlib, sys, tempfile, traceback, types

class _Raises:
    def __init__(self, attendu): self.attendu = attendu
    def __enter__(self): return self
    def __exit__(self, t, v, tb):
        if t is None:
            raise AssertionError(f"{self.attendu.__name__} était attendue, mais aucune erreur n'a été levée")
        return issubclass(t, self.attendu)

_faux = types.ModuleType("pytest")
_faux.raises = _Raises
sys.modules["pytest"] = _faux

class _Capsys:
    def __init__(self, tampon): self.tampon = tampon
    def readouterr(self):
        texte = self.tampon.getvalue()
        self.tampon.seek(0); self.tampon.truncate()
        return types.SimpleNamespace(out=texte, err="")

def _pas_input(*a):
    raise RuntimeError("input() n'est pas disponible ici : utilise un paramètre")

def _erreur(e, debut):
    """Message court, avec la ligne dans le code de l'étape."""
    nom, ligne = type(e).__name__, None
    if isinstance(e, SyntaxError) and e.filename == "<projet>":
        ligne, texte = e.lineno, e.msg
    else:
        texte = str(e)
        for f in traceback.extract_tb(e.__traceback__):
            if f.filename == "<projet>": ligne = f.lineno
    if isinstance(e, SystemExit): texte = f"le programme s'est arrêté avec le code {e.code}"
    ou = ""
    if ligne is not None:
        ou = f"Ligne {ligne - debut} : " if ligne > debut else "Dans une étape précédente : "
    return f"{ou}{nom}" + (f" : {texte}" if texte else "")

def _detail(e, source):
    """Pour un « assert a == b » raté : affiche ce qui a été obtenu."""
    tb = e.__traceback__
    while tb.tb_next: tb = tb.tb_next
    if tb.tb_frame.f_code.co_filename != "<tests>": return str(e) or "Une vérification a échoué"
    ligne = source.splitlines()[tb.tb_lineno - 1].strip()
    try:
        test = ast.parse(ligne).body[0].test
        if isinstance(test, ast.Compare) and len(test.ops) == 1:
            def val(n):
                with contextlib.redirect_stdout(io.StringIO()):
                    r = repr(eval(compile(ast.Expression(n), "<detail>", "eval"), tb.tb_frame.f_globals, tb.tb_frame.f_locals))
                return r if len(r) < 300 else r[:300] + "…"
            if isinstance(test.ops[0], (ast.Eq, ast.Is)) and "capsys" not in ligne and "main(" not in ligne:
                return f"{ligne[7:]}\nAttendu : {val(test.comparators[0])}\nObtenu : {val(test.left)}"
    except Exception:
        pass
    return f"Condition non respectée : {ligne[7:]}"

def _atelier(requete):
    r = json.loads(requete)
    debut, sortie = r["debut"], io.StringIO()
    os.chdir(tempfile.mkdtemp())
    g = {"__name__": "projet"}
    g["__builtins__"] = {**vars(__import__("builtins")), "input": _pas_input}
    res = {"sortie": "", "erreur": None, "tests": []}
    with contextlib.redirect_stdout(sortie), contextlib.redirect_stderr(sortie):
        try:
            exec(compile(r["code"], "<projet>", "exec"), g)
            if r.get("essai"): exec(compile(r["essai"], "<essai>", "exec"), g)
        except BaseException as e:
            res["erreur"] = _erreur(e, debut)
    res["sortie"] = sortie.getvalue()[-8000:]
    if res["erreur"] or not r.get("tests"): return json.dumps(res)

    source = r["tests"]
    g["pytest"] = _faux
    exec(compile(source, "<tests>", "exec"), g)
    for nom in r["noms"]:
        f, tampon = g[nom], io.StringIO()
        args = {}
        if "tmp_path" in f.__code__.co_varnames[:f.__code__.co_argcount]: args["tmp_path"] = pathlib.Path(tempfile.mkdtemp())
        if "capsys" in f.__code__.co_varnames[:f.__code__.co_argcount]: args["capsys"] = _Capsys(tampon)
        t = {"nom": f.__doc__ or nom, "ok": True, "detail": ""}
        with contextlib.redirect_stdout(tampon), contextlib.redirect_stderr(tampon):
            try: f(**args)
            except AssertionError as e: t["ok"], t["detail"] = False, _detail(e, source)
            except BaseException as e: t["ok"], t["detail"] = False, _erreur(e, debut)
        res["tests"].append(t)
    return json.dumps(res)
`;

  /* ---------- Le worker ---------- */
  const workerCode = () => `
    let pret;
    onmessage = async ({ data }) => {
      try {
        if (!pret) pret = (async () => {
          importScripts(${JSON.stringify(PYODIDE_URL + "pyodide.js")});
          const py = await loadPyodide({ indexURL: ${JSON.stringify(PYODIDE_URL)} });
          await py.runPythonAsync(${JSON.stringify(HARNESS)});
          return py;
        })();
        const py = await pret;
        postMessage({ id: data.id, etat: "pret" });
        if (data.requete) postMessage({ id: data.id, etat: "fini", res: py.globals.get("_atelier")(data.requete) });
      } catch (e) { postMessage({ id: data.id, etat: "echec", message: String(e && e.message || e) }); }
    };`;

  let worker = null, compteur = 0, repli = null;

  function creer() {
    if (!worker) worker = new Worker(URL.createObjectURL(new Blob([workerCode()], { type: "text/javascript" })));
    return worker;
  }
  function arreter() { if (worker) worker.terminate(); worker = null; }

  function dansWorker(requete) {
    return new Promise((resolve, reject) => {
      const w = creer(), id = ++compteur;
      let minuterie;
      const fin = (f, v) => { clearTimeout(minuterie); w.removeEventListener("message", recu); w.removeEventListener("error", panne); f(v); };
      const panne = (e) => { arreter(); fin(reject, new Error(e.message || "worker indisponible")); };
      const recu = ({ data }) => {
        if (data.id !== id) return;
        if (data.etat === "echec") { arreter(); fin(reject, new Error(data.message)); }
        else if (data.etat === "fini") fin(resolve, JSON.parse(data.res));
        else if (!requete) fin(resolve, null);
        else minuterie = setTimeout(() => {
          arreter();
          fin(resolve, { sortie: "", tests: [], erreur: "Arrêté après 10 secondes : ton code contient sans doute une boucle infinie." });
        }, TIMEOUT);
      };
      w.addEventListener("message", recu);
      w.addEventListener("error", panne);
      w.postMessage({ id, requete });
    });
  }

  /* ---------- Repli : Python dans la page ---------- */
  async function dansLaPage(requete) {
    if (!repli) repli = Runner.pyodide().then(async (py) => { await py.runPythonAsync(HARNESS); return py; });
    try {
      const py = await repli;
      return requete ? JSON.parse(py.globals.get("_atelier")(requete)) : null;
    } catch (e) { repli = null; throw e; }
  }

  let sansWorker = false;
  async function executer(requete) {
    if (!sansWorker) {
      try { return await dansWorker(requete); } catch (e) { sansWorker = true; }
    }
    try { return await dansLaPage(requete); } catch (e) { sansWorker = false; throw e; }
  }

  /**
   * @param {{avant:string, code:string, essai?:string, tests?:string, noms?:string[]}} q
   *   avant : code des étapes précédentes ; code : étape en cours.
   */
  function run({ avant, code, essai = "", tests = "", noms = [] }) {
    const tete = avant + "\n\n\n";
    return executer(JSON.stringify({ code: tete + code, debut: tete.split("\n").length - 1, essai, tests, noms }));
  }

  return { run, preload: () => executer(null).catch(() => {}), HARNESS };
})();
