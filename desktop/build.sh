#!/usr/bin/env bash
# Construit dist/Parolier.exe (Windows 10/11, 64 bits) depuis Linux, macOS ou Windows.
# Nécessite Go 1.22+ ; go-winres est installé automatiquement pour l'icône.
# La version est celle de VERSION_NAME dans ../build.sh.
set -euo pipefail
cd "$(dirname "$0")"
VERSION="${VERSION:-$(sed -n 's/^VERSION_NAME="\(.*\)"$/\1/p' ../build.sh)}"
V4="$VERSION"; while [ "$(echo "$V4" | tr -cd . | wc -c)" -lt 3 ]; do V4="$V4.0"; done

rm -rf www && cp -r ../app/assets/www www
command -v go-winres >/dev/null || go install github.com/tc-hib/go-winres@latest
WINRES="$(command -v go-winres || echo "$(go env GOPATH)/bin/go-winres")"
mkdir -p ../build
sed -e "s/@VERSION4@/$V4/g" -e "s/@VERSION@/$VERSION/g" winres/winres.json > ../build/winres.json
cp ../docs/icon.png ../build/icon.png
sed -i 's#"../../docs/icon.png"#"icon.png"#' ../build/winres.json
"$WINRES" make --in ../build/winres.json --out rsrc --arch amd64

mkdir -p ../dist
GOOS=windows GOARCH=amd64 CGO_ENABLED=0 go build -trimpath \
  -ldflags "-H windowsgui -s -w -X main.Version=${VERSION}" \
  -o ../dist/Parolier.exe .
echo "✔ dist/Parolier.exe $VERSION ($(du -h ../dist/Parolier.exe | cut -f1))"
