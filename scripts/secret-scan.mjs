#!/usr/bin/env node

import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const repoRoot = process.cwd();
const allowlistPath = path.join(repoRoot, 'scripts', 'secret-scan-allowlist.json');
const envExamplePath = path.join(repoRoot, '.env.example');

const SCAN_FILE_EXTENSIONS = new Set([
  '.ts',
  '.tsx',
  '.js',
  '.jsx',
  '.mjs',
  '.cjs',
  '.json',
  '.md',
  '.yaml',
  '.yml',
  '.toml',
  '.env',
  '',
]);

const SECRET_PATTERNS = [
  { id: 'OPENAI_KEY', regex: /\bsk-[A-Za-z0-9]{24,}\b/g },
  { id: 'ANTHROPIC_KEY', regex: /\bsk-ant-[A-Za-z0-9_-]{24,}\b/g },
  { id: 'RESEND_KEY', regex: /\bre_[A-Za-z0-9]{16,}\b/g },
  { id: 'GITHUB_TOKEN', regex: /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{24,}\b/g },
  { id: 'GITHUB_PAT', regex: /\bgithub_pat_[A-Za-z0-9_]{24,}\b/g },
  { id: 'AWS_ACCESS_KEY_ID', regex: /\bAKIA[0-9A-Z]{16}\b/g },
  { id: 'GOOGLE_API_KEY', regex: /\bAIza[0-9A-Za-z_-]{35}\b/g },
  { id: 'PRIVATE_KEY_BLOCK', regex: /-----BEGIN [A-Z ]*PRIVATE KEY-----/g },
];

/**
 * @typedef {{
 *   id: string;
 *   pathRegex: string;
 *   lineRegex: string;
 *   owner: string;
 *   expiresOn: string;
 *   reason: string;
 * }} AllowlistEntry
 */

/** @type {{ entries: AllowlistEntry[] }} */
let allowlist = { entries: [] };

try {
  const raw = readFileSync(allowlistPath, 'utf8');
  allowlist = JSON.parse(raw);
} catch (error) {
  console.error(`Failed to read allowlist file at ${allowlistPath}`);
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
}

if (!Array.isArray(allowlist.entries)) {
  console.error('Allowlist file is invalid: expected "entries" array.');
  process.exit(1);
}

const now = new Date();
const allowlistValidationErrors = [];
for (const entry of allowlist.entries) {
  const missingFields = ['id', 'pathRegex', 'lineRegex', 'owner', 'expiresOn', 'reason'].filter(
    (key) => !(key in entry) || !String(entry[key]).trim()
  );
  if (missingFields.length > 0) {
    allowlistValidationErrors.push(
      `Allowlist entry is missing required fields [${missingFields.join(', ')}].`
    );
    continue;
  }
  const expiry = new Date(`${entry.expiresOn}T00:00:00.000Z`);
  if (Number.isNaN(expiry.valueOf())) {
    allowlistValidationErrors.push(
      `Allowlist entry "${entry.id}" has invalid expiresOn date: ${entry.expiresOn}`
    );
    continue;
  }
  if (expiry < now) {
    allowlistValidationErrors.push(
      `Allowlist entry "${entry.id}" expired on ${entry.expiresOn}. Remove or renew it.`
    );
  }
}

if (allowlistValidationErrors.length > 0) {
  console.error('Secret allowlist validation failed:');
  for (const error of allowlistValidationErrors) {
    console.error(`- ${error}`);
  }
  process.exit(1);
}

const trackedFiles = execSync('git ls-files', { encoding: 'utf8' })
  .split('\n')
  .map((line) => line.trim())
  .filter(Boolean);

const findings = [];

function isScanCandidate(filePath) {
  if (filePath.startsWith('node_modules/') || filePath.startsWith('dist/')) {
    return false;
  }
  if (filePath.includes('/.expo/')) {
    return false;
  }
  const extension = path.extname(filePath);
  return SCAN_FILE_EXTENSIONS.has(extension);
}

function lineLooksLikePlaceholder(line, match) {
  const lowerLine = line.toLowerCase();
  const lowerMatch = match.toLowerCase();
  if (
    lowerLine.includes('example') ||
    lowerLine.includes('placeholder') ||
    lowerLine.includes('sample') ||
    lowerLine.includes('dummy') ||
    lowerLine.includes('<redacted>') ||
    lowerLine.includes('your-') ||
    lowerLine.includes('your_') ||
    lowerLine.includes('replace_me') ||
    lowerLine.includes('set key=value')
  ) {
    return true;
  }
  if (lowerLine.includes('docs/plans') || lowerLine.includes('plan')) {
    return true;
  }
  if (/[x*]{8,}/i.test(lowerMatch)) {
    return true;
  }
  if (lowerMatch.endsWith('...') || lowerMatch.includes('...')) {
    return true;
  }
  return false;
}

function isAllowlisted(filePath, line) {
  return allowlist.entries.some((entry) => {
    try {
      const pathRegex = new RegExp(entry.pathRegex);
      const lineRegex = new RegExp(entry.lineRegex);
      return pathRegex.test(filePath) && lineRegex.test(line);
    } catch {
      return false;
    }
  });
}

for (const filePath of trackedFiles) {
  if (!isScanCandidate(filePath)) {
    continue;
  }

  const absolute = path.join(repoRoot, filePath);
  let content = '';
  try {
    content = readFileSync(absolute, 'utf8');
  } catch {
    continue;
  }

  const lines = content.split('\n');
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    for (const pattern of SECRET_PATTERNS) {
      pattern.regex.lastIndex = 0;
      let match;
      while ((match = pattern.regex.exec(line)) !== null) {
        const value = match[0];
        if (lineLooksLikePlaceholder(line, value)) {
          continue;
        }
        if (isAllowlisted(filePath, line)) {
          continue;
        }
        findings.push({
          type: pattern.id,
          filePath,
          line: index + 1,
          value,
        });
      }
    }
  }
}

const envExampleViolations = [];
try {
  const envExample = readFileSync(envExamplePath, 'utf8').split('\n');
  for (let index = 0; index < envExample.length; index += 1) {
    const line = envExample[index].trim();
    if (!line || line.startsWith('#')) {
      continue;
    }
    const eq = line.indexOf('=');
    if (eq <= 0) {
      continue;
    }
    const key = line.slice(0, eq).trim();
    const value = line.slice(eq + 1).trim();
    if (!value) {
      continue;
    }

    const isPlaceholder =
      value.toLowerCase().includes('your-') ||
      value.toLowerCase().includes('example') ||
      /x{6,}/i.test(value) ||
      value.toLowerCase().includes('<') ||
      value.toLowerCase().includes('replace');

    if (!isPlaceholder) {
      envExampleViolations.push({
        key,
        line: index + 1,
        value,
      });
    }
  }
} catch (error) {
  console.error(`Failed to inspect ${envExamplePath}`);
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
}

if (findings.length > 0 || envExampleViolations.length > 0) {
  console.error('Secret hygiene scan failed.');

  if (findings.length > 0) {
    console.error('\nPotential secret findings:');
    for (const finding of findings) {
      console.error(
        `- [${finding.type}] ${finding.filePath}:${finding.line} contains "${finding.value}"`
      );
    }
  }

  if (envExampleViolations.length > 0) {
    console.error('\n.env.example must contain placeholders only:');
    for (const violation of envExampleViolations) {
      console.error(
        `- .env.example:${violation.line} ${violation.key} has non-placeholder value "${violation.value}"`
      );
    }
  }

  process.exit(1);
}

console.log('Secret hygiene scan passed.');
