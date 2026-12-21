/**
 * `scripts/publish-pages.ts` publishes the static export to the Pages branch as
 * a fast-forward commit naming the export's build id, pushes nothing when the
 * published tree already equals the export, recognises a branch head that
 * already holds the export of the checkout's inputs, retries a push the remote
 * dropped but never pushes over a concurrent publication, refuses an export
 * built for another base path or feed, and builds with the same default feed
 * as `deck-pages.yml`.
 */
import { execFileSync } from 'node:child_process'
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import {
  BUILD_TRAILER,
  DEFAULT_FEED,
  exportBuildId,
  headWithBuild,
  inputsBuildId,
  publish,
  type PublishSpec,
} from '../scripts/publish-pages.ts'

const FEED = 'https://relay.example/functions/v1/feed'
const BASE = '/deepseek-harness'
const BUILD = '123456789'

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
  write(join(repository, 'apps', 'command-deck', '.gitignore'), 'out/\n')
  write(join(repository, 'apps', 'command-deck', 'app', 'page.tsx'), 'export default function Page() { return null }\n')
  write(join(repository, 'pnpm-lock.yaml'), "lockfileVersion: '9.0'\n")
  const outDir = join(repository, 'apps', 'command-deck', 'out')
  write(join(outDir, 'index.html'), `<script src="${BASE}/_next/static/chunks/main.js"></script>`)
  write(join(outDir, '_next', 'static', 'chunks', 'main.js'), `const feed = "${FEED}"`)
  write(join(outDir, '_next', 'static', BUILD, '_buildManifest.js'), 'self.__BUILD_MANIFEST = {}')
  write(join(outDir, 'fixtures', 'ops.json'), '{"generatedAt":"2026-12-21T12:00:00.000Z"}')
  return { repository, outDir, remote: 'origin', branch: 'gh-pages', basePath: BASE, feed: FEED, source: 'abc123', dryRun: false, retrySeconds: [0] }
}

/**
 * Install a pre-receive hook in the fixture's bare remote.
 * @param spec - The fixture's publication.
 * @param body - The hook's shell commands.
 */
function preReceive(spec: PublishSpec, body: string): void {
  const hook = join(spec.repository, '..', 'remote.git', 'hooks', 'pre-receive')
  write(hook, `#!/bin/sh\n${body}\n`)
  chmodSync(hook, 0o755)
}

describe('publish-pages', () => {
  it('publishes the export as the branch, then each change as a fast-forward commit on it', () => {
    const spec = fixture()
    const first = publish(spec)
    expect(first.state).toBe('published')
    const remote = join(spec.repository, '..', 'remote.git')
    const head = git(remote, ['rev-parse', 'refs/heads/gh-pages'])
    expect(git(remote, ['ls-tree', '-r', '--name-only', head]).split('\n').sort())
      .toEqual(['.nojekyll', `_next/static/${BUILD}/_buildManifest.js`, '_next/static/chunks/main.js', 'fixtures/ops.json', 'index.html'])
    expect(git(remote, ['log', '-1', '--format=%s', head])).toBe('deck: static export of abc123')
    expect(git(remote, ['log', '-1', `--format=%(trailers:key=${BUILD_TRAILER},valueonly)`, head])).toBe(BUILD)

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

  it('names the branch head that already holds the export of a build id, and no other', () => {
    const spec = fixture()
    expect(headWithBuild(spec, BUILD)).toBeUndefined()
    publish(spec)
    const head = git(join(spec.repository, '..', 'remote.git'), ['rev-parse', 'refs/heads/gh-pages'])
    expect(headWithBuild(spec, BUILD)).toBe(head)
    expect(headWithBuild(spec, '987654321')).toBeUndefined()
  })

  it('reads the build id from the directory holding the build manifest', () => {
    const spec = fixture()
    expect(exportBuildId(spec.outDir)).toBe(BUILD)
    rmSync(join(spec.outDir, '_next', 'static', BUILD), { recursive: true })
    expect(exportBuildId(spec.outDir)).toBeUndefined()
  })

  it('derives the build id from the deck\'s files, uncommitted ones included, the lockfile, the base path and the feed, never from the export', () => {
    const spec = fixture()
    const first = inputsBuildId(spec)
    expect(first).toMatch(/^\d+$/)
    expect(inputsBuildId(spec)).toBe(first)
    write(join(spec.outDir, 'fixtures', 'ops.json'), '{"generatedAt":"2026-12-21T14:00:00.000Z"}')
    expect(inputsBuildId(spec)).toBe(first)
    expect(inputsBuildId({ ...spec, basePath: '/other' })).not.toBe(first)
    expect(inputsBuildId({ ...spec, feed: 'https://elsewhere.example/feed' })).not.toBe(first)
    write(join(spec.repository, 'apps', 'command-deck', 'public', 'fixtures', 'roster.json'), '{"generatedAt":"2026-12-21T15:53:06.080Z"}')
    const withRoster = inputsBuildId(spec)
    expect(withRoster).not.toBe(first)
    write(join(spec.repository, 'pnpm-lock.yaml'), "lockfileVersion: '9.1'\n")
    expect(inputsBuildId(spec)).not.toBe(withRoster)
    rmSync(join(spec.repository, 'pnpm-lock.yaml'))
    expect(() => inputsBuildId(spec)).toThrow(/lacks the export's inputs pnpm-lock\.yaml/)
  })

  it('tries a push the remote refused again while the branch stays at the commit\'s parent', () => {
    const spec = fixture()
    publish(spec)
    const remote = join(spec.repository, '..', 'remote.git')
    const head = git(remote, ['rev-parse', 'refs/heads/gh-pages'])
    preReceive(spec, 'if [ ! -e failed-once ]; then : > failed-once; echo dropped >&2; exit 1; fi')
    write(join(spec.outDir, 'fixtures', 'ops.json'), '{"generatedAt":"2026-12-21T13:00:00.000Z"}')
    const result = publish(spec)
    expect(result).toMatchObject({ state: 'published', parent: head, attempts: 2 })
    expect(git(remote, ['rev-parse', 'refs/heads/gh-pages'])).toBe(result.state === 'published' ? result.commit : '')
  })

  it('stops after its last retry while the remote keeps refusing the push', () => {
    const spec = fixture()
    preReceive(spec, 'echo refused >&2; exit 1')
    expect(() => publish(spec)).toThrow(/failed 2 times: .*refused/s)
    expect(git(join(spec.repository, '..', 'remote.git'), ['branch', '--list'])).toBe('')
  })

  it('never pushes over a publication that moved the branch meanwhile', () => {
    const spec = fixture()
    publish(spec)
    const remote = join(spec.repository, '..', 'remote.git')
    const first = git(remote, ['rev-parse', 'refs/heads/gh-pages'])
    write(join(spec.outDir, 'fixtures', 'ops.json'), '{"generatedAt":"2026-12-21T13:00:00.000Z"}')
    publish(spec)
    preReceive(spec, `env -u GIT_QUARANTINE_PATH git update-ref refs/heads/gh-pages ${first}; exit 1`)
    write(join(spec.outDir, 'fixtures', 'ops.json'), '{"generatedAt":"2026-12-21T14:00:00.000Z"}')
    expect(() => publish(spec)).toThrow(new RegExp(`moved to ${first} .*another publication won`))
    expect(git(remote, ['rev-parse', 'refs/heads/gh-pages'])).toBe(first)
  })

  it('pushes the export past the checkout\'s pre-push hook, which checks sources the export does not carry', () => {
    const spec = fixture()
    write(join(spec.repository, '.git', 'hooks', 'pre-push'), '#!/bin/sh\necho typecheck failed >&2\nexit 1\n')
    chmodSync(join(spec.repository, '.git', 'hooks', 'pre-push'), 0o755)
    expect(publish(spec)).toMatchObject({ state: 'published', attempts: 1 })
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
