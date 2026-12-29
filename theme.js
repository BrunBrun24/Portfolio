// Thème clair ou sombre : celui du système au départ, puis le choix du visiteur.
(() => {
  const racine = document.documentElement, bouton = document.getElementById("theme");
  const systeme = matchMedia("(prefers-color-scheme: dark)");
  const choix = () => { try { return localStorage.getItem("theme"); } catch { return null; } };
  function appliquer(theme) {
    racine.dataset.theme = theme;
    const autre = theme === "sombre" ? "clair" : "sombre";
    bouton.querySelector("span").textContent = `Thème ${autre}`;
    bouton.setAttribute("aria-label", `Passer au thème ${autre}`);
    dispatchEvent(new Event("theme"));
  }
  bouton.addEventListener("click", () => {
    const theme = racine.dataset.theme === "sombre" ? "clair" : "sombre";
    try { localStorage.setItem("theme", theme); } catch { /* le choix vaut pour cette page */ }
    appliquer(theme);
  });
  systeme.addEventListener("change", () => { if (!choix()) appliquer(systeme.matches ? "sombre" : "clair"); });
  appliquer(racine.dataset.theme);
})();
