import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import process from 'node:process'

const projectRoot = join(import.meta.dirname, '..', '..')
const violations = []

/**
 * 按 UTF-8 编码读取文本文件
 *
 * @param {string} filePath 文件绝对路径
 * @returns {string} 文件全文内容
 */
function readText(filePath) {
  return readFileSync(filePath, 'utf8')
}

/**
 * 查找代码中的 `http.<method>` 调用里以 `/api/` 开头的硬编码前缀，支持嵌套泛型与模板字符串
 *
 * @param {string} text TypeScript 源码文本
 * @returns {string[]} 命中的 `/api/...` 前缀列表
 */
function findApiPrefixedPaths(text) {
  const hits = []

  for (const match of text.matchAll(/\bhttp\.\w+\s*/g)) {
    let idx = match.index + match[0].length

    if (text[idx] === '<') {
      let depth = 0

      for (; idx < text.length; idx++) {
        if (text[idx] === '<') {
          depth++
        }
        else if (text[idx] === '>' && text[idx - 1] !== '=') {
          depth--
          if (depth === 0) {
            idx++
            break
          }
        }
      }
      while (idx < text.length && /\s/.test(text[idx]))
        idx++
    }

    if (text[idx] !== '(')
      continue
    idx++
    while (idx < text.length && /\s/.test(text[idx]))
      idx++

    const quote = text[idx]

    if (quote !== '\'' && quote !== '"' && quote !== '`')
      continue
    idx++

    let pathText = ''

    for (; idx < text.length; idx++) {
      if (text[idx] === '\\') {
        idx++
        continue
      }
      if (text[idx] === quote)
        break
      if (quote === '`' && text[idx] === '$' && text[idx + 1] === '{')
        break
      pathText += text[idx]
    }
    if (pathText.startsWith('/api/'))
      hits.push(pathText)
  }

  return hits
}

// 1. 校验各插件目录与宿主装配、语言类型声明导入一致
const pluginsDir = join(projectRoot, 'plugins')
const hostPluginsText = readText(join(projectRoot, 'apps/admin/plugins.generated.ts'))

for (const entry of readdirSync(pluginsDir, { withFileTypes: true })) {
  if (!entry.isDirectory())
    continue
  const pluginId = entry.name
  const pkg = JSON.parse(readText(join(pluginsDir, pluginId, 'package.json')))
  if (pkg.name !== `@panova/plugin-${pluginId}` || !hostPluginsText.includes(`../../plugins/${pluginId}/src/index`))
    violations.push(`插件 ${pluginId} 的包名或入口不正确`)
  for (const [name, version] of Object.entries(pkg.dependencies ?? {})) {
    if (!/^(?:catalog:|workspace:\*|\d+\.\d+\.\d+)$/.test(version))
      violations.push(`插件 ${pluginId} 的依赖 ${name} 须使用 catalog:、workspace:* 或固定 x.y.z 版本`)
  }
  for (const name of Object.keys({
    ...pkg.dependencies,
    ...pkg.devDependencies,
    ...pkg.peerDependencies,
  })) {
    if (name === '@panova/admin' || name.startsWith('@panova/plugin-'))
      violations.push(`插件 ${pluginId} 不允许依赖 ${name}`)
  }
  const indexFile = join(pluginsDir, pluginId, 'src/index.ts')
  if (!existsSync(indexFile) || !readText(indexFile).includes(`'./locales/schema'`))
    violations.push(`plugins/${pluginId}/src/index.ts 须导入 './locales/schema'`)
}

// 2. 校验 TABLE_KEY 枚举值全仓唯一，平台后台（(platform)）与租户工作区（(workspace)）不复用相同键值
const seenTableKeys = new Map()
const tableKeyFiles = [
  join(projectRoot, 'packages/framework/src/constants/table-key.ts'),
  ...readdirSync(pluginsDir, { withFileTypes: true })
    .filter(d => d.isDirectory())
    .map(d => join(pluginsDir, d.name, 'src/constants/table-key.ts'))
    .filter(existsSync),
]

for (const filePath of tableKeyFiles) {
  const rel = relative(projectRoot, filePath).replaceAll('\\', '/')
  const text = readText(filePath)
  for (const match of text.matchAll(/=\s*'([^']+)'/g)) {
    const val = match[1]
    if (seenTableKeys.has(val))
      violations.push(`重复的 tableKey '${val}'：${seenTableKeys.get(val)} 与 ${rel}`)
    else
      seenTableKeys.set(val, rel)
  }
}

// 3. 校验 service/api/*.ts 路径不带 /api 前缀
const apiRoots = [
  'packages/framework/src/service/api',
  ...readdirSync(pluginsDir, { withFileTypes: true }).filter(d => d.isDirectory()).map(d => join('plugins', d.name, 'src/service/api')),
]

for (const rootDir of apiRoots) {
  const absDir = join(projectRoot, rootDir)
  if (!existsSync(absDir))
    continue
  for (const entry of readdirSync(absDir, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile() || !entry.name.endsWith('.ts'))
      continue
    const filePath = join(entry.parentPath, entry.name)
    const rel = relative(projectRoot, filePath).replaceAll('\\', '/')
    const text = readText(filePath)
    for (const apiPath of findApiPrefixedPaths(text))
      violations.push(`${rel} 接口路径禁止包含 /api 前缀：${apiPath}`)
  }
}

// 4. 校验 COLOR_SCHEMES 与 colors.css .scheme-* 选择器一一对应
const colorSchemesText = readText(join(projectRoot, 'packages/framework/src/constants/color-schemes.ts'))
const colorsCssText = readText(join(projectRoot, 'packages/ui/src/styles/colors.css'))
const presets = [
  ...colorSchemesText.matchAll(/preset:\s*'([^']+)'/g),
].map(m => m[1])
const presetSet = new Set(presets)
const cssSchemes = new Set([
  ...colorsCssText.matchAll(/\.scheme-([a-z0-9-]+)/g),
].map(m => m[1]))
for (const preset of presets) {
  if (!cssSchemes.has(preset))
    violations.push(`COLOR_SCHEMES 中的 preset '${preset}' 在 packages/ui/src/styles/colors.css 缺少 .scheme-${preset}`)
}
for (const cssScheme of cssSchemes) {
  if (!presetSet.has(cssScheme))
    violations.push(`packages/ui/src/styles/colors.css 中的 .scheme-${cssScheme} 在 COLOR_SCHEMES 中缺少对应 preset`)
}

if (violations.length > 0) {
  console.error(violations.join('\n'))
  process.exit(1)
}

process.stdout.write('plugin-check 通过：插件装配、tableKey、接口路径与配色方案一致。\n')
