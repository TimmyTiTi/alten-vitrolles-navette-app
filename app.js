let donnees = null;

const toMin = s => { const p = s.split(":"); return +p[0] * 60 + +p[1]; };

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

function maj() {
  const now = new Date();
  const heureTest = new URLSearchParams(location.search).get("heure");
  const min = heureTest ? toMin(heureTest) : now.getHours()*60 + now.getMinutes();

  document.getElementById("heure").textContent =
    now.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }) +
    " — " + now.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });

  let mode = "ok", texte = "🟢 Navette en service";
  for (const [d, f] of donnees.indisponible) {
    if (min >= toMin(d) && min < toMin(f)) { mode = "pause"; texte = "🔴 Indisponible jusqu'à " + f; }
  }
  for (const [d, f] of donnees.aLaDemande) {
    if (min >= toMin(d) && min < toMin(f)) { mode = "demande"; texte = "📞 Service à la demande jusqu'à " + f + " — appeler le " + donnees.telephone; }
  }
  const st = document.getElementById("statut");
  st.className = "statut " + mode;
  st.textContent = texte;

  const conteneur = document.getElementById("arrets");
  conteneur.innerHTML = "";
  for (const a of donnees.arrets) {
    const prochain = a.horaires.find(h => toMin(h) > min);
    const div = document.createElement("div");
    div.className = "arret";
    const texteProchain = prochain
      ? `<div class="prochain">Prochain départ : ${prochain}</div>`
      : `<div class="prochain none">Plus de départ aujourd'hui</div>`;
    div.innerHTML = `<h2>${a.nom}</h2>${texteProchain}<div class="liste">Tous les départs : ${a.horaires.join(" · ")}</div>`;
    conteneur.appendChild(div);
  }
}

charger();
