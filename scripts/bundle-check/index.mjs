import { readdir, readFile, stat } from 'node:fs/promises'
import { join } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

/**
 * 检查生产构建产物的 JS chunk 体积
 * 动态菜单可能传入任意 Lucide 名称，因此图标全集是当前唯一例外；其余 chunk 仍执行 500 KiB 上限
 */

const PROJECT_ROOT = fileURLToPath(new URL('../../', import.meta.url))
const ASSET_DIR = join(PROJECT_ROOT, 'dist', 'assets')
const MAX_CHUNK_BYTES = 500 * 1024
const LUCIDE_CHUNK_PATTERN = /^lucide-icons-[\w-]+\.js$/

// 登录入口不应预加载完整动态图标表和文件预览器
const entry = await readFile(join(PROJECT_ROOT, 'dist', 'index.html'), 'utf8')
const eagerAssets = entry.match(/(?:lucide-icons|app-file-viewer|preview-file-viewer)-[\w-]+\.js/g)

if (eagerAssets?.length)
  throw new Error(`登录入口提前加载了 ${eagerAssets.join(', ')}`)

const files = await readdir(ASSET_DIR)
const chunks = await Promise.all(
  files
    .filter(file => file.endsWith('.js'))
    .map(async file => ({ file, bytes: (await stat(join(ASSET_DIR, file))).size })),
)

// 先保留全部超限项，输出时仍能报告 Lucide 例外的实际体积
const oversized = chunks.filter(chunk => chunk.bytes > MAX_CHUNK_BYTES)
const violations = oversized.filter(chunk => !LUCIDE_CHUNK_PATTERN.test(chunk.file))

if (violations.length > 0) {
  const details = violations
    .map(chunk => `${chunk.file} ${(chunk.bytes / 1024).toFixed(1)} KiB`)
    .join('\n')
  throw new Error(`以下 JS chunk 超过 500 KiB：\n${details}`)
}

const lucideChunk = oversized.find(chunk => LUCIDE_CHUNK_PATTERN.test(chunk.file))
const lucideNote = lucideChunk
  ? `；动态图标例外 ${lucideChunk.file} ${(lucideChunk.bytes / 1024).toFixed(1)} KiB`
  : ''
process.stdout.write(`bundle-check 通过：普通 JS chunk 均不超过 500 KiB${lucideNote}\n`)
