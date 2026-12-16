{
const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const calme = matchMedia("(prefers-reduced-motion: reduce)").matches;
const tactile = matchMedia("(hover: none)"); // écran tactile : pas de survol possible
const borne = (v, a, b) => Math.min(b, Math.max(a, v));

// Lance une action la première fois qu'un élément apparaît à l'écran
function quandVisible(el, action, seuil = 0.35) {
  const obs = new IntersectionObserver((e) => {
    if (e.some((x) => x.isIntersecting)) { obs.disconnect(); action(); }
  }, { threshold: seuil });
  obs.observe(el);
}

/* 1. Accueil : lignes de relief, un sommet se forme sous le pointeur */
const relief = $("#relief");
const toile = relief.querySelector("canvas");
const ctx = toile.getContext("2d");
const tel = $("#hero-image");
let L = 0, H = 0, visible = false, image = 0, survol = false;
const but = { x: 0, y: 0 }, pos = { x: 0, y: 0 };

function repos() { survol = false; but.x = L * 0.5; but.y = H * 0.62; }

function dessinerRelief(t) {
  const couleur = "#1f6fb0";
  ctx.clearRect(0, 0, L, H);
  ctx.strokeStyle = couleur;
  const pas = L < 640 ? 15 : 19;
  const ampl = Math.min(105, H * 0.2), sx = Math.max(110, L * 0.13), sy = ampl * 1.35;
  for (let base = pas * 1.5, n = 0; base < H + ampl; base += pas, n++) {
    ctx.lineWidth = n % 5 === 0 ? 2 : 1;
    ctx.beginPath();
    for (let x = -8; x <= L + 8; x += 8) {
      const onde = Math.sin(x * 0.006 + base * 0.008 + t * 0.25) * 11
        + Math.sin(x * 0.014 - base * 0.011 - t * 0.18) * 5;
      const dx = (x - pos.x) / sx, dy = (base - pos.y) / sy;
      const y = base + onde - ampl * Math.exp(-(dx * dx + dy * dy) / 2);
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
}

function boucle(ms) {
  // Au doigt, sans survol, le sommet se promène tout seul sur le relief
  if (!survol && tactile.matches) {
    const t = ms / 1000;
    but.x = L * (0.5 + 0.3 * Math.sin(t * 0.33));
    but.y = H * (0.6 + 0.14 * Math.sin(t * 0.47 + 1));
  }
  pos.x += (but.x - pos.x) * 0.07;
  pos.y += (but.y - pos.y) * 0.07;
  dessinerRelief(ms / 1000);
  const rx = survol ? (pos.x / L - 0.5) : 0, ry = survol ? (pos.y / H - 0.5) : 0;
  tel.style.transform = `rotateY(${rx * 22}deg) rotateX(${-ry * 14}deg)`;
  image = visible ? requestAnimationFrame(boucle) : 0;
}

const tailleRelief = new ResizeObserver(() => {
  const d = Math.min(devicePixelRatio || 1, 2);
  L = relief.clientWidth; H = relief.clientHeight;
  toile.width = L * d; toile.height = H * d;
  ctx.setTransform(d, 0, 0, d, 0, 0);
  repos(); pos.x = but.x; pos.y = but.y;
  dessinerRelief(0);
});
tailleRelief.observe(relief);

if (!calme) {
  relief.addEventListener("pointermove", (e) => {
    const r = relief.getBoundingClientRect();
    survol = true; but.x = e.clientX - r.left; but.y = e.clientY - r.top;
  });
  for (const ev of ["pointerleave", "pointercancel"]) relief.addEventListener(ev, repos);
  const obsRelief = new IntersectionObserver((e) => {
    visible = e[e.length - 1].isIntersecting;
    if (visible && !image) image = requestAnimationFrame(boucle);
  });
  obsRelief.observe(relief);
}

/* 2. Garantie : cinq couches qui s'empilent, de la première année à la cinquième */
const couches = $("#couches");
const tons = ["#04263b", "#07456a", "#0b6290", "#38a9d9", "#9bdcf5"];
const tailleCouches = new ResizeObserver(() => {
  const l = couches.clientWidth, h = couches.clientHeight, e = (h - 50) / 5;
  const marge = Math.max(20, l * 0.05, (l - 1240) / 2);
  let svg = "";
  for (let an = 5; an >= 1; an--) {
    const bord = (x, n = an) => 40 + (5 - n) * e + Math.sin(x * 0.005 + n * 1.9) * 13 + Math.sin(x * 0.013 + n) * 6;
    let d = `M0 ${h + 40}`;
    for (let x = 0; x <= l + 12; x += 12) d += `L${x} ${bord(x).toFixed(1)}`;
    const tx = marge + (l - 2 * marge - 90) * (an - 1) / 4;
    // Étiquette au milieu de la partie visible de la couche
    const bas = an > 1 ? bord(tx + 35, an - 1) : h;
    const ty = (bord(tx + 35) + bas) / 2 + 8;
    svg += `<g style="transition-delay:${couches.classList.contains("pret") ? 0 : (an - 1) * 130}ms">`
      + `<path d="${d}L${l + 12} ${h + 40}Z" fill="${tons[an - 1]}"/>`
      + `<text x="${tx}" y="${ty.toFixed(1)}" fill="${an > 3 ? "#1c2026" : "#fff"}">${an} an${an > 1 ? "s" : ""}</text></g>`;
  }
  couches.innerHTML = svg;
});
tailleCouches.observe(couches);
quandVisible(couches, () => {
  couches.classList.add("vu");
  setTimeout(() => {
    couches.classList.add("pret");
    couches.querySelectorAll("g").forEach((g) => { g.style.transitionDelay = "0ms"; });
  }, 1700);
}, 0.2);

/* 3. Coloris : liste, clic sur un téléphone ou glissement */
const section = $("#coloris"), scene = $("#scene");
const tels = [...scene.children], noms = $$("input[name=coloris]");
let actif = 0;
let apresColoris = () => {}; // branché plus bas sur le lien de commande

function choisirColoris(i) {
  actif = (i + tels.length) % tels.length;
  noms[actif].checked = true;
  section.dataset.c = noms[actif].value;
  tels.forEach((im, k) => {
    let d = (k - actif + tels.length) % tels.length;
    if (d > 3) d -= tels.length;
    const a = Math.abs(d);
    im.style.transform = `translate(${d * 50 - 50}%, ${a * 2 - 50}%) scale(${1 - a * 0.16})`;
    im.style.zIndex = 5 - a;
    im.style.opacity = a > 2 ? 0 : 1;
    im.style.pointerEvents = a > 2 ? "none" : "auto";
    im.setAttribute("aria-hidden", a > 0);
  });
  apresColoris();
}
noms.forEach((n, i) => n.addEventListener("change", () => choisirColoris(i)));
choisirColoris(Math.max(0, noms.findIndex((n) => n.checked)));

let depart = null;
scene.addEventListener("pointerdown", (e) => { depart = { x: e.clientX, cible: e.target }; });
addEventListener("pointerup", (e) => {
  if (!depart) return;
  const dx = e.clientX - depart.x, k = tels.indexOf(depart.cible);
  depart = null;
  if (Math.abs(dx) > 35) choisirColoris(actif + (dx < 0 ? 1 : -1));
  else if (k >= 0) choisirColoris(k);
});
addEventListener("pointercancel", () => { depart = null; });

/* 4. Gamme : la phrase et la liste restent synchronisées, le prix défile */
const modeles = $$(".liste button");
const prix = $("#res-prix");
const TVA = 0.2; // taux normal en France, déjà inclus dans les prix Europe
let affiche = 289, defile = 0;

function texteTaxe(zone, ttc) {
  if (zone !== "europe") return "Prix indicatif, les taxes dépendent du pays";
  const tva = (ttc - ttc / (1 + TVA)).toFixed(2).replace(".", ",");
  return `TTC, dont ${tva}\u00a0€ de TVA (20\u00a0%, France)`;
}

function roulerPrix(cible) {
  cancelAnimationFrame(defile);
  if (calme) { affiche = cible; prix.textContent = cible; return; }
  const de = affiche, t0 = performance.now();
  const etape = (t) => {
    const p = borne((t - t0) / 600, 0, 1);
    affiche = Math.round(de + (cible - de) * (1 - (1 - p) ** 3));
    prix.textContent = affiche;
    if (p < 1) defile = requestAnimationFrame(etape);
  };
  defile = requestAnimationFrame(etape);
}

function montrerModele(annoncer) {
  const zone = $("input[name=zone]:checked").value;
  const besoin = $("input[name=besoin]:checked").value;
  for (const b of modeles) {
    const oui = b.dataset.zone === zone && b.dataset.besoin === besoin;
    b.setAttribute("aria-pressed", oui);
    if (!oui) continue;
    const nom = b.firstElementChild.textContent;
    $("#res-nom").textContent = nom;
    $("#res-texte").textContent = b.dataset.texte;
    const taxe = texteTaxe(zone, Number(b.dataset.prix));
    $("#res-taxe").textContent = taxe;
    for (const cle of ["perf", "auto"]) {
      $(`#res-${cle}`).textContent = b.dataset[cle];
      $(`#barre-${cle}`).style.transform = `scaleX(${b.dataset[cle] / 300})`;
    }
    if (annoncer) $("#annonce").textContent = `${nom}, ${b.dataset.prix} euros. ${taxe}. Performance ${b.dataset.perf}, autonomie ${b.dataset.auto}.`;
    roulerPrix(Number(b.dataset.prix));
  }
  majCommande();
}

/* 4 bis. Commande par mail : le mail reprend le modèle, son prix et le coloris choisis */
const CONTACT = "alteo.contact25@gmail.com";
const commander = $("#commander"), resColoris = $("#res-coloris");

function majCommande() {
  const b = modeles.find((m) => m.getAttribute("aria-pressed") === "true");
  if (!b) return;
  const nom = b.firstElementChild.textContent;
  const coloris = noms[actif].nextElementSibling.textContent;
  const prixMail = b.dataset.zone === "europe"
    ? `${b.dataset.prix} € TTC`
    : `${b.dataset.prix} € (prix indicatif, les taxes dépendent du pays)`;
  resColoris.textContent = coloris;
  const objet = `Commande ${nom}, coloris ${coloris}`;
  const corps = [
    "Bonjour,", "",
    "Je souhaite commander ce smartphone Altéo :",
    `- Modèle : ${nom}`, `- Coloris : ${coloris}`, `- Prix : ${prixMail}`, "",
    "Mes coordonnées pour la livraison :", "- Nom et prénom :", "- Adresse :", "- Téléphone :", "",
    "Aucun paiement n’est demandé sur le site : j’attends votre réponse pour finaliser la commande.", "",
    "Merci,",
  ].join("\r\n");
  commander.href = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(CONTACT)}&su=${encodeURIComponent(objet)}&body=${encodeURIComponent(corps)}`;
  $("#commander-mail").href = `mailto:${CONTACT}?subject=${encodeURIComponent(objet)}&body=${encodeURIComponent(corps)}`;
}
apresColoris = majCommande;
$$("input[name=zone], input[name=besoin]").forEach((i) => i.addEventListener("change", () => montrerModele(true)));
const resultat = $(".resultat");
modeles.forEach((b) => b.addEventListener("click", () => {
  $(`input[name=zone][value=${b.dataset.zone}]`).checked = true;
  $(`input[name=besoin][value=${b.dataset.besoin}]`).checked = true;
  montrerModele(true);
  // Sur mobile la liste est sous le résultat : on remonte le montrer s'il est hors de l'écran
  if (resultat.getBoundingClientRect().top < 0) resultat.scrollIntoView({ behavior: calme ? "auto" : "smooth", block: "start" });
}));
montrerModele(false);

/* 5. Coffret : le couvercle suit une vraie perspective (4 coins), on peut le faire glisser */
const table = $("#table"), couvercle = $("#couvercle"), bouton = $("#ouvrir");
const ouvert = [[415, 15], [753, 94], [527, 685], [147, 587]]; // coins sur la photo, en pixels
const ferme = [[856, 68], [1230, 155], [1056, 838], [621, 731]]; // les mêmes coins, posés sur la boîte
let p = 1, anim = 0, prise = null, touche = false;

// Matrice 3D qui envoie les 4 points a sur les 4 points b
function homographie(a, b) {
  const m = [];
  a.forEach(([x, y], i) => {
    const [u, v] = b[i];
    m.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u], [0, 0, 0, x, y, 1, -v * x, -v * y, v]);
  });
  for (let c = 0; c < 8; c++) {
    let piv = c;
    for (let r = c + 1; r < 8; r++) if (Math.abs(m[r][c]) > Math.abs(m[piv][c])) piv = r;
    [m[c], m[piv]] = [m[piv], m[c]];
    for (let r = 0; r < 8; r++) {
      if (r === c) continue;
      const f = m[r][c] / m[c][c];
      for (let k = c; k < 9; k++) m[r][k] -= f * m[c][k];
    }
  }
  const h = m.map((l, i) => l[8] / l[i]);
  return `matrix3d(${[h[0], h[3], 0, h[6], h[1], h[4], 0, h[7], 0, 0, 1, 0, h[2], h[5], 0, 1].join(",")})`;
}

function placer(v) {
  p = borne(v, 0, 1);
  const e = table.clientWidth / 1400, leve = Math.sin(Math.PI * p) * 45;
  const coins = ouvert.map(([x, y], i) => [
    (ferme[i][0] + (x - ferme[i][0]) * p) * e,
    (ferme[i][1] + (y - ferme[i][1]) * p - leve) * e,
  ]);
  couvercle.style.transform = homographie(ouvert.map(([x, y]) => [x * e, y * e]), coins);
}

function glisserVers(cible) {
  cancelAnimationFrame(anim);
  bouton.textContent = cible ? "Refermer le coffret" : "Ouvrir le coffret";
  if (calme) { placer(cible); return; }
  const de = p, t0 = performance.now();
  const etape = (t) => {
    const k = borne((t - t0) / 1300, 0, 1);
    placer(de + (cible - de) * (k < 0.5 ? 4 * k ** 3 : 1 - ((-2 * k + 2) ** 3) / 2));
    if (k < 1) anim = requestAnimationFrame(etape);
  };
  anim = requestAnimationFrame(etape);
}

const tailleTable = new ResizeObserver(() => placer(p));
tailleTable.observe(table);

bouton.addEventListener("click", () => {
  touche = true;
  glisserVers(bouton.textContent.startsWith("Ouvrir") ? 1 : 0);
});
couvercle.addEventListener("pointerdown", (e) => {
  touche = true;
  cancelAnimationFrame(anim);
  couvercle.setPointerCapture(e.pointerId);
  prise = { x: e.clientX, p, bouge: false };
});
couvercle.addEventListener("pointermove", (e) => {
  if (!prise) return;
  const dx = e.clientX - prise.x;
  if (Math.abs(dx) > 5) prise.bouge = true;
  if (prise.bouge) placer(prise.p - dx / (table.clientWidth * 0.36));
});
for (const ev of ["pointerup", "pointercancel"]) {
  couvercle.addEventListener(ev, () => {
    if (!prise) return;
    const simpleClic = !prise.bouge && ev === "pointerup";
    const debut = prise.p;
    prise = null;
    glisserVers(simpleClic ? (debut > 0.5 ? 0 : 1) : (p > 0.5 ? 1 : 0));
  });
}
if (!calme) {
  placer(0);
  bouton.textContent = "Ouvrir le coffret";
  quandVisible(table, () => setTimeout(() => { if (!touche) glisserVers(1); }, 700), 0.5);
}

/* 6. Marque : les deux versants du A se rejoignent */
quandVisible($("#sommet"), () => $("#sommet").classList.add("vu"), 0.5);
}
