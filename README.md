# 🚐 Navette Alten ↔ Airbus (Vitrolles)

Web app installable (PWA) qui affiche le prochain départ de la navette entre le campus Alten et le campus Airbus, à chaque arrêt, avec l'état du service (en service, indisponible, à la demande).

🔗 **Application en ligne** : https://timmytiti.github.io/alten-vitrolles-navette-app/

## Fonctionnalités

- Prochain départ de la navette à chaque arrêt
- Statut en temps réel : 🟢 en service · 🔴 indisponible · 📞 à la demande
- Indication « Plus de départ aujourd'hui » en fin de journée
- Numéro du service à la demande cliquable
- Fonctionne sur iPhone, Android et ordinateur

## Arrêts

| Arrêt | Zone |
|---|---|
| Appart City (Alten) | Campus Alten |
| Gare VAMP | Gare |
| Entrée Airbus (P0) | Campus Airbus |
| P2 Airbus | Campus Airbus |
| EuroSud | Campus Airbus (excentré), à ajouter |

## Structure du projet

```
alten-vitrolles-navette-app/
├── index.html      Structure de la page
├── style.css       Apparence
├── app.js          Logique (prochain départ, statuts)
├── horaires.json   Horaires, arrêts, plages de service, téléphone
└── README.md       Ce fichier
```

## Modifier les horaires

Seul `horaires.json` est à modifier.

1. Ouvrir `horaires.json` dans le dépôt GitHub
2. Cliquer sur l'icône crayon ✏️
3. Modifier les horaires (format `"HH:MM"`, entre guillemets, séparés par des virgules)
4. **Commit changes**
5. Attendre environ 1 minute, puis recharger avec `Ctrl+Shift+R`

### Attention à la syntaxe JSON

- Pas de virgule après le dernier élément d'une liste
- Guillemets doubles `"` uniquement
- Une erreur de syntaxe affiche « Impossible de charger les horaires »

### Plages spéciales

- `indisponible` : navette en pause (ex. `["10:00","10:30"]`)
- `aLaDemande` : service uniquement sur appel au numéro indiqué dans `telephone`

## Déploiement (GitHub Pages)

Le site est publié automatiquement depuis la branche `main`, à la racine.

- Réglage : **Settings → Pages → Source : Deploy from a branch → main / (root)**
- Chaque commit redéploie le site en 1 à 2 minutes
- Si la page ne change pas : `Ctrl+Shift+R` (ou vider le cache)

## Tester

Ouvrir `index.html` par double-clic ne fonctionne pas : le navigateur bloque la lecture de `horaires.json` en local. Deux options :

- Tester directement sur l'URL GitHub Pages
- Ou lancer un petit serveur local dans le dossier : `python -m http.server 8000`, puis ouvrir http://localhost:8000

## Installer sur l'écran d'accueil

- **iPhone (Safari)** : Partager → *Sur l'écran d'accueil*
- **Android (Chrome)** : Menu ⋮ → *Ajouter à l'écran d'accueil*

## Dépannage

| Symptôme | Cause probable |
|---|---|
| « Chargement… » qui reste affiché | Erreur de syntaxe dans `app.js` : ouvrir la console du navigateur (`F12`) |
| « Impossible de charger les horaires » | Erreur dans `horaires.json` (virgule, guillemet) ou fichier manquant |
| Modification non visible | Attendre 1 à 2 minutes puis `Ctrl+Shift+R` |
| Erreur 404 | Fichiers pas à la racine du dépôt, ou GitHub Pages non activé |

## Idées d'évolution

- [ ] Ajouter l'arrêt EuroSud (service à la demande)
- [ ] Saisir un rendez-vous sur Airbus et calculer la navette à prendre
- [ ] Carte (Leaflet + OpenStreetMap) avec position estimée de la navette
- [ ] Manifeste PWA propre (icône, mode plein écran, hors ligne)
- [ ] Gestion des week-ends et jours fériés
- [ ] Page d'édition des horaires

## Contact du service à la demande

📞 07.43.15.93.85
