# Architecture cible — Kanban collaboratif

## Objectif
Faire évoluer l’application d’un tableau global partagé vers une application organisée autour de projets. Chaque projet possède ses membres, ses invitations, ses tâches et son espace de synchronisation temps réel.

## Parcours utilisateur
1. L’utilisateur crée un compte avec un nom d’utilisateur unique, un mot de passe et une adresse e-mail comme identifiant. Aucune vérification d’adresse n’est requise pour cette version.
2. Après connexion, il arrive sur **Mes projets** et voit les projets qu’il a créés ainsi que ceux qu’il a rejoints après acceptation.
3. **Créer un projet** ouvre une fenêtre cohérente avec celle de création de tâche. Elle demande le nom et la description. Le serveur enregistre l’utilisateur connecté comme propriétaire; le champ propriétaire n’est pas fourni par le navigateur.
4. Le propriétaire ouvre le projet, invite des collaborateurs et consulte le tableau Kanban.
5. Les invitations reçues apparaissent dans les notifications de la barre supérieure fixe. La notification indique l’invitant et le projet, avec **Accepter** ou **Refuser**. Le projet n’est accessible qu’après acceptation.
6. Dans un projet, l’action principale devient **Nouvelle tâche**.

## Invitations par lien
Le propriétaire génère un lien d’invitation depuis le projet et le partage par le canal de son choix. Le lien contient un jeton aléatoire difficile à deviner, stocké sous forme hachée en base. Il est associé au projet, à son créateur et à une date d’expiration, avec une limite d’utilisations configurable.

À l’ouverture du lien, l’utilisateur se connecte ou crée un compte, puis voit les détails de l’invitation et accepte ou refuse. L’acceptation crée l’adhésion; l’ouverture du lien seule ne donne aucun accès. Les liens expirés ou révoqués sont refusés. L’application conserve l’invitant et le projet dans la notification.

Comme les liens ne ciblent pas une adresse ou un compte précis, une notification individuelle en attente est créée quand un utilisateur connecté ouvre le lien. Elle reste traitable depuis la cloche jusqu’à l’acceptation, au refus, à l’expiration ou à la révocation du lien.

## Règles de tâches
- Tout membre accepté peut créer une tâche.
- Le propriétaire peut attribuer une tâche à n’importe quel membre accepté.
- Une tâche peut rester sans responsable; un membre peut alors la prendre.
- Les tâches sont toujours rattachées à un projet. Le créateur et le responsable sont distincts.
- Tout membre peut consulter et faire progresser les tâches, selon les permissions retenues.

## Modèle SQLite cible
- `users`: `id`, `username` unique, `email` unique, `password_hash`, `created_at`.
- `projects`: `id`, `name`, `description`, `owner_id` (FK users), `created_at`, `updated_at`.
- `project_members`: `project_id`, `user_id`, `role`, `joined_at`; unicité `(project_id, user_id)`. Le propriétaire est aussi membre avec le rôle `OWNER`.
- `project_invitations`: `id`, `project_id`, `invited_by`, `token_hash`, `status`, `expires_at`, `max_uses`, `use_count`, `created_at`.
- `invitation_responses`: `invitation_id`, `user_id`, `status`, `responded_at`, pour conserver les réponses et notifications individuelles.
- `tasks`: `id`, `project_id`, `title`, `description`, `status`, `position`, `created_by`, `assignee_id` nullable, `created_at`, `updated_at`.

Indexer les clés étrangères et recherches fréquentes et activer les clés étrangères SQLite. Le serveur vérifie que le responsable d’une tâche appartient au même projet.

## API cible
- `POST /api/projects`, `GET /api/projects`, `GET /api/projects/:projectId`
- `POST /api/projects/:projectId/invitations` pour générer un lien; `DELETE /api/projects/:projectId/invitations/:id` pour le révoquer
- `GET /api/invitations/pending`; `POST /api/invitations/:id/accept` et `/decline`
- `GET /api/projects/:projectId/members` et gestion des membres réservée au propriétaire
- `GET /api/projects/:projectId/tasks`, `POST /api/projects/:projectId/tasks`, `PUT /api/projects/:projectId/tasks/:taskId`, `DELETE /api/projects/:projectId/tasks/:taskId`

Chaque route vérifie l’identité et l’adhésion acceptée. Le serveur déduit propriétaire et créateur depuis l’authentification et ne fait pas confiance aux identifiants fournis par le navigateur.

## Synchronisation temps réel
Authentifier Socket.IO avec le JWT. Le serveur autorise l’utilisateur à rejoindre uniquement `project:<id>` pour les projets où il est membre accepté. Diffuser les événements dans le salon du projet concerné, jamais à tous les sockets. Révoquer l’accès HTTP et temps réel quand un membre est retiré.

## Interface
- **Mes projets** : projets accessibles et bouton **Créer un projet**.
- **Barre supérieure fixe** : utilisateur connecté et cloche avec compteur d’invitations en attente.
- **Projet** : tableau Kanban, membres, gestion des invitations et bouton **Nouvelle tâche**.
- **Tâche** : afficher distinctement le créateur et le responsable; proposer **Prendre cette tâche** si elle est libre. Le filtre **Mes tâches** montre les tâches attribuées à l’utilisateur; **Créées par moi** conserve le filtre sur l’auteur.

## Remplacement de l’ancien modèle
L’actuelle base n’a ni projets ni membres et les tâches sont globales. Repartir d’un schéma neuf sans migrer les anciennes tâches est la décision retenue. En développement, régénérer le fichier SQLite; en production, toute suppression nécessite une sauvegarde et une opération explicite. Adapter `seed.js` pour créer projets, membres et tâches rattachées.

## Ordre d’implémentation
1. Schéma SQLite neuf et données de démonstration par projet.
2. API projets et page **Mes projets**; tâches liées aux projets.
3. Invitations par lien, acceptation/refus et notifications.
4. Autorisations API et salons Socket.IO limités aux membres.
5. Attribution, prise de tâche libre et affichage des membres.
6. Documentation et vérification du parcours multi-comptes.

## Décisions retenues et points à préciser
**Retenu :** projets comme espace de travail; propriétaire issu du compte connecté; invitations par lien avec acceptation explicite; notifications dans l’application; tâches attribuées par le propriétaire ou laissées libres; tout membre peut créer; ancien jeu de données remplacé.

**Règles appliquées à l’étape 8 :** tout membre peut modifier ou supprimer une tâche; seul le propriétaire attribue une tâche à un membre; le propriétaire peut retirer un membre (ses tâches attribuées redeviennent libres), transférer la propriété à un membre accepté ou supprimer le projet. Le propriétaire ne peut pas se retirer lui-même; il transfère la propriété avant de quitter l’espace.

**À préciser avant implémentation :** durée et limite d’utilisation des liens; droit des membres d’inviter; qui peut modifier/supprimer une tâche; sort d’un projet si le propriétaire le quitte ou le supprime. Proposition : liens valides 7 jours et utilisables une fois; seul le propriétaire invite; membres modifient les tâches; seul le propriétaire supprime le projet.
