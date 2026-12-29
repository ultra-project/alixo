# Couche réseau : Cloudflare devant alixoapp.com

Le site est servi par GitHub Pages, qui n'offre ni pare-feu applicatif, ni en-têtes personnalisés, ni limitation de
débit. Le cahier des charges (T-05 à T-14) impose un CDN avec gestion des robots : **Cloudflare** (offre gratuite
ou Pro) suffit. Tout ce qui suit est versionné ici pour être rejoué.

## 1. Mettre le domaine derrière Cloudflare

1. Ajouter `alixoapp.com` dans Cloudflare, reprendre les enregistrements existants, changer les serveurs de noms
   chez le registrar.
2. DNS : `A alixoapp.com → 185.199.108.153 / .109 / .110 / .111` et `CNAME www → ultra-project.github.io`,
   **nuage orange** (proxy) sur les deux. Le domaine de la messagerie (`mail.alixoapp.com`, MX) reste en nuage gris.
3. SSL/TLS : mode *Full (strict)*, HSTS activé, TLS 1.2 minimum.
4. **T-12** : l'origine GitHub Pages reste joignable directement (`ultra-project.github.io`), c'est inhérent à
   GitHub Pages ; ce qui compte est que `alixoapp.com` ne pointe plus que vers Cloudflare et que l'ancien hôte
   `*.github.io` ne soit indiqué nulle part (le site ne le mentionne pas).

## 2. Robots (T-05, T-06, T-08, T-10)

Tableau de bord › *Security* › *Bots* :

- **Bot Fight Mode** (gratuit) ou **Super Bot Fight Mode** (Pro) : activer, « Definitely automated » = *Block*,
  « Likely automated » = *Managed Challenge*, « Verified bots » = *Allow* (moteurs de recherche).
- **Robots d'IA** : *Security* › *Settings*, « AI Crawler and Agent access policies » (ancien réglage « Block AI
  bots ») : mettre les trois catégories *Search*, *Agent* et *Training* sur **Allow**. Depuis la décision du
  29/12/2026, les robots d'IA lisent les pages de présentation ; un blocage ici vaudrait pour tout le site. Le tri
  par page est fait par la règle WAF « Robots IA » (§ 3) et par le Worker : les mettre en service **avant** ce réglage.
- **AI Labyrinth** : *Off*, et aucun défi (*Managed Challenge*, *JS Challenge*) pour les robots d'IA sur les pages
  ouvertes : un robot ne résout pas un défi, la page lui serait donc fermée.
- **robots.txt géré par Cloudflare** : *Off*, sinon Cloudflare ajoute ses propres interdictions devant les nôtres.
- **Bot Fight Mode** (gratuit) ne connaît pas d'exception par page : s'il arrête des robots d'IA sur les pages
  ouvertes (*Security* › *Events*), le désactiver et s'appuyer sur les règles du § 3.
- *Security* › *Settings* : « Browser Integrity Check » *On* ; « Challenge Passage » 30 minutes.

## 3. Règles WAF (T-06, T-07, T-09, T-10) — *Security* › *WAF* › *Custom rules*

| Nom | Expression | Action |
| --- | --- | --- |
| Robots IA | `(UA_IA) and not (PAGES_OUVERTES)` | Block |
| Clients génériques | `(http.user_agent contains "python-requests") or (http.user_agent contains "curl/") or (http.user_agent contains "Wget") or (http.user_agent contains "Scrapy") or (http.user_agent contains "HeadlessChrome") or (http.user_agent contains "Go-http-client") or (http.user_agent contains "axios") or (http.user_agent contains "node-fetch") or (http.user_agent eq "")` | Block |
| Réseaux cloud / IA | `(ip.geoip.asnum in {16509 14618 8987 15169 396982 8075 16276 24940 14061 20473 63949 45102 212238 51167 60781}) and not cf.client.bot and not ((UA_IA) and (PAGES_OUVERTES))` | Managed Challenge |
| Proxys, VPN, Tor | `((cf.threat_score gt 10) or (ip.geoip.country eq "T1")) and not ((UA_IA) and (PAGES_OUVERTES))` | Managed Challenge |
| Score de robot | `(cf.bot_management.score lt 30) and not cf.client.bot and not ((UA_IA) and (PAGES_OUVERTES))` *(Pro)* | Managed Challenge |
| Pages protégées | `(http.request.uri.path in {"/mentions-legales.html" "/contact.html"}) and not (http.request.headers["accept"][0] contains "text/html")` | Block |

Dans ces expressions, remplacer `UA_IA` et `PAGES_OUVERTES` par les textes ci-dessous (Cloudflare n'a pas de variables).
La seconde liste reprend `OPEN_PAGES` et `OPEN_FILES` de `worker.js` : les pages ouvertes et les fichiers qu'elles
chargent, jamais `mentions-data.js`, `defi.js`, `/img/` ni `/videos/`.

`UA_IA` :

```
(lower(http.user_agent) contains "gptbot") or (lower(http.user_agent) contains "claudebot") or (lower(http.user_agent) contains "ccbot") or (lower(http.user_agent) contains "bytespider") or (lower(http.user_agent) contains "perplexitybot") or (lower(http.user_agent) contains "google-extended") or (lower(http.user_agent) contains "applebot-extended") or (lower(http.user_agent) contains "amazonbot") or (lower(http.user_agent) contains "meta-externalagent") or (lower(http.user_agent) contains "anthropic-ai") or (lower(http.user_agent) contains "cohere-ai") or (lower(http.user_agent) contains "diffbot") or (lower(http.user_agent) contains "youbot") or (lower(http.user_agent) contains "omgili") or (lower(http.user_agent) contains "imagesiftbot") or (lower(http.user_agent) contains "chatgpt-user") or (lower(http.user_agent) contains "oai-searchbot") or (lower(http.user_agent) contains "claude-user") or (lower(http.user_agent) contains "claude-searchbot") or (lower(http.user_agent) contains "perplexity-user") or (lower(http.user_agent) contains "meta-externalfetcher") or (lower(http.user_agent) contains "mistralai-user") or (lower(http.user_agent) contains "duckassistbot")
```

`PAGES_OUVERTES` :

```
http.request.uri.path in {"/" "/index.html" "/documentation.html" "/tarifs.html" "/versions/" "/status/" "/telecharger/windows/" "/telecharger/windows-portable/" "/telecharger/mac/" "/robots.txt" "/site.css" "/site.js" "/pages.css" "/protection.js" "/accueil.css" "/accueil.js" "/doc.css" "/documentation.js" "/tarifs.css" "/tarifs.js" "/versions/versions.js" "/status/status.js" "/telecharger/telecharger.js" "/releases.json" "/releases-latest.json" "/sitemap.xml" "/.well-known/tdmrep.json" "/fonts/fonts.css" "/fonts/inter-latin-400-normal.woff2" "/fonts/inter-latin-500-normal.woff2" "/fonts/inter-latin-600-normal.woff2" "/fonts/inter-latin-700-normal.woff2" "/fonts/inter-latin-800-normal.woff2" "/fonts/inter-latin-ext-400-normal.woff2" "/fonts/inter-latin-ext-500-normal.woff2" "/fonts/inter-latin-ext-600-normal.woff2" "/fonts/inter-latin-ext-700-normal.woff2" "/fonts/inter-latin-ext-800-normal.woff2" "/fonts/inter-tight-latin-ext-wght-normal.woff2" "/fonts/inter-tight-latin-wght-normal.woff2" "/fonts/jetbrains-mono-latin-500-normal.woff2" "/fonts/jetbrains-mono-latin-600-normal.woff2" "/fonts/jetbrains-mono-latin-ext-500-normal.woff2" "/fonts/jetbrains-mono-latin-ext-600-normal.woff2"}
```

*Security* › *WAF* › **Rate limiting rules** (T-09) : `http.request.uri.path` ne se termine pas par
`css|js|png|jpg|svg|woff2|mp4` → 30 requêtes / 60 s par IP → *Managed Challenge* ; seconde règle 300 / 1 h → *Block*
pendant 1 h. Ajuster après une semaine de mesure (*Security* › *Events*).

## 4. Worker (T-13, T-15 et doublure des règles)

**Avant tout déploiement** : exempter les pages légales des refus par réseau (T-07 / T-10), qui répondent 403 sans défi
et en priveraient des visiteurs humains (VPN, proxys), et compléter la politique de confidentialité (IP bannies
conservées jusqu'à 30 jours).

```bash
npm i -g wrangler && wrangler login
wrangler kv namespace create BANS            # reporter l'id dans wrangler.toml
cd cloudflare && wrangler deploy
```

Le Worker (`worker.js`) ajoute `TDM-Reservation` (0 sur les pages ouvertes aux robots d'IA, 1 ailleurs) et
`X-Robots-Tag` (`noimageai` sur les pages ouvertes, `noai, noimageai` ailleurs), supprime `Server` et les
en-têtes GitHub / Fastly, bannit 30 jours toute IP qui visite `/piege/`, double les blocages par user-agent
(robots d'IA : 403 hors des pages ouvertes) et la
limitation de débit (compteurs KV), et refuse les pages protégées aux clients qui ne se présentent pas comme un
navigateur. Il tourne même si une règle WAF est désactivée par erreur.

## 5. Turnstile (T-16, T-19) — recommandé

*Turnstile* › *Add site* › domaine `alixoapp.com`, mode *Managed* ou *Invisible* → copier la **Site Key** et la
coller dans `mentions-legales.html` et `contact.html` :

```html
<script>window.ALIXO_TURNSTILE_SITEKEY = '0x4AAAAAAA…';</script>
```

`defi.js` utilise alors Turnstile avant la preuve de travail. Sans clé, seule la preuve de travail s'applique.

## 6. Supervision (§ 6.1)

- *Security* › *Events* : requêtes bloquées par règle, top user-agents et ASN ; exporter chaque mois dans le
  rapport de supervision (`PROTECTION.md`, § Exploitation).
- *Analytics* › *Security* : part de défis servis à des humains (objectif : moins de 0,5 % des visiteurs).
- *Notifications* : alerte « Advanced DDoS » et « Security Events » (pic d'événements = nouveau robot).
- Mise à jour mensuelle de la liste des user-agents (robots.txt, règle WAF « Robots IA », `worker.js`) depuis
  <https://github.com/ai-robots-txt/ai.robots.txt>.
