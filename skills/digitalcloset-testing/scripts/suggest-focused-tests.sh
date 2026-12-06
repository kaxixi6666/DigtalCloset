#!/usr/bin/env bash
set -euo pipefail

query="${1:-}"

if [[ -z "$query" ]]; then
  cat <<'USAGE'
Usage: ./scripts/suggest-focused-tests.sh <feature-or-path>

Prints likely focused DigitalCloset test commands. Advisory only.
USAGE
  exit 2
fi

case "$query" in
  *Login*|*login*|*auth*|*signup*|*Register*|*register*|*verification*)
    cat <<'CMDS'
Frontend:
  cd frontend && npm run test -- src/app/components/screens/LoginScreen.test.tsx
  cd frontend && npm run test -- src/app/components/screens/RegisterScreen.test.tsx

Backend:
  cd backend && python -m pytest tests -k "auth or login or register"
CMDS
    ;;
  *AddItem*|*item*|*clothing*|*wardrobe*|*Closet*)
    cat <<'CMDS'
Frontend:
  cd frontend && npm run test -- src/app/components/screens/AddItemScreen.test.tsx
  cd frontend && npm run test -- src/app/components/items/ItemFormFields.test.tsx
  cd frontend && npm run test -- src/app/app-data.test.tsx

Backend:
  cd backend && python -m pytest tests -k "item or clothing or wardrobe"
CMDS
    ;;
  *language*|*i18n*|*locale*|*Settings*|*AuthLanguageSelector*)
    cat <<'CMDS'
Frontend:
  cd frontend && npm run test -- src/app/components/screens/SettingsScreen.test.tsx
  cd frontend && npm run test -- src/app/components/screens/AuthLanguageSelector.test.tsx
CMDS
    ;;
  *asset*|*value*|*currency*|*usage*|*wear*)
    cat <<'CMDS'
Frontend:
  cd frontend && npm run test -- src/app/app-data.test.tsx

Backend:
  cd backend && python -m pytest tests -k "item or asset or value or usage or wear"
CMDS
    ;;
  *outfit*|*Outfit*)
    cat <<'CMDS'
Frontend:
  cd frontend && npm run test -- src/app/components/screens/OutfitScreen.test.tsx

Backend:
  cd backend && python -m pytest tests -k "outfit"
CMDS
    ;;
  *)
    cat <<CMDS
No exact mapping found for: $query

Suggested discovery:
  rg --files frontend backend | rg 'test|spec'
  rg -n "$query" frontend/src backend/app backend/tests

Fallback focused commands:
  cd frontend && npm run test -- --run
  cd backend && python -m pytest tests
CMDS
    ;;
esac
