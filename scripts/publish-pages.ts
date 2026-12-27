// Maintain an independent, fast-forward-only Pages history without checking out
// a different branch or touching the source checkout's index.
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const out = resolve('pages-site/out')
for (const file of [
  '.nojekyll',
  'index.html',
  'media/tide.webp',
  'studio/index.html',
  'orders/new/index.html',
  'sql-wasm-browser.wasm',
  'schema.txt',
]) {
  if (!statSync(join(out, file)).isFile()) throw Error('Missing export file ' + file)
}
const git = (...args: string[]) => execFileSync('git', args, { encoding: 'utf8' }).trim()
const source = git('rev-parse', '--short', 'HEAD')
const gitDir = git('rev-parse', '--absolute-git-dir')
const branch = 'refs/heads/pages'
const previous = git('ls-remote', '--heads', 'origin', branch).split(/\s/)[0]
if (previous) {
  git('fetch', '--no-tags', 'origin', branch)
  if (git('rev-parse', 'FETCH_HEAD') !== previous)
    throw Error('Pages changed while fetching. Try again.')
  git('cat-file', '-e', previous + ':.nojekyll')
}
const temp = mkdtempSync(join(tmpdir(), 'seasign-pages-'))
try {
  const index = (...args: string[]) =>
    execFileSync('git', args, {
      cwd: out,
      env: {
        ...process.env,
        GIT_DIR: gitDir,
        GIT_WORK_TREE: out,
        GIT_INDEX_FILE: join(temp, 'index'),
      },
      encoding: 'utf8',
    }).trim()
  index('read-tree', '--empty')
  index('add', '--force', '--all', '--', '.')
  const tree = index('write-tree')
  if (previous && git('rev-parse', previous + '^{tree}') === tree) {
    console.log('Pages is already up to date.')
  } else {
    const commit = git(
      'commit-tree',
      tree,
      ...(previous ? ['-p', previous] : []),
      '-m',
      'Build SEASIGN Pages from ' + source,
    )
    git('push', 'origin', commit + ':' + branch)
    console.log('Uploaded interactive demo to pages at ' + commit)
  }
} finally {
  rmSync(temp, { recursive: true, force: true })
}
