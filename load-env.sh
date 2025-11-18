#!/usr/bin/env bash

# Loads environment variables from .env and runs the provided command.
# Usage: ./load-env.sh npm run dev-team -- "taak"

if [ ! -f .env ]; then
  echo ".env bestand niet gevonden. Maak er een met OPENAI_API_KEY=..."
  exit 1
fi

set -a
source .env
set +a

exec "$@"
