// Un clic sur une capture l'affiche en grand.
(() => {
  const images = document.querySelectorAll(".corps figure img, .grande img");
  if (!images.length || !window.HTMLDialogElement) return;
  const boite = document.createElement("dialog");
  boite.className = "agrandie"; boite.setAttribute("aria-label", "Image agrandie");
  boite.innerHTML = '<button type="button">Fermer</button><img alt="">';
  document.body.append(boite);
  const grande = boite.querySelector("img");
  boite.addEventListener("click", (e) => { if (e.target !== grande) boite.close(); });
  for (const img of images) {
    const bouton = document.createElement("button");
    bouton.type = "button"; bouton.className = `loupe ${img.className}`; bouton.setAttribute("aria-label", `Agrandir : ${img.alt}`);
    img.removeAttribute("class"); img.replaceWith(bouton); bouton.append(img);
    bouton.addEventListener("click", () => {
      grande.src = img.currentSrc || img.src; grande.alt = img.alt;
      grande.style.maxWidth = `${img.naturalWidth}px`; boite.showModal();
    });
  }
})();
