const { createCanvas } = require('canvas');
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const assetsDir = path.join(__dirname, '../assets');

// Lumex brand color - teal/blue from the logo (matching the image: #1a5276)
const BRAND_COLOR = '#1a5276';

function drawLumexIcon(ctx, size, withCircle = true) {
  const centerX = size / 2;
  const centerY = size / 2;

  // Clear background (transparent)
  ctx.clearRect(0, 0, size, size);

  // Set the brand color
  ctx.fillStyle = BRAND_COLOR;
  ctx.strokeStyle = BRAND_COLOR;

  // Circle outline (if enabled)
  if (withCircle) {
    const circleRadius = size * 0.44;
    const lineWidth = size * 0.018;
    ctx.lineWidth = lineWidth;
    ctx.beginPath();
    ctx.arc(centerX, centerY, circleRadius, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Draw the 6-pointed asterisk matching the Lumex logo exactly
  // Looking at the original image:
  // - LEFT horizontal arm is LONG
  // - Upper-RIGHT and Lower-RIGHT diagonal arms are LONG
  // - Upper-LEFT and Lower-LEFT diagonal arms are SHORT (stubs)
  // - No right horizontal arm visible (just the diagonals)

  const longArmLength = size * 0.28;  // Left horizontal and diagonal right arms
  const shortArmLength = size * 0.15; // Diagonal left arms (stubs)
  const armWidth = size * 0.075;

  // Function to draw a rounded rectangle arm
  function drawArm(angle, length, width) {
    ctx.save();
    ctx.translate(centerX, centerY);
    ctx.rotate(angle);

    const halfWidth = width / 2;
    const radius = halfWidth;

    ctx.beginPath();
    // Draw rounded rectangle from center outward
    ctx.moveTo(0, -halfWidth);
    ctx.lineTo(length - radius, -halfWidth);
    ctx.arc(length - radius, 0, radius, -Math.PI/2, Math.PI/2);
    ctx.lineTo(0, halfWidth);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  // Based on the original Lumex logo image:
  // Left horizontal (180°) - LONG
  drawArm(Math.PI, longArmLength, armWidth);

  // Upper right diagonal (~300° / -60°) - LONG
  drawArm(-Math.PI / 3, longArmLength, armWidth);

  // Lower right diagonal (~60°) - LONG
  drawArm(Math.PI / 3, longArmLength, armWidth);

  // Upper left diagonal (~240° / -120°) - SHORT stub
  drawArm(-2 * Math.PI / 3, shortArmLength, armWidth);

  // Lower left diagonal (~120°) - SHORT stub
  drawArm(2 * Math.PI / 3, shortArmLength, armWidth);

  // Draw center hub to connect all arms
  ctx.beginPath();
  ctx.arc(centerX, centerY, armWidth * 0.6, 0, Math.PI * 2);
  ctx.fill();
}

function drawTrayIcon(ctx, size) {
  // For tray icons, we want a simpler version without the circle
  // and using a template-style design (will be black, macOS will handle coloring)
  const centerX = size / 2;
  const centerY = size / 2;

  ctx.clearRect(0, 0, size, size);
  ctx.fillStyle = '#000000';

  const longArmLength = size * 0.38;
  const shortArmLength = size * 0.22;
  const armWidth = size * 0.12;

  function drawArm(angle, length, width) {
    ctx.save();
    ctx.translate(centerX, centerY);
    ctx.rotate(angle);

    const halfWidth = width / 2;
    const radius = halfWidth;

    ctx.beginPath();
    ctx.moveTo(0, -halfWidth);
    ctx.lineTo(length - radius, -halfWidth);
    ctx.arc(length - radius, 0, radius, -Math.PI/2, Math.PI/2);
    ctx.lineTo(0, halfWidth);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  // Match the Lumex logo: left arm long, right diagonals long, left diagonals short
  // Left horizontal (180°) - LONG
  drawArm(Math.PI, longArmLength, armWidth);

  // Upper right diagonal (-60°) - LONG
  drawArm(-Math.PI / 3, longArmLength, armWidth);

  // Lower right diagonal (60°) - LONG
  drawArm(Math.PI / 3, longArmLength, armWidth);

  // Upper left diagonal (-120°) - SHORT stub
  drawArm(-2 * Math.PI / 3, shortArmLength, armWidth);

  // Lower left diagonal (120°) - SHORT stub
  drawArm(2 * Math.PI / 3, shortArmLength, armWidth);

  // Center hub
  ctx.beginPath();
  ctx.arc(centerX, centerY, armWidth * 0.5, 0, Math.PI * 2);
  ctx.fill();
}

// Generate main app icon (1024x1024 for high-res)
console.log('Generating main icon...');
const mainCanvas = createCanvas(1024, 1024);
const mainCtx = mainCanvas.getContext('2d');
drawLumexIcon(mainCtx, 1024, true);

const mainIconPath = path.join(assetsDir, 'icon.png');
fs.writeFileSync(mainIconPath, mainCanvas.toBuffer('image/png'));
console.log('Created icon.png');

// Generate various sizes for iconset (macOS .icns)
const iconsetDir = path.join(assetsDir, 'icon.iconset');
if (!fs.existsSync(iconsetDir)) {
  fs.mkdirSync(iconsetDir, { recursive: true });
}

const iconSizes = [16, 32, 64, 128, 256, 512, 1024];
for (const size of iconSizes) {
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext('2d');
  drawLumexIcon(ctx, size, true);

  fs.writeFileSync(path.join(iconsetDir, `icon_${size}x${size}.png`), canvas.toBuffer('image/png'));

  // Also create @2x versions
  if (size <= 512) {
    const canvas2x = createCanvas(size * 2, size * 2);
    const ctx2x = canvas2x.getContext('2d');
    drawLumexIcon(ctx2x, size * 2, true);
    fs.writeFileSync(path.join(iconsetDir, `icon_${size}x${size}@2x.png`), canvas2x.toBuffer('image/png'));
  }
}
console.log('Created iconset PNGs');

// Create .icns file using iconutil
try {
  execSync(`iconutil -c icns "${iconsetDir}" -o "${path.join(assetsDir, 'icon.icns')}"`, { stdio: 'inherit' });
  console.log('Created icon.icns');
} catch (e) {
  console.log('Failed to create .icns:', e.message);
}

// Generate Windows .ico (we'll create a multi-resolution PNG and use external tool or include sizes)
// For now, create a 256x256 PNG that can be converted
const icoCanvas = createCanvas(256, 256);
const icoCtx = icoCanvas.getContext('2d');
drawLumexIcon(icoCtx, 256, true);
fs.writeFileSync(path.join(assetsDir, 'icon-256.png'), icoCanvas.toBuffer('image/png'));
console.log('Created icon-256.png for Windows');

// Try to create .ico using sips (limited) or just copy the 256 PNG
// For proper .ico, we'd need a different tool, but electron-builder can use PNG
try {
  // Create multi-size ico by combining PNGs (simplified - just use 256)
  // In production, use a proper ico creator
  const ico16 = createCanvas(16, 16);
  drawLumexIcon(ico16.getContext('2d'), 16, true);
  const ico32 = createCanvas(32, 32);
  drawLumexIcon(ico32.getContext('2d'), 32, true);
  const ico48 = createCanvas(48, 48);
  drawLumexIcon(ico48.getContext('2d'), 48, true);

  fs.writeFileSync(path.join(assetsDir, 'icon-16.png'), ico16.toBuffer('image/png'));
  fs.writeFileSync(path.join(assetsDir, 'icon-32.png'), ico32.toBuffer('image/png'));
  fs.writeFileSync(path.join(assetsDir, 'icon-48.png'), ico48.toBuffer('image/png'));

  // electron-builder can use .png, so we'll keep icon.ico but also provide png
  console.log('Created Windows icon PNGs');
} catch (e) {
  console.log('Warning:', e.message);
}

// Generate tray icons (template style for macOS)
console.log('Generating tray icons...');

// macOS template icons (black on transparent, system handles the rest)
const trayTemplate = createCanvas(22, 22);
drawTrayIcon(trayTemplate.getContext('2d'), 22);
fs.writeFileSync(path.join(assetsDir, 'iconTemplate.png'), trayTemplate.toBuffer('image/png'));

const trayTemplate2x = createCanvas(44, 44);
drawTrayIcon(trayTemplate2x.getContext('2d'), 44);
fs.writeFileSync(path.join(assetsDir, 'iconTemplate@2x.png'), trayTemplate2x.toBuffer('image/png'));

console.log('Created macOS template icons');

// Linux/Windows tray icons (various sizes)
const traySizes = [16, 22, 24, 32, 48];
for (const size of traySizes) {
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext('2d');
  // For Windows/Linux tray, use the colored version without circle
  ctx.clearRect(0, 0, size, size);
  ctx.fillStyle = BRAND_COLOR;
  drawTrayIcon(ctx, size);
  // Re-apply color since drawTrayIcon uses black
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = BRAND_COLOR;
  ctx.fillRect(0, 0, size, size);

  fs.writeFileSync(path.join(assetsDir, `tray-icon-${size}.png`), canvas.toBuffer('image/png'));
}
console.log('Created Linux/Windows tray icons');

console.log('\nDone! All icons generated.');
