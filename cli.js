#!/usr/bin/env node
// Author: Minakus
const fs = require('node:fs');
const path = require('node:path');
const { parseArgs } = require('node:util');
const Wakelist = require('./core/all.js');

const MAX_FILES = 100000;
const HELP = `Usage: node cli.js <folder or .zip> [--json]
Lists commands that can start by themselves when you open, install or commit in a project.
Exit code: 0 nothing found, 1 something found, 2 could not run, or found nothing but could not read everything it needed.`;

// Links are named but never followed, so a project cannot lead the scan to other places on the disk.
function openFolder(folder) {
  const files = [];
  const notes = [];
  const links = [];
  let skipped = 0;
  let partial = false;
  const walk = (dir) => {
    let items;
    try { items = fs.readdirSync(path.join(folder, dir), { withFileTypes: true }); } catch (error) {
      partial = true;
      notes.push(`${dir || './'}: the folder could not be read (${error.code}).`);
      return;
    }
    for (const item of items) {
      const name = dir + item.name;
      if (item.isSymbolicLink()) links.push(name);
      else if (item.isDirectory()) {
        if (!Wakelist.skipFolder(name)) walk(`${name}/`);
        else if (item.name === 'node_modules') skipped++;
      }
      else if (item.isFile()) {
        const full = path.join(folder, name);
        if (files.length >= MAX_FILES) throw new Error(`The folder holds more than ${MAX_FILES} files. Choose a smaller one.`);
        files.push({ path: name, size: fs.statSync(full).size, read: () => fs.promises.readFile(full) });
      }
    }
  };
  walk('');
  if (!files.length && !links.length && !notes.length) throw new Error('That folder has no files in it.');
  if (links.length) notes.push(`${links.length} link(s) to other files or folders. They were not followed.`);
  if (skipped) notes.push('Files in node_modules, which holds downloaded packages.');
  return { files, links, partial, notes };
}

async function main(args) {
  const { values, positionals: [target, second] } = parseArgs({ args, allowPositionals: true, options: { json: { type: 'boolean' }, help: { type: 'boolean', short: 'h' } } });
  if (!target || values.help) {
    console.log(HELP);
    return values.help ? 0 : 2;
  }
  if (second !== undefined) throw new Error('Give one folder or ZIP at a time.');
  if (!fs.existsSync(target)) throw new Error(`Nothing at ${target}`);
  const isFolder = fs.statSync(target).isDirectory();
  const { files, ...rest } = isFolder ? openFolder(target) : await Wakelist.openZip(await fs.openAsBlob(target));
  const report = await Wakelist.scan(files, rest);
  const name = path.basename(path.resolve(target));
  console.log(values.json ? JSON.stringify({ name, ...report }, null, 2) : Wakelist.toText(name, report));
  if (report.findings.length) return 1;
  return report.partial || report.unread.length ? 2 : 0;
}

if (require.main === module) main(process.argv.slice(2)).then((code) => { process.exitCode = code; }, (error) => {
  console.error(`wakelist: ${error.message}`);
  process.exitCode = 2;
});

exports.openFolder = openFolder;
