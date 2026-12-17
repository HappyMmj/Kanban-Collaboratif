# Plan de déploiement — KanbanSync V2

## Objectif

Déployer une version publique consultable depuis le portfolio sans frais d’hébergement, en réutilisant le backend Express et Socket.IO, et en migrant SQLite vers PostgreSQL.

Ce document décrit les étapes à réaliser. Il ne signifie pas que l’application est déjà déployée. Les offres gratuites peuvent mettre les services en veille, limiter les ressources ou suspendre le service lorsque les quotas sont atteints.

## Architecture cible

```text
Navigateur
   │ HTTPS, une seule origine
   ▼
Render — service Web gratuit
   ├── React/Vite construit et servi par Express
   ├── API Express (/api)
   └── Socket.IO
          │ connexion PostgreSQL privée par secret serveur
          ▼
Supabase — PostgreSQL gratuit
```

- Render héberge le serveur Node qui sert le frontend construit, l’API et Socket.IO sur le même domaine `onrender.com`.
- Supabase héberge uniquement PostgreSQL. L’authentification actuelle reste gérée par Express avec `bcryptjs` et les sessions du projet; cette migration n’implique pas l’adoption de Supabase Auth.
- Le navigateur n’accède qu’à Render. `DATABASE_URL` et tout secret de base de données restent uniquement dans l’environnement du backend.
- Une origine unique conserve le fonctionnement du cookie CSRF actuel, qui est lisible par le frontend sur le même hôte.

## Coût et limites des offres gratuites

- Render accorde actuellement 750 heures d’instance gratuites par espace et par mois. Un service Web gratuit se met en veille après 15 minutes sans requête HTTP ni message WebSocket entrant; son réveil prend environ une minute. Son système de fichiers est temporaire : aucune base SQLite ne doit y être stockée. Sans moyen de paiement enregistré, Render indique suspendre les services gratuits si certains quotas sont dépassés au lieu de facturer les dépassements. [Limites de l’offre gratuite Render](https://render.com/docs/free)
- Supabase Free inclut actuellement une base de 500 Mo. Un projet peu actif peut être mis en pause après une semaine; il doit alors être réactivé depuis le tableau de bord. [Tarifs Supabase](https://supabase.com/pricing), [pause des projets gratuits](https://supabase.com/docs/guides/platform/free-project-pausing)
- L’objectif est de rester à 0 €. Il faudra suivre les quotas Render et Supabase. Le site peut être lent au premier accès après veille ou temporairement indisponible si le projet Supabase est mis en pause.

## Étapes de réalisation

### 1. Préparer la connexion PostgreSQL

- Ajouter le pilote Node `pg` et créer un module de connexion avec un petit pool adapté à une instance Render.
- Lire la chaîne de connexion exclusivement depuis `DATABASE_URL`; ne jamais la placer dans le frontend, le dépôt ou les journaux.
- Utiliser dans Render la chaîne de connexion fournie par Supabase. Pour un réseau uniquement IPv4, Supabase recommande le pooler partagé en mode session. [Connexion PostgreSQL Supabase](https://supabase.com/docs/guides/database/connecting-to-postgres)
- Conserver l’accès à la base uniquement depuis le backend Express; ne pas publier de clé administrateur Supabase dans les variables `VITE_*`.

**Critère de sortie :** le backend peut ouvrir et fermer une connexion vers une base PostgreSQL de développement avec des secrets fournis par l’environnement.

### 2. Créer le schéma PostgreSQL et les migrations

- Définir et versionner le schéma des utilisateurs, sessions, projets, membres, tâches, invitations et réponses aux invitations.
- Convertir les identifiants auto-incrémentés, contraintes, index, clés étrangères et valeurs de dates vers PostgreSQL.
- Créer des migrations rejouables. Le démarrage du serveur ne doit pas effacer les données ni exécuter le seed de démonstration.

**Critère de sortie :** une base PostgreSQL vierge peut être préparée par les migrations et toutes les contraintes attendues existent.

### 3. Adapter les requêtes SQLite du backend

- Remplacer les marqueurs SQLite `?` par les paramètres PostgreSQL `$1`, `$2`, etc.
- Remplacer `INSERT OR IGNORE` par une clause `ON CONFLICT` adaptée aux contraintes concernées.
- Convertir `strftime`, `julianday`, `lastID` et les transactions vers les fonctions et retours PostgreSQL (`RETURNING`, connexion dédiée à la transaction, types temporels).
- Vérifier chaque contrôleur, y compris les invitations et la gestion des sessions; ne pas se limiter au chemin nominal des tâches.

**Critère de sortie :** aucune requête applicative ne dépend encore de la syntaxe SQLite et les opérations échouées annulent correctement leurs transactions.

### 4. Définir les données de production

- La base destinée à la production démarre vide après les migrations. Aucun utilisateur ni projet de démonstration n’y est importé; les comptes réels seront créés par inscription.
- Ne pas copier les comptes ni le mot de passe partagé créés par `seed.js`.
- Si des données personnelles locales doivent être conservées, préparer une conversion explicite et vérifier le résultat avant de les importer. Les hachages bcrypt peuvent être conservés; ne pas exporter de mots de passe en clair.
- Garder le seed uniquement pour le développement. `db:seed` exige `NODE_ENV=development` et `ALLOW_DEMO_DB_RESET=true`; le reset refuse aussi toute `DATABASE_URL` qui ne pointe pas vers `localhost`, `127.0.0.1` ou `::1`.
- Ne pas définir `ALLOW_DEMO_DB_RESET` dans Render. Les migrations ne créent aucun compte et le démarrage du serveur ne lance pas le seed.

**Critère de sortie :** la base de production contient seulement les comptes et données volontairement importés ou créés par inscription.

**Décision retenue :** pas de données de démonstration dans la base de production. Le seed est réservé à un PostgreSQL installé localement; les données de production seront créées par les utilisateurs après le déploiement.

### 5. Tester la version PostgreSQL avant hébergement

- Utiliser un projet Supabase distinct de production pour les tests de migration.
- Configurer `TEST_DATABASE_URL` dans l’environnement local vers ce projet séparé. La suite refuse de démarrer si cette URL manque ou cible la même base que `DATABASE_URL`; elle réapplique les migrations, vide uniquement les tables du projet de test, puis lance les scénarios d’intégration.
- Rejouer les tests de sécurité et d’autorisations sur PostgreSQL : inscription, connexion, logout, projets, tâches, attributions, invitations expirées/révoquées/utilisées et accès Socket.IO par rôle.
- Vérifier une relance complète des migrations sur une base vide et la conservation des données après redémarrage de l’API.

**Critère de sortie :** tests backend réussis contre PostgreSQL et aucune dépendance à une base `database.sqlite` pour exécuter les parcours.

**État au 17 décembre 2026 :** `cd backend && npm test` passe contre le projet PostgreSQL de test séparé. La suite vérifie la seconde exécution des migrations, les parcours d’autorisation et Socket.IO, ainsi que la persistance d’une session et d’un projet après redémarrage de l’API.

### 6. Préparer le service Render en origine unique

- Faire construire le frontend (`frontend/dist`) et le servir avec Express. La route SPA doit renvoyer `index.html` pour les routes frontend; les routes `/api` et Socket.IO doivent rester traitées par leurs gestionnaires.
- Remplacer les URL codées en dur vers `localhost` par des valeurs d’environnement ou des valeurs relatives à l’origine courante (`/api` pour l’API et l’origine courante pour Socket.IO).
- Vérifier que Node écoute le port fourni par `PORT` sur `0.0.0.0`.
- Configurer `trust proxy` selon la chaîne de proxies Render (un saut dans la configuration actuelle) et vérifier que `req.ip` correspond au visiteur pour le limiteur de connexion. Ne pas activer `trust proxy=true` sans vérifier les en-têtes transmis par le proxy. [Express derrière un proxy](https://expressjs.com/guide/behind-proxies/)
- Vérifier en production `NODE_ENV=production`, `CLIENT_URL=https://<service>.onrender.com` et les cookies sécurisés. Le serveur doit refuser les secrets faibles.

**Critère de sortie :** une build locale de production sert le frontend, l’API et Socket.IO sur la même origine HTTPS sans URL locale dans les requêtes.

**État au 17 décembre 2026 :** le frontend utilise `/api` et l’origine courante pour Socket.IO; Vite relaie ces deux chemins au backend en développement. Express sert `frontend/dist`, conserve les réponses 404 JSON de l’API, expose `/health`, écoute sur `0.0.0.0:$PORT` et fait confiance à un proxy Render en production. La build locale passe; les tests PostgreSQL vérifient la page React, un asset compilé, le contrôle de santé, les 404 API, Socket.IO et les parcours d’autorisation.

### 7. Configurer les services gratuits

- Relier à Render le dépôt Git et la branche `kanban-collaboratif-v2`.
- Créer un service Web Render gratuit. À partir de la racine du dépôt, les commandes cibles seront à confirmer après les adaptations :

  - Construction : `npm --prefix frontend ci && npm --prefix frontend run build && npm --prefix backend ci`
  - Démarrage : `npm --prefix backend start`

- Créer le projet PostgreSQL Supabase dans une région proche du service Render et appliquer les migrations.
- Configurer dans Render les variables privées `DATABASE_URL`, `JWT_SECRET`, `NODE_ENV=production`, `CLIENT_URL` et les variables de build du frontend nécessaires. Générer un JWT secret aléatoire et distinct du secret local.
- Ne pas ajouter de disque SQLite sur Render gratuit et ne pas utiliser le Postgres gratuit de Render, qui expire après 30 jours. [Limites de Render gratuit](https://render.com/docs/free)

**Critère de sortie :** Render construit et démarre le serveur; les journaux ne contiennent aucun secret; l’API atteint la base Supabase.

### 8. Valider la mise en ligne

Depuis le domaine fourni par Render, vérifier :

- chargement et navigation du frontend;
- inscription, cookie de session, connexion, actualisation de page et déconnexion;
- création d’un projet, tâche, responsable et invitation entre deux comptes;
- synchronisation du tableau par Socket.IO et refus d’un utilisateur non membre;
- persistance des données après redémarrage du service;
- limites de quota, temps de réveil Render et état du projet Supabase;
- absence d’URL `localhost`, de secret ou de JWT dans les ressources et journaux publics.

**Critère de sortie :** les parcours autorisés et les refus d’accès fonctionnent sur le domaine public après un redémarrage.

### 9. Livrer le lien du portfolio

- Noter le domaine public, le dépôt et la branche déployée.
- Préparer un compte de démonstration uniquement si les données sont fictives et séparées de comptes réels; ne jamais réutiliser le mot de passe partagé du seed.
- Expliquer dans le portfolio que la version publique utilise les quotas gratuits et peut se réveiller lentement après une période d’inactivité.
- Prévoir un export PostgreSQL manuel avant toute migration de schéma importante; la sauvegarde automatique n’est pas incluse dans le plan Supabase gratuit.

**Critère final :** le lien est accessible, les données ne reposent pas sur le disque éphémère Render et les limites gratuites sont clairement comprises.

## Décision de départ

Le choix retenu pour la suite est **Render gratuit pour Express, Socket.IO et le frontend servi sous une seule origine; Supabase gratuit pour PostgreSQL**. La mise en œuvre commence par l’adaptation PostgreSQL et ses tests, puis la configuration Render. Aucun service ne doit être créé avant le passage des critères des étapes 1 à 6.
