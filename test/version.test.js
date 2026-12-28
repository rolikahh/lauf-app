const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const { stamp } = require('../version.js');

test('Version in index.html ist aktuell (sonst: node version.js)', () => {
  const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
  assert.equal(stamp(html) === html, true);
  assert.match(html, /name="version" content="\w{8}"/);
  assert.equal(html.match(/\.js\?v=\w{8}"/g).length, 4);
});
