#!/usr/bin/env bash
# Email Siggy — Icon generator via ImageMagick
#
# Creates violet (#7C3AED) square PNG icons for the extension.
# Requires: ImageMagick (brew install imagemagick)
#
# Usage:
#   chmod +x create-icons.sh
#   ./create-icons.sh

set -e

OUT_DIR="$(dirname "$0")/icons"
COLOR="#7C3AED"

if ! command -v convert &>/dev/null; then
  echo "ImageMagick not found. Install with: brew install imagemagick"
  echo "Alternatively run: node icons/generate.js (requires npm install canvas)"
  exit 1
fi

for SIZE in 16 48 128; do
  RADIUS=$((SIZE / 6))
  OUT="${OUT_DIR}/icon${SIZE}.png"

  # Draw a rounded violet square
  convert \
    -size "${SIZE}x${SIZE}" xc:none \
    -fill "${COLOR}" \
    -draw "roundrectangle 0,0 $((SIZE-1)),$((SIZE-1)) ${RADIUS},${RADIUS}" \
    -alpha on \
    "$OUT"

  # Add "S" lettermark for 48px and 128px
  if [ "$SIZE" -ge 48 ]; then
    FONT_SIZE=$((SIZE * 56 / 100))
    convert "$OUT" \
      -fill white \
      -font "Helvetica-Bold" \
      -pointsize "${FONT_SIZE}" \
      -gravity Center \
      -annotate 0 "S" \
      "$OUT"
  fi

  echo "Generated: $OUT"
done

echo "All icons generated."
