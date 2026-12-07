import type { PickedPhoto } from "./google-photos-picker";

const utf8 = new TextEncoder();
const CRC_TABLE = new Uint32Array(256);

for (let index = 0; index < 256; index += 1) {
  let value = index;
  for (let bit = 0; bit < 8; bit += 1) {
    value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
  }
  CRC_TABLE[index] = value >>> 0;
}

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function dosDateTime(date: Date) {
  const year = Math.max(1980, date.getFullYear());
  const time =
    (date.getHours() << 11) |
    (date.getMinutes() << 5) |
    Math.floor(date.getSeconds() / 2);
  const day = ((year - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate();
  return { time, day };
}

function write16(view: DataView, offset: number, value: number) {
  view.setUint16(offset, value, true);
}

function write32(view: DataView, offset: number, value: number) {
  view.setUint32(offset, value, true);
}

export async function buildPhotoZip(photos: PickedPhoto[]): Promise<Blob> {
  if (photos.length > 65_535) {
    throw new Error("El archivo ZIP no admite más de 65.535 elementos.");
  }

  const localParts: BlobPart[] = [];
  const centralParts: BlobPart[] = [];
  const now = dosDateTime(new Date());
  let localOffset = 0;
  let totalBytes = 0;

  for (const photo of photos) {
    const name = utf8.encode(photo.name);
    const bytes = new Uint8Array(await photo.blob.arrayBuffer());
    const checksum = crc32(bytes);
    totalBytes += bytes.byteLength;

    if (totalBytes > 0xffffffff) {
      throw new Error("La selección supera el tamaño máximo compatible para un ZIP.");
    }

    const localHeader = new Uint8Array(30 + name.length);
    const localView = new DataView(localHeader.buffer);
    write32(localView, 0, 0x04034b50);
    write16(localView, 4, 20);
    write16(localView, 6, 0x0800);
    write16(localView, 8, 0);
    write16(localView, 10, now.time);
    write16(localView, 12, now.day);
    write32(localView, 14, checksum);
    write32(localView, 18, bytes.byteLength);
    write32(localView, 22, bytes.byteLength);
    write16(localView, 26, name.length);
    write16(localView, 28, 0);
    localHeader.set(name, 30);

    const centralHeader = new Uint8Array(46 + name.length);
    const centralView = new DataView(centralHeader.buffer);
    write32(centralView, 0, 0x02014b50);
    write16(centralView, 4, 0x031e);
    write16(centralView, 6, 20);
    write16(centralView, 8, 0x0800);
    write16(centralView, 10, 0);
    write16(centralView, 12, now.time);
    write16(centralView, 14, now.day);
    write32(centralView, 16, checksum);
    write32(centralView, 20, bytes.byteLength);
    write32(centralView, 24, bytes.byteLength);
    write16(centralView, 28, name.length);
    write16(centralView, 30, 0);
    write16(centralView, 32, 0);
    write16(centralView, 34, 0);
    write16(centralView, 36, 0);
    write32(centralView, 38, 0);
    write32(centralView, 42, localOffset);
    centralHeader.set(name, 46);

    localParts.push(localHeader, bytes);
    centralParts.push(centralHeader);
    localOffset += localHeader.byteLength + bytes.byteLength;
  }

  const centralDirectory = new Blob(centralParts);
  const centralBytes = new Uint8Array(await centralDirectory.arrayBuffer());
  const end = new Uint8Array(22);
  const endView = new DataView(end.buffer);
  write32(endView, 0, 0x06054b50);
  write16(endView, 4, 0);
  write16(endView, 6, 0);
  write16(endView, 8, photos.length);
  write16(endView, 10, photos.length);
  write32(endView, 12, centralBytes.byteLength);
  write32(endView, 16, localOffset);
  write16(endView, 20, 0);

  return new Blob([...localParts, centralBytes, end], {
    type: "application/zip",
  });
}
