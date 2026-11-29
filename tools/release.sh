#!/usr/bin/env bash
# Publie une version : construit l'APK et l'EXE, écrit version.json, puis copie
# le projet (sans la clé de signature) dans le dépôt public.
#
#   1. augmente VERSION_CODE et VERSION_NAME dans build.sh
#   2. ajoute une section « ## X.Y » en haut de CHANGELOG.md
#   3. ./tools/release.sh              (PUB=chemin du clone de XDK-Vito/Parolier, défaut ../parolier)
#   4. commit + push ici, puis commit + push sur main dans le dépôt public :
#      GitHub Actions crée la Release et l'annonce Discord, et les applis
#      installées proposent la mise à jour.
set -euo pipefail
cd "$(dirname "$0")/.."
PUB="${PUB:-../parolier}"
VERSION=$(sed -n 's/^VERSION_NAME="\(.*\)"$/\1/p' build.sh)
CODE=$(sed -n 's/^VERSION_CODE=//p' build.sh)
grep -q "^## $VERSION\$" CHANGELOG.md || { echo "Ajoute d'abord « ## $VERSION » dans CHANGELOG.md"; exit 1; }

./build.sh
desktop/build.sh

python3 - "$VERSION" "$CODE" <<'PY'
import hashlib, json, re, sys
version, code = sys.argv[1], int(sys.argv[2])
raw = 'https://raw.githubusercontent.com/XDK-Vito/Parolier/main/dist/'
sha = lambda p: hashlib.sha256(open(p, 'rb').read()).hexdigest()
log = open('CHANGELOG.md', encoding='utf-8').read()
section = re.search(r'^## ' + re.escape(version) + r'\n(.*?)(?=^## |\Z)', log, re.S | re.M).group(1)
notes = [l[2:].strip() for l in section.splitlines() if l.startswith('- ')]
data = {
    'version': version,
    'notes': notes,
    'android': {'versionCode': code, 'url': raw + 'Parolier.apk', 'sha256': sha('dist/Parolier.apk')},
    'windows': {'url': raw + 'Parolier.exe', 'sha256': sha('dist/Parolier.exe')},
}
json.dump(data, open('version.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
open('version.json', 'a').write('\n')
print('version.json ->', version)
PY

if [ -d "$PUB/.git" ]; then
  tar -c --exclude=.git --exclude=build --exclude='app/*.keystore' --exclude=CLAUDE.md \
      --exclude=desktop/www --exclude='desktop/*.syso' --exclude=.gitignore . | tar -x -C "$PUB"
  echo "✔ copié dans $PUB (sans la clé de signature)"
else
  echo "⚠ $PUB introuvable : clone d'abord https://github.com/XDK-Vito/Parolier"
fi
