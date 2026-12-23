#!/usr/bin/env node
// Author: Minakus
const fs = require('node:fs');
const path = require('node:path');
const Wakelist = require('./core/all.js');

const MAX_FILES = 100000;
const HELP = `Usage: node cli.js <folder or .zip> [--json]
Lists commands that can start by themselves when you open, install or commit in a project.
Exit code: 0 nothing found, 1 something found, 2 could not run.`;

// Links are named but never followed, so a project cannot lead the scan to other places on the disk.
function openFolder(folder) {
  const files = [];
  const notes = [];
  const links = [];
  let skipped = 0;
  const walk = (dir) => {
    let items;
    try { items = fs.readdirSync(path.join(folder, dir), { withFileTypes: true }); } catch (error) {
      notes.push(`${dir}: the folder could not be read (${error.code}).`);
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
  if (links.length) notes.push(`${links.length} link(s) to other files or folders. They were not followed.`);
  if (skipped) notes.push('Files in node_modules, which holds downloaded packages.');
  return { files, links, notes };
}

async function main(args) {
  const [target] = args.filter((arg) => !arg.startsWith('--'));
  if (!target || args.includes('--help')) {
    console.log(HELP);
    return target || args.includes('--help') ? 0 : 2;
  }
  if (!fs.existsSync(target)) throw new Error(`Nothing at ${target}`);
  const isFolder = fs.statSync(target).isDirectory();
  const { files, ...rest } = isFolder ? openFolder(target) : await Wakelist.openZip(await fs.openAsBlob(target));
  const report = await Wakelist.scan(files, rest);
  const name = path.basename(path.resolve(target));
  console.log(args.includes('--json') ? JSON.stringify({ name, ...report }, null, 2) : Wakelist.toText(name, report));
  return report.findings.length ? 1 : 0;
}

if (require.main === module) main(process.argv.slice(2)).then((code) => { process.exitCode = code; }, (error) => {
  console.error(`wakelist: ${error.message}`);
  process.exitCode = 2;
});

exports.openFolder = openFolder;
