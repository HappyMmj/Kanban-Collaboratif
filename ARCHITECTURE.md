# Architecture cible — Kanban collaboratif

## 1. Objectif

Faire évoluer l’application d’un tableau global partagé vers une application organisée autour de projets. Chaque projet possède ses membres, ses invitations, ses tâches et son espace de synchronisation temps réel.

## 2. Parcours utilisateur

1. L’utilisateur crée un compte avec un nom d’utilisateur unique, un mot de passe et une adresse e-mail utilisée comme identifiant de compte. Aucune vérification d’adresse n’est requise pour cette version.
2. Après connexion, il arrive sur **Mes projets** et voit les projets qu’il a créés et ceux qu’il a rejoints après acceptation d’une invitation.
3. **Créer un projet** ouvre une fenêtre cohérente avec la fenêtre de création de tâche. Elle demande le nom et la description. Le serveur enregistre l’utilisateur connecté comme propriétaire; ce champ n’est pas fourni par le navigateur.
4. Le propriétaire ouvre le projet, invite des collaborateurs et consulte le tableau Kanban.
5. Les invitations reçues apparaissent dans les notifications de la barre supérieure fixe. La notification indique l’invitant et le projet, et propose **Accepter** ou **Refuser**. Le projet n’est accessible qu’après acceptation.
6. Dans un projet, l’action principale devient **Nouvelle tâche**.

## 3. Invitations par lien

Le propriétaire génère un lien d’invitation depuis le projet et le partage par le canal de son choix. Le lien contient un jeton aléatoire, difficile à deviner, stocké sous forme hachée en base. Il est associé au projet, à son créateur, à une date d’expiration et éventuellement à une limite d’utilisations.

À l’ouverture du lien, l’utilisateur se connecte ou crée un compte, puis voit les détails de l’invitation et accepte ou refuse. L’acceptation crée l’adhésion au projet; l’ouverture du lien seule ne donne aucun accès. Un jeton expiré, révoqué ou déjà consommé selon sa limite est refusé. La notification en application conserve l’invitant et le projet.

## 4. Règles de tâches

- Tout membre accepté peut créer une tâche, pour ne pas bloquer l’ajout d’un travail nécessaire.
- Le propriétaire peut attribuer une tâche à n’importe quel membre accepté.
- Une tâche peut rester sans responsable; un membre peut alors la prendre.
- Tout membre peut consulter et faire progresser les tâches du projet, sous réserve des règles d’autorisation définies ci-dessous.
- Toute tâche appartient obligatoirement à un projet. Le créateur et le responsable sont des relations distinctes.

## 5. Modèle de données SQLite cible

- `users`: `id`, `username` (unique), `email` (unique), `password_hash`, `created_at`.
- `projects`: `id`, `name`, `description`, `owner_id` (FK vers `users`), `created_at`, `updated_at`.
- `project_members`: `project_id`, `user_id`, `role`, `joined_at`; clé unique `(project_id, user_id)`. Le propriétaire est également membre, avec le rôle `OWNER`.
- `project_invitations`: `id`, `project_id`, `invited_by`, `token_hash`, `status`, `expires_at`, `max_uses`, `use_count`, `created_at`. Les réponses d’invitation peuvent être conservées dans une table séparée `invitation_responses` pour garder une notification personnelle par utilisateur (`invitation_id`, `user_id`, `status`, `responded_at`).
- `tasks`: `id`, `project_id`, `title`, `description`, `status`, `position`, `created_by`, `assignee_id` nullable, `created_at`, `updated_at`.

Ajouter des index sur les colonnes de clés étrangères et les recherches fréquentes. Activer les clés étrangères SQLite. Vérifier côté serveur que `assignee_id`, lorsqu’il existe, correspond à un membre accepté du même projet.

## 6. API cible

- `POST /api/projects`, `GET /api/projects`, `GET /api/projects/:projectId`
- `POST /api/projects/:projectId/invitations` pour créer un lien; `DELETE /api/projects/:projectId/invitations/:id` pour le révoquer
- `GET /api/invitations/pending` pour les invitations accessibles au compte; `POST /api/invitations/:id/accept` et `/decline`
- `GET /api/projects/:projectId/members` et routes de gestion des membres réservées au propriétaire
- `GET /api/projects/:projectId/tasks`, `POST /api/projects/:projectId/tasks`, `PUT /api/projects/:projectId/tasks/:taskId`, `DELETE /api/projects/:projectId/tasks/:taskId`

Chaque route de projet vérifie l’identité authentifiée et l’adhésion acceptée. Le serveur déduit le propriétaire et le créateur depuis le jeton d’authentification; il ne fait pas confiance aux identifiants de propriétaire envoyés par le client.

## 7. Synchronisation temps réel

Authentifier Socket.IO avec le JWT. Après connexion, le serveur autorise l’utilisateur à rejoindre uniquement les salons (`project:<id>`) des projets dont il est membre accepté. Diffuser les événements de tâches dans le salon concerné; ne plus diffuser les mises à jour à tous les sockets. Lorsqu’un membre est retiré, ses accès HTTP et ses futures adhésions Socket.IO doivent être révoqués.

## 8. Interface

- **Mes projets** : cartes/liste des projets accessibles, propriétaire et aperçu utile; bouton **Créer un projet**.
- **Barre supérieure fixe** : utilisateur connecté et cloche de notifications avec compteur d’invitations en attente.
- **Projet** : tableau Kanban, membres, gestion des invitations pour le propriétaire et bouton **Nouvelle tâche**.
- **Tâche** : afficher le créateur et le responsable; proposer « Prendre cette tâche » si elle est libre.

## 9. Remise à zéro de l’ancien modèle

La structure actuelle ne contient ni projets ni membres et ses tâches sont globales. Pour la nouvelle architecture, repartir d’un schéma neuf et ne pas migrer les anciennes tâches est acceptable selon la décision prise. En développement, supprimer/régénérer le fichier SQLite est simple; en production, toute suppression de base doit être une opération explicite avec sauvegarde. Adapter également `seed.js` pour générer des utilisateurs, projets, membres et tâches liés à des projets.

## 10. Ordre d’implémentation

1. Créer le schéma SQLite neuf et les données de démonstration par projet.
2. Ajouter les projets et la page **Mes projets**; associer toutes les tâches à un projet.
3. Ajouter les invitations par lien, leur acceptation/refus et les notifications.
4. Restreindre les routes et les salons Socket.IO aux membres acceptés.
5. Ajouter l’attribution, la prise de tâche libre et l’affichage des membres.
6. Mettre à jour la documentation et vérifier le parcours multi-comptes.

## 11. Décisions retenues et points à confirmer

**Retenu :** projets comme espace de travail; propriétaire fixé depuis le compte connecté; invitations partageables par lien avec acceptation explicite; notifications dans l’application; tâches attribuées par le propriétaire ou laissées libres; tout membre peut créer une tâche; ancienne base de démonstration remplacée.

**À préciser avant l’implémentation :** durée de validité et nombre d’utilisations d’un lien; possibilité pour les membres d’inviter à leur tour; qui peut modifier/supprimer une tâche; comportement d’un propriétaire qui quitte ou supprime un projet. Proposition initiale : liens valides 7 jours et utilisables une fois, seul le propriétaire peut inviter, les membres peuvent modifier les tâches du projet mais seul le propriétaire peut supprimer le projet.
