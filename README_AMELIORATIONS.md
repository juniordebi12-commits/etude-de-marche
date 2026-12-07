# SanaMetrics — feuille de route pour une V1 opérationnelle

Ce document décrit les améliorations à réaliser pour que SanaMetrics soit fiable, compréhensible et prête à être utilisée par de premiers clients. L'objectif n'est pas d'ajouter toutes les idées possibles : il est d'abord de rendre le parcours principal excellent.

> Parcours prioritaire : créer une enquête → la diffuser → collecter les réponses → analyser les résultats → exporter un rapport.

## Priorités

| Priorité | Objectif | Résultat attendu |
|---|---|---|
| P0 — bloquant | Sécurité, déploiement et fiabilité | L'application peut être mise en ligne sans exposer de données ou tomber sur un cas courant. |
| P1 — essentiel | Exports Excel et PDF professionnels | Un client peut livrer les résultats de son enquête sans retraitement manuel important. |
| P1 — essentiel | Dashboard décisionnel | L'utilisateur comprend immédiatement l'état et les résultats de ses enquêtes. |
| P2 — important | Qualité du produit et collecte terrain | Les utilisateurs peuvent travailler confortablement, même avec une connexion instable. |
| P3 — plus tard | Extensions métier | Paiement réel, IA de production, collaboration avancée et intégrations. |

---

## P0 — rendre l'application prête au lancement

### 1. Sécurité et secrets

- Retirer immédiatement du dépôt les secrets, le fichier `.env`, les bases locales et les fichiers générés.
- Révoquer et renouveler les secrets déjà présents dans l'historique : clé Django, identifiants de base de données, clés API et services externes.
- Créer un `.env.example` sans valeurs sensibles, qui liste toutes les variables nécessaires.
- En production, imposer `DEBUG=False`, une liste précise de `ALLOWED_HOSTS`, des origines CORS précises et HTTPS.
- Activer les cookies sécurisés si l'authentification par session est utilisée, ajouter les en-têtes de sécurité et limiter les tentatives de connexion.
- Vérifier systématiquement qu'un utilisateur ne peut accéder, modifier ou exporter que ses propres enquêtes et réponses.

### 2. Déploiement et exploitation

- Unifier les dépendances Python dans un seul fichier `requirements.txt` maintenu ; conserver le verrouillage des dépendances JavaScript.
- Ajouter un guide de démarrage : installation, variables d'environnement, migrations, création d'un administrateur, build frontend et lancement local.
- Préparer la configuration de production : PostgreSQL, stockage Cloudinary, fichiers statiques, domaine frontend/API et sauvegardes quotidiennes.
- Ajouter une route de santé (`/health/`) qui vérifie l'application et la base de données.
- Mettre en place un suivi d'erreurs (par exemple Sentry), des logs structurés et une alerte lorsque la synchronisation ou l'export échoue.
- Écrire une procédure de restauration de la base de données et la tester.

### 3. Tests de base indispensables

Les fichiers de tests existent mais aucun test automatique n'est encore exécuté. Couvrir au minimum :

- inscription, connexion, renouvellement de jeton et déconnexion ;
- création, modification et suppression d'une enquête ;
- isolation des données entre deux utilisateurs ;
- saisie de chaque type de question ;
- synchronisation mobile sans doublons ;
- calcul des indicateurs, exports PDF/Excel et droits d'export ;
- achats/crédits : une transaction ne doit jamais être créditée deux fois.

Ajouter un contrôle automatique à chaque modification : tests Django, lint et build du frontend.

---

## P1 — meilleur export Excel

L'export actuel est une liste simple de lignes « participant / enquêteur / date / question / réponse ». Il est utile pour l'archivage, mais insuffisant pour analyser rapidement les résultats dans Excel.

### Format recommandé : un classeur à plusieurs feuilles

| Feuille | Contenu | Utilité |
|---|---|---|
| `Synthèse` | titre, période, volume de répondants, taux de complétion, principaux indicateurs et graphiques | Rapport rapide prêt à partager |
| `Réponses brutes` | une ligne par répondant, une colonne par question | Tri, filtre, tableaux croisés dynamiques |
| `Réponses détaillées` | une ligne par réponse avec identifiants techniques | Audit et contrôle des données |
| `Statistiques` | effectifs et pourcentages par choix, moyenne/min/max pour les numériques | Analyse directe sans formule manuelle |
| `Verbatims` | réponses libres, question, répondant anonymisé, date | Lecture qualitative |
| `Dictionnaire` | libellé des questions, type, modalités, ordre | Compréhension du fichier dans le temps |

### Exigences de qualité Excel

- Créer une vraie colonne par question dans `Réponses brutes` ; ne pas répéter la question à chaque ligne.
- Exporter les choix multiples dans une cellule avec un séparateur clair (`Option A ; Option B`) et conserver le détail dans la feuille dédiée.
- Ajouter une ligne d'en-tête gelée, des filtres, une mise en forme en tableau et des largeurs de colonnes adaptées.
- Ajouter dates au format Excel réel, formats numériques et pourcentages, pas du texte préformaté.
- Ajouter des validations visuelles : valeurs manquantes, doublons de répondants, réponses hors plage.
- Utiliser des noms de fichiers sûrs et lisibles : `sanametrics_enquete_<slug>_<YYYY-MM-DD>.xlsx`.
- Prendre en charge l'Unicode et vérifier tous les libellés français (`Réponse`, `Découverte`, etc.).
- Pour les grands exports, produire le fichier en tâche de fond et avertir l'utilisateur lorsqu'il est prêt.

### Indicateurs à produire

- nombre de répondants, questionnaires commencés, terminés et taux de complétion ;
- répartition des réponses par modalité : effectif et pourcentage ;
- questions numériques : moyenne, médiane, minimum, maximum et nombre de réponses ;
- ventilation par date, enquêteur et segments disponibles ;
- une feuille filtrée selon la période choisie par l'utilisateur.

### Critères d'acceptation

- Un utilisateur peut choisir une période et sélectionner les feuilles à inclure.
- Le fichier s'ouvre sans avertissement dans Excel et Google Sheets.
- Les données brutes et les totaux de synthèse correspondent exactement à la base.
- Une enquête de 10 000 réponses s'exporte sans bloquer l'interface.

---

## P1 — meilleur export PDF

Le PDF actuel contient essentiellement le titre de l'enquête et la liste des réponses textuelles. Il doit devenir un rapport de résultats lisible, imprimable et partageable.

### Structure recommandée du rapport PDF

1. **Page de couverture** : logo, titre, sous-titre, commanditaire, période de collecte, date de génération et confidentialité.
2. **Résumé exécutif** : nombre de répondants, taux de complétion, 3 à 5 chiffres clés et principales conclusions.
3. **Méthodologie** : cible, mode de collecte, période, taille de l'échantillon et limites éventuelles.
4. **Résultats par question** : libellé, nombre de réponses, graphique, effectifs et pourcentages.
5. **Analyse des questions numériques** : moyenne, médiane, distribution et valeurs extrêmes.
6. **Verbatims** : extraits pertinents, anonymisés et regroupés par question.
7. **Annexe** : questionnaire, définitions et informations techniques.

### Exigences de qualité PDF

- Générer des graphiques cohérents avec le dashboard : barres pour les choix, histogrammes pour les notes/nombres, éviter les camemberts surchargés.
- Ajouter en-tête, pied de page, numéro de page, date de génération et identité visuelle SanaMetrics.
- Gérer les textes longs, les retours à la ligne, les titres répétés en haut de tableau et les sauts de page propres.
- Ne jamais afficher de données personnelles non nécessaires : pseudonymiser les répondants par défaut.
- Permettre deux variantes : `Rapport synthétique` (direction) et `Rapport détaillé` (analyste).
- Permettre l'inclusion/exclusion des réponses libres, graphiques et annexes.
- Tester le rendu sur plusieurs navigateurs/imprimantes et veiller à l'accessibilité du contraste.

### Solution technique suggérée

- Construire un jeu de données d'analyse unique côté serveur ; les exports PDF, Excel et le dashboard utilisent les mêmes calculs.
- Préférer un modèle HTML/CSS de rapport, converti en PDF avec un moteur adapté, ou améliorer ReportLab avec des styles, tableaux et graphiques dédiés.
- Générer les PDF lourds de manière asynchrone, les stocker temporairement et fournir un lien de téléchargement sécurisé.

### Critères d'acceptation

- Un rapport de 20 pages conserve une mise en page propre sans texte coupé.
- Les pourcentages et graphiques correspondent au dashboard et à l'Excel.
- Le PDF peut être envoyé à un client sans retouche graphique ou calcul manuel.

---

## P1 — meilleur dashboard

Le dashboard actuel affiche les totaux, le top 5 des enquêtes et un graphique de volume. C'est une bonne base, mais il doit répondre à trois questions : **où en est la collecte ? quels sont les résultats ? quelle action entreprendre ?**

### Écran d'accueil du dashboard

#### Filtres globaux

- période : aujourd'hui, 7 jours, 30 jours, personnalisé ;
- enquête, enquêteur et segment si disponible ;
- comparaison avec la période précédente ;
- bouton « Réinitialiser » et conservation du filtre dans l'URL.

#### Indicateurs principaux

- enquêtes actives / total d'enquêtes ;
- répondants uniques ;
- réponses collectées sur la période ;
- taux de complétion ;
- évolution versus période précédente ;
- dernière activité et enquêtes sans réponse récente.

Chaque carte doit mener vers une liste filtrée ou une analyse détaillée, pas seulement afficher un nombre.

#### Graphiques utiles

- courbe des réponses par jour/semaine ;
- progression de collecte par enquête, avec objectif si défini ;
- répartition par enquêteur ;
- classement des enquêtes : réponses, complétion et activité récente ;
- alertes : enquête inactive, réponses en erreur de synchronisation, taux d'abandon élevé.

### Analyse détaillée d'une enquête

- En-tête avec le volume de répondants, la période, l'état de la collecte et boutons d'export.
- Navigation par question et recherche dans les questions.
- Pour chaque question : volume de réponses, taux de non-réponse, graphique, effectifs et pourcentages.
- Pour les questions à choix multiple : indiquer clairement que le total peut dépasser 100 %.
- Pour les questions libres : recherche, filtres, export des verbatims et regroupement simple des mots/thèmes.
- Pour les questions numériques : moyenne, médiane, minimum, maximum et distribution.
- Afficher un état vide utile : expliquer comment diffuser l'enquête lorsqu'il n'y a encore aucune réponse.

### Qualité d'usage et performance

- Remplacer les alertes navigateur par des messages d'erreur non bloquants et actionnables.
- Afficher des squelettes de chargement, un bouton de réessai et la date de dernière mise à jour.
- Prévoir la pagination et l'agrégation côté serveur : ne pas charger toutes les réponses dans le navigateur pour construire un graphique.
- Rendre les graphiques accessibles : titre, tableau de données alternatif, couleurs contrastées et pas d'information dépendante uniquement de la couleur.
- Ajouter des exports depuis le dashboard : PNG pour un graphique, PDF/Excel pour une analyse sélectionnée.

### API à prévoir

- `GET /api/dashboard-summary/?from=&to=&survey_id=&interviewer_id=`
- `GET /api/surveys/:id/analytics/?from=&to=`
- `GET /api/surveys/:id/export/?format=pdf|xlsx&scope=summary|detailed`
- Réponses paginées et agrégats calculés côté serveur ; contrats d'API documentés.

---

## P2 — collecte, expérience utilisateur et qualité des données

- Ajouter un statut explicite aux enquêtes : brouillon, active, archivée, fermée.
- Générer un lien public maîtrisé et un QR code pour chaque enquête ; prévoir date d'expiration et limitation des réponses si nécessaire.
- Indiquer la progression, autoriser la reprise d'un questionnaire interrompu et prévenir avant perte de données.
- Renforcer le mode hors ligne : file d'attente visible, nombre d'éléments en attente, relance automatique, conflits et bouton « synchroniser maintenant ».
- Valider les questions obligatoires, formats numériques, bornes, conditions d'affichage et logique de saut.
- Uniformiser le français de l'interface et corriger les textes mal encodés.
- Mettre en place une politique de conservation/anonymisation des données et des consentements répondants.

---

## P3 — à planifier après la V1

- Paiement réel : prestataire adapté au marché visé, webhook signé, statut de paiement, remboursement et prévention des doubles crédits.
- IA réelle : clé API côté serveur, limites d'usage, suivi précis des crédits, messages de coût et mode dégradé.
- Collaboration : membres, rôles, droits par enquête et journal d'activité.
- Modèles d'enquêtes, duplication, import/export de questionnaire et bibliothèque de questions.
- Intégrations (tableur, CRM, outils BI) seulement après stabilisation des exports standards.

---

## Ordre de réalisation proposé

1. **Semaine 1** — sécuriser les secrets, ajouter `.gitignore`, configurer les environnements et documenter le lancement.
2. **Semaine 2** — écrire les tests du parcours principal et vérifier les droits d'accès.
3. **Semaines 3–4** — créer le moteur d'analytique commun et refaire l'export Excel multi-feuilles.
4. **Semaines 5–6** — produire le rapport PDF synthétique/détaillé et tester le rendu.
5. **Semaines 7–8** — reconstruire le dashboard autour des filtres, indicateurs, tendances et alertes.
6. **Avant lancement** — recette complète sur mobile, sauvegarde/restauration, test de charge d'export et correction des derniers problèmes.

## Définition de « prêt pour les premiers clients »

SanaMetrics peut être proposé à des premiers clients lorsque :

- les secrets sont protégés et la production est configurée proprement ;
- un client peut créer, partager, remplir et analyser une enquête sans assistance technique ;
- les données sont isolées par compte et sauvegardées ;
- l'export Excel est directement exploitable pour l'analyse et le PDF est présentable à un décideur ;
- le dashboard explique clairement la progression et les résultats ;
- les erreurs importantes sont détectées, tracées et traitées ;
- le parcours principal est couvert par des tests automatiques.
