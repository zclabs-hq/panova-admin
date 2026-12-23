/** 识别图片尺寸时最多读取的文件头字节数 */
const IMAGE_HEADER_BYTES = 128 * 1024

/** 允许解码的总像素上限；压缩率高的图片文件很小，解码后仍可能占用大量内存 */
const MAX_IMAGE_PIXELS = 16_000_000

/** 允许解码的单边像素上限，排除极端长宽比 */
const MAX_IMAGE_EDGE = 16_384

interface ImageGeometry {
  width: number
  height: number
}

/**
 * 从 PNG、GIF、JPEG、WebP 文件头读取宽高，代码中的偏移量和标记来自各格式规范
 * @param bytes 图片开头的字节
 */
function readGeometry(bytes: Uint8Array): ImageGeometry | null {
  const header = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)

  // 1. PNG：签名 89 50，IHDR 块中 16 和 20 字节处为大端宽高
  if (bytes.length >= 24 && bytes[0] === 0x89 && bytes[1] === 0x50) {
    return {
      width: header.getUint32(16),
      height: header.getUint32(20),
    }
  }

  // 2. GIF：签名 47 49，逻辑屏幕描述符 6 和 8 字节处为小端宽高
  if (bytes.length >= 10 && bytes[0] === 0x47 && bytes[1] === 0x49) {
    return {
      width: header.getUint16(6, true),
      height: header.getUint16(8, true),
    }
  }

  // 3. WebP：RIFF/WEBP 头，按 VP8X、VP8、VP8L 子块格式读取尺寸
  if (bytes.length >= 30 && bytes[0] === 0x52 && bytes[8] === 0x57) {
    const chunk = String.fromCharCode(...bytes.slice(12, 16))

    if (chunk === 'VP8X')
      return { width: (header.getUint32(24, true) & 0xFFFFFF) + 1, height: (header.getUint32(26, true) >>> 8) + 1 }
    if (chunk === 'VP8 ')
      return { width: header.getUint16(26, true) & 0x3FFF, height: header.getUint16(28, true) & 0x3FFF }
    if (chunk === 'VP8L') {
      // 无损 WebP 用连续两个 14 位字段保存宽高减一
      const dimensions = header.getUint32(21, true)

      return { width: (dimensions & 0x3FFF) + 1, height: ((dimensions >>> 14) & 0x3FFF) + 1 }
    }
  }

  // 4. JPEG：签名 FF D8，逐段扫描至 SOF0/SOF1/SOF2（C0/C1/C2）帧头读取高宽
  if (bytes[0] === 0xFF && bytes[1] === 0xD8) {
    let offset = 2
    while (offset + 9 < bytes.length) {
      if (bytes[offset] !== 0xFF)
        return null

      const marker = bytes[offset + 1] ?? 0

      if ([0xC0, 0xC1, 0xC2].includes(marker)) {
        return {
          width: header.getUint16(offset + 7),
          height: header.getUint16(offset + 5),
        }
      }

      const length = header.getUint16(offset + 2)

      if (length < 2)
        return null
      offset += length + 2
    }
  }
  return null
}

/**
 * 读取图片宽高；格式无法识别或尺寸超出上限时返回 null，调用方改为提供下载
 * @param blob 图片原件
 */
export async function getImageGeometry(blob: Blob) {
  const geometry = readGeometry(new Uint8Array(await blob.slice(0, IMAGE_HEADER_BYTES).arrayBuffer()))

  if (!geometry || geometry.width <= 0 || geometry.height <= 0 || geometry.width > MAX_IMAGE_EDGE
    || geometry.height > MAX_IMAGE_EDGE || geometry.width * geometry.height > MAX_IMAGE_PIXELS) {
    return null
  }
  return geometry
}
