// Reads an image's displayed size from its header, and whether its EXIF data
// carries a GPS location.

function exif(buf, start) {
  const result = { rotated: false, gps: false };
  if (buf.toString('latin1', start, start + 4) !== 'Exif') return result;
  const tiff = start + 6;
  const le = buf.toString('latin1', tiff, tiff + 2) === 'II';
  const u16 = (at) => (le ? buf.readUInt16LE(at) : buf.readUInt16BE(at));
  const u32 = (at) => (le ? buf.readUInt32LE(at) : buf.readUInt32BE(at));
  const ifd = tiff + u32(tiff + 4);
  for (let i = 0; i < u16(ifd); i++) {
    const entry = ifd + 2 + i * 12;
    if (u16(entry) === 0x0112) result.rotated = u16(entry + 8) >= 5;
    if (u16(entry) === 0x8825) result.gps = true;
  }
  return result;
}

function jpeg(buf) {
  let at = 2;
  let meta = { rotated: false, gps: false };
  while (at + 9 < buf.length) {
    if (buf[at] !== 0xff) return null;
    const marker = buf[at + 1];
    if (marker === 0xff) {
      at += 1;
      continue;
    }
    const length = buf.readUInt16BE(at + 2);
    if (marker === 0xe1) {
      const found = exif(buf, at + 4);
      meta = { rotated: meta.rotated || found.rotated, gps: meta.gps || found.gps };
    }
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
      const height = buf.readUInt16BE(at + 5);
      const width = buf.readUInt16BE(at + 7);
      return meta.rotated ? { width: height, height: width, gps: meta.gps } : { width, height, gps: meta.gps };
    }
    at += 2 + length;
  }
  return null;
}

function webp(buf) {
  const kind = buf.toString('latin1', 12, 16);
  if (kind === 'VP8X') return { width: 1 + buf.readUIntLE(24, 3), height: 1 + buf.readUIntLE(27, 3) };
  if (kind === 'VP8 ') return { width: buf.readUInt16LE(26) & 0x3fff, height: buf.readUInt16LE(28) & 0x3fff };
  if (kind === 'VP8L') {
    const bits = buf.readUInt32LE(21);
    return { width: 1 + (bits & 0x3fff), height: 1 + ((bits >> 14) & 0x3fff) };
  }
  return null;
}

function svg(buf) {
  const head = buf.toString('utf8', 0, 4096);
  const box = head.match(/viewBox="\s*[-\d.]+[\s,]+[-\d.]+[\s,]+([\d.]+)[\s,]+([\d.]+)/);
  return box ? { width: Number(box[1]), height: Number(box[2]) } : null;
}

export function imageInfo(buf, name) {
  try {
    if (/\.svg$/i.test(name)) return svg(buf);
    if (buf.readUInt32BE(0) === 0x89504e47) return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
    if (buf.readUInt16BE(0) === 0xffd8) return jpeg(buf);
    if (buf.toString('latin1', 0, 3) === 'GIF') return { width: buf.readUInt16LE(6), height: buf.readUInt16LE(8) };
    if (buf.toString('latin1', 8, 12) === 'WEBP') return webp(buf);
    const ispe = buf.indexOf('ispe');
    if (ispe > 0) return { width: buf.readUInt32BE(ispe + 8), height: buf.readUInt32BE(ispe + 12) };
  } catch {
    return null;
  }
  return null;
}
