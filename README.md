# Kanban Collaboratif Temps Réel

Application web de gestion de tâches **Kanban collaborative** permettant à plusieurs utilisateurs de créer, organiser et suivre l'avancement de leurs tâches en équipe (*À faire*, *En cours*, *Terminé*).

Grâce à une interface interactive par **glisser-déposer (Drag & Drop)** couplée à une communication bidirectionnelle en temps réel (**Socket.io**) et une base de données **SQLite**, chaque déplacement ou modification d'une carte est immédiatement sauvegardé et synchronisé sur l'écran de tous les collaborateurs connectés.

---

## 1. Objectifs pédagogiques & Fonctionnalités

* **Authentification multi-utilisateurs :** Inscription, connexion sécurisée (JWT + bcrypt) et isolation des sessions par onglet (`sessionStorage`) permettant à plusieurs comptes de collaborer simultanément.
* **Glisser-déposer (Drag & Drop) :** Déplacement fluide des cartes entre les colonnes *À faire*, *En cours* et *Terminé* avec mise à jour automatique du statut et de la position.
* **Synchronisation temps réel :** Propagation instantanée des événements (création, déplacement, suppression de tâches) entre toutes les vues connectées sans rafraîchissement de page.
* **Persistance des données :** Sauvegarde relationnelle dans une base locale SQLite.

---

## 2. Stack Technique

### 2.1 Frontend
* **React (Vite)** : Construction de l'interface utilisateur réactive.
* **React Router v7 (`react-router`)** : Gestion de la navigation (`/` Accueil, `/login` Connexion/Inscription, `/board` Tableau Kanban protégé).
* **`@hello-pangea/dnd`** : Gestion des événements de glisser-déposer (Drag & Drop).
* **`socket.io-client`** : Écoute et émission des événements de synchronisation temps réel.
* **Axios** : Appels HTTP vers l'API REST avec intercepteur d'authentification.

### 2.2 Backend
* **Node.js & Express** : Serveur web et API REST.
* **SQLite (`sqlite` & `sqlite3`)** : Base de données relationnelle légère stockée localement (`database.sqlite`).
* **Socket.io** : Serveur WebSocket assurant la diffusion des mises à jour (`sync_board` / `board_updated`).
* **JWT (`jsonwebtoken`) & `bcryptjs`** : Hachage des mots de passe et sécurisation des routes.

---

## 3. Architecture du Projet

```text
kanban-collaboratif/
├── backend/                  # Serveur Node.js + Express + Socket.io
│   ├── config/
│   │   └── db.js             # Connexion SQLite et création des tables
│   ├── controllers/
│   │   ├── authController.js # Logique d'inscription et de connexion
│   │   └── taskController.js # CRUD des tâches et mise à jour des statuts
│   ├── middlewares/
│   │   └── authMiddleware.js # Vérification du token JWT
│   ├── routes/
│   │   ├── authRoutes.js     # Routes /api/auth
│   │   └── taskRoutes.js     # Routes /api/tasks
│   ├── .env                  # Variables d'environnement (PORT, JWT_SECRET)
│   └── server.js             # Point d'entrée Express + Socket.io
│
├── frontend/                 # Application React (Vite)
│   └── src/
│       ├── components/
│       │   └── ProtectedRoute.jsx # Protection de l'accès au tableau
│       ├── context/
│       │   └── AuthContext.jsx    # Gestion de l'état utilisateur par onglet
│       ├── pages/
│       │   ├── HomePage.jsx       # Page d'accueil principale
│       │   ├── LoginPage.jsx      # Formulaire de connexion / inscription
│       │   └── BoardPage.jsx      # Tableau Kanban (Drag & Drop + Socket.io)
│       ├── services/
│       │   └── api.js             # Configuration Axios + Token
│       └── App.jsx                # Routage principal (React Router v7)
│
├── .gitignore                # Fichiers ignorés par Git (node_modules, .env, *.sqlite)
└── README.md                 # Documentation du projet
```

---

## 4. Modèle de Base de Données (SQLite)

Les tables sont générées automatiquement au démarrage du serveur :

* **Table `users` :** `id`, `username`, `email`, `password` (chiffré), `created_at`
* **Table `tasks` :** `id`, `title`, `description`, `status` (`TODO`, `IN_PROGRESS`, `DONE`), `position`, `user_id` (clé étrangère vers `users`), `updated_at`

---

## 5. Installation et Lancement en Local

### Prérequis
* **Node.js** (version 18 ou supérieure)
* **Git**

### 5.1. Cloner le dépôt
```bash
git clone https://github.com
cd kanban-collaboratif
```

### 5.2. Configurer et lancer le Backend
```bash
cd backend
npm install
```
Créez un fichier `.env` dans le dossier `backend/` avec le contenu suivant :
```env
PORT=5000
JWT_SECRET=votre_cle_secrete_jwt
```
Démarrez le serveur backend :
```bash
npm run dev
```
*Le serveur démarre sur `http://localhost:5000` et crée automatiquement le fichier `database.sqlite`.*

### 5.3. Configurer et lancer le Frontend
Ouvrez un **second terminal** à la racine du projet :
```bash
cd frontend
npm install
npm run dev
```
*L'application React est accessible sur `http://localhost:5173`.*

---

## 6. Scénario de Démonstration (Test Collaboratif)

1. Ouvrez `http://localhost:5173` dans un **premier onglet**, créez un compte (*Utilisateur 1*) et connectez-vous.
2. Ouvrez `http://localhost:5173` dans un **second onglet**, créez un autre compte (*Utilisateur 2*) et connectez-vous.
3. Placez les deux onglets côte à côte :
   * Ajoutez une tâche depuis l'onglet 1 : elle apparaît immédiatement sur l'onglet 2 avec le nom de l'auteur.
   * Déplacez une carte d'une colonne à l'autre par glisser-déposer : l'état se synchronise en direct sur l'autre écran et persiste dans SQLite même après rechargement.
