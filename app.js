let donnees = null;

const toMin = s => { const p = s.split(":"); return +p[0] * 60 + +p[1]; };

const dansPlage = (plages, min) =>
  (plages || []).some(([d, f]) => min >= toMin(d) && min < toMin(f));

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
  if (donnees.service && min < toMin(donnees.service[0])) {
    return `Début du service à ${donnees.service[0]}`;
  }
  return null;
}

// Détermine l'état d'un arrêt à l'heure donnée
function etatArret(a, min, modeGlobal) {
  const prochain = a.horaires.find(h => toMin(h) > min);
  const apresService = donnees.service && min >= toMin(donnees.service[1]);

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

function maj() {
  const now = new Date();
  const heureTest = new URLSearchParams(location.search).get("heure");
  const min = heureTest ? toMin(heureTest) : now.getHours() * 60 + now.getMinutes();

  document.getElementById("heure").textContent =
    now.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }) +
    " — " + (heureTest || now.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }));

  // Statut général
  let mode = "ok", texte = "🟢 Navette en service";

  if (donnees.service && min < toMin(donnees.service[0])) {
    mode = "pause"; texte = "🔴 Service pas encore commencé (début à " + donnees.service[0] + ")";
  } else if (donnees.service && min >= toMin(donnees.service[1])) {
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
    const liste = a.horaires.length
      ? `Tous les départs : ${a.horaires.join(" · ")}`
      : `Uniquement sur appel pendant les rotations`;
    div.innerHTML = `<h2>${a.nom}</h2>${etat.html}<div class="liste">${liste}</div>`;
    conteneur.appendChild(div);
  }
}

charger();
