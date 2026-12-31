# Installer Supabase

Compter une vingtaine de minutes. Sans cette étape, l'application reste en démonstration : tout marche, et tout reste sur l'appareil.

## 1. Créer le projet

Sur supabase.com, créer un projet dans une région proche des utilisateurs (Paris ou Francfort). Garder le mot de passe de la base dans un gestionnaire de mots de passe.

## 2. Créer les tables et les règles

Avec la ligne de commande :

```bash
npx supabase login
npx supabase link --project-ref <référence du projet>
npx supabase db push
```

Ou à la main : ouvrir SQL Editor et exécuter les fichiers de `supabase/migrations`, un par un, dans l'ordre de leur nom.

| Fichier             | Contenu                                                                                 |
| ------------------- | --------------------------------------------------------------------------------------- |
| `…090000_tables`    | Lieux, profils, carnet, sorties et leurs étapes, propositions ; nettoyage des textes    |
| `…090100_functions` | Création du profil, limite par jour, enregistrement d'une sortie, suppression du compte |
| `…090200_access`    | Droits par colonne et politiques par ligne                                              |
| `…090300_places`    | Les 31 lieux, générés depuis `src/content/places.ts`                                    |

## 3. Le modèle

```mermaid
erDiagram
  profiles ||--o{ saves : garde
  profiles ||--o{ visits : visite
  profiles ||--o{ outings : prépare
  profiles ||--o{ suggestions : propose
  places ||--o{ saves : ""
  places ||--o{ visits : ""
  outings ||--|{ outing_stops : "étapes"
  outings ||--o{ outing_people : "prénoms"
  outings ||--o{ outing_pack : "à emporter"
  places ||--o{ outing_stops : ""
```

Chaque ligne appartient à une personne, et elle seule la lit. Les lieux sont publics, en lecture seule. Une sortie ne s'écrit que par la fonction `save_outing`, qui vérifie le propriétaire et enregistre tout ou rien. Supprimer un compte efface tout ce qui en dépend.

## 4. Régler les comptes

Dans Authentication, rubrique URL Configuration :

- Site URL : `https://mobennaceur.github.io/Hkeya-/`
- Redirect URLs : `hkeya://auth/callback`, `hkeya://auth/recovery`, `https://mobennaceur.github.io/Hkeya-/auth/callback` et `https://mobennaceur.github.io/Hkeya-/auth/recovery`. Pour le développement dans un navigateur, ajouter `http://localhost:8081/auth/callback` et `http://localhost:8081/auth/recovery`.

Dans Sign In / Providers, rubrique Email : garder la confirmation d'adresse, huit caractères au minimum, lettres et chiffres, et activer « Secure password change ».

L'envoi d'e-mails intégré à Supabase est limité à quelques messages par heure. Avant l'ouverture, brancher un service d'envoi (SMTP) et traduire les deux modèles : confirmation et nouveau mot de passe.

## 5. Brancher l'application

Dans Project Settings, rubrique API Keys, copier l'adresse du projet et la clé **publishable** dans `.env` :

```
EXPO_PUBLIC_DATA_SOURCE=supabase
EXPO_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_xxxx
```

Relancer avec `npx expo start --clear`. Réglages, rubrique Données, doit afficher « Serveur joignable ». L'écran interroge vraiment le serveur avant de l'écrire.

Pour l'application en ligne, déclarer les deux dernières variables dans le dépôt GitHub : Settings, Secrets and variables, Actions, onglet Variables. L'envoi suivant sur `main` les emploie.

La clé secrète (`service_role` ou `sb_secret_…`) contourne toutes les règles. Elle ne va ni dans `.env`, ni dans le code, ni dans un message. Placée par erreur dans une variable `EXPO_PUBLIC_…`, elle arrête la construction.

## 6. Vérifier

1. Sans compte, créer une sortie et garder un lieu. Ouvrir un compte : les deux doivent y être.
2. Se connecter sur un second appareil : même carnet, même sortie.
3. Ouvrir un second compte : il ne voit rien du premier.
4. Dans Supabase, ouvrir Advisors, rubrique Security, et traiter chaque alerte.

## Répondre aux propositions

Une proposition attend une décision humaine, depuis SQL Editor :

```sql
-- Ce qui attend, la plus ancienne en tête
select id, name, region, kind, text, created_at from public.suggestions where status = 'received' order by created_at;

-- Acceptée ou non retenue : la personne en est prévenue dans ses avis
update public.suggestions set status = 'accepted' where id = '<id>';
update public.suggestions set status = 'declined' where id = '<id>';
```

L'application ne peut pas changer cet état. Un lieu accepté s'ajoute ensuite au catalogue, avec ses textes, son image et ses sources.

## Développer sans projet

`node tools/backend/serve.mjs 54321` lance un backend compatible en local, vide à chaque démarrage. Les e-mails envoyés par l'application s'y lisent sur `http://127.0.0.1:54321/inbox`. Avec Docker, `npx supabase start` lance la pile officielle.
