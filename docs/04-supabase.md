# Installer Supabase

Compte une vingtaine de minutes. Aucun outil à installer si tu passes par le site.

## 1. Créer le projet

Sur supabase.com, crée un projet. Choisis une région proche des utilisateurs (Paris ou Francfort). Garde le mot de passe de la base dans un gestionnaire de mots de passe.

## 2. Créer les tables et les règles

**Avec la ligne de commande :**

```bash
npx supabase login
npx supabase link --project-ref <référence du projet>
npx supabase db push
```

**Ou à la main :** ouvre SQL Editor et exécute les fichiers de `supabase/migrations`, un par un, dans l'ordre de leur nom.

| Fichier             | Contenu                                                                                  |
| ------------------- | ---------------------------------------------------------------------------------------- |
| `…090000_tables`    | Tables, contraintes, index, fonction de recherche                                        |
| `…090100_rules`     | Création du profil, limites par jour, compteurs, notifications, signalements, modération |
| `…090200_access`    | Droits par colonne et politiques par ligne                                               |
| `…090300_functions` | Requêtes de l'application, annonce d'un envoi, suppression du compte, ménage             |
| `…090400_storage`   | Compartiment audio privé et ses règles                                                   |
| `…090500_reference` | Thèmes et régions, générés depuis les traductions                                        |

## 3. Régler les comptes

Dans Authentication, rubrique URL Configuration :

- Site URL : `hkeya://auth/callback`
- Redirect URLs : `hkeya://auth/callback` et `hkeya://auth/recovery`. Ajoute `http://localhost:8081/auth/callback` et `http://localhost:8081/auth/recovery` pour le développement dans un navigateur.

Dans Sign In / Providers, rubrique Email : garde la confirmation d'adresse active, huit caractères au minimum, lettres et chiffres, et active « Secure password change ».

L'envoi d'e-mails intégré à Supabase est limité à quelques messages par heure. Avant l'ouverture, branche un service d'envoi (SMTP) et traduis les deux modèles : confirmation et nouveau mot de passe.

## 4. Brancher l'application

Dans Project Settings, rubrique API Keys, copie l'adresse du projet et la clé **publishable** dans `.env` :

```
EXPO_PUBLIC_DATA_SOURCE=supabase
EXPO_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_xxxx
```

Relance avec `npx expo start --clear`. Paramètres, rubrique Données, doit afficher « Serveur joignable ». L'écran interroge vraiment le serveur avant de l'écrire.

La clé secrète (`service_role` ou `sb_secret_…`) contourne toutes les règles. Elle ne va ni dans `.env`, ni dans le code, ni dans un message. Placée par erreur dans une variable `EXPO_PUBLIC_…`, elle arrête la construction.

## 5. Vérifier

1. Crée deux comptes sur deux appareils.
2. Avec le premier, publie une histoire publique et une histoire « Moi uniquement ».
3. Avec le second, vérifie que seule la première apparaît, qu'elle se joue, et que le merci arrive.
4. Dans Supabase, ouvre Advisors, rubrique Security, et traite chaque alerte.

## Modérer

Trois signalements de personnes différentes, venus de comptes ouverts depuis plus d'un jour, retirent une histoire du public. Son auteur la voit encore et en est prévenu. La décision revient à un humain, depuis SQL Editor :

```sql
-- Ce qui attend une décision : histoires et personnes, avec les motifs et les précisions.
-- La colonne « avant » montre le titre ou le nom signalé, s'il a changé depuis.
select * from private.moderation;

-- Rien à reprocher : l'histoire revient, et de nouveaux signalements ne la retireront plus tant qu'elle n'est pas réécrite
select private.keep_story('<story_id>');

-- Contraire aux règles : elle disparaît pour tous, auteur compris, et son enregistrement sera effacé
select private.remove_story('<story_id>');

-- Signalements contre une personne, une fois la décision prise (true : fondés, false : infondés)
select private.close_reports('<person_id>', true);
```

Seul l'accès au tableau de bord Supabase ouvre ces commandes. L'application ne peut pas les appeler. Un signalement reste même si la personne qui l'a envoyé supprime son compte : il perd alors son nom.

## Faire le ménage

Un envoi interrompu, un compte supprimé en pleine coupure ou une histoire retirée laissent un fichier audio que plus rien n'utilise. Supabase n'efface un fichier que par son API, donc un petit script s'en charge :

```bash
SUPABASE_URL=https://xxxx.supabase.co SUPABASE_SECRET_KEY=sb_secret_xxxx node tools/backend/clean.mjs
```

`.github/workflows/menage.yml` le lance chaque nuit. Il lui faut, dans les réglages du dépôt GitHub, la variable `EXPO_PUBLIC_SUPABASE_URL` et le secret `SUPABASE_SECRET_KEY`. Sans la première, il ne fait rien.

## Ajouter le texte d'une histoire

La colonne `segments` contient les phrases et leurs bornes en millisecondes. Elle n'est modifiable que par le serveur :

```sql
update stories set segments = '[{"s":0,"e":3200,"t":"Première phrase."},{"s":3200,"e":7400,"t":"La suite."}]' where id = '<id>';
```

## Développer sans projet

`node tools/backend/serve.mjs 54321` lance un backend compatible en local, vide à chaque démarrage. Les e-mails envoyés par l'application s'y lisent sur `http://127.0.0.1:54321/inbox`. Avec Docker, `npx supabase start` lance la pile officielle.
