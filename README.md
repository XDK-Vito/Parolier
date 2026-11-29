# Parolier ✍️🎵

Appli **gratuite et libre** pour écrire ses textes de chanson, sur **Android** et **Windows**.
Syllabes et rimes s'affichent pendant que tu écris, avec un dictionnaire de rimes de plus de 100 000 mots.
Elle fonctionne **sans internet**, sans compte et sans pub : tes textes restent **sur ton appareil**.
Elle se **met à jour toute seule** : une fois par jour, elle regarde sur GitHub s'il existe une nouvelle version.

<p>
  <img src="docs/accueil.png" width="230" alt="Liste des textes">
  <img src="docs/editeur.png" width="230" alt="Éditeur avec syllabes et rimes">
  <img src="docs/rimes.png" width="230" alt="Recherche de rimes">
</p>

## Télécharger

| Appareil | Télécharger | Installation |
|---|---|---|
| 📱 Android 6.0+ | **[Parolier.apk](https://github.com/XDK-Vito/Parolier/raw/main/dist/Parolier.apk)** (1 Mo) | Ouvre le fichier sur ton téléphone et autorise l'installation d'« applis inconnues » quand Android le demande. |
| 💻 Windows 10 / 11 (64 bits) | **[Parolier.exe](https://github.com/XDK-Vito/Parolier/raw/main/dist/Parolier.exe)** (8 Mo) | Double-clique dessus, rien à installer. Si Windows affiche « Windows a protégé votre ordinateur », clique sur **Informations complémentaires** puis **Exécuter quand même**. |

Toutes les versions et leurs nouveautés : [page des Releases](https://github.com/XDK-Vito/Parolier/releases).

Play Protect (Android) et SmartScreen (Windows) avertissent pour toute appli qui ne vient pas d'un store officiel : c'est normal.
Sur Windows, Parolier utilise le composant Microsoft Edge WebView2, déjà présent sur Windows 10/11 à jour ; s'il manque, l'appli propose de l'installer.

## Ce que fait l'appli

**Éditeur de texte**
- **Syllabes en direct** : le chiffre à gauche de chaque ligne donne son nombre de syllabes.
- **Rimes en direct** : la lettre à droite (A, B, C…) montre quelles lignes riment entre elles, couplet par couplet (ABAB, AABB…). Même couleur = même son.
- **Barre d'état** : ligne courante, syllabes et son final (« -our », « -é »…). Touche-la pour chercher des rimes.
- **Sections** : insère `[Couplet 2]`, `[Refrain]`, `[Pont]`… (les couplets sont numérotés tout seuls), ou **répète le refrain** en un geste.
- **Annuler / Rétablir**.
- **Infos du morceau** : avancement (Idée / En cours / Terminé), tempo, tonalité, thème, notes, statistiques.

**Dictionnaire de rimes** (plus de 100 000 mots, basé sur la prononciation et non sur l'orthographe)
- Rimes **riches, suffisantes et pauvres**, triées de la plus courante à la plus rare.
- **Rimes approchées** (é/è, o/ô… confondus), **multisyllabiques** (mêmes voyelles sur les dernières syllabes, pratique pour le rap) et **assonances**.
- Filtre par nombre de syllabes. Dans l'éditeur, touche un mot pour l'insérer au curseur.
- Il cherche tout seul des rimes au dernier mot de la ligne (ou de la ligne précédente si tu es sur une ligne vide).

**Et aussi**
- **Mémos vocaux** par morceau (Android) : enregistre une mélodie ou un flow, réécoute, renomme, partage.
- **Métronome** avec « tap tempo » et mesure 4/4, 3/4, 6/8.
- **Prompteur** : le texte défile tout seul en gros caractères pour chanter ou enregistrer, et l'écran reste allumé.
- **Boîte à idées** : note une punchline au vol, puis envoie-la dans un texte. Tu peux aussi *partager* du texte depuis n'importe quelle appli vers Parolier.
- **Panne d'inspiration ?** : un thème, des mots au hasard et un défi d'écriture.
- Comptage **parlé** (comme on le dit au quotidien) ou **chanté** (les *e* muets comptent devant une consonne : « la bel-le fem-me dan-se »).
- Thème sombre ou clair, trois polices, taille du texte réglable.
- **Sauvegarde** : export/import en `.json`, export de tous les textes en `.txt`, copie automatique de sécurité à chaque session.

> Les mémos audio ne sont pas inclus dans la sauvegarde `.json` : partage-les un par un depuis l'appli si tu veux les garder ailleurs.

## Où sont mes textes ?

- **Android** : dans la mémoire de l'appli sur le téléphone.
- **Windows** : dans `%APPDATA%\Parolier\parolier.json` (plus une copie de sécurité `parolier.bak.json` à chaque lancement).

Pour passer d'un appareil à l'autre : **Réglages → Exporter une sauvegarde**, puis **Importer** sur l'autre appareil.

## Mettre à jour l'appli

**Automatique** depuis la version 1.2 : une fois par jour, Parolier lit [`version.json`](version.json) sur GitHub. S'il y a une nouvelle version, il affiche « Mise à jour disponible » : touche **Mettre à jour** et c'est fini.
- **Android** : l'appli télécharge la nouvelle APK et ouvre l'installateur. La première fois, Android demande d'autoriser Parolier à installer des applis.
- **Windows** : l'appli télécharge le nouvel `.exe`, remplace l'ancien et redémarre toute seule.

Tes textes sont conservés. L'empreinte SHA-256 de chaque fichier est vérifiée avant l'installation. Tu peux couper la vérification ou la lancer à la main dans **Réglages → Mises à jour**.
C'est la seule connexion de l'appli, et elle n'envoie aucune donnée.

**À la main**, et pour passer d'une version 1.0 ou 1.1 à la 1.2 :
- **Android** : installe la nouvelle APK par-dessus l'ancienne. **Ne désinstalle pas l'appli** avant, sinon ses données sont effacées.
- **Windows** : remplace `Parolier.exe` ; les textes restent dans `%APPDATA%\Parolier`.

## Compiler soi-même

**Android** : pas besoin d'Android Studio ni de Gradle. Sur Ubuntu/Debian :

```sh
sudo apt-get install android-sdk-platform-23 aapt dalvik-exchange zipalign apksigner zip openjdk-17-jdk
./build.sh            # → dist/Parolier.apk
```

La clé de signature officielle n'est pas publiée : sans elle, `build.sh` crée une clé locale (`app/parolier.keystore`). Une APK signée avec une autre clé ne peut pas s'installer par-dessus la version officielle. Avant chaque nouvelle version, augmente `VERSION_CODE` dans `build.sh`.

**Windows** : avec Go 1.22 ou plus récent, depuis Linux, macOS ou Windows :

```sh
./desktop/build.sh    # → dist/Parolier.exe
```

Sur Linux ou macOS, `cd desktop && rm -rf www && cp -r ../app/assets/www www && go run .` lance le même serveur en mode développement et affiche une adresse à ouvrir dans le navigateur.

### Organisation

| Chemin | Rôle |
|---|---|
| `app/src/…/MainActivity.java` | Coquille native : WebView, stockage des fichiers, partage, micro, lecture audio |
| `app/src/…/AudioProvider.java` | Rend les mémos vocaux partageables |
| `desktop/` | Appli Windows : fenêtre WebView2 + petit serveur local qui enregistre les textes |
| `app/assets/www/` | Interface (HTML/CSS/JS), moteur phonétique `lexique.js`, dictionnaire `dict.txt` |
| `tools/build_dict.py` | Regénère `dict.txt` (prononciations + fréquences + filtre orthographique) |
| `tools/make_icon.py` | Regénère l'icône |
| `tools/release.sh` | Construit l'APK et l'EXE, écrit `version.json` et prépare la publication |
| `version.json` | Dernière version publiée : lue par les applis pour se mettre à jour |
| `.github/workflows/publier.yml` | Crée la Release GitHub et l'annonce Discord à chaque nouvelle version |
| `tests/` | Tests du moteur phonétique et de l'interface (Playwright) |

### Tests

```sh
node tests/lexique.test.js
# Interface (nécessite Playwright) :
(cd app/assets/www && python3 -m http.server 8765) &
node tests/ui.test.js && node tests/bridge.test.js
```

### Regénérer le dictionnaire

```sh
sudo apt-get install hunspell hunspell-fr
python3 -m venv .venv && .venv/bin/pip install gruut gruut-lang-fr wordfreq msgpack
.venv/bin/python tools/build_dict.py
```

## Publier une nouvelle version

1. Augmente `VERSION_CODE` et `VERSION_NAME` dans `build.sh`, puis ajoute une section `## X.Y` en haut de [`CHANGELOG.md`](CHANGELOG.md).
2. Lance `./tools/release.sh` : il construit `dist/Parolier.apk` et `dist/Parolier.exe` et écrit `version.json`.
3. Commit et push sur `main`.

GitHub Actions s'occupe du reste ([`publier.yml`](.github/workflows/publier.yml)) : il crée la **Release** avec les deux fichiers et poste l'annonce sur **Discord**. De leur côté, les applis déjà installées proposent la mise à jour.

**Brancher Discord (une seule fois)** :
1. Dans Discord, ouvre les paramètres du salon d'annonces (roue dentée) → **Intégrations** → **Webhooks** → **Nouveau webhook** → **Copier l'URL du webhook**.
2. Sur GitHub : **Settings → Secrets and variables → Actions → New repository secret**. Nom : `DISCORD_WEBHOOK`, valeur : l'URL copiée.
3. Pour annoncer à nouveau la version actuelle : onglet **Actions** → **Publier une version** → **Run workflow**, case « Annoncer aussi sur Discord » cochée.

## Licence

Logiciel libre sous [licence MIT](LICENSE) : tu peux l'utiliser, le modifier et le partager gratuitement.
Le dictionnaire `dict.txt` est sous licence CC BY-SA 4.0 (voir ci-dessous).

## Crédits des données

- Prononciations et modèle de phonétisation : [gruut-lang-fr](https://github.com/rhasspy/gruut) (licence MIT).
- Fréquences des mots : [wordfreq](https://github.com/rspeer/wordfreq) de Robyn Speer (données CC BY-SA 4.0).
- Filtre orthographique : dictionnaire Hunspell français de Grammalecte (MPL 2.0).
