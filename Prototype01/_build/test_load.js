try {
  const fs = require('fs');
  const path = require('path');
  console.log('node ok');
  const sandbox = { window: {} };
  function loadFile(p) {
    const code = fs.readFileSync(path.join(__dirname, p), 'utf8');
    const fn = new Function('window', code);
    fn(sandbox.window);
  }
  loadFile('assets.js');
  console.log('assets loaded, ASSETS keys:', Object.keys(sandbox.window.ASSETS).length);
  loadFile('levels.js');
  console.log('levels loaded, levels:', sandbox.window.Game.levels.list.length);
} catch (e) {
  console.error('ERROR:', e.message);
  console.error(e.stack);
  process.exit(2);
}
