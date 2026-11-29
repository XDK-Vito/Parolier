#!/usr/bin/env bash
# Construit dist/Parolier.exe (Windows 10/11, 64 bits) depuis Linux, macOS ou Windows.
# Nécessite Go 1.22+ ; go-winres est installé automatiquement pour l'icône.
set -euo pipefail
cd "$(dirname "$0")"
VERSION="${VERSION:-1.1}"

rm -rf www && cp -r ../app/assets/www www
command -v go-winres >/dev/null || go install github.com/tc-hib/go-winres@latest
WINRES="$(command -v go-winres || echo "$(go env GOPATH)/bin/go-winres")"
"$WINRES" make --in winres/winres.json --out rsrc --arch amd64

mkdir -p ../dist
GOOS=windows GOARCH=amd64 CGO_ENABLED=0 go build -trimpath \
  -ldflags "-H windowsgui -s -w -X main.Version=${VERSION}" \
  -o ../dist/Parolier.exe .
echo "✔ dist/Parolier.exe ($(du -h ../dist/Parolier.exe | cut -f1))"
