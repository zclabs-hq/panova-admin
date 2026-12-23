/** 文件大小格式化选项 */
export interface FormatFileSizeOptions {
  /** 进制换算标准，jedec 使用 KB/MB/GB，iec 使用 KiB/MiB/GiB/TiB */
  standard?: 'jedec' | 'iec'
}

/**
 * 将字节数换算为可读单位，按 1024 进位
 * @param bytes 文件大小，单位为字节
 * @param options 格式化选项，默认按 jedec 标准展示
 */
export function formatFileSize(bytes: number, options?: FormatFileSizeOptions): string {
  if (options?.standard === 'iec') {
    const units = ['B', 'KiB', 'MiB', 'GiB', 'TiB']

    const exponent = bytes > 0
      ? Math.min(units.length - 1, Math.floor(Math.log2(bytes) / 10))
      : 0

    return `${(bytes / 1024 ** exponent).toLocaleString(undefined, { maximumFractionDigits: 2 })} ${units[exponent]}`
  }

  if (bytes < 1024)
    return `${bytes} B`

  const exponent = Math.min(3, Math.floor(Math.log(bytes) / Math.log(1024)))

  return `${(bytes / 1024 ** exponent).toFixed(1)} ${['B', 'KB', 'MB', 'GB'][exponent]}`
}

/** 下载临时地址的保留时长，给浏览器留出开始下载的时间 */
const DOWNLOAD_URL_TTL_MS = 60_000

/**
 * 触发文件下载，临时地址到期后自动释放
 * @param blob 待下载的文件
 * @param name 下载文件名
 * @returns 立即释放临时地址的方法，页面销毁时调用
 */
export function saveFileBlob(blob: Blob, name: string): () => void {
  const url = URL.createObjectURL(blob)

  const link = document.createElement('a')

  link.href = url
  link.download = name
  link.rel = 'noreferrer'
  link.click()

  const timer = setTimeout(() => URL.revokeObjectURL(url), DOWNLOAD_URL_TTL_MS)

  return () => {
    clearTimeout(timer)
    URL.revokeObjectURL(url)
  }
}

/** RFC 5987 的扩展文件名，如 `filename*=UTF-8''%E5%8F%91%E7%A5%A8.xlsx` */
const EXTENDED_FILENAME_PATTERN = /filename\*=[^';]*'[^';]*'([^;]+)/i

/** 普通文件名，带引号或不带引号 */
const PLAIN_FILENAME_PATTERN = /filename=(?:"((?:\\.|[^"\\])*)"|([^;]+))/i

/**
 * 从 Content-Disposition 响应头读取文件名，扩展文件名优先，读不到时返回 undefined
 *
 * @param header 响应头原值
 * @returns 文件名
 */
export function parseContentDispositionFileName(header: unknown): string | undefined {
  if (typeof header !== 'string')
    return undefined

  const extended = EXTENDED_FILENAME_PATTERN.exec(header)

  if (extended?.[1]) {
    try {
      const name = decodeURIComponent(extended[1].trim().replace(/^"|"$/g, ''))

      if (name)
        return name
    }
    catch {
      // 扩展文件名无法按 UTF-8 解码时，改读普通文件名
    }
  }

  const plain = PLAIN_FILENAME_PATTERN.exec(header)

  const name = (plain?.[1]?.replace(/\\(.)/g, '$1') ?? plain?.[2])?.trim()

  if (!name)
    return undefined
  return name
}
