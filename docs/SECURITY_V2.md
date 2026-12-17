# Plan de sécurisation — KanbanSync V2

## Objet et état

Ce document décrit les mesures de sécurité et leur état avant toute mise en service de KanbanSync V2. **Il s’agit d’une revue du dépôt, pas d’une certification ni d’un audit d’intrusion.** Les états ci-dessous reflètent la revue du 17 décembre 2026.

Le périmètre de cette étape est la sécurisation de l’application. Le choix et la configuration de l’hébergement seront traités ensuite.

## État observé dans le dépôt

### Protections déjà présentes

- Les mots de passe sont hachés avec `bcryptjs`; les nouvelles inscriptions appliquent une politique de longueur et de vérification des valeurs courantes.
- Les sessions JWT sont envoyées dans un cookie `HttpOnly`; les requêtes mutatives exigent une protection CSRF.
- Les routes projets, tâches et invitations vérifient l’authentification, l’adhésion et les rôles applicables; Socket.IO vérifie la session et l’adhésion avant les opérations de salon.
- Les tests d’intégration API et Socket.IO passent avec `cd backend && npm test` sur une base temporaire.
- `.env` est ignoré par Git. Une recherche dans les fichiers suivis et sources du dépôt n’a relevé aucun secret exploitable; les identifiants repérés sont des fixtures de test. Le contenu de `.env` n’est pas inclus dans cette recherche.

Ces résultats décrivent le code inspecté et ne remplacent pas une revue d’intrusion indépendante.

### Risques résiduels et conditions avant mise en service

- `backend/seed.js` conserve le mot de passe commun `123456` pour la base de développement. La protection de `db:seed`/`db:reset` est un garde-fou, pas un mécanisme d’isolation de données : ces scripts ne doivent jamais être utilisés sur une base réelle.
- Le limiteur de connexion utilise la mémoire du processus et peut être contourné par redémarrage ou réparti sur plusieurs instances; le stockage partagé reste à configurer avant une architecture multi-instance.
- Aucun parcours de changement/réinitialisation de mot de passe n’existe. La révocation de sessions à cet événement doit être raccordée avant de l’ajouter.
- Helmet/CSP est configuré sur les réponses backend. Le frontend est servi séparément; son hébergeur devra émettre une CSP pour protéger le document HTML.
- L’audit npm du frontend est à zéro vulnérabilité après mise à jour. L’audit backend conserve **1 vulnérabilité élevée** : `tar` 7.5.24, transitif d’installation via `sqlite3`/`node-gyp`. La chaîne `sqlite3` demande actuellement `tar` 7.x; la version corrigée annoncée est `tar` 8.0.2+, une mise à jour majeure dont la compatibilité avec cette chaîne n’a pas été établie. Ne pas publier avant de mettre à jour/remplacer cette chaîne et de refaire les tests.
- Le `JWT_SECRET` du fichier local `backend/.env` est encore un placeholder faible; le serveur le refuse au démarrage. Il faut le remplacer localement par une valeur aléatoire privée avant de relancer le backend. Le fichier n’a pas été modifié pendant cette revue.
- La CSP effective du frontend, HTTPS public, la configuration des secrets de production et le comportement avec le proxy réel seront à vérifier lors de la préparation du déploiement.

## Mesures retenues

### 1. Séparer les données de démonstration et les comptes réels

**État : garde-fou ajouté et testé; le reset est refusé hors du mode développement explicitement activé.** La première mise en service n’utilisera pas de compte partagé de démonstration. Si une démo publique est ajoutée plus tard, elle devra être séparée des comptes et données réels.

- Ne jamais lancer `npm run db:seed` sur une base destinée à de vrais utilisateurs. Ce script réinitialise la base et crée les comptes de démonstration.
- `db:seed` et `db:reset` passent par `resetDB()`, qui exige maintenant `NODE_ENV=development` et `ALLOW_DEMO_DB_RESET=true` avant d’ouvrir ou de supprimer la base. Les opérations sont donc également refusées si `NODE_ENV` est absent ou différent de `development`.
- La base réelle commence sans comptes ni projets de démonstration. L’inscription crée ensuite les comptes individuels.
- Le démarrage normal de l’application initialise le schéma, mais n’exécute pas le seed.
- Si une démo publique est souhaitée, utiliser un jeu de données fictif isolé. Les comptes de démonstration ne doivent donner accès à aucune donnée réelle ni à des fonctions d’administration.
- Si des personnes ont déjà utilisé les identifiants partagés, leur demander de choisir un nouveau mot de passe avant de leur donner accès à des données réelles.

### 2. Renforcer les mots de passe et ralentir les essais

**État : politique d’inscription et limitation de connexion implémentées et couvertes par les tests d’intégration.** Les nouveaux comptes doivent avoir une phrase de passe d’au moins 15 caractères. Les comptes déjà présents dans une base locale gardent leur mot de passe actuel; ils ne doivent pas être transférés vers la base réelle sans renouvellement des mots de passe faibles.

- Conserver `bcryptjs`, déjà installé, pour cette version; le code applique actuellement un coût de 10, qui correspond au minimum recommandé par OWASP pour bcrypt. Le coût doit être mesuré sur le serveur cible et augmenté si les performances le permettent.
- Imposer côté serveur une longueur minimale de 15 caractères, permettre les phrases de passe et ne pas imposer de règles artificielles de mélange majuscule/chiffre/symbole. NIST recommande la longueur et le rejet des mots de passe connus plutôt que ces règles de composition. [NIST SP 800-63B](https://pages.nist.gov/800-63-4/sp800-63b.html)
- La validation actuelle rejette les répétitions simples, les informations de compte et une petite liste locale de mots de passe courants. Cette liste est une première protection; elle ne représente pas une vérification complète de toutes les fuites de mots de passe connues.
- La limite d’entrée de bcrypt est de 72 octets. Tant que bcrypt est utilisé, limiter explicitement les entrées selon leur longueur encodée afin qu’aucun suffixe de mot de passe ne soit ignoré. Cette limite et son comportement doivent être indiqués à l’utilisateur; ne jamais tronquer silencieusement.
- La connexion utilise `express-rate-limit` : maximum de 20 échecs par adresse IP et de 10 échecs par couple adresse IP/identifiant de compte sur 15 minutes. Les réussites ne sont pas comptabilisées; les limites temporaires ne bloquent pas définitivement un compte.
- Les compteurs utilisent actuellement la mémoire du processus; ils sont réinitialisés au redémarrage et ne sont pas partagés entre plusieurs instances. Avant une architecture multi-instance, il faudra un stockage partagé. Derrière un proxy, l’adresse IP ne doit être considérée fiable qu’après une configuration précise de `trust proxy`.
- Garder une réponse de connexion identique lorsque l’adresse e-mail ou le mot de passe est incorrect afin de ne pas révéler l’existence d’un compte.

### 3. Protéger le jeton de session

**État : sessions par cookie HttpOnly, CSRF et révocation à la déconnexion implémentés et testés.** Le jeton n’est plus renvoyé au frontend ni conservé dans `sessionStorage`. Les anciennes clés `user` et `token` sont supprimées au démarrage du frontend.

- Le JWT est placé dans un cookie `HttpOnly`, `Secure` en production et `SameSite=Lax`. Le frontend restaure l’utilisateur depuis `/api/auth/me` et ne reçoit pas le JWT.
- Une protection CSRF vérifie le jeton double cookie/en-tête et l’origine sur les requêtes qui modifient des données. L’API et Socket.IO acceptent les cookies uniquement depuis l’origine configurée dans `CLIENT_URL`.
- Les sessions actives sont stockées dans `auth_sessions`, expirent après 24 heures et sont supprimées lors de la déconnexion. Le serveur ferme également les sockets associés à la session déconnectée.
- `revokeUserSessionsAndSockets(io, userId)` permet d’invalider les sessions et sockets d’un compte, par exemple après un changement de mot de passe. Aucun parcours de changement de mot de passe n’existe encore; toute future route devra appeler cette fonction.
- Le retrait d’un membre conserve son compte/session, mais les contrôles d’adhésion HTTP et temps réel lui retirent l’accès au projet.
- La validation de CSRF exige un cookie non-HttpOnly, le même jeton dans `X-CSRF-Token` et l’origine configurée dans `CLIENT_URL`. CORS est désormais limité à cette origine et autorise les cookies nécessaires à cette étape.
- Un cookie `HttpOnly` réduit la possibilité de lire le jeton depuis JavaScript; il ne corrige pas une faille XSS. Valider les sorties et configurer une CSP restent nécessaires. [OWASP — gestion des sessions](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html)

### 4. Réduire l’exposition du serveur

- **État : protections serveur ajoutées; erreurs génériques, validations de routes et accès CORS/Socket.IO couverts par les vérifications d’intégration.** CORS REST et Socket.IO sont limités à l’origine configurée dans `CLIENT_URL`; le client prend ses URL API et Socket.IO depuis `VITE_API_URL` et `VITE_SOCKET_URL`.
- Helmet définit des en-têtes de sécurité et une CSP restrictive sur les réponses backend. Le serveur refuse un `JWT_SECRET` absent, trop court ou correspondant aux valeurs d’exemple. Génération locale : `openssl rand -base64 48`.
- Le parseur JSON limite les requêtes à 32 Ko; les identifiants de route, jetons d’invitation, objets JSON, types et longueurs métier sont validés côté backend.
- Les erreurs internes sont journalisées côté serveur et les réponses HTTP renvoient des messages génériques sans détails techniques.
- En production, `CLIENT_URL` doit être HTTPS et `JWT_SECRET` doit être fourni comme secret d’environnement. La CSP de l’application frontend devra aussi être configurée sur l’hôte frontend lors du déploiement.
- Utiliser HTTPS pour tous les échanges contenant des identifiants ou des données de projet. [Express — bonnes pratiques de sécurité](https://expressjs.com/en/advanced/best-practice-security/)

### 5. Vérifier les autorisations et les parcours critiques

**État : scénarios d’intégration API et Socket.IO ajoutés et passés avec `cd backend && npm test`.** Chaque exécution démarre le serveur sur un port local et utilise une base SQLite temporaire supprimée en fin de test; la base locale du projet n’est pas modifiée. Le test couvre l’absence/session invalide, les accès croisés entre projets, les rôles de propriétaire/membre, les tâches et responsables hors projet, les invitations acceptées/révoquées/expirées, le retrait d’un membre et ses sockets, la protection CSRF/CORS ainsi que la limite de connexion.

Cette suite couvre les scénarios critiques recensés ci-dessous. Les nouveaux cas de sécurité et les corrections d’autorisation devront être ajoutés à ce test pour pouvoir les rejouer après modification.

Les scénarios à vérifier incluent :

- un utilisateur non membre ne peut ni lire ni modifier un projet, ses tâches ou ses membres;
- un membre retiré ne peut plus agir via HTTP ou recevoir des événements temps réel;
- seul le propriétaire peut attribuer une tâche, gérer les membres, générer/révoquer une invitation ou transférer la propriété;
- les tâches et responsables fournis dans une requête appartiennent au projet concerné;
- les invitations expirées, révoquées ou déjà utilisées ne donnent aucun accès;
- les réponses d’erreur n’exposent ni hachage, ni JWT, ni détails de base de données.

## Critères de validation sécurité

- Aucun compte de démonstration ni mot de passe partagé n’existe dans la base destinée aux vrais utilisateurs.
- L’inscription rejette les mots de passe trop courts et les mots de passe interdits; la connexion limite les essais répétés sans révéler si un compte existe.
- Le hachage bcrypt est vérifié et aucun mot de passe en clair n’est renvoyé ou journalisé.
- Le jeton n’est plus lisible depuis `sessionStorage`; les attributs du cookie et la protection CSRF sont vérifiés.
- Les origines REST et Socket.IO non autorisées sont refusées; les connexions Socket.IO sans JWT valide ou sans adhésion sont refusées.
- Les scénarios d’accès par rôle ci-dessus passent des tests API et temps réel exécutables avec `cd backend && npm test`.
- Les réponses publiques ne contiennent pas de traces ou messages d’erreur internes.
- Les dépendances sont examinées pour les vulnérabilités connues avant la livraison de la version durcie.

## Étapes de réalisation

Les étapes se réalisent dans l’ordre indiqué. Les critères de sortie servent à confirmer chaque résultat; les scénarios de vérification de sécurité sont regroupés à l’étape 5. Ce plan ne comprend pas le déploiement.

### Étape 1 — Fermer le risque des comptes de démonstration

**Travail :** décider si une démo publique est nécessaire; empêcher l’exécution de `db:seed` en production; définir que la base des vrais utilisateurs est créée vide; séparer les données fictives de toute donnée réelle; préparer une procédure de renouvellement des identifiants partagés déjà utilisés.

**Critère de sortie :** aucun compte avec le mot de passe commun de démonstration ne peut accéder à une donnée réelle; le seed ne peut pas effacer ou remplir une base de production.

### Étape 2 — Renforcer les mots de passe et la connexion

**Travail :** conserver bcryptjs comme algorithme déjà installé; appliquer une longueur minimale de 15 caractères, accepter les phrases de passe, refuser les mots de passe connus comme courants/compromis, gérer explicitement la limite de 72 octets de bcrypt; calibrer son coût; limiter les essais de connexion par adresse IP et compte avec temporisation; rendre les réponses d’échec génériques.

**Critère de sortie :** le serveur rejette les mots de passe trop courts ou interdits, ne tronque pas les mots de passe longs et ralentit les essais répétés sans permettre de bloquer durablement le compte d’un tiers.

### Étape 3 — Protéger et maîtriser les sessions

**Travail :** définir le cycle de vie des sessions; remplacer `sessionStorage` par un cookie `HttpOnly`, `Secure` en production et `SameSite`; ajouter une défense CSRF; définir une méthode réelle de révocation au logout, au changement de mot de passe et au retrait d’accès; adapter le transport du jeton Socket.IO.

**Critère de sortie :** le jeton n’est plus lisible depuis JavaScript; les requêtes intersites non autorisées sont rejetées; les cas de logout et révocation invalident effectivement les sessions concernées.

### Étape 4 — Durcir les API et le serveur

**Travail :** restreindre les origines CORS pour HTTP et Socket.IO; gérer les URL par configuration; ajouter Helmet et une CSP adaptée; valider les champs et limites dans toutes les routes; remplacer les erreurs détaillées exposées par des réponses publiques génériques et des journaux internes sans secrets; vérifier la présence d’un secret JWT privé et fort au démarrage.

**Critère de sortie :** seules les origines prévues sont autorisées; les entrées invalides sont refusées côté serveur; les réponses publiques ne révèlent pas les détails internes; aucun secret d’exemple n’est accepté.

### Étape 5 — Vérifier les autorisations et les scénarios d’abus

**Travail :** ajouter des tests API et Socket.IO pour chaque rôle et chaque ressource; tester les projets d’un autre utilisateur, le retrait d’un membre, les tâches et responsables hors projet, les invitations expirées/révoquées/utilisées, les connexions sans jeton, la synchronisation et les limites de connexion.

**Critère de sortie :** les scénarios négatifs sont refusés côté serveur et les parcours autorisés continuent de fonctionner; les tests peuvent être rejoués après une modification.

### Étape 6 — Revue de sécurité avant la suite

**Travail :** relire les changements, analyser les dépendances et le dépôt à la recherche de secrets, reprendre tous les critères de validation de ce document et consigner les risques résiduels.

**Revue du 17 décembre 2026 :** recherche de secrets effectuée dans les fichiers source suivis et non ignorés; aucun secret exploitable détecté. Les valeurs d’authentification présentes dans `backend/tests/security.integration.test.js` sont des fixtures. Le contenu du `.env` local, volontairement ignoré par Git, a été vérifié sans afficher sa valeur et contient encore un placeholder faible; le backend le refuse au démarrage jusqu’à son remplacement.

`npm audit` relève 0 vulnérabilité frontend après mise à jour et 1 vulnérabilité élevée backend (`tar` 7.5.24, transitive à `sqlite3`/`node-gyp`). La chaîne `sqlite3` demande `tar` 7.x; la version corrigée annoncée est `tar` 8.0.2+, dont la compatibilité avec cette chaîne n’a pas été établie. Nodemon a été retiré et le script de développement utilise `node --watch`, supprimant les 2 vulnérabilités modérées associées à `minimatch`. La mise à jour majeure de `tar` n’a pas été forcée sans compatibilité confirmée.

**Résultat : revue réalisée, mais critères de livraison non tous satisfaits.** Le risque `tar` élevé reste un blocage avant mise en service; il faut remplacer ou mettre à jour la chaîne `sqlite3`/`node-gyp`, relancer `npm audit` et `npm test`, puis consigner le résultat. Il faut aussi remplacer le `JWT_SECRET` local et configurer la CSP du frontend sur l’hôte qui le servira.

**Critère de sortie :** tous les critères obligatoires sont validés ou les risques non résolus sont explicitement acceptés avant toute décision ultérieure. À la date de cette revue, le critère de sécurité des dépendances reste bloqué par la vulnérabilité élevée `tar`.

La sécurisation sera considérée comme terminée seulement après réalisation des étapes et validation de leurs critères de sortie. Le déploiement sera planifié séparément après cette validation.

## Références

- [NIST SP 800-63B — Authentification et gestion du cycle de vie](https://pages.nist.gov/800-63-4/sp800-63b.html)
- [OWASP — Password Storage Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html)
- [OWASP — Authentication Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html)
- [OWASP — Session Management Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html)
- [Express — Production Best Practices: Security](https://expressjs.com/en/advanced/best-practice-security/)
