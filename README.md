# Luxe Japon · veille en temps réel

Appli web qui surveille en continu les marketplaces d'occasion japonaises, affiche
les articles de luxe avec leur **prix en euros**, leur **coût réel livré en France**
(intermédiaire, livraison, douane, TVA) et leur **potentiel de revente sur Vinted**.

![Aperçu](docs/apercu.png)

## Fonctionnement

| Élément | Détail |
|---|---|
| Sources | Yahoo! Auctions Japon (enchères + prix fixes, catégorie Mode) · Rakuten Rakuma |
| Marques | Louis Vuitton, Hermès, Chanel, Gucci, Prada, Dior, Celine, Fendi, Bottega Veneta, Saint Laurent, Loewe, Miu Miu, Balenciaga, Goyard, Carhartt, Ralph Lauren |
| Temps réel | une boucle interroge chaque marque sur chaque source (tri « plus récentes ») ; les nouvelles annonces sont poussées au navigateur par Server-Sent Events |
| Prix en € | taux BCE (Frankfurter), rafraîchi toutes les heures, avec un taux de repli |
| Coût réel | article + frais intermédiaire + livraison + droits de douane (au-delà de 150 €) + TVA 20 % |
| Potentiel Vinted | le titre japonais est analysé (marque, modèle, toile, catégorie), puis les annonces comparables de vinted.fr sont lues : médiane, 25ᵉ centile (vente rapide), nombre d'annonces (liquidité), marge et verdict |

Garde-fous : les sangles seules, emballages et articles non identifiés ne reçoivent pas
d'estimation ; les articles « junk » sont signalés ; les enchères en cours sont marquées
« prix provisoire » avec une enchère maximale conseillée.

## Lancer

```bash
npm install
npm start          # http://localhost:3000
npm test
```

Node 20+ requis. Derrière un proxy d'entreprise, lancer avec `NODE_USE_ENV_PROXY=1`.

## Réglages (variables d'environnement)

| Variable | Défaut | Rôle |
|---|---|---|
| `PORT` | 3000 | port HTTP |
| `BRANDS` | toutes | ex. `louis-vuitton,hermes,chanel` |
| `POLL_INTERVAL_SEC` | 90 | durée minimale d'un tour de veille |
| `REQUEST_DELAY_MS` | 1500 | pause entre deux requêtes |
| `PROXY_FEE_EUR` | 5 | frais d'intermédiaire (Buyee, Zenmarket…) |
| `INTL_SHIPPING_EUR` | 30 | livraison Japon → France |
| `DOMESTIC_SHIPPING_JPY` | 800 | livraison au Japon si non incluse |
| `VAT_RATE` | 0.20 | TVA import |
| `DUTY_RATE_BAGS` / `DUTY_RATE_CLOTHING` / `DUTY_RATE_OTHER` | 0.03 / 0.12 / 0.04 | droits de douane |
| `VINTED_AUTO` | true | analyse Vinted automatique des nouvelles annonces |
| `VINTED_CACHE_HOURS` | 6 | durée de cache d'une recherche Vinted |
| `VINTED_MIN_DELAY_MS` | 4000 | pause entre deux requêtes Vinted |
| `FALLBACK_JPY_EUR` | 0.0058 | taux si l'API de change est injoignable |

## API

- `GET /api/items?brand=&source=&maxEur=&minMargin=&q=` : annonces en mémoire
- `GET /api/stream` : flux temps réel (événements `item`, `update`, `status`)
- `POST /api/items/:id/vinted` : force l'estimation Vinted d'une annonce
- `GET /api/vinted?q=Louis Vuitton Speedy` : estimation Vinted libre
- `GET /api/status` : état de la veille, taux de change, erreurs

## Limites

- Mercari Japon n'est pas couvert : sa recherche passe par une API privée signée.
- Les sites changent leur HTML de temps en temps ; un scraper peut alors renvoyer une
  erreur visible dans `/api/status` et devra être ajusté.
- L'estimation Vinted repose sur les prix **affichés** (pas les prix de vente réels) et
  sur une recherche par mots-clés : vérifiez toujours les annonces comparables (lien sur
  chaque carte) et l'authenticité avant d'acheter.
- Les données sont en mémoire : elles repartent de zéro au redémarrage.
