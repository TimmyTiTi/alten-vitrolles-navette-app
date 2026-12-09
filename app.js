function etatArret(a, min, modeGlobal) {
  const prochain = a.horaires.find(h => toMin(h) > min);
  const apresService = donnees.service && min >= toMin(donnees.service[1]);

  // 0. Après la fin du service : fin des passages + dernier horaire en gros
  if (apresService) {
    const dernier = dernierHoraire(a);
    const detail = dernier ? `<div class="gros">Dernier passage : ${dernier}</div>` : "";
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
    const detail = dernier ? `<div class="gros">Dernier passage : ${dernier}</div>` : "";
    return { classe: "fin", html: `<div class="prochain fin">🔴 Fin des passages</div>${detail}` };
  }
  // 4. Cas normal
  return { classe: "ok", html: `<div class="prochain">Prochain départ : ${prochain}</div>` };
}
