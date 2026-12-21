/**
 * Publish the deck's static export to the repository's `gh-pages` branch from a checkout.
 *
 * [`deck-pages.yml`](../../../.github/workflows/deck-pages.yml) publishes the
 * export on every push of the deck's branch, but GitHub starts no workflow run
 * while Actions is disabled for the repository, and the Pages site then keeps
 * its last export. This script is the same publication run from a machine that
 * can push to the repository; every enterprise cycle runs it after its push
 * ([`enterprise-cycle.sh`](../../../scripts/enterprise-cycle.sh)). It builds
 * the export with the workflow's environment (`--no-build` publishes the export
 * already under `out/`), refuses an export that does not name the base path
 * and feed it is published for, and pushes it to `gh-pages` as one commit
 * whose parent is the branch's current head. The push is therefore a
 * fast-forward: it never rewrites the published history, and a concurrent
 * publication makes it fail instead of being lost.
 *
 * The build id is the digest of the build's inputs ({@link inputsBuildId}),
 * not Next's random one, and the commit names it in a `Deck-Build` trailer. A
 * branch head that names the id of the checkout's current inputs already holds
 * their export, so nothing is built or pushed; an export whose tree equals the
 * published one pushes nothing either.
 *
 * Usage: `pnpm --dir apps/command-deck run pages:publish [--no-build] [--dry-run]`, with
 * `--remote` (`origin`), `--branch` (`gh-pages`), `--base-path` (`/<repository name>`) and
 * `--feed` ({@link DEFAULT_FEED}) to publish elsewhere.
 */
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { parseArgs } from 'node:util'

/**
 * The feed the published deck reads when `--feed` names none: the mirror
 * relay, the same default `deck-pages.yml` builds with when the repository
 * sets no `DECK_FEED_URL` variable.
 */
export const DEFAULT_FEED = 'https://cnaxcqiuwibsswfjjpko.supabase.co/functions/v1/feed'

/**
 * The checkout paths a static export is built from: the deck's own files, its
 * ignore rules applied (so `out/`, `.next/` and `node_modules/` are not
 * inputs), and the lockfile that pins its dependencies.
 */
export const BUILD_INPUTS: readonly string[] = ['apps/command-deck', 'pnpm-lock.yaml']

/**
 * The seconds a publication waits before each further attempt at a push that
 * failed while the branch head stayed at the commit's parent, as on a dropped
 * connection.
 */
export const PUSH_RETRY_SECONDS: readonly number[] = [2, 4, 8, 16]

/** The commit trailer naming the build id of the export a Pages commit holds. */
export const BUILD_TRAILER = 'Deck-Build'

/** What one publication reads and writes. */
export interface PublishSpec {
  /** The repository checkout every git command runs in. */
  repository: string
  /** The static export directory, `apps/command-deck/out`. */
  outDir: string
  /** The remote the Pages branch lives on. */
  remote: string
  /** The branch GitHub Pages serves. */
  branch: string
  /** The path prefix the export was built under, `/<repository name>` for a project site. */
  basePath: string
  /** The feed URL the export was built to read. */
  feed: string
  /** The source revision the commit message names. */
  source: string
  /** Build the commit and report it without pushing. */
  dryRun: boolean
  /** The seconds to wait before each push attempt after the first; one entry per further attempt. */
  retrySeconds: readonly number[]
}

/** What a publication did. */
export type PublishResult =
  | { state: 'unchanged'; head: string }
  | { state: 'published'; commit: string; parent: string | undefined; attempts: number }
  | { state: 'dry-run'; commit: string; parent: string | undefined }

/**
 * Run one git command.
 * @param repository - The checkout to run in.
 * @param args - The git arguments.
 * @param env - Extra environment for the command.
 * @returns Its exit status and its standard output and error, the output without its trailing newline.
 */
function run(
  repository: string,
  args: readonly string[],
  env: Readonly<Record<string, string>> = {},
): { status: number | null; stdout: string; stderr: string } {
  const result = spawnSync('git', args, { cwd: repository, encoding: 'utf8', env: { ...process.env, ...env } })
  if (result.error !== undefined) throw result.error
  return { status: result.status, stdout: result.stdout.trimEnd(), stderr: result.stderr.trim() }
}

/**
 * Run one git command and return its trimmed standard output.
 * @param repository - The checkout to run in.
 * @param args - The git arguments.
 * @param env - Extra environment for the command.
 * @returns The command's standard output without its trailing newline.
 */
function git(repository: string, args: readonly string[], env: Readonly<Record<string, string>> = {}): string {
  const result = run(repository, args, env)
  if (result.status !== 0) throw new Error(`git ${args.join(' ')} exited ${String(result.status)}: ${result.stderr}`)
  return result.stdout
}

/**
 * Block the process for a number of seconds.
 * @param seconds - How long.
 */
function pause(seconds: number): void {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, seconds * 1000)
}

/**
 * Every file under a directory, as paths relative to it.
 * @param root - The directory.
 * @returns The relative paths of its files.
 */
function filesUnder(root: string): string[] {
  return readdirSync(root, { recursive: true, withFileTypes: true })
    .filter(entry => entry.isFile())
    .map(entry => join(entry.parentPath, entry.name).slice(root.length + 1))
}

/**
 * The build id an export of the checkout's current inputs carries: a digest of
 * the git tree the {@link BUILD_INPUTS} have in the working tree, uncommitted
 * changes included, with the base path and feed the export is built for. It is
 * written in decimal digits because Next refuses to let a build id contain
 * `ad`, which ad blockers match in script URLs.
 * @param spec - The checkout, base path and feed.
 * @returns The build id.
 */
export function inputsBuildId(spec: Pick<PublishSpec, 'repository' | 'basePath' | 'feed'>): string {
  const missing = BUILD_INPUTS.filter(path => !existsSync(join(spec.repository, path)))
  if (missing.length > 0) throw new Error(`${spec.repository} lacks the export's inputs ${missing.join(', ')}`)
  const scratch = mkdtempSync(join(tmpdir(), 'deck-inputs-'))
  let tree: string
  try {
    const index = { GIT_INDEX_FILE: join(scratch, 'index') }
    git(spec.repository, ['add', '--all', '--', ...BUILD_INPUTS], index)
    tree = git(spec.repository, ['write-tree'], index)
  } finally {
    rmSync(scratch, { recursive: true, force: true })
  }
  const digest = createHash('sha256').update(`${tree}\n${spec.basePath}\n${spec.feed}\n`).digest('hex')
  return BigInt(`0x${digest.slice(0, 32)}`).toString(10)
}

/**
 * The build id of an export: the directory under `_next/static` that holds its build manifest.
 * @param outDir - The export directory.
 * @returns The build id, or `undefined` when the export holds no build manifest.
 */
export function exportBuildId(outDir: string): string | undefined {
  const statics = join(outDir, '_next', 'static')
  if (!existsSync(statics)) return undefined
  return readdirSync(statics, { withFileTypes: true })
    .find(entry => entry.isDirectory() && existsSync(join(statics, entry.name, '_buildManifest.js')))?.name
}

/**
 * Refuse an export that was not built for the site it is about to be published to.
 * The entry page must load its scripts under the base path, and one script
 * must carry the feed URL, which the build inlines from `NEXT_PUBLIC_FEED_URL`.
 * @param spec - The publication.
 */
export function verifyExport(spec: Pick<PublishSpec, 'outDir' | 'basePath' | 'feed'>): void {
  const entry = join(spec.outDir, 'index.html')
  if (!existsSync(entry)) throw new Error(`${entry} is missing: build the static export first (DECK_STATIC=1)`)
  if (!readFileSync(entry, 'utf8').includes(`${spec.basePath}/_next/`)) {
    throw new Error(`${entry} loads no script under ${spec.basePath}/_next/: the export was built for another base path`)
  }
  const chunks = join(spec.outDir, '_next', 'static')
  const carriesFeed = existsSync(chunks) && filesUnder(chunks)
    .some(file => file.endsWith('.js') && readFileSync(join(chunks, file), 'utf8').includes(spec.feed))
  if (!carriesFeed) throw new Error(`no script under ${chunks} names the feed ${spec.feed}: the export was built for another feed`)
}

/**
 * The branch's current head on the remote, without fetching it.
 * @param spec - The publication.
 * @returns The head commit, or `undefined` when the remote has no such branch.
 */
function listedHead(spec: PublishSpec): string | undefined {
  const head = git(spec.repository, ['ls-remote', '--heads', spec.remote, `refs/heads/${spec.branch}`]).split('\t')[0]
  return head === undefined || head === '' ? undefined : head
}

/**
 * The branch's current head on the remote, fetched so it can be a parent.
 * @param spec - The publication.
 * @returns The head commit, or `undefined` when the remote has no such branch yet.
 */
function remoteHead(spec: PublishSpec): string | undefined {
  const head = listedHead(spec)
  if (head !== undefined) git(spec.repository, ['fetch', '--quiet', '--no-tags', spec.remote, `refs/heads/${spec.branch}`])
  return head
}

/**
 * The branch head when its commit names the given build id in its {@link BUILD_TRAILER} trailer.
 * @param spec - The publication.
 * @param buildId - The build id of the export about to be built.
 * @returns The head commit that already holds that export, or `undefined` when the branch holds another or none.
 */
export function headWithBuild(spec: PublishSpec, buildId: string): string | undefined {
  const head = remoteHead(spec)
  if (head === undefined) return undefined
  const named = git(spec.repository, ['log', '-1', `--format=%(trailers:key=${BUILD_TRAILER},valueonly)`, head]).trim()
  return named === buildId ? head : undefined
}

/**
 * Push a commit onto the branch as a fast-forward of its parent. A failed push
 * is tried again after each of `spec.retrySeconds` while the remote head is
 * still the parent; a head that reads as the commit means the push landed
 * although its connection failed, and any other head means a concurrent
 * publication moved the branch, which is never overwritten. The push skips the
 * checkout's pre-push hook, which typechecks the checkout's sources: the
 * commit holds only the export built from them.
 * @param spec - The publication.
 * @param commit - The commit to push.
 * @param parent - The head the commit was made on.
 * @returns How many push attempts it took.
 */
function pushFastForward(spec: PublishSpec, commit: string, parent: string | undefined): number {
  for (let attempt = 1; ; attempt += 1) {
    const pushed = run(spec.repository, ['push', '--quiet', '--no-verify', spec.remote, `${commit}:refs/heads/${spec.branch}`])
    if (pushed.status === 0) return attempt
    let head: string | undefined | null = null
    try {
      head = listedHead(spec)
    } catch {
      // An unreachable remote leaves the head unread (null): the next attempt, if any, reads it again.
    }
    if (head === commit) return attempt
    if (head !== null && head !== parent) {
      throw new Error(`${spec.remote}/${spec.branch} moved to ${head ?? 'nothing'} while ${commit} was pushed onto ${parent ?? 'no parent'}: another publication won; run again to publish over it`)
    }
    const delay = spec.retrySeconds[attempt - 1]
    if (delay === undefined) throw new Error(`git push to ${spec.remote}/${spec.branch} failed ${String(attempt)} times: ${pushed.stderr}`)
    pause(delay)
  }
}

/**
 * Commit the export as the branch's next commit and push it as a fast-forward.
 * The export is staged through a temporary index, so the checkout's own index
 * and working tree are untouched, and every file is added whatever the
 * checkout's ignore rules say. `.nojekyll` is written first so GitHub Pages
 * serves the export's underscore directories as they are.
 * @param spec - The publication.
 * @returns What was published, or that the published tree already equals the export.
 */
export function publish(spec: PublishSpec): PublishResult {
  verifyExport(spec)
  writeFileSync(join(spec.outDir, '.nojekyll'), '')
  const buildId = exportBuildId(spec.outDir)
  const parent = remoteHead(spec)
  const scratch = mkdtempSync(join(tmpdir(), 'deck-pages-'))
  let tree: string
  try {
    const index = { GIT_INDEX_FILE: join(scratch, 'index') }
    git(spec.repository, [`--work-tree=${spec.outDir}`, 'add', '--all', '--force', '.'], index)
    tree = git(spec.repository, ['write-tree'], index)
  } finally {
    rmSync(scratch, { recursive: true, force: true })
  }
  if (parent !== undefined && git(spec.repository, ['rev-parse', `${parent}^{tree}`]) === tree) {
    return { state: 'unchanged', head: parent }
  }
  const subject = `deck: static export of ${spec.source}`
  const message = buildId === undefined ? subject : `${subject}\n\n${BUILD_TRAILER}: ${buildId}`
  const commit = git(spec.repository, ['commit-tree', tree, ...(parent === undefined ? [] : ['-p', parent]), '-m', message])
  if (spec.dryRun) return { state: 'dry-run', commit, parent }
  return { state: 'published', commit, parent, attempts: pushFastForward(spec, commit, parent) }
}

/**
 * The checkout's revision as the commit message names it: the commit, marked
 * when the deck's files differ from it.
 * @param repository - The checkout.
 * @returns `<sha>` or `<sha> with uncommitted changes under apps/command-deck`.
 */
function sourceRevision(repository: string): string {
  const sha = git(repository, ['rev-parse', 'HEAD'])
  const dirty = git(repository, ['status', '--porcelain', '--', 'apps/command-deck', ':(exclude)apps/command-deck/out']) !== ''
  return dirty ? `${sha} with uncommitted changes under apps/command-deck` : sha
}

/**
 * The base path GitHub serves a project site under: `/<repository name>`, read from the remote's URL.
 * @param repository - The checkout.
 * @param remote - The remote the Pages branch lives on.
 * @returns The base path.
 */
function projectBasePath(repository: string, remote: string): string {
  const name = /([^/:]+?)(?:\.git)?\/*$/.exec(git(repository, ['remote', 'get-url', remote]))?.[1]
  if (name === undefined) throw new Error(`cannot read a repository name from remote ${remote}: pass --base-path`)
  return `/${name}`
}

/**
 * Build the export as `deck-pages.yml` does, with the given build id.
 * @param repository - The checkout.
 * @param spec - The base path and feed to build for.
 * @param buildId - The build id, {@link inputsBuildId} of the checkout.
 */
function buildExport(repository: string, spec: Pick<PublishSpec, 'basePath' | 'feed'>, buildId: string): void {
  const result = spawnSync('pnpm', ['--dir', 'apps/command-deck', 'run', 'build'], {
    cwd: repository,
    stdio: 'inherit',
    env: {
      ...process.env,
      DECK_STATIC: '1',
      DECK_BUILD_ID: buildId,
      NEXT_PUBLIC_BASE_PATH: spec.basePath,
      NEXT_PUBLIC_FEED_URL: spec.feed,
      NEXT_TELEMETRY_DISABLED: '1',
    },
  })
  if (result.status !== 0) throw new Error(`the static export build exited ${String(result.status)}`)
}

/**
 * Resolve the command line into a publication, with every default stated.
 * @param argv - The arguments after the script.
 * @param repository - The checkout.
 * @returns The publication and whether to build first.
 */
export function resolveSpec(argv: readonly string[], repository: string): { spec: PublishSpec; build: boolean } {
  const { values } = parseArgs({
    args: [...argv],
    options: {
      'no-build': { type: 'boolean', default: false },
      'dry-run': { type: 'boolean', default: false },
      remote: { type: 'string', default: 'origin' },
      branch: { type: 'string', default: 'gh-pages' },
      'base-path': { type: 'string' },
      feed: { type: 'string', default: DEFAULT_FEED },
    },
    allowPositionals: false,
  })
  const basePath = (values['base-path'] ?? projectBasePath(repository, values.remote)).replace(/\/+$/, '')
  if (!basePath.startsWith('/')) throw new Error(`--base-path must start with /, got ${JSON.stringify(basePath)}`)
  return {
    build: !values['no-build'],
    spec: {
      repository,
      outDir: join(repository, 'apps', 'command-deck', 'out'),
      remote: values.remote,
      branch: values.branch,
      basePath,
      feed: values.feed.replace(/\/+$/, ''),
      source: sourceRevision(repository),
      dryRun: values['dry-run'],
      retrySeconds: PUSH_RETRY_SECONDS,
    },
  }
}

/** Build when asked and the branch lacks this export, publish, and say what happened. */
function main(): void {
  const repository = git(resolve(dirname(new URL(import.meta.url).pathname)), ['rev-parse', '--show-toplevel'])
  const { spec, build } = resolveSpec(process.argv.slice(2), repository)
  const target = `${spec.remote}/${spec.branch}`
  if (build) {
    const buildId = inputsBuildId(spec)
    const head = headWithBuild(spec, buildId)
    if (head !== undefined) {
      console.log(`publish-pages: ${target} at ${head} already holds the export of these inputs (build ${buildId}); nothing built or pushed`)
      return
    }
    buildExport(repository, spec, buildId)
  }
  const result = publish(spec)
  switch (result.state) {
    case 'unchanged':
      console.log(`publish-pages: ${target} at ${result.head} already holds this export; nothing pushed`)
      break
    case 'dry-run':
      console.log(`publish-pages: would push ${result.commit} (parent ${result.parent ?? 'none'}) to ${target}`)
      break
    case 'published':
      console.log(`publish-pages: pushed ${result.commit} (parent ${result.parent ?? 'none'}) to ${target} in ${String(result.attempts)} attempt(s)`)
      break
    default:
      result satisfies never
  }
}

if (process.argv[1] !== undefined && resolve(process.argv[1]) === new URL(import.meta.url).pathname) main()
