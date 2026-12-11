let donnees = null;
let simDateStr = null;
let simMinutes = null;

const toMin = s => { const p = s.split(":"); return +p[0] * 60 + +p[1]; };

const toDateInput = d => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const j = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${j}`;
};

const toTimeInput = totalMin => {
  const h = String(Math.floor(totalMin / 60)).padStart(2, "0");
  const m = String(totalMin % 60).padStart(2, "0");
  return `${h}:${m}`;
};

const dansPlage = (plages, min) =>
  (plages || []).some(([d, f]) => min >= toMin(d) && min < toMin(f));

// Clé locale YYYY-MM-DD (évite les décalages UTC)
const cleDateLocale = d => toDateInput(d);

// Nombre de jours entiers restants entre "now" et la date cible "YYYY-MM-DD"
// > 0 : dans le futur | 0 : le jour même | < 0 : déjà passé
function joursAvantDate(now, dateStr) {
  const [y, m, j] = dateStr.split("-").map(Number);
  const cible = new Date(y, m - 1, j);
  const courant = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((cible - courant) / 86400000);
}

// Retourne l'exception active pour la date "now" (si définie dans horaires.json)
function exceptionDuJour(now) {
  const excMap = (donnees && donnees.exceptions) || {};
  return excMap[cleDateLocale(now)] || null;
}

// Service fermé le samedi (6) et le dimanche (0)
function estFermeWeekEnd(dateRef = maintenant()) {
  const jour = dateRef.getDay();
  return jour === 0 || jour === 6;
}

// Date de référence : simulée par le sélecteur, ou via ?date= et ?heure=, sinon réelle
function maintenant() {
  const p = new URLSearchParams(location.search);
  const reel = new Date();
  let y = reel.getFullYear(), m = reel.getMonth(), j = reel.getDate();
  let h = reel.getHours(), mi = reel.getMinutes();

  const dateSource = simDateStr || p.get("date");
  if (dateSource) {
    const t = dateSource.split("-").map(Number);
    if (t.length === 3 && !t.some(isNaN)) { y = t[0]; m = t[1] - 1; j = t[2]; }
  }

  const heureSource = simMinutes !== null ? toTimeInput(simMinutes) : p.get("heure");
  if (heureSource) {
    const t = heureSource.split(":").map(Number);
    if (t.length === 2 && !t.some(isNaN)) { h = t[0]; mi = t[1]; }
  }
  return new Date(y, m, j, h, mi, 0);
}

function decalerJourSansMaj(deltaJours) {
  const base = maintenant();
  base.setDate(base.getDate() + deltaJours);
  simDateStr = toDateInput(base);
}

function decalerJour(deltaJours) {
  const base = maintenant();
  base.setDate(base.getDate() + deltaJours);
  simDateStr = toDateInput(base);
  if (simMinutes === null) simMinutes = base.getHours() * 60 + base.getMinutes();
  syncInputs();
  maj();
}

function decalerMinutes(deltaMin) {
  const base = maintenant();
  let total = (simMinutes !== null ? simMinutes : base.getHours() * 60 + base.getMinutes()) + deltaMin;
  while (total < 0) {
    total += 1440;
    decalerJourSansMaj(-1);
  }
  while (total >= 1440) {
    total -= 1440;
    decalerJourSansMaj(1);
  }
  simMinutes = total;
  if (!simDateStr) simDateStr = toDateInput(base);
  syncInputs();
  maj();
}

function syncInputs() {
  const d = maintenant();
  document.getElementById("sim-date").value = toDateInput(d);
  document.getElementById("sim-heure").value = toTimeInput(d.getHours() * 60 + d.getMinutes());
}

function initSimulateur() {
  syncInputs();
  document.getElementById("jour-moins").addEventListener("click", () => decalerJour(-1));
  document.getElementById("jour-plus").addEventListener("click", () => decalerJour(1));
  document.getElementById("heure-moins").addEventListener("click", () => decalerMinutes(-15));
  document.getElementById("heure-plus").addEventListener("click", () => decalerMinutes(15));

  document.getElementById("sim-date").addEventListener("change", e => {
    if (e.target.value) { simDateStr = e.target.value; maj(); }
  });
  document.getElementById("sim-heure").addEventListener("change", e => {
    if (e.target.value) {
      const [h, m] = e.target.value.split(":").map(Number);
      simMinutes = h * 60 + m;
      maj();
    }
  });
  document.getElementById("sim-reset").addEventListener("click", () => {
    simDateStr = null;
    simMinutes = null;
    syncInputs();
    maj();
  });
}

// Horaires de service du jour (exception > vendredi > standard)
function serviceDuJour(now = maintenant()) {
  const exc = exceptionDuJour(now);
  if (exc && Array.isArray(exc.service)) return exc.service;
  return (now.getDay() === 5 && donnees.serviceVendredi)
    ? donnees.serviceVendredi
    : donnees.service;
}

function indispoDuJour(now = maintenant()) {
  const exc = exceptionDuJour(now);
  return (exc && Array.isArray(exc.indisponible)) ? exc.indisponible : (donnees.indisponible || []);
}

function demandeDuJour(now = maintenant()) {
  const exc = exceptionDuJour(now);
  return (exc && Array.isArray(exc.aLaDemande)) ? exc.aLaDemande : (donnees.aLaDemande || []);
}

// Un horaire est-il encore assuré ce jour-là ?
function horaireValide(h, now = maintenant()) {
  return toMin(h) <= toMin(serviceDuJour(now)[1]);
}

// Met à jour le bandeau tout en haut : visible de J-7 jusqu'au jour J inclus, masqué après J
function majBandeauException(now) {
  const el = document.getElementById("alerte-exception");
  if (!el) return;

  const excMap = (donnees && donnees.exceptions) || {};
  const candidats = [];

  for (const [dateStr, cfg] of Object.entries(excMap)) {
    const diff = joursAvantDate(now, dateStr);
    if (diff >= 0 && diff <= 7) {
      candidats.push({ dateStr, cfg, diff });
    }
  }

  if (!candidats.length) {
    el.hidden = true;
    el.textContent = "";
    return;
  }

  candidats.sort((a, b) => a.diff - b.diff);
  const { dateStr, cfg, diff } = candidats[0];
  const labelJour = diff === 0 ? "aujourd'hui" : (diff === 1 ? "demain" : `dans ${diff} jours`);
  el.textContent = cfg.message
    ? `⚠️ ${cfg.message} (${dateStr} — ${labelJour})`
    : `⚠️ Horaires particuliers prévus le ${dateStr} (${labelJour})`;
  el.hidden = false;
}

async function charger() {
  try {
    const rep = await fetch("horaires.json", { cache: "no-cache" });
    donnees = await rep.json();
    const tel = document.getElementById("tel");
    tel.textContent = donnees.telephone;
    tel.href = "tel:" + donnees.telephone.replace(/\./g, "");
    initSimulateur();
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
function texteReprise(min, now = maintenant()) {
  for (const [d, f] of indispoDuJour(now)) {
    if (min >= toMin(d) && min < toMin(f)) {
      const suite = demandeDuJour(now).some(([d2]) => d2 === f);
      return suite ? `Reprise à la demande à ${f}` : `Reprise à ${f}`;
    }
  }
  const svc = serviceDuJour(now);
  if (svc && min < toMin(svc[0])) {
    return `Début du service à ${svc[0]}`;
  }
  return null;
}

// Détermine l'état d'un arrêt à l'heure donnée
function etatArret(a, min, modeGlobal, now = maintenant()) {
  const svc = serviceDuJour(now);
  const prochain = a.horaires.find(h => toMin(h) > min);
  const apresService = svc && min >= toMin(svc[1]);

  if (apresService) {
    const dernier = dernierHoraire(a);
    const recent = dernier && (min - toMin(dernier)) <= 120;
    const detail = recent ? `<div class="gros">Dernier passage : ${dernier}</div>` : "";
    return { classe: "fin", html: `<div class="prochain fin">🔴 Fin des passages</div>${detail}` };
  }

  if (modeGlobal === "pause") {
    const reprise = texteReprise(min, now);
    const dernier = dernierAvant(a, min);
    let detail = "";
    if (reprise) detail += `<div class="gros">${reprise}</div>`;
    if (dernier) detail += `<div class="detail">Dernier passage : ${dernier}</div>`;
    return {
      classe: "pause",
      html: `<div class="prochain fin">⏸️ Navette indisponible</div>${detail}`
    };
  }

  if (modeGlobal === "demande" || dansPlage(a.aLaDemande, min)) {
    return { classe: "demande", html: `<div class="prochain demande">🟡 Disponible à la demande</div>` };
  }

  if (!prochain) {
    const dernier = dernierHoraire(a);
    const recent = dernier && (min - toMin(dernier)) <= 120;
    const detail = recent ? `<div class="gros">Dernier passage : ${dernier}</div>` : "";
    return { classe: "fin", html: `<div class="prochain fin">🔴 Fin des passages</div>${detail}` };
  }

  return { classe: "ok", html: `<div class="prochain">Prochain départ : ${prochain}</div>` };
}

// Construit la frise : horaires + bandes indispo/demande + curseur
function construireFrise(a, min, now = maintenant()) {
  const svc = serviceDuJour(now);
  const debut = toMin(svc[0]);
  const fin = toMin(svc[1]);
  const total = fin - debut;
  const pxParMin = 4;
  const marge = 30;
  const largeur = total * pxParMin + 2 * marge;
  const pos = m => Math.max(0, Math.min(total, m - debut)) * pxParMin + marge;

  const bandes = [];
  for (const [d, f] of indispoDuJour(now)) bandes.push({ d, f, type: "indispo", label: "indispo" });
  for (const [d, f] of demandeDuJour(now)) bandes.push({ d, f, type: "demande", label: "demande" });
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
  const svc = serviceDuJour(now);
  const exc = exceptionDuJour(now);
  const fermeWeekEnd = estFermeWeekEnd(now);

  majBandeauException(now);

  for (const a of donnees.arrets) {
    if (!a.horairesComplets) a.horairesComplets = a.horaires.slice();
    const baseHoraires = (exc && exc.horairesParArret && Array.isArray(exc.horairesParArret[a.id]))
      ? exc.horairesParArret[a.id]
      : a.horairesComplets;
    a.horaires = baseHoraires.filter(h => horaireValide(h, now));
  }

  document.getElementById("heure").textContent =
    now.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }) +
    " — " + now.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });

  let mode = "ok", texte = "🟢 Navette en service";

  if (fermeWeekEnd) {
    mode = "pause";
    texte = "🔴 Service fermé le week-end (samedi et dimanche)";
  } else if (svc && min < toMin(svc[0])) {
    mode = "pause"; texte = "🔴 Service pas encore commencé (début à " + svc[0] + ")";
  } else if (svc && min >= toMin(svc[1])) {
    mode = "pause"; texte = "🔴 Service terminé pour aujourd'hui";
  } else {
    for (const [d, f] of indispoDuJour(now)) {
      if (min >= toMin(d) && min < toMin(f)) { mode = "pause"; texte = "🔴 Indisponible jusqu'à " + f; }
    }
    for (const [d, f] of demandeDuJour(now)) {
      if (min >= toMin(d) && min < toMin(f)) {
        mode = "demande";
        texte = "📞 Service à la demande jusqu'à " + f + " — appeler le " + donnees.telephone;
      }
    }
  }

  const st = document.getElementById("statut");
  st.className = "statut " + mode;
  st.textContent = texte;

  const conteneur = document.getElementById("arrets");
  conteneur.innerHTML = "";
  for (const a of donnees.arrets) {
    const div = document.createElement("div");

    if (fermeWeekEnd) {
      div.className = "arret pause";
      div.innerHTML = `<h2>${a.nom}</h2><div class="prochain fin">🔴 Service fermé le week-end</div>`;
      conteneur.appendChild(div);
      continue;
    }

    const etat = etatArret(a, min, mode, now);
    div.className = "arret " + etat.classe;

    const dernier = dernierHoraire(a);
    const apresDernier = dernier && min >= toMin(dernier);
    const masquerFrise = apresDernier && (a.aLaDemande || []).length > 0;

    let frise = "";
    if (!a.horaires.length) {
      frise = `<div class="liste">Uniquement sur appel pendant les rotations</div>`;
    } else if (!masquerFrise) {
      frise = construireFrise(a, min, now);
    }

    div.innerHTML = `<h2>${a.nom}</h2>${etat.html}${frise}`;
    conteneur.appendChild(div);
  }
  if (!fermeWeekEnd) centrerFrises();
}

charger();
