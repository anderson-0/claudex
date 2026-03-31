import { nativeImage, NativeImage } from 'electron';

export class TrayIconGenerator {
  private readonly width = 22;
  private readonly height = 22;

  /**
   * Generates a tray icon with two vertical bars showing usage levels
   * @param sessionPercent - Session usage percentage (0-100)
   * @param weeklyPercent - Weekly usage percentage (0-100)
   */
  generate(sessionPercent: number, weeklyPercent: number): NativeImage {
    // Create a canvas-like buffer for the icon
    // We'll create a simple two-bar meter

    const canvas = this.createIconBuffer(sessionPercent, weeklyPercent);
    return nativeImage.createFromBuffer(canvas, {
      width: this.width,
      height: this.height,
      scaleFactor: 2.0,
    });
  }

  private createIconBuffer(session: number, weekly: number): Buffer {
    // Create a simple PNG buffer with two vertical bars
    // This is a simplified approach - in production you'd use canvas or sharp

    const width = this.width * 2; // 2x for retina
    const height = this.height * 2;

    // Create RGBA buffer
    const buffer = Buffer.alloc(width * height * 4);

    const barWidth = 6;
    const barSpacing = 4;
    const barHeight = height - 4;
    const startY = 2;

    const sessionX = (width - (barWidth * 2 + barSpacing)) / 2;
    const weeklyX = sessionX + barWidth + barSpacing;

    const sessionFillHeight = Math.round((session / 100) * barHeight);
    const weeklyFillHeight = Math.round((weekly / 100) * barHeight);

    // Draw bars
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const idx = (y * width + x) * 4;

        // Check if in session bar area
        const inSessionBar =
          x >= sessionX &&
          x < sessionX + barWidth &&
          y >= startY &&
          y < startY + barHeight;

        // Check if in weekly bar area
        const inWeeklyBar =
          x >= weeklyX &&
          x < weeklyX + barWidth &&
          y >= startY &&
          y < startY + barHeight;

        if (inSessionBar) {
          const barY = y - startY;
          const fillStart = barHeight - sessionFillHeight;
          if (barY >= fillStart) {
            // Filled portion - use color based on percentage
            const color = this.getColorForPercent(session);
            buffer[idx] = color.r;
            buffer[idx + 1] = color.g;
            buffer[idx + 2] = color.b;
            buffer[idx + 3] = 255;
          } else {
            // Empty portion - gray
            buffer[idx] = 128;
            buffer[idx + 1] = 128;
            buffer[idx + 2] = 128;
            buffer[idx + 3] = 100;
          }
        } else if (inWeeklyBar) {
          const barY = y - startY;
          const fillStart = barHeight - weeklyFillHeight;
          if (barY >= fillStart) {
            // Filled portion
            const color = this.getColorForPercent(weekly);
            buffer[idx] = color.r;
            buffer[idx + 1] = color.g;
            buffer[idx + 2] = color.b;
            buffer[idx + 3] = 255;
          } else {
            // Empty portion - gray
            buffer[idx] = 128;
            buffer[idx + 1] = 128;
            buffer[idx + 2] = 128;
            buffer[idx + 3] = 100;
          }
        } else {
          // Transparent
          buffer[idx] = 0;
          buffer[idx + 1] = 0;
          buffer[idx + 2] = 0;
          buffer[idx + 3] = 0;
        }
      }
    }

    // Return as PNG - this is a raw buffer, we need to convert to PNG
    // For simplicity, we'll return a placeholder and use a pre-made icon
    // In production, use the 'sharp' or 'pngjs' library
    return this.createSimplePNG(buffer, width, height);
  }

  private getColorForPercent(percent: number): { r: number; g: number; b: number } {
    if (percent >= 90) {
      return { r: 255, g: 59, b: 48 }; // Red - critical
    } else if (percent >= 75) {
      return { r: 255, g: 149, b: 0 }; // Orange - warning
    } else if (percent >= 50) {
      return { r: 255, g: 204, b: 0 }; // Yellow - moderate
    } else {
      return { r: 52, g: 199, b: 89 }; // Green - good
    }
  }

  private createSimplePNG(rgba: Buffer, width: number, height: number): Buffer {
    // Minimal PNG encoder
    // PNG signature
    const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

    // IHDR chunk
    const ihdr = Buffer.alloc(13);
    ihdr.writeUInt32BE(width, 0);
    ihdr.writeUInt32BE(height, 4);
    ihdr[8] = 8; // bit depth
    ihdr[9] = 6; // color type (RGBA)
    ihdr[10] = 0; // compression
    ihdr[11] = 0; // filter
    ihdr[12] = 0; // interlace

    const ihdrChunk = this.createChunk('IHDR', ihdr);

    // IDAT chunk (image data)
    // Add filter byte (0) to start of each row
    const filteredData = Buffer.alloc(height * (1 + width * 4));
    for (let y = 0; y < height; y++) {
      filteredData[y * (1 + width * 4)] = 0; // No filter
      rgba.copy(
        filteredData,
        y * (1 + width * 4) + 1,
        y * width * 4,
        (y + 1) * width * 4
      );
    }

    // Compress with zlib (we'll use a simple store method)
    const zlib = require('zlib');
    const compressed = zlib.deflateSync(filteredData);
    const idatChunk = this.createChunk('IDAT', compressed);

    // IEND chunk
    const iendChunk = this.createChunk('IEND', Buffer.alloc(0));

    return Buffer.concat([signature, ihdrChunk, idatChunk, iendChunk]);
  }

  private createChunk(type: string, data: Buffer): Buffer {
    const length = Buffer.alloc(4);
    length.writeUInt32BE(data.length, 0);

    const typeBuffer = Buffer.from(type, 'ascii');
    const crcData = Buffer.concat([typeBuffer, data]);

    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(this.crc32(crcData), 0);

    return Buffer.concat([length, typeBuffer, data, crc]);
  }

  private crc32(data: Buffer): number {
    let crc = 0xffffffff;
    const table = this.getCRC32Table();

    for (let i = 0; i < data.length; i++) {
      crc = table[(crc ^ data[i]) & 0xff] ^ (crc >>> 8);
    }

    return (crc ^ 0xffffffff) >>> 0;
  }

  private crc32Table: number[] | null = null;

  private getCRC32Table(): number[] {
    if (this.crc32Table) return this.crc32Table;

    this.crc32Table = [];
    for (let i = 0; i < 256; i++) {
      let c = i;
      for (let j = 0; j < 8; j++) {
        c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      }
      this.crc32Table[i] = c >>> 0;
    }
    return this.crc32Table;
  }
}
