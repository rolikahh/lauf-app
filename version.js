/* Vor jedem Veröffentlichen ausführen: node version.js
   Trägt eine Prüfsumme des Codes als Version in index.html ein, damit Handys neue Versionen erkennen. */
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const file = name => path.join(__dirname, name);

function stamp(html) {
  const plain = html.replace(/(name="version" content=")[^"]*/, '$1').replace(/\.js\?v=\w*/g, '.js');
  const hash = crypto.createHash('sha256').update(plain);
  for (const name of ['app.js', 'tracker.js', 'demo.js', 'spotify.js']) hash.update(fs.readFileSync(file(name)));
  const v = hash.digest('hex').slice(0, 8);
  return plain.replace(/(name="version" content=")/, `$1${v}`).replace(/(src="\w+\.js)"/g, `$1?v=${v}"`);
}
if (require.main === module) fs.writeFileSync(file('index.html'), stamp(fs.readFileSync(file('index.html'), 'utf8')));
module.exports = { stamp };
