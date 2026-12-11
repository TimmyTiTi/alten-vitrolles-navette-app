let donnees = null;

const toMin = s => { const p = s.split(":"); return +p[0] * 60 + +p[1]; };

const dansPlage = (plages, min) =>
  (plages || []).some(([d, f]) => min >= toMin(d) && min < toMin(f));

// Date de référence : réelle, ou simulée avec ?date=2026-12-11 et ?heure=17:20
function maintenant() {
  const p = new URLSearchParams(location.search);
  const reel = new Date();
  let y = reel.getFullYear(), m = reel.getMonth(), j = reel.getDate();
  let h = reel.getHours(), mi = reel.getMinutes();

  const dateTest = p.get("date");
  if (dateTest) {
    const t = dateTest.split("-").map(Number);
    if (t.length === 3 && !t.some(isNaN)) { y = t[0]; m = t[1] - 1; j = t[2]; }
  }
  const heureTest = p.get("heure");
  if (heureTest) {
    const t = heureTest.split(":").map(Number);
    if (t.length === 2 && !t.some(isNaN)) { h = t[0]; mi = t[1]; }
  }
  return new Date(y, m, j, h, mi, 0);
}

// Horaires de service du jour (vendredi = journée plus courte)
function serviceDuJour() {
  return (maintenant().getDay() === 5 && donnees.serviceVendredi)
    ? donnees.serviceVendredi
    : donnees.service;
}

// Un horaire est-il encore assuré ce jour-là ?
function horaireValide(h) {
  return toMin(h) <= toMin(serviceDuJour()[1]);
}

async function charger() {
  try {
    const rep = await fetch("horaires.json", { cache: "no-cache" });
    donnees = await rep.json();
    const tel = document.getElementById("tel");
    tel.textContent = donnees.telephone;
    tel.href = "tel:" + donnees.telephone.replace(/\./g, "");
    maj();
    setInterval(maj, 30000);
  } catch (e) {
    document.getElementById("statut").textContent = "⚠️ Impossible de charger les horaires";
    document.getElementById("statut").className = "statut pause";
  }
}

// Dernier horaire d'un arrêt (ou null s'il n'en a pas)
function dernierHoraire(a) {
  return a.horaires.length ? a.horaires[a.horaires.length - 1] : null;
}

// Dernier horaire de l'arrêt avant l'heure donnée
function dernierAvant(a, min) {
  const passes = a.horaires.filter(h => toMin(h) <= min);
  return passes.length ? passes[passes.length - 1] : null;
}

// Texte de reprise si on est dans une pause
function texteReprise(min) {
  for (const [d, f] of donnees.indisponible) {
    if (min >= toMin(d) && min < toMin(f)) {
      const suite = donnees.aLaDemande.some(([d2]) => d2 === f);
      return suite ? `Reprise à la demande à ${f}` : `Reprise à ${f}`;
    }
  }
  // Avant le début du service
  const svc = serviceDuJour();
  if (svc && min < toMin(svc[0])) {
    return `Début du service à ${svc[0]}`;
  }
  return null;
}

// Détermine l'état d'un arrêt à l'heure donnée
function etatArret(a, min, modeGlobal) {
  const svc = serviceDuJour();
  const prochain = a.horaires.find(h => toMin(h) > min);
  const apresService = svc && min >= toMin(svc[1]);

  // 0. Après la fin du service : fin des passages
  // Le dernier passage n'est affiché que s'il est récent (moins de 2 h)
  if (apresService) {
    const dernier = dernierHoraire(a);
    const recent = dernier && (min - toMin(dernier)) <= 120;
    const detail = recent ? `<div class="gros">Dernier passage : ${dernier}</div>` : "";
    return { classe: "fin", html: `<div class="prochain fin">🔴 Fin des passages</div>${detail}` };
  }

  // 1. Pause ou avant le service
  if (modeGlobal === "pause") {
    const reprise = texteReprise(min);
    const dernier = dernierAvant(a, min);
    let detail = "";
    if (reprise) detail += `<div class="gros">${reprise}</div>`;
    if (dernier) detail += `<div class="detail">Dernier passage : ${dernier}</div>`;
    return {
      classe: "pause",
      html: `<div class="prochain fin">⏸️ Navette indisponible</div>${detail}`
    };
  }
  // 2. À la demande (général ou propre à l'arrêt)
  if (modeGlobal === "demande" || dansPlage(a.aLaDemande, min)) {
    return { classe: "demande", html: `<div class="prochain demande">🟡 Disponible à la demande</div>` };
  }
  // 3. Plus aucun passage pour cet arrêt
  if (!prochain) {
    const dernier = dernierHoraire(a);
    const recent = dernier && (min - toMin(dernier)) <= 120;
    const detail = recent ? `<div class="gros">Dernier passage : ${dernier}</div>` : "";
    return { classe: "fin", html: `<div class="prochain fin">🔴 Fin des passages</div>${detail}` };
  }
  // 4. Cas normal
  return { classe: "ok", html: `<div class="prochain">Prochain départ : ${prochain}</div>` };
}

// Construit la frise : horaires + bandes indispo/demande + curseur "maintenant"
function construireFrise(a, min) {
  const svc = serviceDuJour();
  const debut = toMin(svc[0]);
  const fin = toMin(svc[1]);
  const total = fin - debut;
  const pxParMin = 4; // largeur : 4 px par minute (modifiable)
  const marge = 30;   // marge de chaque côté pour ne pas couper les étiquettes
  const largeur = total * pxParMin + 2 * marge;
  const pos = m => Math.max(0, Math.min(total, m - debut)) * pxParMin + marge;

  // Bandes (pauses globales, demande globale, demande propre à l'arrêt)
  const bandes = [];
  for (const [d, f] of donnees.indisponible) bandes.push({ d, f, type: "indispo", label: "indispo" });
  for (const [d, f] of donnees.aLaDemande) bandes.push({ d, f, type: "demande", label: "demande" });
  for (const [d, f] of (a.aLaDemande || [])) bandes.push({ d, f, type: "demande", label: "demande" });

  let html = `<div class="frise" data-pos="${pos(min)}"><div class="frise-piste" style="width:${largeur}px">`;

  for (const b of bandes) {
    const g = pos(toMin(b.d));
    const w = pos(toMin(b.f)) - g;
    html += `<div class="bande ${b.type}" style="left:${g}px;width:${w}px"><span>${b.label}</span></div>`;
  }

  const prochain = a.horaires.find(h => toMin(h) > min);
  for (const h of a.horaires) {
    const cls = toMin(h) <= min ? "passe" : (h === prochain ? "suivant" : "");
    html += `<div class="tick ${cls}" style="left:${pos(toMin(h))}px"><i></i><span>${h}</span></div>`;
  }

  // Curseur "maintenant" (seulement pendant le service)
  if (min >= debut && min <= fin) {
    html += `<div class="curseur" style="left:${pos(min)}px"></div>`;
  }

  html += `</div></div>`;
  return html;
}

// Centre chaque frise sur l'heure actuelle
function centrerFrises() {
  document.querySelectorAll(".frise").forEach(f => {
    const p = parseFloat(f.dataset.pos);
    f.scrollLeft = p - f.clientWidth / 2;
  });
}

function maj() {
  const now = maintenant();
  const min = now.getHours() * 60 + now.getMinutes();
  const svc = serviceDuJour();

  // Horaires effectifs du jour (filtrés selon la fin de service)
  for (const a of donnees.arrets) {
    if (!a.horairesComplets) a.horairesComplets = a.horaires.slice();
    a.horaires = a.horairesComplets.filter(horaireValide);
  }

  document.getElementById("heure").textContent =
    now.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }) +
    " — " + now.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });

  // Statut général
  let mode = "ok", texte = "🟢 Navette en service";

  if (svc && min < toMin(svc[0])) {
    mode = "pause"; texte = "🔴 Service pas encore commencé (début à " + svc[0] + ")";
  } else if (svc && min >= toMin(svc[1])) {
    mode = "pause"; texte = "🔴 Service terminé pour aujourd'hui";
  } else {
    for (const [d, f] of donnees.indisponible) {
      if (min >= toMin(d) && min < toMin(f)) { mode = "pause"; texte = "🔴 Indisponible jusqu'à " + f; }
    }
    for (const [d, f] of donnees.aLaDemande) {
      if (min >= toMin(d) && min < toMin(f)) {
        mode = "demande";
        texte = "📞 Service à la demande jusqu'à " + f + " — appeler le " + donnees.telephone;
      }
    }
  }

  const st = document.getElementById("statut");
  st.className = "statut " + mode;
  st.textContent = texte;

  // Arrêts
  const conteneur = document.getElementById("arrets");
  conteneur.innerHTML = "";
  for (const a of donnees.arrets) {
    const etat = etatArret(a, min, mode);
    const div = document.createElement("div");
    div.className = "arret " + etat.classe;
        const dernier = dernierHoraire(a);
    const apresDernier = dernier && min >= toMin(dernier);
    let frise;
    if (!a.horaires.length) {
      frise = `<div class="liste">Uniquement sur appel pendant les rotations</div>`;
    } else if (apresDernier && dansPlage(a.aLaDemande, min)) {
      // Après le dernier passage fixe, l'arrêt n'est plus qu'à la demande : pas de frise
      frise = `<div class="liste">Dernier passage fixe : ${dernier} · ensuite sur appel</div>`;
    } else {
      frise = construireFrise(a, min);
    }
    div.innerHTML = `<h2>${a.nom}</h2>${etat.html}${frise}`;
    conteneur.appendChild(div);
  }
  centrerFrises();
}

charger();