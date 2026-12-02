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

# Clé SECRÈTE des mises à jour XDK (hors du dépôt, jamais copiée dans le dépôt public). Elle signe l'empreinte de
# chaque fichier : le logiciel installé n'accepte que les versions signées par la TEAM XDK (clé publique embarquée).
XDK_CLE_MAJ="${XDK_CLE_MAJ:-G:/xdk_outils/cles/xdk-appli-maj.pem}"

XDK_CLE_MAJ="$XDK_CLE_MAJ" python3 - "$VERSION" "$CODE" <<'PY'
import base64, hashlib, json, os, re, sys
from cryptography.hazmat.primitives.serialization import load_pem_private_key
version, code = sys.argv[1], int(sys.argv[2])
raw = 'https://raw.githubusercontent.com/XDK-Vito/Parolier/main/dist/'
sha = lambda p: hashlib.sha256(open(p, 'rb').read()).hexdigest()

# Clé publique embarquée dans le logiciel (desktop/update.go). Même clé que XDK Studio Chansons et le XDK Hub.
PUB_B64 = 'Yd7sUAGFhIqolwttt8q8SXkWCl8KVfW8hZ5KKx+zOlk='
cle_path = os.environ['XDK_CLE_MAJ']
if not os.path.exists(cle_path):
    sys.exit(f"clé de signature introuvable : {cle_path} (définis XDK_CLE_MAJ)")
cle = load_pem_private_key(open(cle_path, 'rb').read(), password=None)
if base64.b64encode(cle.public_key().public_bytes_raw()).decode() != PUB_B64:
    sys.exit("la clé secrète ne correspond pas à la clé publique embarquée dans le logiciel")

def signer(plat, sha256hex):
    msg = f'parolier|{plat}|{version}|{sha256hex.lower()}'.encode()
    return base64.b64encode(cle.sign(msg)).decode()

sha_apk, sha_exe = sha('dist/Parolier.apk'), sha('dist/Parolier.exe')
log = open('CHANGELOG.md', encoding='utf-8').read()
section = re.search(r'^## ' + re.escape(version) + r'\n(.*?)(?=^## |\Z)', log, re.S | re.M).group(1)
notes = [l[2:].strip() for l in section.splitlines() if l.startswith('- ')]
data = {
    'version': version,
    'notes': notes,
    'android': {'versionCode': code, 'url': raw + 'Parolier.apk', 'sha256': sha_apk, 'sig': signer('android', sha_apk)},
    'windows': {'url': raw + 'Parolier.exe', 'sha256': sha_exe, 'sig': signer('windows', sha_exe)},
}
json.dump(data, open('version.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
open('version.json', 'a').write('\n')
print('version.json ->', version, '(signé)')
PY

if [ -d "$PUB/.git" ]; then
  tar -c --exclude=.git --exclude=build --exclude='app/*.keystore' --exclude=CLAUDE.md \
      --exclude=desktop/www --exclude='desktop/*.syso' --exclude=.gitignore . | tar -x -C "$PUB"
  echo "✔ copié dans $PUB (sans la clé de signature)"
else
  echo "⚠ $PUB introuvable : clone d'abord https://github.com/XDK-Vito/Parolier"
fi
