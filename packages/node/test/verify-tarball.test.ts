// Jest spec for scripts/verify-tarball.mjs. Exercises the success path
// + the failure paths (extra file, oversized, sourcemap leak).
//
// Spawns the script as a child process and asserts exit codes + that
// the ::error:: annotation contains the expected substring. We do NOT
// import the script directly — it's intentionally written as a CLI that
// calls process.exit(), which would terminate jest's worker.

import { execFileSync } from 'node:child_process'
import { join } from 'node:path'

const SCRIPT = join(__dirname, '..', 'scripts', 'verify-tarball.mjs')
const FIXTURES = join(__dirname, 'fixtures', 'pack')

function runVerifier(fixture: string): { code: number; stderr: string; stdout: string } {
  try {
    const stdout = execFileSync('node', [SCRIPT, join(FIXTURES, fixture)], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    return { code: 0, stdout, stderr: '' }
  } catch (err) {
    const e = err as { status?: number; stdout?: string; stderr?: string }
    return {
      code: e.status ?? -1,
      stdout: e.stdout ?? '',
      stderr: e.stderr ?? '',
    }
  }
}

describe('verify-tarball.mjs', () => {
  test('good fixture: exits 0', () => {
    const r = runVerifier('good.json')
    expect(r.code).toBe(0)
    expect(r.stdout).toContain('Tarball verification passed')
  })

  test('extra-file fixture: exits non-zero with ::error::', () => {
    const r = runVerifier('extra-file.json')
    expect(r.code).not.toBe(0)
    expect(r.stderr).toContain('::error::')
    expect(r.stderr).toContain('src/Platico.ts')
  })

  test('oversized fixture: exits non-zero with size complaint', () => {
    const r = runVerifier('oversized.json')
    expect(r.code).not.toBe(0)
    expect(r.stderr).toContain('::error::')
    expect(r.stderr).toMatch(/Packed size|Unpacked size/)
  })

  test('sourcemap fixture: exits non-zero, flags .map file', () => {
    const r = runVerifier('sourcemap.json')
    expect(r.code).not.toBe(0)
    expect(r.stderr).toContain('::error::')
    // Could be flagged as "extra file" OR as "source map" depending on
    // which check fires first; either is acceptable security-wise.
    expect(r.stderr).toMatch(/\.map|source map|Unexpected file/i)
  })
})
