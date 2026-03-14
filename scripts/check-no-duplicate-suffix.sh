#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

scan_paths=(
  "__tests__/workers"
  "workers/src"
  "supabase/migrations"
  "supabase/functions"
  "extension"
  "components"
)

duplicates="$(find "${scan_paths[@]}" -name '* 2*' -print)"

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
