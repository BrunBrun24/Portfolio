// Une lumière voyage d'étoile en étoile et dessine le trajet au fil du défilement.
(() => {
  const ciel = document.querySelector(".ciel");
  const calme = matchMedia("(prefers-reduced-motion: reduce)");
  ciel.insertAdjacentHTML("afterbegin", '<svg class="trajet" aria-hidden="true"><path/><path class="trace"/><g><circle class="halo" r="30"/><circle r="15"/></g></svg>');
  ciel.classList.add("anime");
  const svg = ciel.querySelector(".trajet"), [pointille, trace] = svg.querySelectorAll("path"), lumiere = svg.querySelector("g");
  const arrets = [...ciel.querySelectorAll("[data-arret]")], bornes = [...ciel.querySelectorAll(".borne")];
  const passages = [...arrets, ...bornes];
  let longueur = 0, position = 0, cible = 0, anim = 0, hauteurs = [];

  function mesurer() {
    const r = ciel.getBoundingClientRect(), w = ciel.offsetWidth, h = ciel.offsetHeight;
    const centre = (e) => { const b = e.getBoundingClientRect(); return [b.left + b.width / 2 - r.left, b.top + b.height / 2 - r.top]; };
    const f = ciel.querySelector(".feuille").offsetWidth, petit = w < 700;
    const ecart = Math.min((f + w) / 4, f / 2 + 80); // au milieu de la marge laissée par les feuilles
    for (const b of bornes) b.style.left = `${w / 2 - ecart - (b.parentElement.getBoundingClientRect().left - r.left)}px`;
    const p = arrets.map(centre), a = petit ? 90 : 200, z = petit ? 80 : 140;
    let d = `M${p[0]}`;
    for (let i = 1; i < p.length; i++) {
      const [x0, y0] = p[i - 1], [x, y] = p[i];
      if (y - y0 < a + z + 60) { d += ` L${x} ${y}`; continue; }
      const c = w / 2 + ecart * (i % 2 === (ciel.dataset.cote === "gauche" ? 1 : 0) ? -1 : 1), s = c - x;
      d += ` C${x0 + s * .2} ${y0 + a * .3},${c} ${y0 + a * .35},${c} ${y0 + a} L${c} ${y - z} C${c} ${y - z * .43},${x + s * .3} ${y - z * .43},${x} ${y}`;
    }
    svg.setAttribute("width", w); svg.setAttribute("height", h);
    pointille.setAttribute("d", d); trace.setAttribute("d", d);
    lumiere.style.scale = petit ? .6 : 1;
    longueur = trace.getTotalLength(); trace.style.strokeDasharray = longueur;
    hauteurs = passages.map((e) => centre(e)[1]);
    position = Math.min(position, longueur); suivre();
  }
  function jusqua(y) {
    let a = 0, b = longueur;
    for (let i = 0; i < 18; i++) { const m = (a + b) / 2; if (trace.getPointAtLength(m).y < y) a = m; else b = m; }
    return a;
  }
  function placer() {
    trace.style.strokeDashoffset = longueur - position;
    const p = trace.getPointAtLength(position);
    lumiere.style.translate = `${p.x}px ${p.y}px`;
    passages.forEach((e, i) => e.toggleAttribute("data-passe", hauteurs[i] <= p.y + 6));
  }
  function glisser() {
    position += (cible - position) * .11;
    if (Math.abs(cible - position) < .6) position = cible;
    placer(); if (position !== cible) anim = requestAnimationFrame(glisser);
  }
  function suivre() {
    const r = ciel.getBoundingClientRect();
    cible = r.bottom < innerHeight + 40 ? longueur : jusqua(innerHeight * .6 - r.top);
    cancelAnimationFrame(anim);
    if (calme.matches) { position = cible; placer(); } else anim = requestAnimationFrame(glisser);
  }
  addEventListener("scroll", suivre, { passive: true });
  addEventListener("resize", suivre);
  new ResizeObserver(mesurer).observe(ciel);
})();
