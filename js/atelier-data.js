/* ============================================================================
   atelier-data.js — Les projets à CODER dans l'app (écran Atelier)
   ----------------------------------------------------------------------------
   Différence avec projects.js : là-bas, une fiche décrit un projet à faire
   ailleurs. Ici, tu écris le vrai code, étape par étape, et des tests le
   vérifient. À la fin, tu télécharges un dépôt GitHub complet.

   FORMAT D'UN PROJET
   {
     id, title, level, duration, icon, after (leçon conseillée),
     module:   nom du fichier Python produit (sans .py)
     pitch, why
     imports:  en-tête du fichier (docstring + imports), fourni
     steps: [{
       id, title,
       names:    ce que l'étape définit (pour les imports des tests exportés)
       notion:   mini-leçon (HTML)
       task:     ce qu'il faut écrire (HTML)
       starter:  code de départ
       demo:     essai libre lancé par « Exécuter »
       hints:    indices, du plus léger au plus précis
       solution: une solution possible
       tests:    fonctions test_… (syntaxe pytest ; docstring = nom affiché)
     }]
     testImports: imports nécessaires au fichier de tests
     samples:  fichiers d'exemple ajoutés au dépôt
     usage:    commandes du README
     limits:   limites honnêtes du projet, écrites dans le README
     cv:       { fr, en } lignes de CV ; {tests} = nombre de tests
     interview: questions à préparer
   }
   String.raw évite que JavaScript interprète les « \ » du code Python.
   ========================================================================== */

const py = String.raw;

window.ATELIER = [
  /* ==================================================================== */
  {
    id: "at-depenses", title: "Suivi de dépenses en ligne de commande", level: "Débutant", duration: "2 à 3 h",
    icon: "calculator", after: "py-dicts", module: "depenses",
    pitch: "Un outil de terminal qui ajoute, filtre et totalise des dépenses, sauvegardées en JSON.",
    why: "Le premier projet idéal : validation, fichiers, tests et interface en ligne de commande, soit les bases vérifiées en entrevue.",
    imports: py`"""Suivi de dépenses en ligne de commande."""
import argparse
import json
from datetime import date
from pathlib import Path`,
    testImports: "",
    steps: [
      {
        id: "creer", title: "Créer une dépense valide", names: ["creer_depense"],
        notion: `<p>Une fonction fiable <b>refuse les mauvaises données dès l'entrée</b>. En Python, on lève une erreur avec <code>raise</code> :</p>
<pre>if age &lt; 0:
    raise ValueError("L'âge doit être positif")</pre>
<p>La date du jour au format 2026-12-26 s'obtient avec <code>date.today().isoformat()</code>.</p>`,
        task: `<p>Écris <code>creer_depense</code>. Elle renvoie un dictionnaire avec les clés <code>montant</code>, <code>categorie</code>, <code>description</code> et <code>jour</code>.</p>
<ul><li>Montant nul ou négatif : <code>ValueError</code>.</li><li>Catégorie en minuscules et sans espaces autour.</li><li>Sans <code>jour</code> : la date d'aujourd'hui.</li></ul>`,
        starter: py`def creer_depense(montant, categorie, description="", jour=None):
    """Renvoie une dépense validée sous forme de dictionnaire."""
    # À toi de jouer
    pass`,
        demo: py`print(creer_depense(12.5, " Resto ", "Dîner", "2026-12-01"))`,
        hints: [
          "Commence par le cas invalide : if montant <= 0, puis raise ValueError(...).",
          "Pour la catégorie : categorie.strip().lower(). Pour la date : jour or date.today().isoformat().",
        ],
        solution: py`def creer_depense(montant, categorie, description="", jour=None):
    """Renvoie une dépense validée sous forme de dictionnaire."""
    if montant <= 0:
        raise ValueError("Le montant doit être supérieur à zéro")
    return {
        "montant": round(montant, 2),
        "categorie": categorie.strip().lower(),
        "description": description,
        "jour": jour or date.today().isoformat(),
    }`,
        tests: py`def test_depense_complete():
    """Une dépense contient les quatre clés attendues"""
    d = creer_depense(12.5, "resto", "Dîner", "2026-12-01")
    assert d == {"montant": 12.5, "categorie": "resto", "description": "Dîner", "jour": "2026-12-01"}


def test_categorie_nettoyee():
    """La catégorie est nettoyée"""
    assert creer_depense(5, "  Transport ")["categorie"] == "transport"


def test_date_par_defaut():
    """Sans jour, une date AAAA-MM-JJ est ajoutée"""
    assert len(creer_depense(5, "resto")["jour"]) == 10


def test_montant_invalide():
    """Un montant nul ou négatif est refusé"""
    for montant in (0, -3):
        with pytest.raises(ValueError):
            creer_depense(montant, "resto")`,
      },
      {
        id: "fichier", title: "Sauvegarder et relire en JSON", names: ["sauvegarder", "charger"],
        notion: `<p><b>JSON</b> transforme une liste Python en texte, et l'inverse :</p>
<pre>texte = json.dumps([1, 2])
liste = json.loads(texte)</pre>
<p><code>Path(chemin)</code> offre <code>.exists()</code>, <code>.read_text(encoding="utf-8")</code> et <code>.write_text(texte, encoding="utf-8")</code>.</p>
<p>Un fichier abîmé déclenche <code>json.JSONDecodeError</code>. Si tu renvoyais une liste vide, la prochaine sauvegarde <b>effacerait les données</b> : mieux vaut s'arrêter avec un message clair.</p>`,
        task: `<ul><li><code>sauvegarder(depenses, chemin)</code> écrit la liste en JSON, avec les accents lisibles (<code>ensure_ascii=False</code>).</li>
<li><code>charger(chemin)</code> la relit. Fichier absent : <code>[]</code>. Fichier abîmé : <code>ValueError</code>.</li></ul>`,
        starter: py`def sauvegarder(depenses, chemin):
    """Écrit la liste des dépenses dans un fichier JSON."""
    pass


def charger(chemin):
    """Relit les dépenses ; renvoie [] si le fichier n'existe pas."""
    pass`,
        demo: py`sauvegarder([creer_depense(4, "café", jour="2026-12-01")], "essai.json")
print(Path("essai.json").read_text(encoding="utf-8"))
print(charger("absent.json"))`,
        hints: [
          "sauvegarder tient en une ligne : Path(chemin).write_text(json.dumps(...), encoding=\"utf-8\").",
          "Dans charger, entoure json.loads d'un try / except json.JSONDecodeError, puis raise ValueError(...).",
        ],
        solution: py`def sauvegarder(depenses, chemin):
    """Écrit la liste des dépenses dans un fichier JSON."""
    texte = json.dumps(depenses, ensure_ascii=False, indent=2)
    Path(chemin).write_text(texte, encoding="utf-8")


def charger(chemin):
    """Relit les dépenses ; renvoie [] si le fichier n'existe pas."""
    chemin = Path(chemin)
    if not chemin.exists():
        return []
    try:
        return json.loads(chemin.read_text(encoding="utf-8"))
    except json.JSONDecodeError as erreur:
        raise ValueError(f"Fichier illisible : {chemin}") from erreur`,
        tests: py`def test_aller_retour(tmp_path):
    """Ce qu'on sauvegarde est relu à l'identique"""
    fichier = tmp_path / "d.json"
    depenses = [creer_depense(4, "café", "Allongé", "2026-12-01")]
    sauvegarder(depenses, fichier)
    assert charger(fichier) == depenses


def test_accents_lisibles(tmp_path):
    """Les accents restent lisibles dans le fichier"""
    fichier = tmp_path / "d.json"
    sauvegarder([creer_depense(4, "café")], fichier)
    assert "café" in fichier.read_text(encoding="utf-8")


def test_fichier_absent(tmp_path):
    """Un fichier absent donne une liste vide"""
    assert charger(tmp_path / "rien.json") == []


def test_fichier_corrompu(tmp_path):
    """Un fichier abîmé est signalé, jamais ignoré"""
    fichier = tmp_path / "d.json"
    fichier.write_text("{pas du json", encoding="utf-8")
    with pytest.raises(ValueError):
        charger(fichier)`,
      },
      {
        id: "filtrer", title: "Filtrer par catégorie et par mois", names: ["filtrer"],
        notion: `<p>Une <b>compréhension de liste</b> garde les éléments qui respectent une condition :</p>
<pre>grands = [n for n in nombres if n &gt; 10]</pre>
<p>Pour un filtre facultatif : « garde si le filtre est absent <b>ou</b> si la valeur correspond ».</p>
<pre>if mot is None or x == mot</pre>`,
        task: `<p>Écris <code>filtrer</code>. Les deux filtres sont facultatifs et se combinent. <code>mois</code> a la forme <code>"2026-12"</code>.</p>`,
        starter: py`def filtrer(depenses, categorie=None, mois=None):
    """Garde les dépenses qui respectent les filtres donnés."""
    pass`,
        demo: py`liste = [creer_depense(4, "café", jour="2026-12-01"), creer_depense(90, "épicerie", jour="2026-11-20")]
print(filtrer(liste, mois="2026-12"))`,
        hints: [
          "Une date commence par son mois : d[\"jour\"].startswith(mois).",
          "Deux conditions reliées par and, chacune de la forme (filtre is None or ...).",
        ],
        solution: py`def filtrer(depenses, categorie=None, mois=None):
    """Garde les dépenses qui respectent les filtres donnés."""
    return [
        d for d in depenses
        if (categorie is None or d["categorie"] == categorie)
        and (mois is None or d["jour"].startswith(mois))
    ]`,
        tests: py`EXEMPLE = [
    {"montant": 4.0, "categorie": "café", "description": "", "jour": "2026-12-01"},
    {"montant": 90.0, "categorie": "épicerie", "description": "", "jour": "2026-12-03"},
    {"montant": 5.5, "categorie": "café", "description": "", "jour": "2026-11-20"},
]


def test_sans_filtre():
    """Sans filtre, tout est gardé"""
    assert filtrer(EXEMPLE) == EXEMPLE


def test_par_categorie():
    """Le filtre par catégorie fonctionne"""
    assert [d["montant"] for d in filtrer(EXEMPLE, categorie="café")] == [4.0, 5.5]


def test_filtres_combines():
    """Catégorie et mois se combinent"""
    assert filtrer(EXEMPLE, categorie="café", mois="2026-11") == [EXEMPLE[2]]`,
      },
      {
        id: "totaux", title: "Totaliser par catégorie", names: ["total_par_categorie"],
        notion: `<p>Pour additionner par groupe, on accumule dans un dictionnaire. <code>.get(cle, 0)</code> évite l'erreur la première fois :</p>
<pre>totaux[cle] = totaux.get(cle, 0) + valeur</pre>
<p>Pour trier un dictionnaire par valeur décroissante :</p>
<pre>sorted(d.items(), key=lambda paire: paire[1], reverse=True)</pre>
<p>Attention : <code>0.1 + 0.2</code> ne donne pas exactement 0.3. Arrondis avec <code>round(x, 2)</code>.</p>`,
        task: `<p>Écris <code>total_par_categorie</code> : un dictionnaire catégorie → total arrondi au cent, <b>du plus gros au plus petit</b>.</p>`,
        starter: py`def total_par_categorie(depenses):
    """Renvoie {catégorie: total}, du plus gros au plus petit."""
    pass`,
        demo: py`liste = [creer_depense(0.1, "café"), creer_depense(0.2, "café"), creer_depense(90, "épicerie")]
print(total_par_categorie(liste))`,
        hints: [
          "D'abord une boucle qui remplit totaux, ensuite le tri.",
          "Reconstruis un dictionnaire trié : {cat: round(t, 2) for cat, t in sorted(...)}.",
        ],
        solution: py`def total_par_categorie(depenses):
    """Renvoie {catégorie: total}, du plus gros au plus petit."""
    totaux = {}
    for d in depenses:
        totaux[d["categorie"]] = totaux.get(d["categorie"], 0) + d["montant"]
    tries = sorted(totaux.items(), key=lambda paire: paire[1], reverse=True)
    return {categorie: round(total, 2) for categorie, total in tries}`,
        tests: py`def test_totaux():
    """Les montants sont additionnés par catégorie"""
    assert total_par_categorie(EXEMPLE) == {"épicerie": 90.0, "café": 9.5}


def test_ordre_decroissant():
    """La plus grosse catégorie vient en premier"""
    assert list(total_par_categorie(EXEMPLE)) == ["épicerie", "café"]


def test_arrondi_au_cent():
    """0.1 + 0.2 donne bien 0.3"""
    depenses = [{"montant": 0.1, "categorie": "x"}, {"montant": 0.2, "categorie": "x"}]
    assert total_par_categorie(depenses) == {"x": 0.3}


def test_totaux_liste_vide():
    """Une liste vide donne un dictionnaire vide"""
    assert total_par_categorie([]) == {}`,
      },
      {
        id: "cli", title: "L'interface en ligne de commande", names: ["main"],
        notion: `<p><b>argparse</b> lit les arguments tapés dans le terminal. Des sous-commandes donnent <code>depenses.py ajouter 12 resto</code> :</p>
<pre>parser = argparse.ArgumentParser()
sous = parser.add_subparsers(dest="commande", required=True)
p = sous.add_parser("ajouter")
p.add_argument("montant", type=float)
args = parser.parse_args(argv)</pre>
<p>Ensuite, <code>args.commande</code> et <code>args.montant</code> contiennent les valeurs. <code>main</code> renvoie <code>0</code> quand tout va bien.</p>`,
        task: `<p>Écris <code>main(argv=None)</code> :</p>
<ul><li>option globale <code>--fichier</code> (par défaut <code>depenses.json</code>) ;</li>
<li><code>ajouter MONTANT CATEGORIE</code> et l'option <code>--description</code> ;</li>
<li><code>total</code> et l'option <code>--mois</code> : une ligne par catégorie, comme <code>café : 9.50 $</code>.</li></ul>`,
        starter: py`def main(argv=None):
    """Point d'entrée du programme."""
    parser = argparse.ArgumentParser(description="Suivi de dépenses")
    parser.add_argument("--fichier", default="depenses.json")
    # Ajoute les sous-commandes ajouter et total
    args = parser.parse_args(argv)
    return 0`,
        demo: py`main(["--fichier", "essai2.json", "ajouter", "12.5", "resto"])
main(["--fichier", "essai2.json", "total"])`,
        hints: [
          "Après parse_args : depenses = charger(args.fichier), puis if args.commande == \"ajouter\": ... else: ...",
          "Pour l'affichage : print(f\"{categorie} : {total:.2f} $\") dans une boucle sur total_par_categorie(...).items().",
        ],
        solution: py`def main(argv=None):
    """Point d'entrée du programme."""
    parser = argparse.ArgumentParser(description="Suivi de dépenses")
    parser.add_argument("--fichier", default="depenses.json")
    sous = parser.add_subparsers(dest="commande", required=True)

    ajouter = sous.add_parser("ajouter", help="Ajouter une dépense")
    ajouter.add_argument("montant", type=float)
    ajouter.add_argument("categorie")
    ajouter.add_argument("--description", default="")

    total = sous.add_parser("total", help="Totaux par catégorie")
    total.add_argument("--mois", help="Par exemple 2026-12")

    args = parser.parse_args(argv)
    depenses = charger(args.fichier)

    if args.commande == "ajouter":
        depenses.append(creer_depense(args.montant, args.categorie, args.description))
        sauvegarder(depenses, args.fichier)
        print("Dépense ajoutée")
    else:
        totaux = total_par_categorie(filtrer(depenses, mois=args.mois))
        for categorie, somme in totaux.items():
            print(f"{categorie} : {somme:.2f} $")
    return 0`,
        tests: py`def test_cli_ajouter(tmp_path):
    """ajouter enregistre la dépense dans le fichier"""
    fichier = str(tmp_path / "d.json")
    assert main(["--fichier", fichier, "ajouter", "12.5", "Resto", "--description", "Midi"]) == 0
    assert charger(fichier)[0]["description"] == "Midi"


def test_cli_total(tmp_path, capsys):
    """total affiche une ligne par catégorie"""
    fichier = str(tmp_path / "d.json")
    sauvegarder(EXEMPLE, fichier)
    main(["--fichier", fichier, "total"])
    assert "café : 9.50 $" in capsys.readouterr().out


def test_cli_total_mois(tmp_path, capsys):
    """--mois limite le calcul au mois demandé"""
    fichier = str(tmp_path / "d.json")
    sauvegarder(EXEMPLE, fichier)
    main(["--fichier", fichier, "total", "--mois", "2026-11"])
    assert capsys.readouterr().out.strip() == "café : 5.50 $"`,
      },
    ],
    samples: {},
    usage: ["python depenses.py ajouter 12.50 resto --description \"Midi\"", "python depenses.py total", "python depenses.py total --mois 2026-12"],
    limits: "Les montants sont des nombres à virgule flottante arrondis au cent ; un outil comptable utiliserait decimal.Decimal.",
    cv: {
      fr: "Développé un outil Python en ligne de commande de suivi de dépenses (argparse, JSON), avec validation des entrées, {tests} tests pytest et intégration continue GitHub Actions.",
      en: "Built a Python command-line expense tracker (argparse, JSON) with input validation, {tests} pytest tests and GitHub Actions CI.",
    },
    interview: ["Pourquoi lever une erreur sur un fichier corrompu plutôt que repartir à zéro ?", "Pourquoi main reçoit-elle argv en paramètre ?"],
  },

  /* ==================================================================== */
  {
    id: "at-journaux", title: "Analyseur de journaux système", level: "Intermédiaire", duration: "3 à 4 h",
    icon: "server", after: "py-functions", module: "journaux",
    pitch: "Lit les journaux d'un parc informatique, compte les erreurs et repère les services en panne.",
    why: "Fait le pont entre le support informatique et le développement : tu automatises une tâche que les équipes TI font à la main.",
    imports: py`"""Analyse de journaux système et détection de pics d'erreurs."""
import argparse
import re
from collections import Counter
from datetime import datetime, timedelta
from pathlib import Path

FORMAT_DATE = "%Y-%m-%d %H:%M:%S"`,
    testImports: "from datetime import datetime",
    steps: [
      {
        id: "ligne", title: "Décoder une ligne avec une regex", names: ["analyser_ligne"],
        notion: `<p>Une <b>expression régulière</b> décrit la forme d'un texte. Les groupes nommés <code>(?P&lt;nom&gt;…)</code> extraient chaque morceau :</p>
<pre>m = re.match(r"(?P&lt;h&gt;\\d+):(?P&lt;m&gt;\\d+)", "14:05")
m["h"]   # "14"</pre>
<p><code>\\d</code> un chiffre, <code>\\w</code> une lettre ou un chiffre, <code>+</code> un ou plusieurs, <code>\\[</code> un vrai crochet. Si rien ne correspond, <code>re.match</code> renvoie <code>None</code>.</p>
<p><code>datetime.strptime(texte, FORMAT_DATE)</code> convertit un texte en date.</p>`,
        task: `<p>Chaque ligne ressemble à ceci :</p>
<pre>2026-12-26 08:14:02 ERROR [impression] File bloquée</pre>
<p>Écris <code>analyser_ligne</code> : un dictionnaire <code>moment</code> (un datetime), <code>niveau</code>, <code>service</code>, <code>message</code>, ou <code>None</code> si la ligne n'a pas cette forme.</p>`,
        starter: py`def analyser_ligne(ligne):
    """Décode une ligne ; renvoie None si le format est inconnu."""
    motif = r"(?P<moment>\d{4}-\d\d-\d\d \d\d:\d\d:\d\d) "  # à compléter
    pass`,
        demo: py`print(analyser_ligne("2026-12-26 08:14:02 ERROR [impression] File bloquée"))
print(analyser_ligne("n'importe quoi"))`,
        hints: [
          "La suite du motif : le niveau (\\w+), une espace, le service entre \\[ et \\], une espace, puis .* pour le message.",
          "m = re.match(motif, ligne.strip()) ; if m is None: return None ; ensuite le dictionnaire avec m[\"niveau\"], etc.",
        ],
        solution: py`def analyser_ligne(ligne):
    """Décode une ligne ; renvoie None si le format est inconnu."""
    motif = (
        r"(?P<moment>\d{4}-\d\d-\d\d \d\d:\d\d:\d\d) "
        r"(?P<niveau>\w+) \[(?P<service>[^\]]+)\] (?P<message>.*)"
    )
    m = re.match(motif, ligne.strip())
    if m is None:
        return None
    return {
        "moment": datetime.strptime(m["moment"], FORMAT_DATE),
        "niveau": m["niveau"],
        "service": m["service"],
        "message": m["message"],
    }`,
        tests: py`def test_ligne_valide():
    """Une ligne valide est décodée au complet"""
    e = analyser_ligne("2026-12-26 08:14:02 ERROR [impression] File bloquée")
    assert e == {"moment": datetime(2026, 12, 26, 8, 14, 2), "niveau": "ERROR", "service": "impression", "message": "File bloquée"}


def test_service_avec_tiret():
    """Un service peut contenir un tiret"""
    assert analyser_ligne("2026-12-26 08:14:02 INFO [wifi-etage2] OK")["service"] == "wifi-etage2"


def test_ligne_invalide():
    """Une ligne inconnue donne None"""
    assert analyser_ligne("bonjour") is None
    assert analyser_ligne("") is None`,
      },
      {
        id: "lire", title: "Lire un fichier entier", names: ["lire_journal"],
        notion: `<p>Un fichier se lit ligne par ligne avec <code>with</code>, qui le referme toujours :</p>
<pre>with open(chemin, encoding="utf-8") as f:
    for ligne in f:
        ...</pre>
<p>Une fonction peut renvoyer <b>deux valeurs</b> : <code>return a, b</code>. Les vrais journaux contiennent des lignes abîmées : on les compte au lieu de planter ou de les cacher.</p>`,
        task: `<p>Écris <code>lire_journal(chemin)</code>, qui renvoie <code>(entrees, ignorees)</code> : la liste des lignes décodées, et le nombre de lignes non reconnues. Les lignes vides ne comptent pas.</p>`,
        starter: py`def lire_journal(chemin):
    """Renvoie (entrées décodées, nombre de lignes ignorées)."""
    entrees = []
    ignorees = 0
    # À toi de jouer
    return entrees, ignorees`,
        demo: py`Path("essai.log").write_text("2026-12-26 08:14:02 INFO [vpn] Connecté\n???\n", encoding="utf-8")
print(lire_journal("essai.log"))`,
        hints: [
          "Dans la boucle : if not ligne.strip(): continue.",
          "Appelle analyser_ligne une seule fois, garde le résultat dans une variable, puis teste s'il vaut None.",
        ],
        solution: py`def lire_journal(chemin):
    """Renvoie (entrées décodées, nombre de lignes ignorées)."""
    entrees = []
    ignorees = 0
    with open(chemin, encoding="utf-8") as fichier:
        for ligne in fichier:
            if not ligne.strip():
                continue
            entree = analyser_ligne(ligne)
            if entree is None:
                ignorees += 1
            else:
                entrees.append(entree)
    return entrees, ignorees`,
        tests: py`JOURNAL = """2026-12-26 08:00:00 INFO [vpn] Connexion établie
2026-12-26 08:01:00 ERROR [impression] File bloquée
2026-12-26 08:02:00 ERROR [impression] File bloquée
ligne abîmée

2026-12-26 08:03:30 ERROR [impression] Pilote absent
2026-12-26 09:00:00 ERROR [vpn] Délai dépassé
"""


def ecrire(tmp_path):
    fichier = tmp_path / "parc.log"
    fichier.write_text(JOURNAL, encoding="utf-8")
    return fichier


def test_lire_entrees(tmp_path):
    """Les cinq lignes valides sont lues"""
    entrees, _ = lire_journal(ecrire(tmp_path))
    assert len(entrees) == 5


def test_lignes_ignorees(tmp_path):
    """La ligne abîmée est comptée, pas la ligne vide"""
    _, ignorees = lire_journal(ecrire(tmp_path))
    assert ignorees == 1`,
      },
      {
        id: "compter", title: "Compter avec Counter", names: ["compter"],
        notion: `<p><code>Counter</code> compte pour toi :</p>
<pre>Counter(["a", "b", "a"])            # {"a": 2, "b": 1}
Counter(["a", "b", "a"]).most_common()  # [("a", 2), ("b", 1)]</pre>
<p>En passant le <b>nom du champ</b> en paramètre, une seule fonction compte par niveau, par service ou par message.</p>`,
        task: `<p>Écris <code>compter(entrees, champ, niveau=None)</code> : une liste de paires (valeur, nombre), du plus fréquent au moins fréquent. Si <code>niveau</code> est donné, ne compte que ces entrées.</p>`,
        starter: py`def compter(entrees, champ, niveau=None):
    """Compte les valeurs d'un champ, de la plus à la moins fréquente."""
    pass`,
        demo: py`e = [{"niveau": "ERROR", "service": "vpn"}, {"niveau": "INFO", "service": "vpn"}, {"niveau": "ERROR", "service": "wifi"}]
print(compter(e, "service"))
print(compter(e, "service", niveau="ERROR"))`,
        hints: [
          "Counter accepte une expression génératrice : Counter(e[champ] for e in entrees).",
          "Ajoute une condition : if niveau is None or e[\"niveau\"] == niveau, puis .most_common().",
        ],
        solution: py`def compter(entrees, champ, niveau=None):
    """Compte les valeurs d'un champ, de la plus à la moins fréquente."""
    return Counter(
        e[champ] for e in entrees
        if niveau is None or e["niveau"] == niveau
    ).most_common()`,
        tests: py`def test_compter_niveaux(tmp_path):
    """On compte les entrées par niveau"""
    entrees, _ = lire_journal(ecrire(tmp_path))
    assert compter(entrees, "niveau") == [("ERROR", 4), ("INFO", 1)]


def test_compter_erreurs_par_service(tmp_path):
    """Le filtre par niveau fonctionne"""
    entrees, _ = lire_journal(ecrire(tmp_path))
    assert compter(entrees, "service", niveau="ERROR") == [("impression", 3), ("vpn", 1)]


def test_compter_vide():
    """Aucune entrée donne une liste vide"""
    assert compter([], "service") == []`,
      },
      {
        id: "pics", title: "Détecter une panne", names: ["detecter_pics"],
        notion: `<p>Dix erreurs dans un mois, c'est normal. Trois en cinq minutes, c'est une panne. On cherche donc des erreurs <b>rapprochées dans le temps</b>.</p>
<p>L'idée de la <b>fenêtre glissante</b> : dans la liste triée des moments d'un service, on compare chaque moment avec celui situé <code>seuil - 1</code> places plus loin. S'ils sont assez proches, il y a un pic.</p>
<pre>datetime(…, 8, 3) - datetime(…, 8, 0) &lt;= timedelta(minutes=5)</pre>`,
        task: `<p>Écris <code>detecter_pics(entrees, seuil=3, minutes=5)</code> : la liste triée des services ayant au moins <code>seuil</code> entrées <code>ERROR</code> en <code>minutes</code> minutes ou moins.</p>`,
        starter: py`def detecter_pics(entrees, seuil=3, minutes=5):
    """Renvoie les services qui ont trop d'erreurs rapprochées."""
    moments = {}  # service -> liste des moments d'erreur
    # À toi de jouer
    pass`,
        demo: py`def err(m):
    return {"niveau": "ERROR", "service": "vpn", "moment": datetime(2026, 12, 26, 8, m)}

print(detecter_pics([err(0), err(2), err(4)]))
print(detecter_pics([err(0), err(20), err(40)]))`,
        hints: [
          "Remplis d'abord moments : moments.setdefault(e[\"service\"], []).append(e[\"moment\"]) pour chaque ERROR.",
          "Pour chaque liste triée : any(fin - debut <= timedelta(minutes=minutes) for debut, fin in zip(liste, liste[seuil - 1:])).",
        ],
        solution: py`def detecter_pics(entrees, seuil=3, minutes=5):
    """Renvoie les services qui ont trop d'erreurs rapprochées."""
    moments = {}
    for e in entrees:
        if e["niveau"] == "ERROR":
            moments.setdefault(e["service"], []).append(e["moment"])

    fenetre = timedelta(minutes=minutes)
    pics = []
    for service, liste in moments.items():
        liste.sort()
        if any(fin - debut <= fenetre for debut, fin in zip(liste, liste[seuil - 1:])):
            pics.append(service)
    return sorted(pics)`,
        tests: py`def erreur(service, heure, minute):
    return {"niveau": "ERROR", "service": service, "moment": datetime(2026, 12, 26, heure, minute)}


def test_pic_detecte(tmp_path):
    """Trois erreurs en cinq minutes : pic"""
    entrees, _ = lire_journal(ecrire(tmp_path))
    assert detecter_pics(entrees) == ["impression"]


def test_erreurs_espacees():
    """Trois erreurs espacées : pas de pic"""
    assert detecter_pics([erreur("vpn", 8, 0), erreur("vpn", 9, 0), erreur("vpn", 10, 0)]) == []


def test_pic_au_milieu():
    """Un pic est trouvé même s'il ne commence pas à la première erreur"""
    entrees = [erreur("vpn", 6, 0), erreur("vpn", 8, 0), erreur("vpn", 8, 1), erreur("vpn", 8, 2)]
    assert detecter_pics(entrees) == ["vpn"]


def test_ordre_indifferent():
    """Les entrées peuvent arriver dans le désordre"""
    entrees = [erreur("vpn", 8, 4), erreur("vpn", 8, 0), erreur("vpn", 8, 2)]
    assert detecter_pics(entrees) == ["vpn"]


def test_seuil_reglable():
    """Le seuil est réglable"""
    assert detecter_pics([erreur("vpn", 8, 0), erreur("vpn", 8, 1)], seuil=2) == ["vpn"]`,
      },
      {
        id: "cli", title: "Rapport et code de sortie", names: ["rapport", "main"],
        notion: `<p>Un programme signale son résultat par son <b>code de sortie</b> : <code>0</code> si tout va bien, autre chose sinon. Une tâche planifiée peut alors envoyer une alerte toute seule.</p>
<p>Pour assembler un texte : une liste de lignes, puis <code>"\\n".join(lignes)</code>.</p>`,
        task: `<ul><li><code>rapport(entrees, ignorees, pics)</code> renvoie un texte qui contient <code>Entrées : 5</code>, <code>Lignes ignorées : 1</code>, une ligne <code>- impression : 3</code> par service en erreur, et <code>ALERTE : impression</code> pour chaque pic.</li>
<li><code>main(argv=None)</code> reçoit le chemin du journal et <code>--seuil</code>, affiche le rapport et renvoie <code>1</code> s'il y a un pic, sinon <code>0</code>.</li></ul>`,
        starter: py`def rapport(entrees, ignorees, pics):
    """Résume l'analyse en texte lisible."""
    pass


def main(argv=None):
    """Affiche le rapport ; renvoie 1 si un pic est détecté."""
    parser = argparse.ArgumentParser(description="Analyse de journaux")
    pass`,
        demo: py`Path("essai.log").write_text("2026-12-26 08:14:02 ERROR [vpn] Coupure\n", encoding="utf-8")
print("code de sortie :", main(["essai.log", "--seuil", "1"]))`,
        hints: [
          "Dans rapport : lignes = [f\"Entrées : {len(entrees)}\", ...], puis une boucle sur compter(entrees, \"service\", niveau=\"ERROR\").",
          "Dans main : parser.add_argument(\"chemin\") et parser.add_argument(\"--seuil\", type=int, default=3). À la fin : return 1 if pics else 0.",
        ],
        solution: py`def rapport(entrees, ignorees, pics):
    """Résume l'analyse en texte lisible."""
    lignes = [
        f"Entrées : {len(entrees)}",
        f"Lignes ignorées : {ignorees}",
        "Erreurs par service :",
    ]
    for service, nombre in compter(entrees, "service", niveau="ERROR"):
        lignes.append(f"- {service} : {nombre}")
    for service in pics:
        lignes.append(f"ALERTE : {service}")
    return "\n".join(lignes)


def main(argv=None):
    """Affiche le rapport ; renvoie 1 si un pic est détecté."""
    parser = argparse.ArgumentParser(description="Analyse de journaux")
    parser.add_argument("chemin", type=Path)
    parser.add_argument("--seuil", type=int, default=3)
    args = parser.parse_args(argv)

    entrees, ignorees = lire_journal(args.chemin)
    pics = detecter_pics(entrees, seuil=args.seuil)
    print(rapport(entrees, ignorees, pics))
    return 1 if pics else 0`,
        tests: py`def test_rapport(tmp_path):
    """Le rapport contient les chiffres clés"""
    entrees, ignorees = lire_journal(ecrire(tmp_path))
    texte = rapport(entrees, ignorees, ["impression"])
    for attendu in ("Entrées : 5", "Lignes ignorées : 1", "- impression : 3", "ALERTE : impression"):
        assert attendu in texte


def test_code_de_sortie_alerte(tmp_path, capsys):
    """Un pic donne le code de sortie 1"""
    assert main([str(ecrire(tmp_path))]) == 1
    assert "ALERTE" in capsys.readouterr().out


def test_code_de_sortie_normal(tmp_path, capsys):
    """Sans pic, le code de sortie est 0"""
    assert main([str(ecrire(tmp_path)), "--seuil", "10"]) == 0
    assert "ALERTE" not in capsys.readouterr().out`,
      },
    ],
    samples: {
      "exemples/parc.log": `2026-12-26 08:00:00 INFO [vpn] Connexion établie
2026-12-26 08:01:00 ERROR [impression] File bloquée
2026-12-26 08:02:00 ERROR [impression] File bloquée
2026-12-26 08:03:30 ERROR [impression] Pilote absent
2026-12-26 08:20:00 WARNING [wifi-etage2] Signal faible
2026-12-26 09:00:00 ERROR [vpn] Délai dépassé
`,
    },
    usage: ["python journaux.py exemples/parc.log", "python journaux.py exemples/parc.log --seuil 5"],
    limits: "Un seul format de ligne est reconnu et tout le fichier est gardé en mémoire. Le journal d'exemple est fictif.",
    cv: {
      fr: "Développé en Python un analyseur de journaux système qui repère les pannes par fenêtre glissante et renvoie un code de sortie exploitable par une tâche planifiée ({tests} tests pytest, CI GitHub Actions).",
      en: "Built a Python log analyzer that flags outages with a sliding time window and returns an exit code usable by scheduled jobs ({tests} pytest tests, GitHub Actions CI).",
    },
    interview: ["Comment fonctionne ta fenêtre glissante, et quel est son coût ?", "Comment traiterais-tu un journal de 10 Go ?"],
  },

  /* ==================================================================== */
  {
    id: "at-caviardeur", title: "Caviardeur de renseignements personnels", level: "Intermédiaire", duration: "3 à 4 h",
    icon: "shield", after: "py-functions", module: "caviardeur",
    pitch: "Repère et masque courriels, téléphones, codes postaux et NAS dans des fichiers texte.",
    why: "La protection des renseignements personnels concerne tous les employeurs du Québec, et c'est une étape courante avant d'envoyer du texte à une IA.",
    imports: py`"""Masque des renseignements personnels dans des fichiers texte."""
import argparse
import re
from collections import Counter
from pathlib import Path`,
    testImports: "",
    steps: [
      {
        id: "motifs", title: "Repérer courriels, téléphones et codes postaux", names: ["MOTIFS", "trouver"],
        notion: `<p>On range les motifs dans un <b>dictionnaire</b> : ajouter un type de donnée devient une ligne de plus, sans toucher au reste.</p>
<p><code>re.finditer(motif, texte)</code> donne chaque correspondance : <code>m.group()</code> pour le texte, <code>m.start()</code> pour la position.</p>
<p><code>[A-Z]</code> une majuscule, <code>?</code> facultatif, <code>{3}</code> trois fois, <code>[ -]?</code> une espace ou un tiret facultatif.</p>`,
        task: `<p>Le courriel est fourni. Ajoute à <code>MOTIFS</code> les clés <code>TELEPHONE</code> (514-555-0199, (514) 555-0199, 514 555 0199) et <code>CODE_POSTAL</code> (H2X 1Y4, h2x1y4).</p>
<p>Écris ensuite <code>trouver(texte)</code> : une liste de paires (type, valeur) dans l'ordre du texte.</p>`,
        starter: py`MOTIFS = {
    "COURRIEL": r"[\w.+-]+@[\w-]+(?:\.[\w-]+)+",
    # Ajoute TELEPHONE et CODE_POSTAL
}


def trouver(texte):
    """Renvoie [(type, valeur), ...] dans l'ordre du texte."""
    pass`,
        demo: py`print(trouver("Écris à ana@exemple.ca ou appelle le (514) 555-0199, H2X 1Y4"))`,
        hints: [
          "Téléphone : \\(?\\b\\d{3}\\)?[ .-]?\\d{3}[ .-]?\\d{4}\\b. Code postal : \\b[A-Za-z]\\d[A-Za-z][ -]?\\d[A-Za-z]\\d\\b.",
          "Ajoute des triplets (m.start(), type, m.group()) à une liste, trie-la, puis enlève la position.",
        ],
        solution: py`MOTIFS = {
    "COURRIEL": r"[\w.+-]+@[\w-]+(?:\.[\w-]+)+",
    "TELEPHONE": r"\(?\b\d{3}\)?[ .-]?\d{3}[ .-]?\d{4}\b",
    "CODE_POSTAL": r"\b[A-Za-z]\d[A-Za-z][ -]?\d[A-Za-z]\d\b",
}


def trouver(texte):
    """Renvoie [(type, valeur), ...] dans l'ordre du texte."""
    trouves = []
    for nom, motif in MOTIFS.items():
        for m in re.finditer(motif, texte):
            trouves.append((m.start(), nom, m.group()))
    return [(nom, valeur) for _, nom, valeur in sorted(trouves)]`,
        tests: py`def test_trouver_dans_l_ordre():
    """Les trouvailles suivent l'ordre du texte"""
    assert trouver("514-555-0199 puis ana@exemple.ca") == [("TELEPHONE", "514-555-0199"), ("COURRIEL", "ana@exemple.ca")]


def test_formats_telephone():
    """Trois écritures du téléphone sont reconnues"""
    for numero in ("514-555-0199", "(514) 555-0199", "514 555 0199"):
        assert trouver(numero) == [("TELEPHONE", numero)]


def test_code_postal():
    """Le code postal est reconnu, collé ou en minuscules"""
    assert trouver("H2X 1Y4 et h2x1y4") == [("CODE_POSTAL", "H2X 1Y4"), ("CODE_POSTAL", "h2x1y4")]


def test_texte_sans_donnee():
    """Un texte ordinaire ne déclenche rien"""
    assert trouver("Réunion le 26 décembre, salle 204") == []`,
      },
      {
        id: "luhn", title: "Valider un NAS avec l'algorithme de Luhn", names: ["nas_valide"],
        notion: `<p>Neuf chiffres ne font pas forcément un NAS : ce peut être un numéro de commande. Le vrai a une <b>somme de contrôle</b>, l'algorithme de Luhn, aussi utilisé par les cartes de crédit :</p>
<ol><li>double un chiffre sur deux, à partir du 2<sup>e</sup> ;</li><li>si le double dépasse 9, enlève 9 ;</li><li>la somme totale doit être un multiple de 10.</li></ol>
<p><code>enumerate(liste)</code> donne la position et la valeur. <code>i % 2 == 1</code> cible le 2<sup>e</sup>, le 4<sup>e</sup>…</p>`,
        task: `<p>Écris <code>nas_valide(numero)</code>. Elle accepte espaces et tirets, exige 9 chiffres et renvoie <code>True</code> ou <code>False</code>.</p>
<p><code>046 454 286</code> est un numéro fictif qui passe le contrôle.</p>`,
        starter: py`def nas_valide(numero):
    """Vérifie la somme de contrôle (Luhn) d'un NAS."""
    chiffres = [int(c) for c in numero if c.isdigit()]
    # À toi de jouer
    pass`,
        demo: py`print(nas_valide("046 454 286"), nas_valide("046 454 287"))`,
        hints: [
          "Commence par : if len(chiffres) != 9: return False.",
          "Dans la boucle : if i % 2 == 1: c *= 2, puis if c > 9: c -= 9, puis total += c.",
        ],
        solution: py`def nas_valide(numero):
    """Vérifie la somme de contrôle (Luhn) d'un NAS."""
    chiffres = [int(c) for c in numero if c.isdigit()]
    if len(chiffres) != 9:
        return False
    total = 0
    for i, c in enumerate(chiffres):
        if i % 2 == 1:
            c *= 2
            if c > 9:
                c -= 9
        total += c
    return total % 10 == 0`,
        tests: py`def test_nas_valide():
    """Un numéro correct est accepté, avec ou sans espaces"""
    assert nas_valide("046 454 286") is True
    assert nas_valide("046454286") is True


def test_nas_un_chiffre_faux():
    """Un seul chiffre changé suffit à le refuser"""
    assert nas_valide("046 454 287") is False


def test_nas_mauvaise_longueur():
    """Il faut exactement neuf chiffres"""
    assert nas_valide("0") is False
    assert nas_valide("") is False`,
      },
      {
        id: "caviarder", title: "Masquer les données", names: ["caviarder"],
        notion: `<p><code>re.sub</code> remplace les correspondances. Le remplacement peut être une <b>fonction</b> qui décide au cas par cas :</p>
<pre>def remplacer(m):
    return "X" if utile(m.group()) else m.group()

re.sub(motif, remplacer, texte)</pre>
<p>Une fonction définie dans une autre voit ses variables, par exemple un <code>Counter</code>.</p>`,
        task: `<p>Écris <code>caviarder(texte)</code>, qui renvoie <code>(texte_masqué, compte)</code>.</p>
<ul><li>Les NAS <b>valides seulement</b> deviennent <code>[NAS]</code>.</li><li>Chaque type de <code>MOTIFS</code> devient <code>[COURRIEL]</code>, <code>[TELEPHONE]</code>…</li><li><code>compte</code> est un <code>Counter</code> par type.</li></ul>`,
        starter: py`def caviarder(texte):
    """Renvoie (texte masqué, Counter des éléments masqués)."""
    compte = Counter()
    motif_nas = r"\b\d{3}[ -]?\d{3}[ -]?\d{3}\b"
    # À toi de jouer
    return texte, compte`,
        demo: py`print(caviarder("NAS 046 454 286, commande 123 456 789, ana@exemple.ca"))`,
        hints: [
          "Écris masquer_nas(m) : si nas_valide(m.group()), compte[\"NAS\"] += 1 et return \"[NAS]\" ; sinon return m.group().",
          "Pour les autres : texte, n = re.subn(motif, f\"[{nom}]\", texte). subn renvoie aussi le nombre de remplacements. N'ajoute au compte que si n > 0.",
        ],
        solution: py`def caviarder(texte):
    """Renvoie (texte masqué, Counter des éléments masqués)."""
    compte = Counter()
    motif_nas = r"\b\d{3}[ -]?\d{3}[ -]?\d{3}\b"

    def masquer_nas(m):
        if not nas_valide(m.group()):
            return m.group()
        compte["NAS"] += 1
        return "[NAS]"

    texte = re.sub(motif_nas, masquer_nas, texte)
    for nom, motif in MOTIFS.items():
        texte, nombre = re.subn(motif, f"[{nom}]", texte)
        if nombre:
            compte[nom] += nombre
    return texte, compte`,
        tests: py`def test_caviarder_tout():
    """Chaque donnée est remplacée par son étiquette"""
    texte, _ = caviarder("Ana, 514-555-0199, ana@exemple.ca, H2X 1Y4, NAS 046-454-286")
    assert texte == "Ana, [TELEPHONE], [COURRIEL], [CODE_POSTAL], NAS [NAS]"


def test_compte():
    """Le compte par type est exact"""
    _, compte = caviarder("a@b.ca c@d.ca 514-555-0199")
    assert compte == {"COURRIEL": 2, "TELEPHONE": 1}


def test_numero_de_commande_garde():
    """Neuf chiffres qui ne sont pas un NAS restent en place"""
    assert caviarder("Commande 123 456 789")[0] == "Commande 123 456 789"


def test_texte_propre():
    """Un texte sans donnée reste identique"""
    assert caviarder("Bonjour") == ("Bonjour", {})`,
      },
      {
        id: "dossier", title: "Traiter un dossier complet", names: ["caviarder_dossier"],
        notion: `<p><code>Path</code> parcourt un dossier :</p>
<pre>for fichier in sorted(Path(source).glob("*.txt")):
    print(fichier.name)</pre>
<p><code>dossier.mkdir(parents=True, exist_ok=True)</code> crée le dossier s'il manque, et <code>dossier / "a.txt"</code> construit un chemin. On écrit toujours dans un <b>autre dossier</b> : l'original n'est jamais modifié.</p>`,
        task: `<p>Écris <code>caviarder_dossier(source, destination)</code> : elle masque chaque <code>.txt</code>, l'écrit sous le même nom dans <code>destination</code> et renvoie <code>{nom_du_fichier: nombre_masqué}</code>.</p>`,
        starter: py`def caviarder_dossier(source, destination):
    """Caviarde les .txt d'un dossier ; renvoie {nom: nombre masqué}."""
    pass`,
        demo: py`Path("entree").mkdir(exist_ok=True)
Path("entree/note.txt").write_text("Joindre ana@exemple.ca", encoding="utf-8")
print(caviarder_dossier("entree", "sortie"))
print(Path("sortie/note.txt").read_text(encoding="utf-8"))`,
        hints: [
          "Convertis d'abord : destination = Path(destination), puis destination.mkdir(...).",
          "Le nombre masqué d'un fichier est sum(compte.values()).",
        ],
        solution: py`def caviarder_dossier(source, destination):
    """Caviarde les .txt d'un dossier ; renvoie {nom: nombre masqué}."""
    destination = Path(destination)
    destination.mkdir(parents=True, exist_ok=True)
    resultats = {}
    for fichier in sorted(Path(source).glob("*.txt")):
        texte, compte = caviarder(fichier.read_text(encoding="utf-8"))
        (destination / fichier.name).write_text(texte, encoding="utf-8")
        resultats[fichier.name] = sum(compte.values())
    return resultats`,
        tests: py`def preparer(tmp_path):
    source = tmp_path / "entree"
    source.mkdir()
    (source / "a.txt").write_text("ana@exemple.ca et 514-555-0199", encoding="utf-8")
    (source / "b.txt").write_text("Rien à masquer", encoding="utf-8")
    (source / "c.csv").write_text("ana@exemple.ca", encoding="utf-8")
    return source, tmp_path / "sortie"


def test_dossier_compte(tmp_path):
    """Seuls les .txt sont traités, avec leur compte"""
    source, sortie = preparer(tmp_path)
    assert caviarder_dossier(source, sortie) == {"a.txt": 2, "b.txt": 0}


def test_dossier_ecrit(tmp_path):
    """La version masquée est écrite dans la destination"""
    source, sortie = preparer(tmp_path)
    caviarder_dossier(source, sortie)
    assert (sortie / "a.txt").read_text(encoding="utf-8") == "[COURRIEL] et [TELEPHONE]"


def test_original_intact(tmp_path):
    """Le fichier d'origine n'est pas modifié"""
    source, sortie = preparer(tmp_path)
    caviarder_dossier(source, sortie)
    assert "ana@exemple.ca" in (source / "a.txt").read_text(encoding="utf-8")`,
      },
      {
        id: "cli", title: "La commande finale", names: ["main"],
        notion: `<p>Un bon outil <b>refuse les situations dangereuses</b>. Ici : si la source et la destination sont le même dossier, les originaux seraient écrasés.</p>
<p><code>parser.error("message")</code> affiche l'erreur et quitte avec le code 2. <code>Path.resolve()</code> donne le chemin absolu, ce qui permet de comparer deux dossiers.</p>`,
        task: `<p>Écris <code>main(argv=None)</code> avec deux arguments, <code>source</code> et <code>destination</code>.</p>
<ul><li>Source absente ou dossiers identiques : <code>parser.error(...)</code>.</li><li>Sinon, une ligne par fichier, comme <code>a.txt : 2</code>, puis <code>Total : 2</code>. Renvoie <code>0</code>.</li></ul>`,
        starter: py`def main(argv=None):
    """Caviarde un dossier depuis le terminal."""
    parser = argparse.ArgumentParser(description="Masque les renseignements personnels")
    pass`,
        demo: py`Path("entree").mkdir(exist_ok=True)
Path("entree/note.txt").write_text("Joindre ana@exemple.ca", encoding="utf-8")
main(["entree", "sortie"])`,
        hints: [
          "parser.add_argument(\"source\", type=Path), et la même chose pour destination.",
          "Vérifie args.source.is_dir(), puis args.source.resolve() == args.destination.resolve().",
        ],
        solution: py`def main(argv=None):
    """Caviarde un dossier depuis le terminal."""
    parser = argparse.ArgumentParser(description="Masque les renseignements personnels")
    parser.add_argument("source", type=Path)
    parser.add_argument("destination", type=Path)
    args = parser.parse_args(argv)

    if not args.source.is_dir():
        parser.error(f"Dossier introuvable : {args.source}")
    if args.source.resolve() == args.destination.resolve():
        parser.error("La destination doit être différente de la source")

    resultats = caviarder_dossier(args.source, args.destination)
    for nom, nombre in resultats.items():
        print(f"{nom} : {nombre}")
    print(f"Total : {sum(resultats.values())}")
    return 0`,
        tests: py`def test_cli(tmp_path, capsys):
    """La commande affiche le détail et le total"""
    source, sortie = preparer(tmp_path)
    assert main([str(source), str(sortie)]) == 0
    affiche = capsys.readouterr().out
    assert "a.txt : 2" in affiche
    assert "Total : 2" in affiche


def test_cli_meme_dossier(tmp_path):
    """Écraser les originaux est refusé"""
    source, _ = preparer(tmp_path)
    with pytest.raises(SystemExit):
        main([str(source), str(source)])


def test_cli_source_absente(tmp_path):
    """Une source inexistante est refusée"""
    with pytest.raises(SystemExit):
        main([str(tmp_path / "rien"), str(tmp_path / "sortie")])`,
      },
    ],
    samples: { "exemples/note.txt": "Client fictif : Ana Tremblay, 514-555-0199, ana@exemple.ca, H2X 1Y4.\nNAS fictif : 046 454 286. Commande : 123 456 789.\n" },
    usage: ["python caviardeur.py exemples sortie"],
    limits: "Les noms, adresses civiques et dates de naissance ne sont pas détectés. Cet outil aide à masquer des données, il ne garantit pas la conformité à une loi.",
    cv: {
      fr: "Développé un outil Python qui masque courriels, téléphones, codes postaux et NAS (validés par l'algorithme de Luhn) dans des lots de fichiers texte, avec {tests} tests pytest et CI GitHub Actions.",
      en: "Built a Python tool that redacts emails, phone numbers, postal codes and Canadian SINs (Luhn-validated) from batches of text files, with {tests} pytest tests and GitHub Actions CI.",
    },
    interview: ["Pourquoi valider le NAS plutôt que masquer tous les nombres à neuf chiffres ?", "Que rate ton outil, et comment le mesurerais-tu ?"],
  },

  /* ==================================================================== */
  {
    id: "at-recherche", title: "Moteur de recherche documentaire", level: "Avancé", duration: "4 à 5 h",
    icon: "database", after: "py-functions", module: "recherche",
    pitch: "Trouve les documents qui répondent à une question, avec TF-IDF codé à la main et une évaluation chiffrée.",
    why: "C'est la partie « recherche » d'un système RAG. La coder toi-même prouve que tu comprends ce que font les outils d'IA.",
    imports: py`"""Moteur de recherche TF-IDF, sans bibliothèque externe."""
import argparse
import math
import re
import unicodedata
from collections import Counter
from pathlib import Path

MOTS_VIDES = set(
    "a au aux avec ce ces comment dans de des du elle en est et il je la le les "
    "leur ma mes mon ne nous on ou par pas pour qu que qui sa se ses son sur un une vous".split()
)`,
    testImports: "",
    steps: [
      {
        id: "decouper", title: "Transformer un texte en mots", names: ["decouper"],
        notion: `<p>« Réinitialiser », « réinitialiser » et « reinitialiser » doivent compter comme le même mot. On <b>normalise</b> : minuscules, puis sans accents.</p>
<pre>sans = unicodedata.normalize("NFD", texte)
# "é" devient "e" suivi d'un accent séparé
"".join(c for c in sans if unicodedata.category(c) != "Mn")</pre>
<p><code>re.findall(r"[a-z0-9]+", texte)</code> extrait ensuite les mots. Les <b>mots vides</b> (le, de, est…) sont partout : ils n'aident pas à distinguer les documents.</p>`,
        task: `<p>Écris <code>decouper(texte)</code> : la liste des mots en minuscules, sans accents, sans les <code>MOTS_VIDES</code> ni les mots d'une seule lettre.</p>`,
        starter: py`def decouper(texte):
    """Découpe un texte en mots normalisés."""
    pass`,
        demo: py`print(decouper("Comment réinitialiser le mot de passe ?"))`,
        hints: [
          "Procède en trois lignes : minuscules et NFD, retrait des accents, findall.",
          "Termine par : [m for m in mots if len(m) > 1 and m not in MOTS_VIDES].",
        ],
        solution: py`def decouper(texte):
    """Découpe un texte en mots normalisés."""
    decompose = unicodedata.normalize("NFD", texte.lower())
    sans_accents = "".join(c for c in decompose if unicodedata.category(c) != "Mn")
    mots = re.findall(r"[a-z0-9]+", sans_accents)
    return [m for m in mots if len(m) > 1 and m not in MOTS_VIDES]`,
        tests: py`def test_decouper():
    """Accents, majuscules et mots vides sont traités"""
    assert decouper("Comment RÉINITIALISER le mot de passe ?") == ["reinitialiser", "mot", "passe"]


def test_decouper_apostrophe():
    """L'apostrophe sépare les mots"""
    assert decouper("l'imprimante d'Éric") == ["imprimante", "eric"]


def test_decouper_vide():
    """Un texte vide donne une liste vide"""
    assert decouper("") == []`,
      },
      {
        id: "indexer", title: "Construire l'index", names: ["indexer"],
        notion: `<p>Deux comptes suffisent :</p>
<ul><li><b>tf</b> : combien de fois un mot apparaît <b>dans un document</b> ;</li><li><b>df</b> : dans <b>combien de documents</b> il apparaît.</li></ul>
<p>Pour df, chaque document compte une seule fois par mot. <code>df.update(set(mots))</code> fait exactement cela.</p>`,
        task: `<p>Écris <code>indexer(documents)</code>. L'entrée est <code>{nom: texte}</code>. La sortie est <code>{"n": nombre_de_documents, "tf": {nom: Counter}, "df": Counter}</code>.</p>`,
        starter: py`def indexer(documents):
    """Construit l'index {"n", "tf", "df"}."""
    pass`,
        demo: py`print(indexer({"a": "vpn vpn wifi", "b": "wifi lent"}))`,
        hints: [
          "tf se construit en une ligne : {nom: Counter(decouper(texte)) for nom, texte in documents.items()}.",
          "Ensuite : df = Counter(), puis for compte in tf.values(): df.update(set(compte)).",
        ],
        solution: py`def indexer(documents):
    """Construit l'index {"n", "tf", "df"}."""
    tf = {nom: Counter(decouper(texte)) for nom, texte in documents.items()}
    df = Counter()
    for compte in tf.values():
        df.update(set(compte))
    return {"n": len(documents), "tf": tf, "df": df}`,
        tests: py`DOCS = {
    "vpn.txt": "Le VPN refuse la connexion. Redémarrer le client VPN, puis vérifier le certificat.",
    "imprimante.txt": "L'imprimante est bloquée. Vider la file d'impression et redémarrer le poste.",
    "compte.txt": "Réinitialiser le mot de passe du compte depuis le portail, puis attendre dix minutes.",
}


def test_index_tf():
    """tf compte les répétitions dans un document"""
    assert indexer(DOCS)["tf"]["vpn.txt"]["vpn"] == 2


def test_index_df():
    """df compte les documents, pas les répétitions"""
    index = indexer(DOCS)
    assert index["df"]["vpn"] == 1
    assert index["df"]["redemarrer"] == 2


def test_index_n():
    """n est le nombre de documents"""
    assert indexer(DOCS)["n"] == 3`,
      },
      {
        id: "poids", title: "Donner un poids aux mots", names: ["vecteur"],
        notion: `<p>Un mot rare en dit plus qu'un mot fréquent. L'<b>idf</b> mesure cette rareté :</p>
<pre>idf = math.log((1 + n) / (1 + df)) + 1</pre>
<p>Le poids d'un mot est <code>tf × idf</code>. Un texte devient alors un <b>vecteur</b> : un dictionnaire mot → poids. Les embeddings suivent la même idée, avec des nombres appris par un modèle.</p>`,
        task: `<p>Écris <code>vecteur(index, compte)</code>, où <code>compte</code> est un <code>Counter</code> de mots. Elle renvoie <code>{mot: tf * idf}</code>.</p>`,
        starter: py`def vecteur(index, compte):
    """Renvoie {mot: poids TF-IDF}."""
    pass`,
        demo: py`index = indexer({"a": "vpn wifi", "b": "wifi lent"})
print(vecteur(index, index["tf"]["a"]))`,
        hints: [
          "index[\"df\"][mot] vaut 0 pour un mot inconnu : Counter ne lève pas d'erreur.",
          "Une compréhension de dictionnaire suffit : {mot: tf * (math.log(...) + 1) for mot, tf in compte.items()}.",
        ],
        solution: py`def vecteur(index, compte):
    """Renvoie {mot: poids TF-IDF}."""
    n = index["n"]
    return {
        mot: tf * (math.log((1 + n) / (1 + index["df"][mot])) + 1)
        for mot, tf in compte.items()
    }`,
        tests: py`def test_mot_rare_pese_plus():
    """À fréquence égale, un mot rare pèse plus"""
    index = indexer(DOCS)
    v = vecteur(index, index["tf"]["imprimante.txt"])
    assert v["bloquee"] > v["redemarrer"]


def test_poids_exact():
    """La formule est respectée"""
    index = {"n": 3, "df": Counter({"vpn": 1})}
    assert round(vecteur(index, Counter({"vpn": 2}))["vpn"], 4) == 3.3863


def test_mot_inconnu():
    """Un mot absent de l'index ne fait pas planter"""
    assert vecteur(indexer(DOCS), Counter({"licorne": 1}))["licorne"] > 0`,
      },
      {
        id: "rechercher", title: "Comparer et classer", names: ["cosinus", "rechercher"],
        notion: `<p>La <b>similarité cosinus</b> mesure si deux vecteurs pointent dans la même direction : 1 pour identiques, 0 pour aucun mot commun.</p>
<pre>produit = somme des a[mot] * b[mot] pour les mots communs
longueur(v) = racine de la somme des carrés
cosinus = produit / (longueur(a) * longueur(b))</pre>
<p>Les bases de données vectorielles utilisent cette même mesure. Attention à la division par zéro.</p>`,
        task: `<ul><li><code>cosinus(a, b)</code> : la similarité, ou <code>0.0</code> si un vecteur est vide.</li>
<li><code>rechercher(index, question, k=3)</code> : au plus <code>k</code> paires (nom, score), de la meilleure à la moins bonne, sans les scores nuls.</li></ul>`,
        starter: py`def cosinus(a, b):
    """Similarité entre deux vecteurs, de 0 à 1."""
    pass


def rechercher(index, question, k=3):
    """Renvoie les k documents les plus proches de la question."""
    pass`,
        demo: py`index = indexer({"vpn": "le vpn refuse la connexion", "wifi": "le wifi est lent"})
print(rechercher(index, "Pourquoi le wifi est lent ?"))`,
        hints: [
          "La longueur : math.sqrt(sum(x * x for x in a.values())). Le produit : sum(p * b.get(mot, 0) for mot, p in a.items()).",
          "Transforme la question avec vecteur(index, Counter(decouper(question))), calcule les scores, trie par score décroissant, coupe avec [:k].",
        ],
        solution: py`def cosinus(a, b):
    """Similarité entre deux vecteurs, de 0 à 1."""
    longueur_a = math.sqrt(sum(x * x for x in a.values()))
    longueur_b = math.sqrt(sum(x * x for x in b.values()))
    if longueur_a == 0 or longueur_b == 0:
        return 0.0
    produit = sum(poids * b.get(mot, 0) for mot, poids in a.items())
    return produit / (longueur_a * longueur_b)


def rechercher(index, question, k=3):
    """Renvoie les k documents les plus proches de la question."""
    cible = vecteur(index, Counter(decouper(question)))
    scores = [
        (nom, cosinus(cible, vecteur(index, compte)))
        for nom, compte in index["tf"].items()
    ]
    trouves = [paire for paire in scores if paire[1] > 0]
    return sorted(trouves, key=lambda paire: paire[1], reverse=True)[:k]`,
        tests: py`def test_cosinus():
    """Identiques : 1. Rien en commun ou vide : 0"""
    assert round(cosinus({"x": 2, "y": 1}, {"x": 2, "y": 1}), 6) == 1.0
    assert cosinus({"x": 1}, {"y": 1}) == 0
    assert cosinus({}, {"x": 1}) == 0


def test_meilleur_document():
    """Le bon document arrive en tête"""
    assert rechercher(indexer(DOCS), "Mon imprimante est bloquée")[0][0] == "imprimante.txt"


def test_limite_k():
    """k limite le nombre de résultats"""
    assert len(rechercher(indexer(DOCS), "redémarrer", k=1)) == 1


def test_aucun_resultat():
    """Aucun mot commun : liste vide"""
    assert rechercher(indexer(DOCS), "recette de crêpes") == []`,
      },
      {
        id: "evaluer", title: "Mesurer la qualité", names: ["taux_de_reussite"],
        notion: `<p>« Ça a l'air de marcher » ne suffit pas. On prépare des questions dont on connaît la bonne réponse, puis on mesure le <b>taux de réussite à k</b> : la part des questions dont le bon document figure dans les k premiers.</p>
<p>Ce chiffre permet de comparer deux versions. C'est ce qu'on appelle une <b>évaluation</b> (eval) en ingénierie de l'IA.</p>`,
        task: `<p>Écris <code>taux_de_reussite(index, cas, k=3)</code>. <code>cas</code> est une liste de paires (question, nom_attendu). Elle renvoie un nombre de 0 à 1, et <code>0.0</code> sans aucun cas.</p>`,
        starter: py`def taux_de_reussite(index, cas, k=3):
    """Part des questions dont le bon document est dans les k premiers."""
    pass`,
        demo: py`index = indexer({"vpn": "le vpn refuse la connexion", "wifi": "le wifi est lent"})
print(taux_de_reussite(index, [("wifi lent", "wifi"), ("écran noir", "vpn")]))`,
        hints: [
          "Pour une question : noms = [nom for nom, _ in rechercher(index, question, k)], puis attendu in noms.",
          "Compte les réussites avec sum(...), puis divise par len(cas). Traite la liste vide d'abord.",
        ],
        solution: py`def taux_de_reussite(index, cas, k=3):
    """Part des questions dont le bon document est dans les k premiers."""
    if not cas:
        return 0.0
    reussites = 0
    for question, attendu in cas:
        noms = [nom for nom, _ in rechercher(index, question, k)]
        if attendu in noms:
            reussites += 1
    return reussites / len(cas)`,
        tests: py`def test_taux_parfait():
    """Toutes les bonnes réponses : 1"""
    cas = [("imprimante bloquée", "imprimante.txt"), ("mot de passe oublié", "compte.txt")]
    assert taux_de_reussite(indexer(DOCS), cas, k=1) == 1.0


def test_taux_partiel():
    """Une bonne réponse sur deux : 0.5"""
    cas = [("certificat vpn", "vpn.txt"), ("recette de crêpes", "compte.txt")]
    assert taux_de_reussite(indexer(DOCS), cas) == 0.5


def test_taux_sans_cas():
    """Sans cas : 0"""
    assert taux_de_reussite(indexer(DOCS), []) == 0.0`,
      },
      {
        id: "cli", title: "La commande finale", names: ["main"],
        notion: `<p>Tout est prêt : il reste à lire un dossier et à afficher les résultats. <code>{score:.2f}</code> garde deux décimales.</p>
<p>Renvoyer <code>1</code> quand rien n'est trouvé suit la convention de <code>grep</code>.</p>`,
        task: `<p>Écris <code>main(argv=None)</code> avec les arguments <code>dossier</code> et <code>question</code>, et l'option <code>-k</code> (3 par défaut).</p>
<ul><li>Lis tous les <code>.txt</code> du dossier.</li><li>Une ligne par résultat, comme <code>0.42  vpn.txt</code> ; renvoie <code>0</code>.</li><li>Sinon affiche <code>Aucun résultat</code> et renvoie <code>1</code>.</li></ul>`,
        starter: py`def main(argv=None):
    """Cherche dans un dossier depuis le terminal."""
    parser = argparse.ArgumentParser(description="Recherche documentaire")
    pass`,
        demo: py`Path("docs").mkdir(exist_ok=True)
Path("docs/wifi.txt").write_text("Le wifi est lent au deuxième étage", encoding="utf-8")
main(["docs", "wifi lent"])`,
        hints: [
          "documents = {f.name: f.read_text(encoding=\"utf-8\") for f in sorted(args.dossier.glob(\"*.txt\"))}",
          "resultats = rechercher(indexer(documents), args.question, args.k), puis if not resultats: ...",
        ],
        solution: py`def main(argv=None):
    """Cherche dans un dossier depuis le terminal."""
    parser = argparse.ArgumentParser(description="Recherche documentaire")
    parser.add_argument("dossier", type=Path)
    parser.add_argument("question")
    parser.add_argument("-k", type=int, default=3)
    args = parser.parse_args(argv)

    documents = {f.name: f.read_text(encoding="utf-8") for f in sorted(args.dossier.glob("*.txt"))}
    resultats = rechercher(indexer(documents), args.question, args.k)
    if not resultats:
        print("Aucun résultat")
        return 1
    for nom, score in resultats:
        print(f"{score:.2f}  {nom}")
    return 0`,
        tests: py`def ecrire_docs(tmp_path):
    for nom, texte in DOCS.items():
        (tmp_path / nom).write_text(texte, encoding="utf-8")
    return str(tmp_path)


def test_cli_trouve(tmp_path, capsys):
    """La commande affiche le bon document"""
    assert main([ecrire_docs(tmp_path), "certificat vpn", "-k", "1"]) == 0
    assert capsys.readouterr().out.strip().endswith("vpn.txt")


def test_cli_rien(tmp_path, capsys):
    """Aucun résultat : message et code 1"""
    assert main([ecrire_docs(tmp_path), "recette de crêpes"]) == 1
    assert "Aucun résultat" in capsys.readouterr().out`,
      },
    ],
    testExtra: "from collections import Counter",
    samples: {
      "exemples/vpn.txt": "Le VPN refuse la connexion. Redémarrer le client VPN, puis vérifier le certificat.\n",
      "exemples/imprimante.txt": "L'imprimante est bloquée. Vider la file d'impression et redémarrer le poste.\n",
      "exemples/compte.txt": "Réinitialiser le mot de passe du compte depuis le portail, puis attendre dix minutes.\n",
    },
    usage: ["python recherche.py exemples \"mon imprimante est bloquée\"", "python recherche.py exemples \"mot de passe oublié\" -k 1"],
    limits: "La recherche se fait sur les mots exacts : « ordinateur » ne trouve pas « poste ». Des embeddings régleraient ce point. Les documents d'exemple sont fictifs.",
    cv: {
      fr: "Conçu en Python un moteur de recherche documentaire TF-IDF sans bibliothèque externe (similarité cosinus, évaluation du taux de réussite à k), avec {tests} tests pytest et CI GitHub Actions.",
      en: "Designed a dependency-free TF-IDF document search engine in Python (cosine similarity, hit rate@k evaluation), with {tests} pytest tests and GitHub Actions CI.",
    },
    interview: ["Quelle différence entre TF-IDF et des embeddings ?", "Comment passerais-tu de ce moteur à un système RAG complet ?"],
  },
];
