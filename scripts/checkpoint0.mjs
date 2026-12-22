import { constants, lstatSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { createContext, requireThat, source } from './checkpoint-common.mjs';

const workshopBranch = 'refs/heads/checkpoint/01-develop';
const skillsSource = 'https://github.com/theomonfort/skills.git';
const skillsRevision = 'a8f7e7c092d3ed3e45860d416aec32fb115a4e21';
const bundledSkills = ['github-issues', 'hands-on-helper'];
const externalSkills = ['grill-me', 'md-slides-creator', 'prototyper'];
const instructions = ['.github/copilot-instructions.md', '.github/instructions/frontend.instructions.md'];
const mcpPath = '.mcp.json';

function importFiles(git, plan, commit, from, to = from) {
  const entries = git(['ls-tree', '-rz', commit, '--', from]).stdout.split('\0').filter(Boolean);
  requireThat(entries.length, `Missing canonical path: ${from}`);
  for (const entry of entries) {
    const [metadata, path] = entry.split('\t');
    const [mode, type, object] = metadata.split(' ');
    requireThat(mode === '100644' && type === 'blob' &&
      (path === from || path.startsWith(`${from}/`)) &&
      path.split('/').every((part) => /^[\w.-]+$/.test(part) && part !== '.' && part !== '..'),
    `Unexpected canonical entry: ${entry}`);
    const target = to + path.slice(from.length);
    requireThat(!plan.has(target), `Duplicate workshop path: ${target}`);
    plan.set(target, git(['cat-file', 'blob', object]).stdout);
  }
}

function mcpConfig(contents, path) {
  try { return JSON.parse(contents); }
  catch { throw new Error(`Invalid JSON in ${path}.`); }
}

function targetState(root, path) {
  const ancestors = path.split('/').slice(0, -1);
  for (let count = 1; count <= ancestors.length; count++) {
    const directory = ancestors.slice(0, count).join('/');
    const stat = lstatSync(join(root, directory), { throwIfNoEntry: false });
    if (!stat) return;
    requireThat(stat.isDirectory(), `Not a regular directory: ${directory}`);
  }
  const stat = lstatSync(join(root, path), { throwIfNoEntry: false });
  if (!stat) return;
  requireThat(stat.isFile() && stat.nlink === 1, `Not a regular file or has multiple hard links: ${path}`);
  return readFileSync(join(root, path));
}

function main() {
  if (process.argv.length === 3 && ['--help', '-h'].includes(process.argv[2])) {
    console.log('Usage: ./checkpoint0\nCopy workshop MCP settings, skills and instructions into the current working tree.');
    return;
  }
  requireThat(process.argv.length === 2, 'Usage: ./checkpoint0');
  const [major, minor] = process.versions.node.split('.').map(Number);
  requireThat(major > 22 || (major === 22 && minor >= 12), 'Node.js 22.12+ is required.');
  const cwd = realpathSync(process.cwd());
  const root = realpathSync(createContext(cwd).git(['rev-parse', '--show-toplevel']).text);
  const { git, fetch } = createContext(root);
  requireThat(git(['config', '--bool', '--get', 'core.sparseCheckout'], [0, 1]).text !== 'true',
    'Use a full checkout, not a sparse checkout.');
  requireThat(!git(['ls-files', '--unmerged']).text, 'Resolve existing Git conflicts first.');

  const workshop = fetch(source, workshopBranch);
  const skills = fetch(skillsSource, skillsRevision);
  requireThat(skills === skillsRevision, 'Canonical skill revision mismatch.');
  const plan = new Map();
  for (const path of ['.agents/skills/LICENSE', ...instructions]) importFiles(git, plan, workshop, path);
  for (const name of bundledSkills) importFiles(git, plan, workshop, `.agents/skills/${name}`);
  for (const name of externalSkills) importFiles(git, plan, skills, `skills/${name}`, `.agents/skills/${name}`);
  for (const name of [...bundledSkills, ...externalSkills]) {
    requireThat(plan.has(`.agents/skills/${name}/SKILL.md`), `Missing canonical skill definition: ${name}`);
  }
  requireThat(plan.get('.agents/skills/LICENSE') === git(['show', `${skills}:LICENSE`]).stdout,
    'Canonical skill licenses no longer match.');
  const { mcpServers } = mcpConfig(git(['show', `${workshop}:${mcpPath}`]).stdout, 'canonical .mcp.json');
  requireThat(mcpServers?.context7?.type === 'http' && mcpServers.context7.url === 'https://mcp.context7.com/mcp',
    'The canonical Context7 server has changed.');
  const config = { mcpServers: {
    context7: mcpServers.context7,
    excalidraw: { type: 'http', url: 'https://mcp.excalidraw.com/mcp' },
  } };
  plan.set(mcpPath, `${JSON.stringify(config, null, 2)}\n`);

  const tracked = new Set([
    ...git(['ls-tree', '-rz', '--name-only', 'HEAD']).stdout.split('\0'),
    ...git(['ls-files', '-z']).stdout.split('\0'),
  ]);
  const changes = [];
  for (const [path, contents] of plan) {
    const current = targetState(root, path);
    if (!current) {
      requireThat(!tracked.has(path), `Not restoring a locally deleted file: ${path}`);
      requireThat(git(['check-ignore', '--quiet', '--', path], [0, 1]).status === 1, `Target is ignored: ${path}`);
    } else if (current.equals(Buffer.from(contents))) {
      continue;
    } else if (path === mcpPath) {
      const existing = mcpConfig(current, mcpPath);
      if (isDeepStrictEqual(existing, config)) continue;
      requireThat(isDeepStrictEqual(existing, { mcpServers: {} }) &&
        git(['diff', '--quiet', '--', mcpPath], [0, 1]).status === 0 &&
        git(['diff', '--cached', '--quiet', '--', mcpPath], [0, 1]).status === 0,
      `Existing settings differ in ${path}. Back them up or merge the workshop servers manually.`);
    } else {
      throw new Error(`Existing file differs: ${path}. Back it up or reconcile it before rerunning.`);
    }
    changes.push({ path, contents, current });
  }

  for (const { path, contents, current } of changes) {
    const destination = join(root, path);
    if (current) {
      requireThat(targetState(root, path)?.equals(current), `File changed during import: ${path}`);
      writeFileSync(destination, contents, { flag: constants.O_WRONLY | constants.O_TRUNC | constants.O_NOFOLLOW });
    } else {
      requireThat(!targetState(root, path), `File appeared during import: ${path}`);
      mkdirSync(dirname(destination), { recursive: true });
      writeFileSync(destination, contents, { flag: 'wx' });
    }
  }
  console.log(changes.length ? `Checkpoint 0: ${changes.length} workshop files ready in the working tree.` :
    'Checkpoint 0: workshop files are already up to date.');
}

try { main(); }
catch (error) {
  console.error(`Checkpoint 0: ${error.message}`);
  console.error('Inspect git status before retrying. No changes were staged.');
  process.exitCode = 1;
}
