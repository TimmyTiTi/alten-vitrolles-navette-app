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

// Détermine l'état d'un arrêt à l'heure donnée
function etatArret(a, min, modeGlobal) {
  const prochain = a.horaires.find(h => toMin(h) > min);

  // 1. Navette indisponible (pause, avant ou après le service) : prioritaire sur tout
  if (modeGlobal === "pause") {
    return { classe: "pause", html: `<div class="prochain fin">⏸️ Navette indisponible</div>` };
  }
  // 2. Navette en mode "à la demande" général, ou arrêt à la demande de son côté
  if (modeGlobal === "demande" || dansPlage(a.aLaDemande, min)) {
    return { classe: "demande", html: `<div class="prochain demande">🟡 Disponible à la demande</div>` };
  }
  // 3. Plus aucun passage
  if (!prochain) {
    return { classe: "fin", html: `<div class="prochain fin">🔴 Fin des passages</div>` };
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
