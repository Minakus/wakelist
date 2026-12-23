// Author: Minakus
// Writes examples/demo-repo.zip from demo-files.js.
const fs = require('node:fs');
const path = require('node:path');
const { makeZip } = require('../tests/helpers.js');
require('./demo-files.js');

const entries = Object.entries(Wakelist.demoFiles).map(([name, content]) => [`take-home-exercise/${name}`, content]);
fs.writeFileSync(path.join(__dirname, 'demo-repo.zip'), makeZip(entries));
