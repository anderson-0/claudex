const { createCanvas, loadImage } = require('canvas');
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const assetsDir = path.join(__dirname, '../assets');
const sourceLogo = path.join(assetsDir, 'logo.png');

async function generateIcons() {
  console.log('Loading source logo...');
  const logo = await loadImage(sourceLogo);

  // Generate main app icon (1024x1024)
  console.log('Generating main icon...');
  const mainCanvas = createCanvas(1024, 1024);
  const mainCtx = mainCanvas.getContext('2d');
  mainCtx.drawImage(logo, 0, 0, 1024, 1024);
  fs.writeFileSync(path.join(assetsDir, 'icon.png'), mainCanvas.toBuffer('image/png'));
  console.log('Created icon.png');

  // Generate iconset for macOS .icns
  const iconsetDir = path.join(assetsDir, 'icon.iconset');
  if (!fs.existsSync(iconsetDir)) {
    fs.mkdirSync(iconsetDir, { recursive: true });
  }

  const iconSizes = [16, 32, 64, 128, 256, 512, 1024];
  for (const size of iconSizes) {
    const canvas = createCanvas(size, size);
    const ctx = canvas.getContext('2d');
    ctx.drawImage(logo, 0, 0, size, size);
    fs.writeFileSync(path.join(iconsetDir, `icon_${size}x${size}.png`), canvas.toBuffer('image/png'));

    // Create @2x versions
    if (size <= 512) {
      const canvas2x = createCanvas(size * 2, size * 2);
      const ctx2x = canvas2x.getContext('2d');
      ctx2x.drawImage(logo, 0, 0, size * 2, size * 2);
      fs.writeFileSync(path.join(iconsetDir, `icon_${size}x${size}@2x.png`), canvas2x.toBuffer('image/png'));
    }
  }
  console.log('Created iconset PNGs');

  // Create .icns file
  try {
    execSync(`iconutil -c icns "${iconsetDir}" -o "${path.join(assetsDir, 'icon.icns')}"`, { stdio: 'inherit' });
    console.log('Created icon.icns');
  } catch (e) {
    console.log('Failed to create .icns:', e.message);
  }

  // Generate Windows icon sizes
  const winSizes = [16, 32, 48, 256];
  for (const size of winSizes) {
    const canvas = createCanvas(size, size);
    const ctx = canvas.getContext('2d');
    ctx.drawImage(logo, 0, 0, size, size);
    fs.writeFileSync(path.join(assetsDir, `icon-${size}.png`), canvas.toBuffer('image/png'));
  }
  console.log('Created Windows icon PNGs');

  // Generate tray icons
  console.log('Generating tray icons...');

  // For macOS template icons, we need to extract just the symbol (no circle) in black
  // We'll create a version that works as a template
  const traySizes = [16, 22, 24, 32, 48];

  // macOS template icons (22x22 and 44x44)
  const template22 = createCanvas(22, 22);
  const ctx22 = template22.getContext('2d');
  ctx22.drawImage(logo, 0, 0, 22, 22);
  // Convert to grayscale/black for template
  const imageData22 = ctx22.getImageData(0, 0, 22, 22);
  for (let i = 0; i < imageData22.data.length; i += 4) {
    // If pixel has some opacity, make it black
    if (imageData22.data[i + 3] > 0) {
      imageData22.data[i] = 0;     // R
      imageData22.data[i + 1] = 0; // G
      imageData22.data[i + 2] = 0; // B
    }
  }
  ctx22.putImageData(imageData22, 0, 0);
  fs.writeFileSync(path.join(assetsDir, 'iconTemplate.png'), template22.toBuffer('image/png'));

  const template44 = createCanvas(44, 44);
  const ctx44 = template44.getContext('2d');
  ctx44.drawImage(logo, 0, 0, 44, 44);
  const imageData44 = ctx44.getImageData(0, 0, 44, 44);
  for (let i = 0; i < imageData44.data.length; i += 4) {
    if (imageData44.data[i + 3] > 0) {
      imageData44.data[i] = 0;
      imageData44.data[i + 1] = 0;
      imageData44.data[i + 2] = 0;
    }
  }
  ctx44.putImageData(imageData44, 0, 0);
  fs.writeFileSync(path.join(assetsDir, 'iconTemplate@2x.png'), template44.toBuffer('image/png'));
  console.log('Created macOS template icons');

  // Linux/Windows tray icons (colored)
  for (const size of traySizes) {
    const canvas = createCanvas(size, size);
    const ctx = canvas.getContext('2d');
    ctx.drawImage(logo, 0, 0, size, size);
    fs.writeFileSync(path.join(assetsDir, `tray-icon-${size}.png`), canvas.toBuffer('image/png'));
  }
  console.log('Created Linux/Windows tray icons');

  console.log('\nDone! All icons generated from logo.png');
}

generateIcons().catch(console.error);
