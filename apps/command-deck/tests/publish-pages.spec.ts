/**
 * `scripts/publish-pages.ts` publishes the static export to the Pages branch as
 * a fast-forward commit, pushes nothing when the published tree already equals
 * the export, refuses an export built for another base path or feed, and builds
 * with the same default feed as `deck-pages.yml`.
 */
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { DEFAULT_FEED, publish, type PublishSpec } from '../scripts/publish-pages.ts'

const FEED = 'https://relay.example/functions/v1/feed'
const BASE = '/deepseek-harness'

const roots: string[] = []

afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true })
})

/**
 * Run git in a directory.
 * @param cwd - The directory.
 * @param args - The git arguments.
 * @returns Trimmed standard output.
 */
function git(cwd: string, args: string[]): string {
  return execFileSync('git', ['-C', cwd, ...args], { encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] }).trim()
}

/**
 * Write a file, creating its directory.
 * @param path - The file.
 * @param content - Its content.
 */
function write(path: string, content: string): void {
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, content)
}

/**
 * A checkout with a bare remote and an export built for {@link BASE} and {@link FEED}.
 * @returns The publication over them.
 */
function fixture(): PublishSpec {
  const container = mkdtempSync(join(tmpdir(), 'deck-pages-spec-'))
  roots.push(container)
  const remote = join(container, 'remote.git')
  const repository = join(container, 'checkout')
  git(container, ['init', '--quiet', '--bare', remote])
  git(container, ['init', '--quiet', repository])
  git(repository, ['config', 'user.email', 'deck-pages@example.com'])
  git(repository, ['config', 'user.name', 'Deck Pages Tests'])
  git(repository, ['config', 'commit.gpgsign', 'false'])
  git(repository, ['remote', 'add', 'origin', remote])
  const outDir = join(repository, 'apps', 'command-deck', 'out')
  write(join(outDir, 'index.html'), `<script src="${BASE}/_next/static/chunks/main.js"></script>`)
  write(join(outDir, '_next', 'static', 'chunks', 'main.js'), `const feed = "${FEED}"`)
  write(join(outDir, 'fixtures', 'ops.json'), '{"generatedAt":"2026-12-21T12:00:00.000Z"}')
  return { repository, outDir, remote: 'origin', branch: 'gh-pages', basePath: BASE, feed: FEED, source: 'abc123', dryRun: false }
}

describe('publish-pages', () => {
  it('publishes the export as the branch, then each change as a fast-forward commit on it', () => {
    const spec = fixture()
    const first = publish(spec)
    expect(first.state).toBe('published')
    const remote = join(spec.repository, '..', 'remote.git')
    const head = git(remote, ['rev-parse', 'refs/heads/gh-pages'])
    expect(git(remote, ['ls-tree', '-r', '--name-only', head]).split('\n').sort())
      .toEqual(['.nojekyll', '_next/static/chunks/main.js', 'fixtures/ops.json', 'index.html'])
    expect(git(remote, ['log', '-1', '--format=%s', head])).toBe('deck: static export of abc123')

    write(join(spec.outDir, 'fixtures', 'ops.json'), '{"generatedAt":"2026-12-21T13:00:00.000Z"}')
    const second = publish(spec)
    expect(second).toMatchObject({ state: 'published', parent: head })
    const next = git(remote, ['rev-parse', 'refs/heads/gh-pages'])
    expect(git(remote, ['rev-parse', `${next}^`])).toBe(head)
    expect(git(remote, ['show', `${next}:fixtures/ops.json`])).toContain('13:00:00')
  })

  it('pushes nothing when the published tree already equals the export', () => {
    const spec = fixture()
    publish(spec)
    const remote = join(spec.repository, '..', 'remote.git')
    const head = git(remote, ['rev-parse', 'refs/heads/gh-pages'])
    expect(publish(spec)).toEqual({ state: 'unchanged', head })
    expect(git(remote, ['rev-parse', 'refs/heads/gh-pages'])).toBe(head)
  })

  it('builds the commit without pushing on a dry run', () => {
    const spec = fixture()
    const result = publish({ ...spec, dryRun: true })
    expect(result.state).toBe('dry-run')
    expect(git(join(spec.repository, '..', 'remote.git'), ['branch', '--list'])).toBe('')
  })

  it('refuses an export built for another base path or another feed', () => {
    const spec = fixture()
    expect(() => publish({ ...spec, basePath: '/other' })).toThrow(/another base path/)
    expect(() => publish({ ...spec, feed: 'https://elsewhere.example/feed' })).toThrow(/another feed/)
    rmSync(join(spec.outDir, 'index.html'))
    expect(() => publish(spec)).toThrow(/build the static export first/)
  })

  it('defaults to the feed deck-pages.yml builds with', () => {
    const workflow = readFileSync(join(import.meta.dirname, '..', '..', '..', '.github', 'workflows', 'deck-pages.yml'), 'utf8')
    expect(workflow).toContain(`vars.DECK_FEED_URL || '${DEFAULT_FEED}'`)
  })
})
