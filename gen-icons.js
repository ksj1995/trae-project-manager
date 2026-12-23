const fs = require('fs');
const path = require('path');

const COLORS = {
  e5534b: '红',
  e08a2b: '橙',
  d9a521: '琥珀',
  d6c227: '黄',
  '3fa45b': '绿',
  '26a69a': '青',
  '2ba3d9': '天蓝',
  '4b8bf5': '蓝',
  '5c6bc0': '靛',
  a371f7: '紫',
  e15a97: '粉',
  '8b949e': '灰',
};

const dir = path.join(__dirname, 'assets');
fs.mkdirSync(dir, { recursive: true });

for (const hex of Object.keys(COLORS)) {
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" width="16" height="16">` +
    `<path fill="#${hex}" d="M1.2 2.6c0-.77.63-1.4 1.4-1.4h3.1c.37 0 .73.15 1 .41L8 2.9h5c.77 0 1.4.63 1.4 1.4v8.1c0 .77-.63 1.4-1.4 1.4H2.6c-.77 0-1.4-.63-1.4-1.4V2.6Z"/>` +
    `</svg>`;
  fs.writeFileSync(path.join(dir, `folder-${hex}.svg`), svg, 'utf8');
}
console.log('generated', Object.keys(COLORS).length, 'icons');
