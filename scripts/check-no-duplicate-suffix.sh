#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

if [[ -n "${DUPLICATE_SCAN_PATHS:-}" ]]; then
  IFS=':' read -r -a scan_paths <<< "${DUPLICATE_SCAN_PATHS}"
else
  scan_paths=(
    "app"
    "components"
    "lib"
    "workers"
    "__tests__"
    "docs"
    "supabase/functions"
    "supabase/migrations"
    "extension"
  )
fi

duplicates="$(
  find "${scan_paths[@]}" \
    -type d \( -name 'node_modules' -o -name '.git' \) -prune \
    -o \( -name '* 2*' -o -name '* 3*' \) -print
)"

if [[ -n "$duplicates" ]]; then
  echo "Duplicate artifact names detected (suffix \" 2\"):"
  echo "$duplicates"
  exit 1
fi

required_ui_files=(
  "components/ui/Card.tsx"
  "components/ui/Divider.tsx"
  "components/ui/ScreenHeader.tsx"
  "components/ui/Text.tsx"
)

missing_required=""
for file in "${required_ui_files[@]}"; do
  if [[ ! -f "$file" ]]; then
    missing_required+="$file"$'\n'
  fi
done

if [[ -n "$missing_required" ]]; then
  echo "Required UI primitive files are missing:"
  printf "%s" "$missing_required"
  exit 1
fi

echo "Duplicate-suffix and required UI primitive checks passed."
