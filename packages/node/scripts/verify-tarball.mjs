#!/usr/bin/env node
// Verifies the tarball that `npm pack --dry-run --json` would produce.
//
// Asserts:
//   - exact 6-file allowlist (LICENSE, README.md, package.json, three dist/* files)
//   - no .ts / .map / src/ / test/ / .env / .git-anything
//   - tarball gzipped size  < 100 KB
//   - tarball unpacked size < 200 KB
//   - entryCount === 6
//
// Usage:
//   npm pack --dry-run --json > /tmp/pack.json
//   node scripts/verify-tarball.mjs /tmp/pack.json
//
// Exits 0 on success; non-zero with a GitHub Actions `::error::`
// annotation on failure.

import { readFileSync } from 'node:fs'
import { argv, exit } from 'node:process'

const ALLOWED_FILES = new Set([
  'LICENSE',
  'README.md',
  'package.json',
  'dist/cjs/index.cjs',
  'dist/esm/index.js',
  'dist/types/index.d.ts',
])
const MAX_PACKED_BYTES = 100 * 1024 // 100 KB
const MAX_UNPACKED_BYTES = 200 * 1024 // 200 KB

function fail(msg) {
  // ::error:: is the GitHub Actions annotation format. Picked up as
  // a red error annotation on the failed step's logs.
  console.error(`::error::${msg}`)
  exit(1)
}

function pass(msg) {
  console.log(`✓ ${msg}`)
}

function main() {
  const path = argv[2]
  if (!path) {
    fail('Usage: verify-tarball.mjs <pack-json-path>')
  }

  let raw
  try {
    raw = readFileSync(path, 'utf8')
  } catch (err) {
    fail(`Cannot read ${path}: ${err.message}`)
  }

  let parsed
  try {
    parsed = JSON.parse(raw)
  } catch (err) {
    fail(`Not valid JSON in ${path}: ${err.message}`)
  }

  if (!Array.isArray(parsed) || parsed.length !== 1) {
    fail(`Expected a single-element array from npm pack --json; got ${Array.isArray(parsed) ? `array of ${parsed.length}` : typeof parsed}`)
  }
  const pkg = parsed[0]

  // 1. File set is EXACTLY the allowlist.
  const actualFiles = new Set((pkg.files ?? []).map((f) => f.path))
  const missing = [...ALLOWED_FILES].filter((p) => !actualFiles.has(p))
  const extra = [...actualFiles].filter((p) => !ALLOWED_FILES.has(p))
  if (missing.length > 0) {
    fail(`Missing required file(s) in tarball: ${missing.join(', ')}`)
  }
  if (extra.length > 0) {
    fail(`Unexpected file(s) in tarball (not in allowlist): ${extra.join(', ')}`)
  }
  pass(`Tarball contains exactly the 6 expected files`)

  // 2. entryCount matches.
  if (pkg.entryCount !== ALLOWED_FILES.size) {
    fail(`entryCount = ${pkg.entryCount}, expected ${ALLOWED_FILES.size}`)
  }
  pass(`entryCount = ${pkg.entryCount}`)

  // 3. Size caps.
  if (typeof pkg.size !== 'number' || pkg.size <= 0) {
    fail(`Missing or invalid 'size' field`)
  }
  if (pkg.size > MAX_PACKED_BYTES) {
    fail(`Packed size ${pkg.size} > ${MAX_PACKED_BYTES} byte cap. Suspicious — investigate.`)
  }
  pass(`Packed size ${pkg.size} bytes (cap ${MAX_PACKED_BYTES})`)

  if (typeof pkg.unpackedSize !== 'number' || pkg.unpackedSize <= 0) {
    fail(`Missing or invalid 'unpackedSize' field`)
  }
  if (pkg.unpackedSize > MAX_UNPACKED_BYTES) {
    fail(`Unpacked size ${pkg.unpackedSize} > ${MAX_UNPACKED_BYTES} byte cap.`)
  }
  pass(`Unpacked size ${pkg.unpackedSize} bytes (cap ${MAX_UNPACKED_BYTES})`)

  // 4. Defensive: no sourcemaps even though they shouldn't be in the
  //    allowlist anyway. Belt and suspenders.
  const sourcemaps = [...actualFiles].filter((p) => p.endsWith('.map'))
  if (sourcemaps.length > 0) {
    fail(`Source map(s) in tarball: ${sourcemaps.join(', ')}`)
  }

  // 5. Defensive: no raw TypeScript sources.
  const tsFiles = [...actualFiles].filter((p) => p.endsWith('.ts') && !p.endsWith('.d.ts'))
  if (tsFiles.length > 0) {
    fail(`Raw .ts source(s) in tarball: ${tsFiles.join(', ')}`)
  }

  console.log('\nTarball verification passed.')
}

main()
