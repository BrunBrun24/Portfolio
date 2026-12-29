// Interpréteur Turtl : adaptation JavaScript de Projet-Turtl (Flex, Bison, C++).
const Turtl = (() => {
  class Erreur extends Error {
    constructor(ligne, texte) { super(ligne ? `Ligne ${ligne} : ${texte}` : texte); }
  }
  const DIRECTION = /^(devant|derri[eè]re|[àa] droite|[àa] gauche)$/;
  const MOTS = /^(avance|recule|saute|tourne|si|sinon|fin|repete|répète|tant|fonction|couleur|tortues|jardin)$/;

  // Expressions : + - * / ( ) et arguments $1, $2…
  function expression(texte, ligne) {
    const jetons = texte.match(/\$?\d+|[-+*/()]|\S/g) || [];
    let i = 0;
    const facteur = () => {
      const j = jetons[i++];
      if (j === "-") { const f = facteur(); return (a) => -f(a); }
      if (j === "(") {
        const e = somme();
        if (jetons[i++] !== ")") throw new Erreur(ligne, "il manque une parenthèse fermante.");
        return e;
      }
      if (/^\d+$/.test(j || "")) return () => Number(j);
      if (/^\$\d+$/.test(j || "")) return (a) => {
        const v = a[j.slice(1) - 1];
        if (v === undefined) throw new Erreur(ligne, `l'argument ${j} n'a pas de valeur.`);
        return v;
      };
      throw new Erreur(ligne, `« ${texte} » n'est pas un nombre ni un calcul valide.`);
    };
    const suite = (sous, ops) => () => {
      let g = sous();
      while (ops.includes(jetons[i])) {
        const op = jetons[i++], x = g, y = sous();
        g = (a) => {
          const m = x(a), n = y(a);
          if (op === "/" && n === 0) throw new Erreur(ligne, "division par zéro.");
          return op === "+" ? m + n : op === "-" ? m - n : op === "*" ? m * n : m / n;
        };
      }
      return g;
    };
    const produit = suite(facteur, ["*", "/"]), somme = suite(produit, ["+", "-"]);
    const e = somme();
    if (i < jetons.length) throw new Erreur(ligne, `« ${texte} » n'est pas un nombre ni un calcul valide.`);
    return e;
  }

  function condition(texte, ligne) {
    const m = texte.trim().match(/^(pas de |pas d')?(mur|vide)\s+(.+)$/);
    if (!m || !DIRECTION.test(m[3].trim())) throw new Erreur(ligne, `« ${texte.trim()} » n'est pas une condition. Essayez « mur devant » ou « pas de mur à gauche ».`);
    return { non: !!m[1], quoi: m[2], dir: m[3].trim() };
  }

  function analyser(source) {
    const lignes = source.split("\n").map((t, i) => ({ n: i + 1, t: t.replace(/--.*/, "").trim().replace(/\s+/g, " ") })).filter((l) => l.t);
    const fonctions = {};
    let p = 0;
    function bloc(fins, ouverture) {
      const noeuds = [];
      while (p < lignes.length) {
        const { n, t } = lignes[p];
        if (fins.some((f) => f.test(t))) return noeuds;
        p++;
        let m;
        if ((m = t.match(/^si (.+?) ?:$/))) {
          const cond = condition(m[1], n), alors = bloc([/^sinon ?:$/, /^fin si$/], n);
          let sinon = [];
          if (/^sinon/.test(lignes[p].t)) { p++; sinon = bloc([/^fin si$/], n); }
          p++; noeuds.push({ k: "si", n, cond, alors, sinon });
        } else if ((m = t.match(/^tant que (.+?) ?:$/))) {
          const cond = condition(m[1], n), corps = bloc([/^fin tant que$/], n);
          p++; noeuds.push({ k: "tantque", n, cond, corps });
        } else if ((m = t.match(/^r[eé]p[eè]te (.+?)(?: fois)? ?:$/))) {
          const nb = expression(m[1], n), corps = bloc([/^fin r[eé]p[eè]te$/], n);
          p++; noeuds.push({ k: "repete", n, nb, corps });
        } else if ((m = t.match(/^fonction ([\p{L}_][\p{L}\d_]*) ?:$/u))) {
          if (ouverture) throw new Erreur(n, "une fonction ne peut pas être déclarée dans un autre bloc.");
          if (MOTS.test(m[1])) throw new Erreur(n, `« ${m[1]} » est un mot du langage. Choisissez un autre nom.`);
          if (Object.hasOwn(fonctions, m[1])) throw new Erreur(n, `la fonction « ${m[1]} » existe déjà.`);
          fonctions[m[1]] = []; fonctions[m[1]] = bloc([/^fin fonction$/], n); p++;
        } else noeuds.push(instruction(t, n));
      }
      if (ouverture) throw new Erreur(ouverture, "ce bloc n'est jamais fermé. Ajoutez la ligne « fin » correspondante.");
      return noeuds;
    }
    function instruction(t, n) {
      let cible = null, m;
      if ((m = t.match(/^(.*?) ?@(\d+)$/))) { t = m[1]; cible = Number(m[2]); }
      if ((m = t.match(/^(avance|recule|saute)(?: (.+?))??( fois)?$/))) {
        if (m[3] && !m[2]) throw new Erreur(n, "précisez un nombre avant « fois ».");
        return { k: m[1], n, cible, nb: m[2] ? expression(m[2], n) : () => 1 };
      }
      if ((m = t.match(/^tourne ([àa] droite|[àa] gauche)(?: (.+?))?(?: fois)?$/)))
        return { k: "tourne", n, cible, sens: /droite/.test(m[1]) ? 1 : -1, nb: m[2] ? expression(m[2], n) : () => 1 };
      if ((m = t.match(/^couleur (?:(?:carapace|motif) )?(#[\da-f]{6})$/i))) return { k: "couleur", n, cible, c: m[1] };
      if (/^couleur/.test(t)) throw new Erreur(n, "une couleur s'écrit #rrggbb, par exemple #c81e3a.");
      if ((m = t.match(/^tortues (\d+)$/))) return { k: "tortues", n, nb: Number(m[1]) };
      if (/^jardin\b/.test(t)) throw new Erreur(n, "cette démo n'a qu'un seul jardin. Retirez cette ligne.");
      const [nom, ...args] = t.split(" ");
      if (MOTS.test(nom)) throw new Erreur(n, `« ${t} » est incomplet ou mal écrit.`);
      return { k: "appel", n, nom, args: args.map((a) => expression(a, n)) };
    }
    const programme = bloc([], 0);
    return { programme: Object.hasOwn(fonctions, "main") ? [...programme, ...fonctions.main] : programme, fonctions };
  }

  const PAS = [[0, -1], [1, 0], [0, 1], [-1, 0]]; // haut, droite, bas, gauche

  // Renvoie la suite des états à dessiner
  function executer(source, murs, L, H, departs) {
    const { programme, fonctions } = analyser(source);
    const nouvelle = (i) => ({ x: departs[i].x, y: departs[i].y, d: 0, c: "#2f7d3b" });
    let tortues = [nouvelle(0)], etapes = 0, heurts = 0;
    const etats = [];
    const noter = () => etats.push(tortues.map((t) => ({ ...t })));
    const mur = (x, y) => x < 0 || y < 0 || x >= L || y >= H || murs.has(`${x},${y}`);
    const compter = (n) => { if (++etapes > 4000) throw new Erreur(n, "le programme ne s'arrête pas. Vérifiez la condition de la boucle."); };
    const vise = (i) => {
      if (i.cible === null || i.cible === undefined) return tortues;
      const t = tortues[i.cible - 1];
      if (!t) throw new Erreur(i.n, `il n'y a pas de tortue n° ${i.cible}.`);
      return [t];
    };
    const vrai = (c) => {
      const t = tortues[0], q = /devant/.test(c.dir) ? 0 : /droite/.test(c.dir) ? 1 : /derri/.test(c.dir) ? 2 : 3;
      const [dx, dy] = PAS[(t.d + q) % 4], m = mur(t.x + dx, t.y + dy);
      return (c.quoi === "mur" ? m : !m) !== c.non;
    };
    function jouer(noeuds, args, prof) {
      for (const i of noeuds) {
        compter(i.n);
        if (i.k === "si") jouer(vrai(i.cond) ? i.alors : i.sinon, args, prof);
        else if (i.k === "tantque") while (vrai(i.cond)) { compter(i.n); jouer(i.corps, args, prof); }
        else if (i.k === "repete") for (let r = Math.round(i.nb(args)); r > 0; r--) { compter(i.n); jouer(i.corps, args, prof); }
        else if (i.k === "appel") {
          if (!Object.hasOwn(fonctions, i.nom)) throw new Erreur(i.n, `« ${i.nom} » n'est ni une instruction ni une fonction connue.`);
          if (prof > 200) throw new Erreur(i.n, "trop d'appels imbriqués.");
          jouer(fonctions[i.nom], i.args.map((a) => a(args)), prof + 1);
        } else if (i.k === "couleur") vise(i).forEach((t) => (t.c = i.c));
        else if (i.k === "tortues") {
          if (i.nb < 1 || i.nb > departs.length) throw new Erreur(i.n, `ce jardin accueille de 1 à ${departs.length} tortues.`);
          tortues = departs.slice(0, i.nb).map((_, j) => nouvelle(j));
          etats.length = 0; noter();
        } else if (i.k === "tourne") {
          const q = Math.round(i.nb(args)) * i.sens;
          vise(i).forEach((t) => (t.d = (((t.d + q) % 4) + 4) % 4)); noter();
        } else {
          const nb = Math.round(i.nb(args)), s = (i.k === "recule" ? -1 : 1) * Math.sign(nb), saut = i.k === "saute" ? 2 : 1;
          for (let r = Math.abs(nb); r > 0; r--) {
            compter(i.n);
            for (const t of vise(i)) {
              const [dx, dy] = PAS[t.d], x = t.x + dx * s * saut, y = t.y + dy * s * saut;
              if (mur(x, y)) heurts++; else { t.x = x; t.y = y; }
            }
            noter();
          }
        }
      }
    }
    noter(); jouer(programme, [], 0);
    return { etats, heurts };
  }
  return { executer };
})();
if (typeof module !== "undefined") module.exports = Turtl;

if (typeof document !== "undefined") (() => {
  const JARDIN = [
    "____________________", "__T___________*_____", "___*________________", "____________________",
    "_____________*______", "____________________", "____*_______________", "_________T__________",
    "__*_________________", "____________________", "______T______*______", "_*__________________",
    "____________________", "______*_____________", "____________________",
  ];
  const EXEMPLES = {
    "Spirale carrée": `-- $1 est l'argument de la fonction
fonction cote :
  avance $1
  tourne à droite
fin fonction

couleur #c81e3a
cote 1
cote 1
cote 2
cote 2
cote 3
cote 3
cote 4
cote 4
cote 5
cote 5
cote 6`,
    "Longer les murs": `-- avancer jusqu'au mur, puis tourner
repete 4 :
  tant que pas de mur devant :
    avance
  fin tant que
  tourne à droite
fin repete`,
    "Trois tortues": `tortues 3
couleur #1d5a9e @1
couleur #c81e3a @2
couleur #2f7d3b @3

repete 4 :
  avance 2 fois
  tourne à droite
fin repete

avance 3 @2
tourne à gauche @3
avance (2+4)/2 @3`,
  };
  const L = 20, H = 15, murs = new Set(), departs = [];
  JARDIN.forEach((r, y) => [...r].forEach((c, x) => {
    if (c === "*") murs.add(`${x},${y}`);
    if (c === "T") departs.push({ x, y });
  }));
  departs.sort((a, b) => Math.hypot(a.x - 9, a.y - 7) - Math.hypot(b.x - 9, b.y - 7)); // la première part du centre

  const zone = document.getElementById("programme"), sortie = document.getElementById("sortie");
  const choix = document.getElementById("exemple"), canvas = document.getElementById("jardin"), g = canvas.getContext("2d");
  const calme = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let minuterie, etats = [], cran = 0;
  const TEINTES = {
    clair: { herbe: "#e4f0dc", grille: "#c9dcbf", mur: "#59606c", pattes: "#10263f" },
    sombre: { herbe: "#16302a", grille: "#24463c", mur: "#7d8a99", pattes: "#e6eff6" },
  };

  function dessiner() {
    const dpr = Math.min(devicePixelRatio || 1, 2), l = Math.round(canvas.clientWidth * dpr);
    if (canvas.width !== l) { canvas.width = l; canvas.height = Math.round(l * H / L); }
    const u = canvas.width / L, T = TEINTES[document.documentElement.dataset.theme] || TEINTES.clair;
    const vive = (c) => T === TEINTES.sombre ? ({ "#c81e3a": "#ff5a72", "#1d5a9e": "#6db3ee", "#2f7d3b": "#6cc47a" }[c] || c) : c;
    g.setTransform(u, 0, 0, u, 0, 0);
    g.fillStyle = T.herbe; g.fillRect(0, 0, L, H);
    g.strokeStyle = T.grille; g.lineWidth = 0.03; g.beginPath();
    for (let x = 1; x < L; x++) { g.moveTo(x, 0); g.lineTo(x, H); }
    for (let y = 1; y < H; y++) { g.moveTo(0, y); g.lineTo(L, y); }
    g.stroke();
    for (const m of murs) {
      const [x, y] = m.split(",").map(Number);
      g.fillStyle = T.mur; g.fillRect(x, y, 1, 1);
    }
    const vus = etats.slice(0, cran + 1);
    if (!vus.length) return;
    g.lineWidth = 0.16; g.lineJoin = g.lineCap = "round";
    vus.at(-1).forEach((t, i) => {
      g.strokeStyle = vive(t.c); g.beginPath();
      vus.forEach((e) => g.lineTo(e[i].x + 0.5, e[i].y + 0.5)); g.stroke();
    });
    for (const t of vus.at(-1)) {
      g.save(); g.translate(t.x + 0.5, t.y + 0.5); g.rotate(t.d * Math.PI / 2);
      g.fillStyle = T.pattes;
      for (const [x, y, r] of [[0, -0.42, 0.15], [-0.28, -0.24, 0.1], [0.28, -0.24, 0.1], [-0.28, 0.24, 0.1], [0.28, 0.24, 0.1]]) {
        g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
      }
      g.fillStyle = vive(t.c); g.strokeStyle = "#fff"; g.lineWidth = 0.07;
      g.beginPath(); g.ellipse(0, 0, 0.31, 0.36, 0, 0, 7); g.fill(); g.stroke();
      g.restore();
    }
  }

  function lancer(immediat) {
    clearInterval(minuterie);
    sortie.className = "";
    try {
      const r = Turtl.executer(zone.value, murs, L, H, departs);
      etats = r.etats;
      const n = etats.length - 1;
      sortie.textContent = `${n} ${n > 1 ? "mouvements" : "mouvement"}` + (r.heurts ? `, dont ${r.heurts} bloqué${r.heurts > 1 ? "s" : ""} par un mur ou le bord.` : ".");
      cran = immediat || calme ? n : 0;
      dessiner();
      if (cran < n) minuterie = setInterval(() => {
        cran++; dessiner(); if (cran >= n) clearInterval(minuterie);
      }, Math.max(16, Math.min(90, 4000 / n)));
    } catch (e) {
      sortie.textContent = e.message; sortie.className = "erreur";
    }
  }

  for (const nom of Object.keys(EXEMPLES)) choix.add(new Option(nom));
  choix.addEventListener("change", () => { zone.value = EXEMPLES[choix.value]; lancer(false); });
  document.getElementById("executer").addEventListener("click", () => lancer(false));
  addEventListener("resize", dessiner);
  addEventListener("theme", dessiner);
  zone.value = EXEMPLES[choix.value];
  lancer(true);
})();
