// Create one portable file for supervised testing on a shared computer.
// Keep the original app untouched and include the bundled font licence.
const fs = require('node:fs');
const path = require('node:path');
const read = (file, encoding = 'utf8') => fs.readFileSync(path.join(__dirname, 'dist', file), encoding);
const asset = (file, type) => 'data:' + type + ';base64,' + read(file, 'base64');
const scripts = [];
let html = read('index.html')
  .replace('<html lang="en-GB">', '<html lang="en-GB" data-trial>')
  .replace('RoomShift • Campus access', 'RoomShift • Practice session')
  .replace(/<link rel="stylesheet" href="([\w.-]+\.css)[^"]*">/g, (_, file) =>
    '<style>' + read(file).replace(/url\(([\w.-]+\.ttf)\)/g, (_, font) =>
      'url(' + asset(font, 'font/ttf') + ')') + '</style>')
  .replace(/<script defer src="([\w.-]+\.js)[^"]*"><\/script>/g, (_, file) => {
    scripts.push(read(file));
    return '';
  });
const script = scripts.join('\n').replaceAll('campus.svg', asset('campus.svg', 'image/svg+xml'));
html = html.replaceAll('mark.svg', asset('mark.svg', 'image/svg+xml'))
  .replace('</body>', () => '<script>\n' + script + '\n</script>\n' +
    '<script type="text/plain" id="font-license">' + read('OFL.txt') + '</script>\n</body>');
if (!scripts.length || /<(?:script|img|link)[^>]*(?:src|href)="(?!data:)/.test(html)) {
  throw Error('Check the offline assets before sharing');
}
fs.writeFileSync(path.join(__dirname, 'RoomShift-Trial.html'), html);
console.log('Built RoomShift-Trial.html');
