/* ============================================================================
   atelier-export.js — Fabrique le dépôt GitHub d'un projet terminé
   ----------------------------------------------------------------------------
   Aucune dépendance au navigateur dans build() : on lui donne le projet et le
   code écrit, elle renvoie { chemin: contenu }. L'archive .zip est faite par
   JSZip, chargée seulement au moment du téléchargement.
   ========================================================================== */

const AtelierExport = (() => {
  const JSZIP = "https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js";

  /** Noms des fonctions de test d'une étape, dans l'ordre. */
  const testNames = (tests) => [...tests.matchAll(/^def (test_\w+)/gm)].map((m) => m[1]);
  const countTests = (p) => p.steps.reduce((n, s) => n + testNames(s.tests).length, 0);
  const slug = (p) => p.title.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const cvLine = (p, lang) => p.cv[lang].replace("{tests}", countTests(p));

  function source(p, codes) {
    const parts = [p.imports, ...p.steps.map((s) => (codes[s.id] || "").trim())];
    return parts.join("\n\n\n") + '\n\n\nif __name__ == "__main__":\n    raise SystemExit(main())\n';
  }

  function tests(p) {
    const body = p.steps.map((s) => s.tests.trim()).join("\n\n\n");
    const std = [p.testExtra, p.testImports].filter(Boolean).join("\n").replace(/\n*import pytest$/, "").trim();
    const names = p.steps.flatMap((s) => s.names).sort((a, b) => a.localeCompare(b));
    return [
      `"""Tests du module ${p.module}."""`,
      ...(std ? [std, ""] : []),
      ...(/\bpytest\./.test(body) ? ["import pytest", ""] : []),
      `from ${p.module} import (\n${names.filter((n) => new RegExp(`\\b${n}\\b`).test(body)).map((n) => `    ${n},`).join("\n")}\n)`,
      "", "", body, "",
    ].join("\n");
  }

  function readme(p, { user }) {
    const repo = slug(p);
    return [
      `# ${p.title}`, "",
      ...(user ? [`![tests](https://github.com/${user}/${repo}/actions/workflows/tests.yml/badge.svg)`, ""] : []),
      p.pitch, "",
      "## Utilisation", "", "Python 3.10 ou plus récent, sans dépendance.", "",
      "```bash", ...p.usage, "```", "",
      "## Tests", "", "```bash", "pip install pytest", "pytest", "```", "",
      `Les ${countTests(p)} tests sont lancés à chaque push par GitHub Actions.`, "",
      "## Structure", "",
      `- \`${p.module}.py\` : le programme`, `- \`tests/test_${p.module}.py\` : les tests`,
      ...(Object.keys(p.samples).length ? ["- `exemples/` : données fictives"] : []), "",
      "## Limites", "", p.limits, "",
      "## Contexte", "", "Projet d'apprentissage réalisé avec CodeStreak, qui a fourni l'énoncé et les tests.", "",
    ].join("\n");
  }

  /** Tous les fichiers du dépôt : { chemin: contenu }. */
  function build(p, codes, meta = {}) {
    return {
      "README.md": readme(p, meta),
      [`${p.module}.py`]: source(p, codes),
      [`tests/test_${p.module}.py`]: tests(p),
      ...p.samples,
      "pyproject.toml": '[tool.pytest.ini_options]\npythonpath = ["."]\ntestpaths = ["tests"]\n',
      ".gitignore": `__pycache__/\n.pytest_cache/\n.venv/\n${{ depenses: "depenses.json\n", caviardeur: "sortie/\n" }[p.module] || ""}`,
      ".github/workflows/tests.yml": [
        "name: tests", "on: [push, pull_request]", "jobs:", "  pytest:", "    runs-on: ubuntu-latest", "    steps:",
        "      - uses: actions/checkout@v5", "      - uses: actions/setup-python@v6", "        with:", '          python-version: "3.12"',
        "      - run: pip install pytest", "      - run: pytest", "",
      ].join("\n"),
    };
  }

  async function zip(p, files) {
    if (!window.JSZip) await new Promise((ok, ko) => {
      const s = document.createElement("script");
      s.src = JSZIP; s.onload = ok; s.onerror = () => ko(new Error("JSZip")); document.head.appendChild(s);
    });
    const z = new JSZip();
    Object.entries(files).forEach(([path, text]) => z.file(`${slug(p)}/${path}`, text));
    return z.generateAsync({ type: "blob" });
  }

  return { build, zip, slug, cvLine, countTests, testNames };
})();
