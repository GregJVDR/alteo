// En-tête mobile : se range quand on descend, revient dès qu'on remonte
{
  const entete = document.querySelector(".entete");
  let dernier = scrollY, attente = 0;

  function suivre() {
    attente = 0;
    const y = Math.max(0, scrollY), h = entete.offsetHeight;
    entete.classList.toggle("decolle", y > 4);
    if (Math.abs(y - dernier) < 6) return; // ignore les micro-mouvements du doigt
    entete.classList.toggle("cache", y > dernier && y > h * 2);
    dernier = y;
  }

  addEventListener("scroll", () => { if (!attente) attente = requestAnimationFrame(suivre); }, { passive: true });
  // Un lien ou un champ de l'en-tête atteint au clavier le fait toujours réapparaître
  entete.addEventListener("focusin", () => entete.classList.remove("cache"));
  suivre();
}

// Application installable : le service worker garde le site disponible hors connexion
if ("serviceWorker" in navigator && location.protocol !== "file:") {
  addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
}
