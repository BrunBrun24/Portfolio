// Carte hexagonale : adaptation JavaScript du générateur de Wargame (src/map/map.cpp)
// et de son calcul de chemin (src/units/units.cpp).
(() => {
  const canvas = document.getElementById("carte");
  const info = document.getElementById("carte-info");
  const ctx = canvas.getContext("2d");
  const calme = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const PALETTES = {
    clair: {
      ocean: "#1d5a9e", cote: "#68b9d8", plaine: "#dcc765", prairie: "#86bb5c",
      desert: "#ecdca6", toundra: "#a9bba9", glace: "#f3f9fc",
      foret: "#46864a", jungle: "#2c6a50", montagne: "#59606c",
      trait: "rgba(16,38,63,.13)", colline: "rgba(16,38,63,.6)", sommet: "#fff", chemin: "#c81e3a",
    },
    sombre: {
      ocean: "#0b2138", cote: "#1d5470", plaine: "#6f6637", prairie: "#3f6238",
      desert: "#857a55", toundra: "#53625a", glace: "#93a9b8",
      foret: "#234a2c", jungle: "#173d30", montagne: "#2b313b",
      trait: "rgba(0,0,0,.22)", colline: "rgba(230,239,246,.45)", sommet: "#c9d6e0", chemin: "#ff5a72",
    },
  };
  const palette = () => PALETTES[document.documentElement.dataset.theme] || PALETTES.clair;
  let COULEURS = palette();
  const hasard = (n) => Math.floor(Math.random() * n);
  let R, L, H, W, cases, lignes, colonnes, depart = null, arrivee = null, chemin = [], anim = 0;

  const centre = (c) => ({ x: (c.c + (c.l % 2 ? 0.5 : 0)) * L, y: c.l * R * 1.5 });
  const mer = (c) => c.type === "ocean" || c.type === "cote";
  const praticable = (c) => !mer(c) && !c.montagne;

  function voisins(k) {
    const d = k.l % 2 ? 1 : -1;
    return [[0, -1], [0, 1], [-1, 0], [1, 0], [-1, d], [1, d]]
      .map(([l, c]) => cases[k.l + l]?.[k.c + c]).filter(Boolean);
  }

  function generer() {
    cases = Array.from({ length: lignes }, (_, l) =>
      Array.from({ length: colonnes }, (_, c) => ({ l, c, type: "ocean" })));
    const total = lignes * colonnes, terres = [];
    // Des graines de terre se propagent aux cases voisines
    for (let i = 0; i < 6; i++) {
      const k = cases[hasard(lignes)][hasard(colonnes)];
      k.type = "plaine"; terres.push(k);
    }
    for (let i = 0; i < total * 3 && terres.length < total * 0.46; i++) {
      for (const v of voisins(terres[hasard(terres.length)]))
        if (v.type === "ocean" && hasard(100) < 50) { v.type = "plaine"; terres.push(v); }
    }
    // Climat selon la distance à l'équateur, puis relief et végétation
    for (const k of terres) {
      const d = Math.abs(k.l / (lignes - 1) - 0.5) * 2;
      if (d > 0.92) k.type = "glace";
      else if (d > 0.7) k.type = hasard(100) < 30 ? "toundra" : hasard(100) < 65 ? "plaine" : "prairie";
      else if (d < 0.15) k.type = hasard(100) < 75 ? "prairie" : "desert";
      else k.type = hasard(100) < 50 ? "plaine" : "prairie";
      const relief = hasard(100);
      if (relief < 4) k.montagne = true;
      else if (relief < 25 && k.type !== "glace") k.colline = true;
      if (k.montagne) continue;
      if (d < 0.2 && k.type === "prairie") { if (hasard(100) < 60) k.vegetation = "jungle"; }
      else if (k.type !== "desert" && k.type !== "glace" && hasard(100) < 25) k.vegetation = "foret";
    }
    for (const k of cases.flat())
      if (k.type === "ocean" && voisins(k).some((v) => !mer(v))) k.type = "cote";
  }

  // Une case coûte 1 point, plus 1 pour une colline et 1 pour une forêt ou une jungle
  const cout = (k) => 1 + (k.colline ? 1 : 0) + (k.vegetation ? 1 : 0);

  function dijkstra(de, permis = praticable) {
    const dist = new Map([[de, 0]]), parent = new Map(), files = [[de]];
    for (let d = 0; d < files.length; d++) {
      for (const k of files[d] || []) {
        if (dist.get(k) < d) continue;
        for (const v of voisins(k)) {
          if (!permis(v)) continue;
          const n = d + cout(v);
          if (n < (dist.get(v) ?? Infinity)) {
            dist.set(v, n); parent.set(v, k); (files[n] ||= []).push(v);
          }
        }
      }
    }
    return { dist, parent };
  }

  function tracer(a, b, permis) {
    const { dist, parent } = dijkstra(a, permis);
    if (!dist.has(b)) return false;
    depart = a; arrivee = b; chemin = [b];
    while (chemin[0] !== a) chemin.unshift(parent.get(chemin[0]));
    info.textContent = `Chemin calculé : ${chemin.length - 1} cases, ${dist.get(b)} points de mouvement. Cliquez pour choisir un autre départ.`;
    animer();
    return true;
  }

  // Zone de la carte que les panneaux ne couvrent pas
  function visible(k) {
    const { x, y } = centre(k);
    if (x < 20 || x > W - 20 || y < 20 || y > H - 20) return false;
    if (innerWidth <= 860 || !canvas.closest(".hero")) return true;
    return y < H - 110 && !(x < W * 0.52 && y > H * 0.4);
  }

  function cheminInitial() {
    depart = arrivee = null; chemin = [];
    const permis = (k) => praticable(k) && visible(k);
    const libres = cases.flat().filter(permis);
    let mieux = null;
    for (let i = 0; i < 12 && libres.length; i++) {
      const a = libres[hasard(libres.length)], { dist } = dijkstra(a, permis);
      for (const k of libres) {
        const d = dist.get(k);
        if (d && (!mieux || d > mieux.d)) mieux = { a, b: k, d };
      }
    }
    if (!mieux || !tracer(mieux.a, mieux.b, permis)) {
      info.textContent = "Cliquez sur deux cases de terre pour calculer un chemin."; dessiner(1);
    }
  }

  function hex(g, x, y, r) {
    g.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = Math.PI / 3 * i + Math.PI / 6;
      g.lineTo(x + r * Math.cos(a), y + r * Math.sin(a));
    }
    g.closePath();
  }

  const fond = document.createElement("canvas");
  function peindreFond() {
    fond.width = canvas.width; fond.height = canvas.height;
    const g = fond.getContext("2d");
    g.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
    g.fillStyle = COULEURS.ocean; g.fillRect(0, 0, W, H);
    for (const k of cases.flat()) {
      const { x, y } = centre(k);
      g.fillStyle = COULEURS[k.montagne ? "montagne" : k.type];
      hex(g, x, y, R + 0.3); g.fill();
      g.strokeStyle = COULEURS.trait; g.lineWidth = 1; g.stroke();
      if (k.vegetation) { g.fillStyle = COULEURS[k.vegetation]; hex(g, x, y, R * 0.62); g.fill(); }
      if (k.colline) {
        g.strokeStyle = COULEURS.colline; g.lineWidth = 1.5; g.beginPath();
        g.arc(x, y + R * 0.2, R * 0.34, Math.PI, 0); g.stroke();
      }
      if (k.montagne) {
        g.fillStyle = COULEURS.sommet; g.beginPath(); g.moveTo(x, y - R * 0.5);
        g.lineTo(x + R * 0.45, y + R * 0.35); g.lineTo(x - R * 0.45, y + R * 0.35); g.fill();
      }
    }
  }

  function pion(k) {
    const { x, y } = centre(k);
    ctx.fillStyle = "#fff"; hex(ctx, x, y, R * 0.95); ctx.fill();
    ctx.fillStyle = COULEURS.chemin; hex(ctx, x, y, R * 0.6); ctx.fill();
  }

  function dessiner(part) {
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(fond, 0, 0);
    ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
    if (chemin.length > 1) {
      const n = (chemin.length - 1) * part, pts = chemin.slice(0, Math.floor(n) + 1).map(centre);
      const suite = chemin[Math.floor(n) + 1];
      if (suite) {
        const p = pts.at(-1), q = centre(suite), f = n % 1;
        pts.push({ x: p.x + (q.x - p.x) * f, y: p.y + (q.y - p.y) * f });
      }
      ctx.lineJoin = ctx.lineCap = "round";
      for (const [c, e] of [["#fff", R * 0.62], [COULEURS.chemin, R * 0.34]]) {
        ctx.strokeStyle = c; ctx.lineWidth = e; ctx.beginPath();
        pts.forEach((p) => ctx.lineTo(p.x, p.y)); ctx.stroke();
      }
    }
    if (depart) pion(depart);
    if (arrivee && part === 1) pion(arrivee);
  }

  function animer() {
    cancelAnimationFrame(anim);
    if (calme) return dessiner(1);
    const t0 = performance.now(), duree = Math.min(1400, chemin.length * 45);
    const pas = (t) => {
      const p = Math.min(1, Math.max(0, (t - t0) / duree));
      dessiner(p); if (p < 1) anim = requestAnimationFrame(pas);
    };
    anim = requestAnimationFrame(pas);
  }

  canvas.addEventListener("click", (e) => {
    const b = canvas.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top;
    let k = null, min = Infinity;
    for (const c of cases.flat()) {
      const p = centre(c), d = (p.x - x) ** 2 + (p.y - y) ** 2;
      if (d < min) { min = d; k = c; }
    }
    if (!praticable(k)) {
      info.textContent = k.montagne ? "Les montagnes sont infranchissables. Choisissez une autre case."
        : "Cette unité est terrestre. Choisissez une case de terre.";
      return;
    }
    cancelAnimationFrame(anim);
    if (!depart || arrivee) {
      depart = k; arrivee = null; chemin = []; dessiner(1);
      info.textContent = "Départ choisi. Cliquez sur la case d'arrivée.";
    } else if (k !== depart && !tracer(depart, k)) {
      info.textContent = "Aucun chemin par la terre. Choisissez une autre arrivée.";
    }
  });

  function taille(neuve) {
    const l = canvas.clientWidth, h = canvas.clientHeight;
    if (!neuve && l === W) return; // la barre d'adresse mobile change la hauteur, pas la largeur
    W = l; H = h;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    R = W < 700 ? 11 : 17; L = R * Math.sqrt(3);
    lignes = Math.ceil(H / (R * 1.5)) + 1; colonnes = Math.ceil(W / L) + 1;
    generer(); peindreFond(); cheminInitial();
  }
  document.getElementById("nouvelle-carte").addEventListener("click", () => {
    cancelAnimationFrame(anim); taille(true);
  });
  addEventListener("theme", () => {
    cancelAnimationFrame(anim); COULEURS = palette(); peindreFond(); dessiner(1);
  });
  let attente;
  addEventListener("resize", () => { clearTimeout(attente); attente = setTimeout(() => taille(false), 150); });
  taille(true);
  // Le chemin se dessine quand la carte arrive à l'écran
  new IntersectionObserver((e, o) => { if (e[0].isIntersecting) { o.disconnect(); if (arrivee) animer(); } }, { threshold: .4 }).observe(canvas);
})();
