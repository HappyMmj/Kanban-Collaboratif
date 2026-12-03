# Kanban Collaboratif Temps Réel (KanbanSync)

Application web de gestion de tâches **Kanban collaborative** permettant à plusieurs utilisateurs de créer, organiser et suivre l'avancement de leurs tâches en équipe (*À faire*, *En cours*, *Terminé*).

Grâce à une interface interactive par **glisser-déposer (Drag & Drop)** couplée à une communication bidirectionnelle en temps réel (**Socket.io**) et une base de données **SQLite**, chaque déplacement ou modification d'une carte est immédiatement sauvegardé et synchronisé sur l'écran de tous les collaborateurs connectés.

---

## 1. Objectifs pédagogiques & Fonctionnalités

* **Authentification multi-utilisateurs :** Inscription (`/register`), connexion sécurisée (`/login` via JWT + bcrypt) et isolation des sessions par onglet (`sessionStorage`) permettant à plusieurs comptes de collaborer simultanément.
* **Interface moderne & responsive :** Barre latérale rétractable (`Sidebar`), filtrage rapide (*Toutes les tâches* / *Mes tâches créées*), compteurs d'avancement en direct et fenêtre modale d'ajout (`AddTaskModal`).
* **Glisser-déposer (Drag & Drop) :** Déplacement fluide des cartes entre les colonnes *À faire*, *En cours* et *Terminé* avec mise à jour automatique du statut et de la position.
* **Synchronisation temps réel :** Propagation instantanée des événements (création, déplacement, suppression de tâches) entre toutes les vues connectées sans rafraîchissement de page.
* **Persistance & Jeu de données :** Sauvegarde relationnelle dans une base locale SQLite pré-remplie avec un jeu de données de démonstration (`seed.js`).

---

## 2. Stack Technique & Fichiers de Configuration

### 2.1 Frontend (`frontend/package.json`)
* **React (Vite)** : Construction de l'interface utilisateur réactive.
* **React Router v8 (`react-router`)** : Gestion de la navigation (`/` Accueil, `/login` Connexion, `/register` Inscription, `/board` Tableau Kanban protégé).
* **Tailwind CSS v4 & daisyUI (thème `light`) + Lucide React** : Stylisation moderne, composants d'interface et icônes.
* **`@hello-pangea/dnd`** : Gestion des événements de glisser-déposer (Drag & Drop).
* **`socket.io-client`** : Écoute et émission des événements de synchronisation temps réel.
* **Axios** : Appels HTTP vers l'API REST avec intercepteur d'authentification.

### 2.2 Backend (`backend/package.json` & `backend/.env.example`)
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
│   ├── database.sqlite       # Créée au démarrage (ignorée par Git) ; données de démo via seed.js
│   ├── seed.js               # Script de génération des données de démonstration
│   ├── .env                  # Variables d'environnement (PORT, JWT_SECRET) – à créer, ignoré par Git
│   ├── .env.example          # Exemple de fichier de configuration
│   ├── package.json          # Fichier de configuration et dépendances backend
│   └── server.js             # Point d'entrée Express + Socket.io
│
├── frontend/                 # Application React (Vite + Tailwind + daisyUI)
│   ├── src/
│   │   ├── components/
│   │   │   ├── AddTaskModal.jsx   # Fenêtre modale d'ajout de tâche
│   │   │   ├── ProtectedRoute.jsx # Protection de l'accès au tableau
│   │   │   ├── Sidebar.jsx        # Barre latérale rétractable et filtres
│   │   │   └── Topbar.jsx         # Barre supérieure et statut utilisateur
│   │   ├── context/
│   │   │   └── AuthContext.jsx    # Gestion de l'état utilisateur par onglet
│   │   ├── pages/
│   │   │   ├── HomePage.jsx       # Page d'accueil principale
│   │   │   ├── LoginPage.jsx      # Formulaire de connexion
│   │   │   ├── RegisterPage.jsx   # Formulaire d'inscription
│   │   │   └── BoardPage.jsx      # Tableau Kanban (Drag & Drop + Socket.io)
│   │   ├── services/
│   │   │   └── api.js             # Configuration Axios + Token
│   │   ├── App.jsx                # Routage principal (React Router v8)
│   │   └── index.css              # Configuration Tailwind CSS & daisyUI
│   └── package.json               # Fichier de configuration et dépendances frontend
│
├── captures/                 # Captures d'écran des principales fonctionnalités
├── .gitignore                # Fichiers ignorés par Git
└── README.md                 # Documentation complète du projet
```

---

## 4. Modèle de Base de Données & Jeu de Données (SQLite)

Les tables sont générées automatiquement au démarrage du serveur :

* **Table `users` :** `id`, `username`, `email`, `password` (hache), `created_at`
* **Table `tasks` :** `id`, `title`, `description`, `status` (`TODO`, `IN_PROGRESS`, `DONE`), `position`, `user_id` (clé étrangère vers `users`), `updated_at`

La base de données `backend/database.sqlite` inclut un **jeu de données de démonstration** (10 utilisateurs et 10 tâches réparties dans les 3 colonnes) généré via `backend/seed.js`.

### Comptes de démonstration disponibles (Mot de passe commun : `123456`)

| Utilisateur | Adresse e-mail | Mot de passe |
| :--- | :--- | :--- |
| Alice Martin | `alice@kanban.com` | `123456` |
| Bob Dupont | `bob@kanban.com` | `123456` |
| Charlie Bernard | `charlie@kanban.com` | `123456` |
| Diana Prince | `diana@kanban.com` | `123456` |

*(6 autres comptes `ethan@kanban.com` à `julia@kanban.com` sont également enregistrés avec le mot de passe `123456`).*

---

## 5. Installation, Compilation et Lancement en Local

### Prérequis
* **Node.js** (version 20.19 ou supérieure)
* **Git**

### 5.1. Cloner le dépôt (ou extraire l'archive)
```bash
git clone https://github.com/HappyMmj/Kanban-Collaboratif
cd kanban-collaboratif
```

### 5.2. Configurer, peupler et lancer le Backend
```bash
cd backend
npm install
```
Créez un fichier `.env` dans le dossier `backend/` (en vous basant sur `.env.example`) :
```env
PORT=5000
JWT_SECRET=votre_cle_secrete_jwt
```
*(Optionnel)* Pour réinitialiser et recharger les **10 utilisateurs et 10 tâches de démonstration** dans SQLite :
```bash
node seed.js
```
Démarrez le serveur backend :
```bash
npm run dev
```
*Le serveur démarre sur `http://localhost:5000`.*

### 5.3. Installer, compiler et lancer le Frontend
Ouvrez un **second terminal** à la racine du projet :
```bash
cd frontend
npm install
npm run dev
```
*L'application React est accessible sur `http://localhost:5173`.*

### 5.4. Compilation pour la production (Build)
Pour générer les fichiers optimisés du frontend dans `frontend/dist/` :
```bash
cd frontend
npm run build
```

---

## 6. Scénario de Démonstration (Test Collaboratif)

1. Ouvrez `http://localhost:5173` dans un **premier onglet** et connectez-vous avec `alice@kanban.com` (mot de passe : `123456`).
2. Ouvrez `http://localhost:5173` dans un **second onglet** et connectez-vous avec `bob@kanban.com` (mot de passe : `123456`).
3. Placez les deux onglets côte à côte :
   * Cliquez sur **`+ Nouvelle tâche`** depuis l'onglet 1 et validez la modale : la tâche apparaît immédiatement sur l'onglet 2 avec le nom de l'auteur.
   * Déplacez une carte d'une colonne à l'autre par glisser-déposer : l'état se synchronise en direct sur l'autre écran et persiste dans SQLite même après rechargement (`F5`).

---

## 7. Captures d'écran (`captures/`)

Le dossier `captures/` contient les illustrations des fonctionnalités clés :
* `01_page_accueil.png` : Page d'accueil et présentation du projet.
* `02_page_connexion.png` : Interface de connexion utilisateur (`/login`).
* `03_page_inscription.png` : Formulaire de création de compte (`/register`).
* `04_tableau_kanban.png` : Tableau Kanban avec les 3 colonnes et la barre latérale.
* `05_ajout_tache.png` : Fenêtre modale de création d'une tâche.
* `06_drag_and_drop.png` : Déplacement d'une carte par glisser-déposer.
* `07_synchronisation_temps_reel.png` : Démonstration multi-onglets synchronisés en direct.

