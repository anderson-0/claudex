// Creates a simple placeholder PNG icon for development
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

function createPNG(width, height, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  // IHDR
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;  // bit depth
  ihdr[9] = 6;  // RGBA
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace

  const ihdrChunk = createChunk('IHDR', ihdr);

  // IDAT - add filter byte to each row
  const rowBytes = width * 4 + 1;
  const filtered = Buffer.alloc(height * rowBytes);
  for (let y = 0; y < height; y++) {
    filtered[y * rowBytes] = 0; // no filter
    rgba.copy(filtered, y * rowBytes + 1, y * width * 4, (y + 1) * width * 4);
  }

  const compressed = zlib.deflateSync(filtered);
  const idatChunk = createChunk('IDAT', compressed);

  // IEND
  const iendChunk = createChunk('IEND', Buffer.alloc(0));

  return Buffer.concat([signature, ihdrChunk, idatChunk, iendChunk]);
}

function createChunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);

  const typeBuffer = Buffer.from(type, 'ascii');
  const crcData = Buffer.concat([typeBuffer, data]);

  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(crcData), 0);

  return Buffer.concat([length, typeBuffer, data, crc]);
}

let crcTable = null;
function getCRCTable() {
  if (crcTable) return crcTable;
  crcTable = [];
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let j = 0; j < 8; j++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    crcTable[i] = c >>> 0;
  }
  return crcTable;
}

function crc32(data) {
  let crc = 0xffffffff;
  const table = getCRCTable();
  for (let i = 0; i < data.length; i++) {
    crc = table[(crc ^ data[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

// Create a simple icon with two bars
function createIconData(size) {
  const rgba = Buffer.alloc(size * size * 4);

  const barWidth = Math.floor(size * 0.2);
  const barSpacing = Math.floor(size * 0.15);
  const barHeight = Math.floor(size * 0.7);
  const startY = Math.floor((size - barHeight) / 2);
  const leftBarX = Math.floor((size - (barWidth * 2 + barSpacing)) / 2);
  const rightBarX = leftBarX + barWidth + barSpacing;

  // Fill left bar (green - session)
  const fillPercent = 0.6;
  const fillHeight = Math.floor(barHeight * fillPercent);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;

      // Check left bar
      const inLeftBar = x >= leftBarX && x < leftBarX + barWidth &&
                        y >= startY && y < startY + barHeight;

      // Check right bar
      const inRightBar = x >= rightBarX && x < rightBarX + barWidth &&
                         y >= startY && y < startY + barHeight;

      if (inLeftBar) {
        const barY = y - startY;
        const fillStart = barHeight - fillHeight;
        if (barY >= fillStart) {
          // Green fill
          rgba[idx] = 52;
          rgba[idx + 1] = 199;
          rgba[idx + 2] = 89;
          rgba[idx + 3] = 255;
        } else {
          // Gray background
          rgba[idx] = 100;
          rgba[idx + 1] = 100;
          rgba[idx + 2] = 100;
          rgba[idx + 3] = 150;
        }
      } else if (inRightBar) {
        const barY = y - startY;
        const rightFillPercent = 0.35;
        const rightFillHeight = Math.floor(barHeight * rightFillPercent);
        const fillStart = barHeight - rightFillHeight;
        if (barY >= fillStart) {
          // Blue fill
          rgba[idx] = 0;
          rgba[idx + 1] = 122;
          rgba[idx + 2] = 255;
          rgba[idx + 3] = 255;
        } else {
          // Gray background
          rgba[idx] = 100;
          rgba[idx + 1] = 100;
          rgba[idx + 2] = 100;
          rgba[idx + 3] = 150;
        }
      } else {
        // Transparent
        rgba[idx] = 0;
        rgba[idx + 1] = 0;
        rgba[idx + 2] = 0;
        rgba[idx + 3] = 0;
      }
    }
  }

  return rgba;
}

// Create template icon (black with alpha for macOS)
function createTemplateIconData(size) {
  const rgba = Buffer.alloc(size * size * 4);

  const barWidth = Math.floor(size * 0.25);
  const barSpacing = Math.floor(size * 0.2);
  const barHeight = Math.floor(size * 0.8);
  const startY = Math.floor((size - barHeight) / 2);
  const leftBarX = Math.floor((size - (barWidth * 2 + barSpacing)) / 2);
  const rightBarX = leftBarX + barWidth + barSpacing;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;

      const inLeftBar = x >= leftBarX && x < leftBarX + barWidth &&
                        y >= startY && y < startY + barHeight;

      const inRightBar = x >= rightBarX && x < rightBarX + barWidth &&
                         y >= startY && y < startY + barHeight;

      if (inLeftBar || inRightBar) {
        // Black with full opacity for template
        rgba[idx] = 0;
        rgba[idx + 1] = 0;
        rgba[idx + 2] = 0;
        rgba[idx + 3] = 255;
      } else {
        // Transparent
        rgba[idx] = 0;
        rgba[idx + 1] = 0;
        rgba[idx + 2] = 0;
        rgba[idx + 3] = 0;
      }
    }
  }

  return rgba;
}

// Generate icons
const assetsDir = path.join(__dirname, '..', 'assets');

// Main icon (512x512)
const icon512 = createPNG(512, 512, createIconData(512));
fs.writeFileSync(path.join(assetsDir, 'icon.png'), icon512);
console.log('Created icon.png (512x512)');

// Template icons for macOS menu bar
const template22 = createPNG(22, 22, createTemplateIconData(22));
fs.writeFileSync(path.join(assetsDir, 'iconTemplate.png'), template22);
console.log('Created iconTemplate.png (22x22)');

const template44 = createPNG(44, 44, createTemplateIconData(44));
fs.writeFileSync(path.join(assetsDir, 'iconTemplate@2x.png'), template44);
console.log('Created iconTemplate@2x.png (44x44)');

console.log('\nPlaceholder icons created successfully!');
console.log('Note: Replace these with proper icons before release.');
