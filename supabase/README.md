# Comptes joueurs — mise en route

Le jeu fonctionne sans rien configurer : il utilise alors un **serveur de démo** stocké sur le téléphone (badge « MODE DÉMO »).
Pour passer au vrai serveur :

1. **Créer le projet** sur https://supabase.com (gratuit), région **Europe (Paris ou Frankfurt)**.
2. **Créer les tables** : SQL Editor → coller `schema.sql` → Run.
3. **Brancher le jeu** : Project Settings → API → copier *Project URL* et la clé *anon public* dans un fichier `.env` (modèle : `.env.example`), puis `npm run build`.
4. **Email** : Authentication → Providers → Email (activé par défaut). Pour tester vite, on peut désactiver « Confirm email ».
5. **URL de retour** : Authentication → URL Configuration → Redirect URLs → ajouter `fr.alexgirerd.bzzbzz://login` (app) et l'adresse web du jeu.
6. **Google** : Google Cloud Console → identifiants OAuth (type « Application Web ») → coller l'ID et le secret dans Authentication → Providers → Google.
7. **Apple** : compte Apple Developer → Identifiers → activer « Sign in with Apple » + créer un Services ID et une clé → les coller dans Authentication → Providers → Apple.
8. **Retour dans l'app (iOS/Android)** : déclarer le schéma d'URL `fr.alexgirerd.bzzbzz` (Info.plist → URL Types ; AndroidManifest → intent-filter). Claude peut le faire.

Notes stores : la suppression de compte est dans Profil (obligatoire App Store) ; « Jouer sans compte » reste proposé.
Avant publication, remplacer les boutons Apple/Google par les boutons officiels (chartes graphiques Apple et Google).
