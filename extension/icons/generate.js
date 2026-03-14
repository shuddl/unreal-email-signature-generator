#!/usr/bin/env node
/* global __dirname, require */
/**
 * Email Siggy — Icon Generator
 *
 * Generates 16x16, 48x48, and 128x128 PNG icons as violet (#7C3AED) squares
 * with a white "S" lettermark.
 *
 * Usage:
 *   node icons/generate.js
 *
 * Requirements:
 *   npm install canvas    (or: brew install cairo && npm install canvas)
 *
 * The generated icons are committed to the repo so this script only needs to
 * be re-run if the brand color or lettermark changes.
 */

'use strict';

const path = require('path');
const fs   = require('fs');

const SIZES = [16, 48, 128];
const BRAND_COLOR = '#7C3AED';
const OUT_DIR = __dirname;

try {
  const { createCanvas } = require('canvas');

  SIZES.forEach((size) => {
    const canvas = createCanvas(size, size);
    const ctx    = canvas.getContext('2d');

    // Background — violet brand color
    ctx.fillStyle = BRAND_COLOR;

    // Rounded rectangle (simulate rounded corners)
    const radius = Math.round(size * 0.18);
    ctx.beginPath();
    ctx.moveTo(radius, 0);
    ctx.lineTo(size - radius, 0);
    ctx.quadraticCurveTo(size, 0, size, radius);
    ctx.lineTo(size, size - radius);
    ctx.quadraticCurveTo(size, size, size - radius, size);
    ctx.lineTo(radius, size);
    ctx.quadraticCurveTo(0, size, 0, size - radius);
    ctx.lineTo(0, radius);
    ctx.quadraticCurveTo(0, 0, radius, 0);
    ctx.closePath();
    ctx.fill();

    // White "S" lettermark — only visible at 48px+
    if (size >= 48) {
      ctx.fillStyle = '#ffffff';
      ctx.font      = `bold ${Math.round(size * 0.56)}px -apple-system, Arial, sans-serif`;
      ctx.textAlign    = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('S', size / 2, size / 2 + size * 0.03);
    }

    const outPath = path.join(OUT_DIR, `icon${size}.png`);
    fs.writeFileSync(outPath, canvas.toBuffer('image/png'));
    console.log(`Generated: ${outPath}`);
  });

  console.log('Icons generated successfully.');
} catch (err) {
  if (err.code === 'MODULE_NOT_FOUND') {
    console.error(
      'Error: "canvas" package not found.\n' +
      'Install it with: npm install canvas\n' +
      'On macOS you may first need: brew install pkg-config cairo pango libpng jpeg giflib librsvg'
    );
  } else {
    throw err;
  }
}
