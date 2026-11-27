
1. Technologies utilisées

• Node.js & Express : Serveur web et API REST gérant les requêtes HTTP.
• SQLite (sqlite & sqlite3) : Base de données relationnelle légère stockée dans un fichier local (database.sqlite).
• Socket.io : Communication bidirectionnelle en temps réel (WebSockets) permettant de synchroniser le tableau Kanban entre tous les utilisateurs connectés sans rafraîchissement.
• JWT (jsonwebtoken) & bcryptjs : Chiffrement des mots de passe et sécurisation des routes via jetons d'authentification.

2. Structure des dossiers

• config/db.js : Initialise la connexion à SQLite et crée automatiquement les tables users et tasks au démarrage.
• middlewares/authMiddleware.js : Vérifie la validité du token JWT avant d'autoriser l'accès aux tâches.
• controllers/ : Contient la logique métier (authController.js pour l'inscription/connexion et taskController.js pour la gestion des cartes Kanban).
• routes/ : Définit les points d'entrée de l'API (/api/auth et /api/tasks).
• server.js : Point d'entrée principal qui couple le serveur Express et le serveur WebSocket Socket.io.

3. Modèle de la base de données (SQLite)

• Table users : id, username, email, password (haché), created_at.
• Table tasks : id, title, description, status (TODO, IN_PROGRESS, DONE), position (ordre dans la colonne), user_id (clé étrangère), updated_at.

4. Points d'entrée de l'API REST

• POST /api/auth/register : Inscription d'un nouvel utilisateur.
• POST /api/auth/login : Connexion et génération d'un token JWT.
• GET /api/tasks (protégé) : Récupération de toutes les tâches triées par position.
• POST /api/tasks (protégé) : Création d'une nouvelle tâche.
• PUT /api/tasks/:id (protégé) : Mise à jour du statut et de la position après un glisser-déposer.
• DELETE /api/tasks/:id (protégé) : Suppression d'une tâche.

5. Événements Temps Réel (Socket.io)

• Émission (sync_board) : Lorsqu'un utilisateur ajoute, déplace ou supprime une carte, le client envoie un signal au serveur.
• Diffusion (board_updated) : Le serveur retransmet immédiatement l'événement aux autres clients connectés (socket.broadcast.emit) pour déclencher l'actualisation de leur vue.
