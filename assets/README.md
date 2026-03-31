# Assets

Place the following icon files here:

- `icon.png` - 512x512 PNG icon for Linux
- `icon.icns` - macOS icon bundle
- `icon.ico` - Windows icon
- `iconTemplate.png` - 22x22 macOS menu bar template icon (will be treated as template)
- `iconTemplate@2x.png` - 44x44 Retina version

For macOS template icons, use black/white with transparency. The system will handle dark/light mode automatically.

## Creating icons

You can use tools like:
- ImageMagick: `convert icon.png -resize 512x512 icon.png`
- iconutil (macOS): `iconutil -c icns icon.iconset`
- png2ico: `png2ico icon.ico icon.png`
