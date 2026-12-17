# KanbanSync — Kanban collaboratif par projets

KanbanSync est une application web de gestion de tâches en équipe. Les tâches sont organisées dans des projets privés; les changements du tableau sont enregistrés dans SQLite et synchronisés en temps réel avec les membres du projet.

## Fonctionnalités

- Inscription et connexion par compte avec mot de passe haché et JWT.
- Accueil **Mes projets** : création et consultation des projets accessibles à l’utilisateur.
- Tableau Kanban par projet avec glisser-déposer entre **À faire**, **En cours** et **Terminé**.
- Filtres **Mes tâches** (tâches dont l’utilisateur est responsable) et **Créées par moi** (tâches dont il est le créateur).
- Tâches créées et modifiables par les membres; le propriétaire peut attribuer une tâche à un membre. Une tâche sans responsable peut être prise par un membre.
- Invitations par lien à acceptation explicite, expiration après 7 jours, usage unique et révocation par le propriétaire.
- Cloche de notifications pour les invitations en attente.
- Synchronisation Socket.IO authentifiée et isolée par projet.
- Gestion des membres, transfert de propriété et suppression du projet par son propriétaire.

## Technologies

- **Frontend :** React 19, Vite, React Router, Tailwind CSS 4, daisyUI, Lucide, Axios, `@hello-pangea/dnd`, Socket.IO Client.
- **Backend :** Node.js, Express 5, SQLite (`sqlite`/`sqlite3`), Socket.IO, JWT et bcrypt.

## Prérequis

- Node.js 20.19 ou plus récent (ou Node.js 22.12 ou plus récent).
- npm.

## Installation et lancement

Depuis la racine du dépôt, installez les dépendances et configurez le backend :

```bash
cd backend
npm install
cp .env.example .env
```

Dans `backend/.env`, remplacez `JWT_SECRET` par une valeur privée suffisamment longue. `CLIENT_URL` est facultatif en développement local.

En développement local uniquement, vous pouvez charger les données de démonstration :

```bash
NODE_ENV=development ALLOW_DEMO_DB_RESET=true npm run db:seed
```

**Attention :** cette commande supprime et recrée les tables, puis ajoute les données de démonstration. Elle refuse toujours de s’exécuter si `NODE_ENV=production`. Ne définissez jamais `ALLOW_DEMO_DB_RESET=true` sur un serveur ou une base contenant des données à conserver. Le seed affiche également un lien d’invitation aléatoire.

Pour lancer une base locale vide, ne lancez pas le seed : au premier démarrage, le serveur crée uniquement le schéma et la base ne contient aucun compte.

Lancez le backend dans ce terminal :

```bash
npm run dev
```

Le backend écoute sur `http://localhost:5000`.

Dans un second terminal, lancez le frontend :

```bash
cd frontend
npm install
npm run dev
```

Ouvrez `http://localhost:5173`.

Pour recréer une base de développement vide sans données :

```bash
cd backend
NODE_ENV=development ALLOW_DEMO_DB_RESET=true npm run db:reset
```

`db:reset` est également refusé en production et requiert cette confirmation explicite en développement.

La base `backend/database.sqlite` est ignorée par Git. À son premier démarrage, le serveur crée le schéma multi-projets. La migration des réponses d’invitation vers l’état `PENDING` se fait automatiquement en conservant les réponses déjà stockées.

## Données de démonstration

Les comptes ci-dessous et le mot de passe commun `123456` sont réservés à la base de démonstration locale. Ne les utilisez jamais pour un compte réel ou une base contenant des données réelles. Une éventuelle démo publique devra utiliser un jeu de données séparé et fictif.

Les nouveaux comptes doivent utiliser un mot de passe d’au moins 15 caractères. Une phrase de passe est acceptée; la création refuse également une petite liste locale de mots de passe courants, les répétitions simples et les mots de passe identiques au nom ou à l’adresse de compte. Avec bcrypt, l’entrée est limitée à 72 octets.

| Nom | Adresse e-mail |
| --- | --- |
| Alice Martin | `alice@kanban.com` |
| Bob Dupont | `bob@kanban.com` |
| Charlie Bernard | `charlie@kanban.com` |
| Diana Prince | `diana@kanban.com` |
| Ethan Hunt | `ethan@kanban.com` |
| Fiona Gallagher | `fiona@kanban.com` |
| George Lucas | `george@kanban.com` |
| Hannah Abbott | `hannah@kanban.com` |
| Ivan Drago | `ivan@kanban.com` |
| Julia Roberts | `julia@kanban.com` |

Le seed contient 3 projets, leurs membres, des tâches et un lien d’invitation aléatoire pour **KanbanSync**. Le lien est affiché dans le terminal lors de `npm run db:seed`, puisque seul son hash est conservé en base.

## Règles d’accès

- Un projet est visible uniquement à son propriétaire et à ses membres acceptés.
- Le serveur attribue le rôle propriétaire lors de la création; le navigateur ne choisit pas le propriétaire.
- Toute personne ouvrant un lien valide doit se connecter ou créer un compte, puis accepter l’invitation pour rejoindre le projet. L’ouverture du lien ne donne aucun accès au projet.
- Les liens ne sont associés à aucune adresse e-mail. Une notification personnelle apparaît quand un utilisateur connecté ouvre le lien; elle peut ensuite être traitée depuis la cloche.
- Un lien expire après 7 jours et ne peut être utilisé qu’une fois. Le propriétaire peut révoquer les liens encore actifs.
- Les membres peuvent créer, modifier, déplacer et supprimer les tâches. Seul le propriétaire peut attribuer une tâche. Tout membre peut prendre une tâche non attribuée.
- Le propriétaire peut retirer un membre; ses tâches attribuées redeviennent libres. Il peut transférer la propriété à un membre existant ou supprimer le projet.
- Socket.IO vérifie le JWT et l’appartenance au projet avant l’entrée dans `project:<id>`. Les mises à jour ne sont diffusées qu’à ce salon. Un membre retiré est expulsé immédiatement.

## API principale

Toutes les routes ci-dessous, sauf la consultation publique d’un lien d’invitation, demandent `Authorization: Bearer <JWT>`.

| Méthode | Route | Usage |
| --- | --- | --- |
| `POST` | `/api/auth/register` | Créer un compte |
| `POST` | `/api/auth/login` | Ouvrir une session et obtenir un JWT |
| `GET`, `POST` | `/api/projects` | Lister les projets accessibles, créer un projet |
| `GET`, `DELETE` | `/api/projects/:projectId` | Consulter ou supprimer un projet |
| `PUT` | `/api/projects/:projectId/owner` | Transférer la propriété à un membre |
| `GET`, `DELETE` | `/api/projects/:projectId/members`, `/api/projects/:projectId/members/:memberId` | Lister ou retirer un membre |
| `GET`, `POST` | `/api/projects/:projectId/tasks` | Lister ou créer les tâches du projet |
| `PUT`, `DELETE` | `/api/projects/:projectId/tasks/:taskId` | Modifier ou supprimer une tâche |
| `GET`, `POST` | `/api/projects/:projectId/invitations` | Lister ou créer les liens d’invitation (propriétaire) |
| `DELETE` | `/api/projects/:projectId/invitations/:invitationId` | Révoquer un lien (propriétaire) |
| `GET` | `/api/invitations/:token` | Consulter un lien d’invitation |
| `POST` | `/api/invitations/:token/respond` | Répondre depuis la page du lien |
| `GET` | `/api/invitations/pending` | Lister les invitations personnelles en attente |
| `POST` | `/api/invitations/:invitationId/accept` ou `/decline` | Répondre depuis la cloche |

## Scénarios de démonstration

### Projet et accès privé

1. Connectez-vous avec Alice (`alice@kanban.com`, `123456`) et créez un projet de démonstration.
2. Copiez l’URL du projet, puis ouvrez-la dans une fenêtre privée ou un onglet connecté avec Julia (`julia@kanban.com`, `123456`). Julia doit recevoir une réponse d’accès refusé.

### Invitation et notifications

1. Dans le projet d’Alice, choisissez **Inviter**, générez un lien et copiez-le.
2. Ouvrez le lien dans un autre profil de navigateur, connectez-vous comme Julia, puis revenez au lien.
3. Vérifiez le nom du projet et de l’invitant; choisissez **Accepter** ou ouvrez **Mes projets** et répondez depuis la cloche.
4. Après acceptation, le projet doit apparaître dans **Mes projets**. Révoquez un lien inutilisé et vérifiez que sa page indique qu’il n’est plus disponible.

### Tâches et synchronisation

1. Connectez Alice et Bob (membre du projet **KanbanSync**) dans deux profils de navigateur différents.
2. Ouvrez le même projet dans les deux profils. Créez, modifiez, déplacez et supprimez une tâche; la seconde vue doit se mettre à jour sans rechargement.
3. Créez une tâche libre et prenez-la avec Bob. En tant qu’Alice, attribuez une autre tâche à un membre.
4. Dans la gestion des membres, retirez Bob. Son onglet doit quitter le projet et ses tâches assignées doivent redevenir libres.
5. En tant que propriétaire, transférez la propriété à un membre, puis vérifiez les droits mis à jour; essayez ensuite la suppression sur un projet de démonstration.

## Vérification locale

```bash
cd frontend
npm run build
npm run lint
```

Les scénarios précédents nécessitent le backend et le frontend lancés dans deux terminaux et deux profils de navigateur. Il n’existe pas encore de suite automatisée de tests de bout en bout.

## Limites de cette version

- Les invitations sont des liens partageables; l’application n’envoie pas d’e-mail.
- Les notifications en attente commencent lorsque le destinataire connecté ouvre le lien. La cloche actualise sa liste périodiquement.
- La base SQLite locale et l’adaptateur Socket.IO en mémoire visent un lancement de développement sur un seul serveur. Un déploiement multi-instance nécessite une base adaptée et un adaptateur Socket.IO partagé.
- L’URL de l’API et l’origine Socket.IO du frontend sont actuellement configurées pour `localhost:5000`; adaptez-les pour un déploiement.
