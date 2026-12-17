# Feuille de route — Kanban collaboratif

Cette feuille de route découpe l’évolution vers une application multi-projets. Chaque étape s’appuie sur la précédente; les règles de sécurité et d’accès sont intégrées dès la conception des API.

## Étape 1 — Stabiliser le périmètre et les règles

Confirmer les décisions produit : rôles, qui peut inviter, durée et usages des liens, droits de modification/suppression des tâches, gestion de suppression/transfert d’un projet. Définir les scénarios d’acceptation principaux et le comportement des anciens comptes et données.

**Résultat :** règles fonctionnelles explicites et architecture approuvée.

## Étape 2 — Refaire le modèle de données

Créer les tables `projects`, `project_members`, `project_invitations`, `invitation_responses` et rattacher `tasks` à `project_id`, `created_by` et `assignee_id`. Ajouter contraintes, index, clés étrangères et migration de développement qui repart d’une base neuve. Mettre à jour `seed.js` avec plusieurs comptes, projets, membres, invitations et tâches cohérents.

**Résultat :** une base neuve représente plusieurs projets isolés.

## Étape 3 — Construire les projets et l’accueil

Créer l’API de création et de liste des projets. Le serveur fixe le propriétaire à l’utilisateur authentifié. Créer la page **Mes projets**, les cartes de projet et la fenêtre de création. Ajouter la navigation vers `/projects/:projectId`.

**Résultat :** l’utilisateur crée des projets et ne voit que ceux auxquels il a accès.

## Étape 4 — Porter le tableau Kanban dans un projet

Déplacer les opérations de tâches sous les routes de projet. Toutes les lectures et écritures vérifient l’adhésion active. Adapter les cartes et le formulaire pour afficher le créateur et permettre une attribution à un membre, ou laisser la tâche libre pour qu’un membre la prenne.

**Résultat :** le tableau et ses tâches sont propres à un projet.

## Étape 5 — Ajouter les invitations par lien

Générer des jetons robustes, stocker leur empreinte (hachage), gérer expiration/révocation et valider les limites d’utilisation. Créer la page d’ouverture du lien, puis les actions d’acceptation/refus. Une adhésion n’est créée qu’après acceptation.

**Résultat :** un collaborateur rejoint un projet avec un consentement explicite.

## Étape 6 — Ajouter les notifications

Ajouter l’icône cloche à la barre supérieure fixe, compteur d’invitations en attente et panneau/liste indiquant l’invitant et le projet, avec **Accepter** et **Refuser**. Actualiser la liste après réponse.

**Résultat :** les invitations reçues sont visibles et traitables depuis l’application.

## Étape 7 — Sécuriser la synchronisation temps réel

Authentifier Socket.IO avec le JWT, contrôler l’appartenance avant l’entrée dans un salon `project:<id>`, diffuser les changements seulement aux membres du projet et retirer l’accès quand un membre est révoqué. Ne pas se fier à un identifiant de projet envoyé par un client sans vérifier ses droits.

**Résultat :** les utilisateurs ne reçoivent que les événements des projets auxquels ils participent.

## Étape 8 — Finaliser l’expérience et les cas limites

Ajouter la gestion des membres, attribution et prise d’une tâche, états vides et erreurs, invitations expirées/révoquées, doublons d’adhésion, retrait d’un membre, suppression/transfert d’un projet. Vérifier les parcours avec plusieurs comptes et fenêtres.

**Résultat :** parcours complet utilisable et règles cohérentes dans l’interface et le serveur.

## Étape 9 — Documentation et livraison

Mettre à jour README (installation, schéma, invitations, comptes seed, variables), retirer les instructions obsolètes sur le tableau global, vérifier le build et parcourir les scénarios de bout en bout. Décrire la remise à zéro de la base locale et les limites de la version.

**Résultat :** projet documenté et prêt à être présenté ou déployé.

## Critères de fin

- Un utilisateur peut créer un compte et un projet; il devient propriétaire sans choisir manuellement son identifiant.
- Un projet accessible apparaît dans **Mes projets**; un projet privé est inaccessible aux non-membres.
- Un lien d’invitation mène à une décision explicite; avant acceptation, aucun accès n’est accordé.
- Les invitations en attente apparaissent dans la cloche et peuvent être acceptées/refusées.
- Membres peuvent créer des tâches; propriétaire peut attribuer; une tâche libre peut être prise.
- Les modifications se synchronisent en temps réel uniquement dans le projet correspondant.
- Les anciennes tâches globales de démonstration sont absentes de la nouvelle base, conformément à la décision de repartir de zéro.
