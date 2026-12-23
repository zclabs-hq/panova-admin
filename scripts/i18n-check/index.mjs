import { Buffer } from 'node:buffer'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { extname, join, relative } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'
import { isPlainObject } from 'es-toolkit'
import { transformWithOxc } from 'vite'

const root = fileURLToPath(new URL('../../', import.meta.url))
const workspaceGroupDirs = ['apps', 'packages', 'plugins']
const pageKeyCallPattern = /(?:\b(?:t|\$t)|\.\s*t)\s*\(\s*(['"`])([^'"`]+)\1/g
// toast 的首个参数是直接显示给用户的文案，禁止写死在调用处
const toastLiteralPattern = /\btoast(?:\.(?:warning|error|info|success|message|loading))?\s*\(\s*['"\x60]/g
const placeholderPattern = /\{([A-Z_$][\w$]*)\}/gi
const keyLiteralPattern = /['"`]([a-z][\w-]*(?:\.[\w-]+)+)['"`]/gi
const dynamicKeyPrefixPattern = /[`'"]((?:[a-z][\w-]*\.)+)\$\{/gi
const pageGroups = new Set(['(platform)', '(workspace)', '(shared)'])
/** 菜单名称、按钮名称与侧栏分组由后端 Flyway 菜单种子的 i18n_key、group_label 引用，前端源码里没有字面量 */
const backendMenuKeyPrefixes = ['menuButton.', 'nav.group.']
const backendMenuKeys = new Set(['tenantPlan.usage', 'file.title', 'fileStorage.title'])
const messageCenterNamespaces = [
  'page.system.messageCenter',
  'page.system.announcement',
  'page.system.messageChannel',
  'page.system.messageRecord',
  'page.system.messageScene',
  'page.system.messageTemplate',
]

/** 将绝对路径格式化为仓库相对路径 */
function formatPath(targetPath) {
  return relative(root, targetPath).replaceAll('\\', '/')
}

/** 收集工作区内所有包的 `src` 根目录 */
function collectWorkspaceSrcRoots() {
  const srcRoots = []
  for (const groupDir of workspaceGroupDirs) {
    const groupPath = join(root, groupDir)
    if (!existsSync(groupPath))
      continue

    for (const entry of readdirSync(groupPath, { withFileTypes: true })) {
      if (!entry.isDirectory())
        continue
      const srcPath = join(groupPath, entry.name, 'src')
      if (existsSync(srcPath))
        srcRoots.push(srcPath)
    }
  }
  return srcRoots
}

/** 收集框架、宿主应用和插件的中英文语言包 */
function collectLocalePacks() {
  const packs = []
  const frameworkLangsDir = join(root, 'packages/framework/src/locales/langs')
  if (existsSync(frameworkLangsDir)) {
    packs.push({
      name: 'framework',
      zhPath: join(frameworkLangsDir, 'zh-CN.ts'),
      enPath: join(frameworkLangsDir, 'en-US.ts'),
    })
  }

  const appsDir = join(root, 'apps')
  if (existsSync(appsDir)) {
    for (const appEntry of readdirSync(appsDir, { withFileTypes: true })) {
      if (!appEntry.isDirectory())
        continue
      const appLocalesDir = join(appsDir, appEntry.name, 'src/locales')
      if (!existsSync(appLocalesDir))
        continue

      for (const localeEntry of readdirSync(appLocalesDir, { withFileTypes: true })) {
        if (!localeEntry.isDirectory())
          continue
        const candidateDir = join(appLocalesDir, localeEntry.name)
        const zhPath = join(candidateDir, 'zh-CN.ts')
        const enPath = join(candidateDir, 'en-US.ts')
        if (existsSync(zhPath) || existsSync(enPath)) {
          packs.push({
            name: `app:${appEntry.name}/${localeEntry.name}`,
            zhPath,
            enPath,
          })
        }
      }
    }
  }

  const pluginsDir = join(root, 'plugins')
  if (existsSync(pluginsDir)) {
    for (const pluginEntry of readdirSync(pluginsDir, { withFileTypes: true })) {
      if (!pluginEntry.isDirectory())
        continue
      const directDir = join(pluginsDir, pluginEntry.name, 'src/locales')
      const nestedDir = join(directDir, 'langs')
      const candidateDir = existsSync(join(nestedDir, 'zh-CN.ts')) || existsSync(join(nestedDir, 'en-US.ts'))
        ? nestedDir
        : directDir
      const zhPath = join(candidateDir, 'zh-CN.ts')
      const enPath = join(candidateDir, 'en-US.ts')
      if (existsSync(zhPath) || existsSync(enPath)) {
        packs.push({
          name: `plugin:${pluginEntry.name}`,
          zhPath,
          enPath,
        })
      }
    }
  }

  return packs
}

async function loadLocale(filePath) {
  const source = readFileSync(filePath, 'utf8')
  // 语言包是 TS 文件，用 Vite 自带的 Oxc 去掉类型后按 ESM 加载，不依赖 TypeScript 编译器 API
  const { code } = await transformWithOxc(source, filePath)

  const encoded = Buffer.from(code).toString('base64')
  const module = await import(`data:text/javascript;base64,${encoded}`)
  return module.default
}

function collectLocalePaths(value, prefix = [], result = new Map()) {
  if (isPlainObject(value)) {
    for (const [key, child] of Object.entries(value))
      collectLocalePaths(child, [...prefix, key], result)

    return result
  }

  result.set(prefix.join('.'), value)
  return result
}

/** 合并多个语言包并检查跨包叶子键冲突与结构类型冲突 */
function mergeLocalePacks(entries) {
  const merged = new Map()
  const owners = new Map()
  const issues = []

  for (const { packName, paths } of entries) {
    for (const [key, value] of paths) {
      if (merged.has(key)) {
        issues.push(`Duplicate locale key "${key}" across packs: ${owners.get(key)} vs ${packName}`)
        continue
      }

      const conflictExisting = [
        ...merged.keys(),
      ].find(existing =>
        existing.startsWith(`${key}.`) || key.startsWith(`${existing}.`),
      )
      if (conflictExisting) {
        issues.push(
          `Locale structure conflict between "${conflictExisting}" (${owners.get(conflictExisting)}) and "${key}" (${packName})`,
        )
        continue
      }

      merged.set(key, value)
      owners.set(key, packName)
    }
  }

  return { merged, issues }
}

function collectPlaceholders(value) {
  if (typeof value !== 'string')
    return []

  const names = new Set()
  for (const match of value.matchAll(placeholderPattern))
    names.add(match[1])

  return [...names].toSorted()
}

function compareSets(left, right) {
  return {
    onlyLeft: [...left].filter(item => !right.has(item)).toSorted(),
    onlyRight: [...right].filter(item => !left.has(item)).toSorted(),
  }
}

function walkFiles(dir, extensions, result = []) {
  if (!existsSync(dir))
    return result

  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const entryPath = join(dir, entry.name)
    if (entry.isDirectory()) {
      walkFiles(entryPath, extensions, result)
      continue
    }

    if (entry.isFile() && extensions.has(extname(entry.name)))
      result.push(entryPath)
  }

  return result
}

function toCamelCase(segment) {
  return segment.replace(/^_/, '').replace(/-([a-z])/g, (_, char) => char.toUpperCase())
}

function isUnderNamespace(key, namespace) {
  return key === namespace || key.startsWith(`${namespace}.`)
}

/**
 * 页面目录拥有的 page.* 命名空间：一般按目录名换算，目录名与命名空间不一致的模块在这里列出
 * 消息中心各子页面同属一个模块，操作记录页属于日志模块
 */
function getOwnedPageNamespaces(viewsRoot, filePath) {
  const parts = relative(viewsRoot, filePath).split(/[\\/]/)
  const [group, module, child] = parts

  if (!pageGroups.has(group) || parts.length < 3)
    return []

  if (module === 'system') {
    if (parts.length < 4)
      return []
    if (child === 'message-center')
      return messageCenterNamespaces
    if (child === 'job-schedule')
      return ['page.job']
    return [`page.system.${toCamelCase(child)}`]
  }

  if (module === 'setting')
    return ['page.system.setting']
  if (module === 'dashboard' && group === '(platform)')
    return ['page.platformDashboard']
  if (module === '_operation-log')
    return ['page.operationLog', 'page.log']
  return [`page.${toCamelCase(module)}`]
}

/** 收集所有应用和插件视图目录下的跨模块 page.* 引用 */
function collectCrossModulePageReferences(srcRoots) {
  const ownedByFile = new Map()
  for (const srcRoot of srcRoots) {
    const viewsRoot = join(srcRoot, 'views')
    if (!existsSync(viewsRoot))
      continue

    for (const file of walkFiles(viewsRoot, new Set(['.ts', '.vue'])))
      ownedByFile.set(file, getOwnedPageNamespaces(viewsRoot, file))
  }

  // 只检查其他页面模块的命名空间，筛选组件等框架层放在 page 下的文案不算跨模块
  const moduleNamespaces = new Set()
  for (const namespaces of ownedByFile.values()) {
    for (const namespace of namespaces)
      moduleNamespaces.add(namespace)
  }
  const violations = []

  for (const [file, ownedNamespaces] of ownedByFile) {
    if (ownedNamespaces.length === 0)
      continue

    const source = readFileSync(file, 'utf8')
    const lines = source.split(/\r?\n/)

    for (const match of source.matchAll(pageKeyCallPattern)) {
      const key = match[2]
      if (ownedNamespaces.some(namespace => isUnderNamespace(key, namespace)))
        continue

      if (![...moduleNamespaces].some(namespace => isUnderNamespace(key, namespace)))
        continue

      const line = source.slice(0, match.index).split(/\r?\n/).length
      violations.push({
        file: formatPath(file),
        line,
        key,
        owner: ownedNamespaces.join(', '),
        source: lines[line - 1]?.trim() ?? '',
      })
    }
  }

  return violations
}

function checkReferencedKeys(zhPaths, codeFiles) {
  const issues = []
  for (const file of codeFiles) {
    if (file.endsWith('.test.ts'))
      continue
    const source = readFileSync(file, 'utf8')
    for (const match of source.matchAll(toastLiteralPattern)) {
      const line = source.slice(0, match.index).split(/\r?\n/).length
      issues.push(`${formatPath(file)}:${line}: use a translated toast message`)
    }
    for (const match of source.matchAll(pageKeyCallPattern)) {
      const key = match[2]
      if (!key.includes('${') && !zhPaths.has(key))
        issues.push(`${formatPath(file)}: missing translation ${key}`)
    }
  }
  return issues
}

/**
 * 找出源码和 mock 都没有引用的 key，后端菜单种子引用的文案除外
 * 引用方式：完整 key 的字符串字面量；模板字符串里 `${` 之前的前缀；等于某个文案分组的字面量（拼接用的前缀常量）
 */
function checkUnusedKeys(zhPaths, codeFiles, excludedLocaleFiles) {
  const sourceFiles = [
    ...codeFiles.filter(file => !excludedLocaleFiles.has(file)),
    ...walkFiles(join(root, 'mock'), new Set(['.ts', '.json'])),
  ]
  const literals = new Set()
  const prefixes = new Set()

  for (const file of sourceFiles) {
    const source = readFileSync(file, 'utf8')
    for (const match of source.matchAll(keyLiteralPattern))
      literals.add(match[1])
    for (const match of source.matchAll(dynamicKeyPrefixPattern))
      prefixes.add(match[1].slice(0, -1))
  }

  for (const literal of literals)
    prefixes.add(literal)

  const issues = []
  for (const key of zhPaths.keys()) {
    if (literals.has(key) || backendMenuKeys.has(key) || backendMenuKeyPrefixes.some(prefix => key.startsWith(prefix)))
      continue

    const segments = key.split('.')
    const hasUsedAncestor = segments.slice(1).some((_, index) => prefixes.has(segments.slice(0, index + 1).join('.')))
    if (!hasUsedAncestor)
      issues.push(`Unused: ${key}`)
  }

  return issues
}

function checkLocaleShape(packName, zhPaths, enPaths) {
  const issues = []
  const zhKeys = new Set(zhPaths.keys())
  const enKeys = new Set(enPaths.keys())
  const { onlyLeft: missingInEn, onlyRight: extraInEn } = compareSets(zhKeys, enKeys)

  for (const key of missingInEn)
    issues.push(`[${packName}] Missing in en-US: ${key}`)

  for (const key of extraInEn)
    issues.push(`[${packName}] Extra in en-US: ${key}`)

  return issues
}

function checkPlaceholders(packName, zhPaths, enPaths) {
  const issues = []

  for (const [key, zhValue] of zhPaths) {
    if (!enPaths.has(key))
      continue

    const enValue = enPaths.get(key)
    const zhPlaceholders = new Set(collectPlaceholders(zhValue))
    const enPlaceholders = new Set(collectPlaceholders(enValue))
    const { onlyLeft, onlyRight } = compareSets(zhPlaceholders, enPlaceholders)

    if (onlyLeft.length === 0 && onlyRight.length === 0)
      continue

    issues.push(
      `[${packName}] Placeholder mismatch: ${key} (zh-only: ${onlyLeft.join(', ') || '-'}; en-only: ${onlyRight.join(', ') || '-'})`,
    )
  }

  return issues
}

function printSection(title, issues) {
  if (issues.length === 0)
    return

  console.error(`\n${title}`)
  for (const issue of issues)
    console.error(`- ${issue}`)
}

function printCrossModuleViolations(violations) {
  if (violations.length === 0)
    return

  console.error('\nCross-module page key references')
  for (const violation of violations) {
    console.error(`- ${violation.file}:${violation.line}`)
    console.error(`  owner: ${violation.owner}`)
    console.error(`  key: ${violation.key}`)
    console.error(`  source: ${violation.source}`)
  }
}

async function main() {
  const packs = collectLocalePacks()
  const srcRoots = collectWorkspaceSrcRoots()
  const codeFiles = srcRoots.flatMap(srcRoot => walkFiles(srcRoot, new Set(['.ts', '.vue'])))
  const excludedLocaleFiles = new Set()

  const shapeIssues = []
  const placeholderIssues = []
  const zhPackEntries = []
  const enPackEntries = []

  const availablePacks = []

  for (const pack of packs) {
    excludedLocaleFiles.add(pack.zhPath)
    excludedLocaleFiles.add(pack.enPath)

    if (!existsSync(pack.zhPath)) {
      shapeIssues.push(`[${pack.name}] Missing locale file: ${formatPath(pack.zhPath)}`)
      continue
    }
    if (!existsSync(pack.enPath)) {
      shapeIssues.push(`[${pack.name}] Missing locale file: ${formatPath(pack.enPath)}`)
      continue
    }

    availablePacks.push(pack)
  }

  const loadedPacks = await Promise.all(
    availablePacks.map(async (pack) => {
      const [zhLocale, enLocale] = await Promise.all([
        loadLocale(pack.zhPath),
        loadLocale(pack.enPath),
      ])
      return { pack, zhLocale, enLocale }
    }),
  )

  for (const { pack, zhLocale, enLocale } of loadedPacks) {
    const zhPaths = collectLocalePaths(zhLocale)
    const enPaths = collectLocalePaths(enLocale)

    shapeIssues.push(...checkLocaleShape(pack.name, zhPaths, enPaths))
    placeholderIssues.push(...checkPlaceholders(pack.name, zhPaths, enPaths))

    zhPackEntries.push({ packName: pack.name, paths: zhPaths })
    enPackEntries.push({ packName: pack.name, paths: enPaths })
  }

  const zhMerged = mergeLocalePacks(zhPackEntries)
  const enMerged = mergeLocalePacks(enPackEntries)
  const conflictIssues = [
    ...zhMerged.issues,
    ...enMerged.issues,
  ]

  const referenceIssues = checkReferencedKeys(zhMerged.merged, codeFiles)
  const unusedIssues = checkUnusedKeys(zhMerged.merged, codeFiles, excludedLocaleFiles)
  const crossModuleViolations = collectCrossModulePageReferences(srcRoots)
  const hasIssues = conflictIssues.length > 0
    || referenceIssues.length > 0
    || shapeIssues.length > 0
    || placeholderIssues.length > 0
    || unusedIssues.length > 0
    || crossModuleViolations.length > 0

  if (!hasIssues) {
    console.warn('i18n check passed.')
    return
  }

  console.error('i18n check failed.')
  printSection('Cross-pack locale key conflicts', conflictIssues)
  printSection('Missing referenced keys', referenceIssues)
  printSection('Locale key path issues', shapeIssues)
  printSection('Placeholder issues', placeholderIssues)
  printSection('Unused keys', unusedIssues)
  printCrossModuleViolations(crossModuleViolations)
  process.exitCode = 1
}

main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
