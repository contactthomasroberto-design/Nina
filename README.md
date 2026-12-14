# Le carnet de Nina

Une petite app (PWA) avec un fait de design d'intérieur par jour : histoire, culture, technique, astuces de pros, conseils, paroles de grands designers et agenda du design.

- **App** : https://contactthomasroberto-design.github.io/Nina/
- **Cartes** : on glisse horizontalement pour passer d'un fait à l'autre, on touche une carte pour lire l'explication complète.
- **Favoris** : le ♥ dans un fait le garde dans l'onglet « Favoris » (stocké sur le téléphone).
- **Notification** : chaque matin (≈ 8h17 en hiver, 9h17 en été), une notification arrive sur le téléphone. En la touchant, l'app s'ouvre directement sur le fait du jour.

## Recevoir les notifications (pour Nina)

1. Installer l'app gratuite **ntfy** ([iPhone](https://apps.apple.com/app/ntfy/id1625396347) · [Android](https://play.google.com/store/apps/details?id=io.heckel.ntfy)).
2. Dans ntfy, touche **+** et abonne-toi au sujet : `nina-deco-5b5dbcf7ee`.
3. Ouvrir l'app dans le navigateur et l'ajouter à l'écran d'accueil.

Dans l'app, le bouton 🔔 en haut à droite reprend ces étapes et permet d'envoyer une notification de test.

## Comment ça marche

| Fichier | Rôle |
| --- | --- |
| `data/facts.json` | Tous les faits (titre, accroche, texte complet, « à retenir », auteur) |
| `daily.js` | Choix du fait du jour (même ordre pour l'app et la notification) |
| `config.js` | Sujet ntfy et adresse de l'app |
| `scripts/notify.mjs` | Envoie la notification du jour |
| `.github/workflows/daily-notification.yml` | Lance l'envoi chaque matin |
| `.github/workflows/pages.yml` | Publie l'app sur GitHub Pages |

### Ajouter des faits

Ajouter un objet dans `data/facts.json` avec un `id` unique et une `category` parmi : `histoire`, `culture`, `technique`, `astuce`, `conseil`, `citation`, `actualite`. Les nouveaux faits entrent automatiquement dans la rotation.

### Changer l'heure

Modifier la ligne `cron` dans `.github/workflows/daily-notification.yml` (heure UTC). GitHub peut retarder les tâches planifiées de quelques minutes.

### Envoyer une notification à la main

Onglet **Actions** du repo → « Notification du jour » → **Run workflow**.
