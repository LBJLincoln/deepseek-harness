/**
 * Publish the deck's static export to the repository's `gh-pages` branch from a checkout.
 *
 * [`deck-pages.yml`](../../../.github/workflows/deck-pages.yml) publishes the
 * export on every push of the deck's branch, but GitHub starts no workflow run
 * while Actions is disabled for the repository, and the Pages site then keeps
 * its last export. This script is the same publication run from a machine that
 * can push to the repository: it builds the export with the workflow's
 * environment (`--no-build` publishes the export already under `out/`), refuses
 * an export that does not name the base path and feed it is published for, and
 * pushes it to `gh-pages` as one commit whose parent is the branch's current
 * head. The push is therefore a fast-forward: it never rewrites the published
 * history, and a concurrent publication makes it fail instead of being lost.
 * An export whose tree equals the published one pushes nothing.
 *
 * Usage: `pnpm --dir apps/command-deck run pages:publish [--no-build] [--dry-run]`, with
 * `--remote` (`origin`), `--branch` (`gh-pages`), `--base-path` (`/<repository name>`) and
 * `--feed` ({@link DEFAULT_FEED}) to publish elsewhere.
 */
import { spawnSync } from 'node:child_process'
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
}

/** What a publication did. */
export type PublishResult =
  | { state: 'unchanged'; head: string }
  | { state: 'published'; commit: string; parent: string | undefined }
  | { state: 'dry-run'; commit: string; parent: string | undefined }

/**
 * Run one git command and return its trimmed standard output.
 * @param repository - The checkout to run in.
 * @param args - The git arguments.
 * @param env - Extra environment for the command.
 * @returns The command's standard output without its trailing newline.
 */
function git(repository: string, args: readonly string[], env: Readonly<Record<string, string>> = {}): string {
  const result = spawnSync('git', args, { cwd: repository, encoding: 'utf8', env: { ...process.env, ...env } })
  if (result.error !== undefined) throw result.error
  if (result.status !== 0) throw new Error(`git ${args.join(' ')} exited ${String(result.status)}: ${result.stderr.trim()}`)
  return result.stdout.trimEnd()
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
 * The branch's current head on the remote, fetched so it can be a parent.
 * @param spec - The publication.
 * @returns The head commit, or `undefined` when the remote has no such branch yet.
 */
function remoteHead(spec: PublishSpec): string | undefined {
  const listed = git(spec.repository, ['ls-remote', '--heads', spec.remote, `refs/heads/${spec.branch}`])
  const head = listed.split('\t')[0]
  if (head === undefined || head === '') return undefined
  git(spec.repository, ['fetch', '--quiet', '--no-tags', spec.remote, `refs/heads/${spec.branch}`])
  return head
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
  const commit = git(spec.repository, [
    'commit-tree', tree, ...(parent === undefined ? [] : ['-p', parent]), '-m', `deck: static export of ${spec.source}`,
  ])
  if (spec.dryRun) return { state: 'dry-run', commit, parent }
  git(spec.repository, ['push', '--quiet', spec.remote, `${commit}:refs/heads/${spec.branch}`])
  return { state: 'published', commit, parent }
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
 * Build the export exactly as `deck-pages.yml` does.
 * @param repository - The checkout.
 * @param spec - The base path and feed to build for.
 */
function buildExport(repository: string, spec: Pick<PublishSpec, 'basePath' | 'feed'>): void {
  const result = spawnSync('pnpm', ['--dir', 'apps/command-deck', 'run', 'build'], {
    cwd: repository,
    stdio: 'inherit',
    env: {
      ...process.env,
      DECK_STATIC: '1',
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
    },
  }
}

/** Build when asked, publish, and say what happened. */
function main(): void {
  const repository = git(resolve(dirname(new URL(import.meta.url).pathname)), ['rev-parse', '--show-toplevel'])
  const { spec, build } = resolveSpec(process.argv.slice(2), repository)
  if (build) buildExport(repository, spec)
  const result = publish(spec)
  switch (result.state) {
    case 'unchanged':
      console.log(`publish-pages: ${spec.remote}/${spec.branch} at ${result.head} already holds this export; nothing pushed`)
      break
    case 'dry-run':
      console.log(`publish-pages: would push ${result.commit} (parent ${result.parent ?? 'none'}) to ${spec.remote}/${spec.branch}`)
      break
    case 'published':
      console.log(`publish-pages: pushed ${result.commit} (parent ${result.parent ?? 'none'}) to ${spec.remote}/${spec.branch}`)
      break
    default:
      result satisfies never
  }
}

if (process.argv[1] !== undefined && resolve(process.argv[1]) === new URL(import.meta.url).pathname) main()
