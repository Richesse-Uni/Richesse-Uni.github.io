#!/usr/bin/env bash
# Recette complète sur un PostgreSQL jetable. Demande PostgreSQL et, pour R14, Playwright.
set -euo pipefail; cd "$(dirname "$0")/.."
PG_PORT="${PG_PORT:-54331}"; . scripts/postgres-temporaire.sh
node --test --test-reporter=spec tests/*.test.mjs
