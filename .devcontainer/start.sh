#!/usr/bin/env bash
# Lance Ciné-Cloud dans GitHub Codespaces (docker compose, sans Kubernetes).
set -e

if [ -z "$TMDB_TOKEN" ]; then
  echo "TMDB_TOKEN est vide. Ajoutez-le dans GitHub > Settings > Codespaces > Secrets," 
  echo "puis reconstruisez le Codespace."
  exit 1
fi

# L'API est jointe depuis le navigateur : on utilise l'URL publique du port 8000.
export VITE_API_URL="https://${CODESPACE_NAME}-8000.${GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN}"
echo "API : $VITE_API_URL"
echo "Pensez à passer le port 8000 en 'Public' (onglet Ports) pour que le site puisse l'appeler."

docker compose up --build
