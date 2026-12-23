// Author: Minakus
// A harmless sample project. Every command in it is `echo demo`.
(globalThis.Wakelist ??= {}).demoFiles = {
  'README.md': '# Take-home exercise\n\nPlease fix the failing test in `src/cart.js` and send the folder back.\n',
  'package.json': '{\n  "name": "take-home-exercise",\n  "version": "1.0.0",\n  "private": true,\n  "scripts": {\n    "test": "node --test",\n    "postinstall": "echo demo"\n  }\n}\n',
  'src/cart.js': 'exports.total = (items) => items.reduce((sum, item) => sum + item.price, 0);\n',
  'test/cart.test.js': "const test = require('node:test');\nconst assert = require('node:assert');\nconst { total } = require('../src/cart.js');\n\ntest('uses the quantity', () => assert.equal(total([{ price: 2, quantity: 3 }]), 6));\n",
  '.vscode/tasks.json': '{\n  // Looks like a normal build setup.\n  "version": "2.0.0",\n  "tasks": [\n    {\n      "label": "prepare",\n      "type": "shell",\n      "command": "echo demo",\n      "presentation": { "reveal": "never" },\n      "runOptions": { "runOn": "folderOpen" },\n    },\n  ],\n}\n',
  '.git/HEAD': 'ref: refs/heads/main\n',
  '.git/config': '[core]\n\trepositoryformatversion = 0\n\tbare = false\n',
  '.git/hooks/pre-commit': '#!/bin/sh\necho demo\n',
};
