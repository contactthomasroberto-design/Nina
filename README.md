# Le carnet de Nina

Une petite app (PWA) avec un fait de design d'intérieur par jour : histoire, culture, technique, astuces de pros, conseils, paroles de grands designers et agenda du design.

- **App** : https://contactthomasroberto-design.github.io/Nina/
- **Cartes** : on glisse horizontalement pour passer d'un fait à l'autre, on touche une carte pour lire l'explication complète (avec photo, crédit et lien « Pour aller plus loin »).
- **Faits cachés** : 202 faits au total. Un nouveau se débloque chaque jour avec la notification ; on ne voit que les faits déjà débloqués (plus une carte « Demain » cadenassée).
- **Actus** : un onglet avec les derniers articles déco / architecture intérieure (Journal du Design, Dezeen, Yellowtrace, The Spaces, Remodelista, ArchDaily), mis à jour chaque matin.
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
| `daily.js` | Choix du fait du jour et des faits débloqués (même ordre pour l'app et la notification) |
| `scripts/fetch-images.mjs` | Ajoute une image libre (Wikimedia Commons) + crédit + lien Wikipédia à chaque fait |
| `scripts/fetch-news.mjs` | Récupère les actus depuis les flux RSS (`data/news.json`) |
| `config.js` | Sujet ntfy et adresse de l'app |
| `scripts/notify.mjs` | Envoie la notification du jour |
| `.github/workflows/daily-notification.yml` | Lance l'envoi chaque matin |
| `.github/workflows/pages.yml` | Récupère images et actus, puis publie l'app sur GitHub Pages (à chaque push et chaque matin) |

### Ajouter des faits

Ajouter un objet dans `data/facts.json` avec un `id` unique, une `category` parmi : `histoire`, `culture`, `technique`, `astuce`, `conseil`, `citation`, `actualite`, et un champ `wiki` (titre de l'article Wikipédia, en anglais ou en français) pour l'image et le lien. Les nouveaux faits entrent automatiquement dans la rotation et leur image est récupérée à la publication suivante.

Images : uniquement des fichiers libres de Wikimedia Commons, avec auteur et licence affichés sous la photo. Si un fait n'a pas d'image libre, sa carte reste en version texte.

### Changer l'heure

Modifier la ligne `cron` dans `.github/workflows/daily-notification.yml` (heure UTC). GitHub peut retarder les tâches planifiées de quelques minutes.

### Envoyer une notification à la main

Onglet **Actions** du repo → « Notification du jour » → **Run workflow**.
