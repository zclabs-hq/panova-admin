import { spawnSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import process from 'node:process'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { stripVTControlCharacters } from 'node:util'

/**
 * 全仓依赖检查与更新脚本
 * 覆盖根工程与 pnpm-workspace.yaml 下的 apps/*、packages/*、plugins/*
 */

const WORKSPACE_ROOT = fileURLToPath(new URL('../..', import.meta.url))
const IGNORE_CONFIG_PATH = fileURLToPath(new URL('./ignore.json', import.meta.url))
const WORKSPACE_SUBDIRS = ['apps', 'packages', 'plugins']
const DEP_SECTIONS = ['dependencies', 'devDependencies', 'peerDependencies']
const INTERNAL_PREFIX = '@panova/'
const CATALOG_SPEC = 'catalog:'
const IGNORE_CONFIG_REL_PATH = 'scripts/deps-check/ignore.json'

/** 去掉 YAML 标量两端的单引号或双引号 */
function stripYamlQuotes(text) {
  const trimmed = String(text).trim()
  if (
    (trimmed.startsWith('\'') && trimmed.endsWith('\''))
    || (trimmed.startsWith('"') && trimmed.endsWith('"'))
  ) {
    return trimmed.slice(1, -1).trim()
  }
  return trimmed
}

/** 读取并解析 pnpm-workspace.yaml 中的 catalog 版本映射 */
function loadWorkspaceCatalog(workspaceYamlPath, includeCatalog = true) {
  if (!includeCatalog || !existsSync(workspaceYamlPath)) {
    return {
      exists: false,
      rawText: '',
      entries: new Map(),
    }
  }

  const rawText = readFileSync(workspaceYamlPath, 'utf8')
  const lines = rawText.split(/\r?\n/)
  const entries = new Map()
  let inCatalog = false

  for (const line of lines) {
    const trimmed = line.trim()
    if (!inCatalog) {
      if (line.startsWith('catalog:') && trimmed === 'catalog:') {
        inCatalog = true
      }
      continue
    }

    if (!trimmed || trimmed.startsWith('#'))
      continue
    if (!/^\s/.test(line))
      break

    const colonIdx = line.indexOf(':')
    if (colonIdx <= 0)
      continue
    const pkgName = stripYamlQuotes(line.slice(0, colonIdx))
    const rawValue = line.slice(colonIdx + 1).trim()
    const commentIdx = rawValue.indexOf(' #')
    const valueWithoutComment = commentIdx >= 0
      ? rawValue.slice(0, commentIdx)
      : rawValue
    const version = stripYamlQuotes(valueWithoutComment)
    if (pkgName && /^\d+\.\d+\.\d+/.test(version)) {
      entries.set(pkgName, version)
    }
  }

  return {
    exists: true,
    rawText,
    entries,
  }
}

/** 原位替换 pnpm-workspace.yaml catalog 区块内的目标版本号，保留注释、缩进与引号格式 */
function updateWorkspaceCatalogText(rawText, updatesMap) {
  const newline = rawText.includes('\r\n')
    ? '\r\n'
    : '\n'
  const lines = rawText.split(/\r?\n/)
  let inCatalog = false

  const nextLines = lines.map((line) => {
    const trimmed = line.trim()
    if (!inCatalog) {
      if (line.startsWith('catalog:') && trimmed === 'catalog:') {
        inCatalog = true
      }
      return line
    }

    if (!trimmed || trimmed.startsWith('#'))
      return line
    if (!/^\s/.test(line)) {
      inCatalog = false
      return line
    }

    const colonIdx = line.indexOf(':')
    if (colonIdx <= 0)
      return line
    const pkgName = stripYamlQuotes(line.slice(0, colonIdx))
    const nextVersion = updatesMap.get(pkgName)
    if (!nextVersion)
      return line

    const afterColon = line.slice(colonIdx + 1)
    const leadingSpaces = afterColon.match(/^\s*/)?.[0] ?? ' '
    const trimmedAfterColon = afterColon.slice(leadingSpaces.length)
    const commentIdx = trimmedAfterColon.indexOf(' #')
    const rawValuePart = commentIdx >= 0
      ? trimmedAfterColon.slice(0, commentIdx).trimEnd()
      : trimmedAfterColon.trimEnd()
    const trailingPart = commentIdx >= 0
      ? trimmedAfterColon.slice(commentIdx)
      : ''

    let formattedVersion = nextVersion
    if (rawValuePart.startsWith('\'') && rawValuePart.endsWith('\'')) {
      formattedVersion = `'${nextVersion}'`
    }
    else if (rawValuePart.startsWith('"') && rawValuePart.endsWith('"')) {
      formattedVersion = `"${nextVersion}"`
    }

    return `${line.slice(0, colonIdx + 1)}${leadingSpaces}${formattedVersion}${trailingPart}`
  })

  return nextLines.join(newline)
}

/**
 * 收集工作区全部包清单（根 package.json + 指定子目录下各包）
 *
 * @param {string} rootDir 工作区根目录
 * @param {string[]} subdirs 待扫描子目录列表
 * @returns {{ name: string, filePath: string, relPath: string, rawText: string, manifest: Record<string, any> }[]} 清单列表
 */
function loadWorkspaceManifests(rootDir = WORKSPACE_ROOT, subdirs = WORKSPACE_SUBDIRS) {
  const candidates = []
  const rootPkgPath = join(rootDir, 'package.json')
  if (existsSync(rootPkgPath)) {
    candidates.push(rootPkgPath)
  }
  for (const subdir of subdirs) {
    const baseDir = join(rootDir, subdir)
    if (!existsSync(baseDir))
      continue
    const entries = readdirSync(baseDir, { withFileTypes: true })
      .filter(entry => entry.isDirectory())
      .map(entry => entry.name)
      .toSorted()
    for (const dirName of entries) {
      const pkgPath = join(baseDir, dirName, 'package.json')
      if (existsSync(pkgPath)) {
        candidates.push(pkgPath)
      }
    }
  }

  return candidates.map((filePath) => {
    const rawText = readFileSync(filePath, 'utf8')
    const manifest = JSON.parse(rawText)
    const relPath = relative(rootDir, filePath) || 'package.json'
    return {
      name: manifest.name || relPath,
      filePath,
      relPath,
      rawText,
      manifest,
    }
  })
}

/**
 * 判断版本声明是否属于精确锁定的外部版本（排除 workspace:*、内部包、link/file 等协议）
 *
 * @param {string} pkgName 包名
 * @param {string} versionSpec 版本声明
 * @param {boolean} includeCatalog 是否纳入 catalog: 引用
 * @returns {boolean} 是否纳入外部依赖检查
 */
function isTrackableExternalDep(pkgName, versionSpec, includeCatalog = true) {
  if (!pkgName || pkgName.startsWith(INTERNAL_PREFIX))
    return false
  if (typeof versionSpec !== 'string')
    return false
  if (versionSpec === CATALOG_SPEC)
    return includeCatalog
  if (/^(?:workspace:|file:|link:|portal:|git:|https?:)/.test(versionSpec))
    return false
  return /^\d+\.\d+\.\d+/.test(versionSpec.replace(/^[\^~]/, ''))
}

/**
 * 收集需要检查的外部依赖包名列表
 *
 * @param {ReturnType<typeof loadWorkspaceManifests>} manifests 清单列表
 * @param {ReturnType<typeof loadWorkspaceCatalog>} catalog 工作区 catalog 配置
 * @param {boolean} includeCatalog 是否纳入 catalog
 * @returns {string[]} 排序后的唯一包名列表
 */
function collectTrackableDepNames(manifests, catalog, includeCatalog) {
  const depNameSet = new Set()
  for (const manifestEntry of manifests) {
    for (const section of DEP_SECTIONS) {
      const deps = manifestEntry.manifest[section]
      if (!deps || typeof deps !== 'object')
        continue
      for (const [depName, versionSpec] of Object.entries(deps)) {
        if (isTrackableExternalDep(depName, versionSpec, includeCatalog)) {
          depNameSet.add(depName)
        }
      }
    }
  }
  if (includeCatalog) {
    for (const depName of catalog.entries.keys()) {
      depNameSet.add(depName)
    }
  }
  return [...depNameSet].toSorted((a, b) => a.localeCompare(b))
}

/**
 * 提取纯 semver（忽略前置 ^/~ 与 prerelease 后缀用于对比）
 *
 * @param {string} versionText 版本字符串
 * @returns {{ major: number, minor: number, patch: number, raw: string } | null} 拆解后的版本号
 */
function parseSemver(versionText) {
  const cleaned = String(versionText).trim().replace(/^[\^~]/, '')
  const matched = cleaned.match(/^(\d+)\.(\d+)\.(\d+)/)
  if (!matched)
    return null
  return {
    major: Number(matched[1]),
    minor: Number(matched[2]),
    patch: Number(matched[3]),
    raw: cleaned,
  }
}

/**
 * 比较两个版本号高低，返回正数表示 a > b
 *
 * @param {string} a 版本 A
 * @param {string} b 版本 B
 * @returns {number} 比较结果
 */
function compareSemver(a, b) {
  const left = parseSemver(a)
  const right = parseSemver(b)
  if (!left || !right)
    return String(a).localeCompare(String(b))
  if (left.major !== right.major)
    return left.major - right.major
  if (left.minor !== right.minor)
    return left.minor - right.minor
  return left.patch - right.patch
}

/**
 * 判定从 current 升到 latest 的升级级别
 *
 * @param {string} current 当前版本
 * @param {string} latest 最新版本
 * @returns {'major' | 'minor' | 'patch' | 'none'} 升级级别
 */
function classifyUpgrade(current, latest) {
  const cur = parseSemver(current)
  const target = parseSemver(latest)
  if (!cur || !target || compareSemver(latest, current) <= 0)
    return 'none'
  if (target.major > cur.major)
    return 'major'
  if (target.minor > cur.minor)
    return 'minor'
  return 'patch'
}

/**
 * 从 pnpm outdated JSON 的键名还原真实包名
 * pnpm 会在多版本或 dev 依赖场景下输出如 "@vueuse/core@15.0.0 (dev)"
 *
 * @param {string} rawKey pnpm outdated JSON 中的键名
 * @returns {string} 真实 npm 包名
 */
function stripOutdatedKey(rawKey) {
  const withoutScopeKind = rawKey.replace(/\s+\([^)]+\)$/, '')
  if (withoutScopeKind.startsWith('@')) {
    const secondAt = withoutScopeKind.indexOf('@', 1)
    return secondAt > 0
      ? withoutScopeKind.slice(0, secondAt)
      : withoutScopeKind
  }
  const atIndex = withoutScopeKind.indexOf('@')
  return atIndex > 0
    ? withoutScopeKind.slice(0, atIndex)
    : withoutScopeKind
}

/**
 * 执行 pnpm outdated -r --format json 获取最新可用版本映射
 *
 * @param {string} rootDir 执行命令的工作区根目录
 * @returns {Map<string, { latest: string, isDeprecated: boolean }>} 包名到最新版本的映射
 */
function fetchLatestVersions(rootDir = WORKSPACE_ROOT) {
  const result = spawnSync('pnpm', ['outdated', '-r', '--format', 'json'], {
    cwd: rootDir,
    encoding: 'utf8',
    maxBuffer: 10 * 1024 * 1024,
  })
  // pnpm outdated 在存在可更新包时固定返回退出码 1
  if (result.error) {
    throw new Error(`执行 pnpm outdated 失败: ${result.error.message}`)
  }
  const stdout = (result.stdout || '').trim()
  if (!stdout) {
    if (result.status !== 0) {
      const detail = (result.stderr || '').trim()
      throw new Error(`执行 pnpm outdated 失败${detail
        ? `: ${detail}`
        : `（退出码 ${result.status ?? 1}）`}`)
    }
    return new Map()
  }

  let parsed
  try {
    parsed = JSON.parse(stdout)
  }
  catch (error) {
    throw new Error(`解析 pnpm outdated JSON 输出失败: ${error.message}`, { cause: error })
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('解析 pnpm outdated JSON 输出失败: 预期为对象')
  }
  if (parsed.error) {
    const detail = typeof parsed.error.message === 'string' && parsed.error.message.trim()
      ? parsed.error.message.trim()
      : JSON.stringify(parsed.error)
    throw new Error(`执行 pnpm outdated 失败: ${detail}`)
  }
  if (result.status !== 0 && Object.keys(parsed).length === 0) {
    const detail = (result.stderr || '').trim()
    throw new Error(`执行 pnpm outdated 失败${detail
      ? `: ${detail}`
      : `（退出码 ${result.status ?? 1}）`}`)
  }

  const latestByPkg = new Map()
  for (const [rawKey, entry] of Object.entries(parsed)) {
    if (!entry || typeof entry.latest !== 'string')
      continue
    const pkgName = stripOutdatedKey(rawKey)
    const existing = latestByPkg.get(pkgName)
    if (!existing || compareSemver(entry.latest, existing.latest) > 0) {
      latestByPkg.set(pkgName, {
        latest: entry.latest,
        isDeprecated: Boolean(entry.isDeprecated),
      })
    }
  }
  return latestByPkg
}

/**
 * 扫描全部清单与 pnpm-workspace.yaml catalog，聚合每个外部包的当前版本、所在子包与最新版本情况
 *
 * @param {ReturnType<typeof loadWorkspaceManifests>} manifests 清单列表
 * @param {ReturnType<typeof loadWorkspaceCatalog>} catalog 工作区 catalog 配置
 * @param {Map<string, { latest: string, isDeprecated: boolean }>} latestByPkg 最新版本映射
 * @param {{ includeCatalog?: boolean, rootName?: string }} options 分析选项
 * @returns {{ outdated: any[], drifted: any[], catalogIssues: any[] }} 过期包、版本漂移与 catalog 规范提示列表
 */
function analyzeDependencies(manifests, catalog, latestByPkg, options = {}) {
  const { includeCatalog = true, rootName = 'panova-admin' } = options
  // 1. 收集各工作区实际使用的版本，catalog 引用先解析为配置中的版本
  /** @type {Map<string, { versions: Set<string>, usages: { workspaceName: string, version: string, usesCatalog: boolean }[] }>} */
  const usageMap = new Map()

  for (const manifestEntry of manifests) {
    for (const section of DEP_SECTIONS) {
      const deps = manifestEntry.manifest[section]
      if (!deps || typeof deps !== 'object')
        continue
      for (const [depName, versionSpec] of Object.entries(deps)) {
        if (!isTrackableExternalDep(depName, versionSpec, includeCatalog))
          continue
        const usesCatalog = versionSpec === CATALOG_SPEC
        const actualVersion = usesCatalog
          ? catalog.entries.get(depName)
          : versionSpec
        if (usesCatalog && !actualVersion) {
          throw new Error(`清单 ${manifestEntry.relPath} 引用了 ${CATALOG_SPEC} 中的 ${depName}，但 pnpm-workspace.yaml catalog 未定义该包`)
        }
        let bucket = usageMap.get(depName)
        if (!bucket) {
          bucket = {
            versions: new Set(),
            usages: [],
          }
          usageMap.set(depName, bucket)
        }
        bucket.versions.add(actualVersion)
        bucket.usages.push({
          workspaceName: manifestEntry.name,
          version: actualVersion,
          usesCatalog,
        })
      }
    }
  }

  // 2. 加入 catalog 自身声明的版本，包括尚未被任何子包引用的条目
  if (includeCatalog) {
    for (const [depName, catalogVersion] of catalog.entries) {
      let bucket = usageMap.get(depName)
      if (!bucket) {
        bucket = {
          versions: new Set(),
          usages: [],
        }
        usageMap.set(depName, bucket)
      }
      bucket.versions.add(catalogVersion)
    }
  }

  // 3. 逐包检查版本是否一致、是否按约定使用 catalog，以及是否有更新
  const outdated = []
  const drifted = []
  const catalogIssues = []

  for (const [depName, bucket] of [
    ...usageMap.entries(),
  ].toSorted((a, b) => a[0].localeCompare(b[0]))) {
    const catalogVersion = includeCatalog
      ? catalog.entries.get(depName)
      : undefined
    const inCatalog = Boolean(catalogVersion)
    const versionList = [...bucket.versions].toSorted(compareSemver)
    if (versionList.length > 1) {
      drifted.push({
        name: depName,
        versions: versionList,
        usages: bucket.usages,
      })
    }

    if (includeCatalog) {
      if (inCatalog) {
        const hardcodedUsages = bucket.usages.filter(usage => !usage.usesCatalog)
        if (hardcodedUsages.length > 0) {
          catalogIssues.push({
            name: depName,
            kind: '已进 catalog 但子包写死版本',
            locations: Array.from(new Set(hardcodedUsages.map(u => `${shortenWorkspaceName(u.workspaceName, rootName)}(${u.version})`))).join(', '),
          })
        }
      }
      else {
        const uniqueWorkspaces = Array.from(new Set(bucket.usages.map(u => shortenWorkspaceName(u.workspaceName, rootName))))
        if (uniqueWorkspaces.length > 1) {
          catalogIssues.push({
            name: depName,
            kind: '跨多包复用建议纳入 catalog',
            locations: uniqueWorkspaces.join(', '),
          })
        }
      }
    }

    const remote = latestByPkg.get(depName)
    if (!remote)
      continue

    const minCurrent = versionList[0]
    const upgradeLevel = classifyUpgrade(minCurrent, remote.latest)
    if (upgradeLevel === 'none')
      continue

    const outdatedWorkspaces = [
      ...new Set(
        bucket.usages
          .filter(usage => compareSemver(remote.latest, usage.version) > 0)
          .map(usage => usage.workspaceName),
      ),
    ]
    outdated.push({
      name: depName,
      currentDisplay: versionList.join(' / '),
      latest: remote.latest,
      level: upgradeLevel,
      isDeprecated: remote.isDeprecated,
      inCatalog,
      workspaces: outdatedWorkspaces,
    })
  }

  return {
    outdated,
    drifted,
    catalogIssues,
  }
}

/** 判断当前标准输出是否启用 ANSI 颜色 */
function supportsColor() {
  if (process.env.NO_COLOR)
    return false
  if (process.env.FORCE_COLOR && process.env.FORCE_COLOR !== '0')
    return true
  return Boolean(process.stdout.isTTY)
}

/** 按给定 ANSI 转义码着色文本 */
function paint(text, ansiCode) {
  const str = String(text)
  if (!supportsColor() || !ansiCode)
    return str
  return `\u001B[${ansiCode}m${str}\u001B[0m`
}

/** 根据升级级别返回对应的 ANSI 颜色码 */
function getLevelColorCode(level) {
  if (level === 'major')
    return '31'
  if (level === 'minor')
    return '33'
  return '32'
}

/** 按升级级别着色最新版本，并将变化的版本段加粗显示 */
function formatLatestVersion(latest, level) {
  const colorCode = getLevelColorCode(level)
  const boldCode = `1;${colorCode}`
  if (level === 'major') {
    return paint(latest, boldCode)
  }
  const normalized = String(latest).trim()
  const matched = normalized.match(/^(\d+)\.(\d+)\.(\d+)/)
  if (!matched) {
    return paint(latest, boldCode)
  }
  const [prefix, major, minor, patch] = matched
  const suffix = normalized.slice(prefix.length)
  if (level === 'minor') {
    return `${paint(`${major}.`, colorCode)}${paint(`${minor}.${patch}${suffix}`, boldCode)}`
  }
  return `${paint(`${major}.${minor}.`, colorCode)}${paint(`${patch}${suffix}`, boldCode)}`
}

/** 将工作区子包名精简为更易阅读的短名 */
function shortenWorkspaceName(workspaceName, rootName = 'panova-admin') {
  if (rootName && workspaceName === rootName)
    return 'root'
  if (workspaceName.startsWith(INTERNAL_PREFIX))
    return workspaceName.slice(INTERNAL_PREFIX.length)
  return workspaceName
}

/** 判断 Unicode 码点在等宽终端中是否占两列 */
function isWideCodePoint(codePoint) {
  return (
    codePoint >= 0x1100 && (
      codePoint <= 0x115F
      || codePoint === 0x2329
      || codePoint === 0x232A
      || (codePoint >= 0x2E80 && codePoint <= 0xA4CF && codePoint !== 0x303F)
      || (codePoint >= 0xAC00 && codePoint <= 0xD7A3)
      || (codePoint >= 0xF900 && codePoint <= 0xFAFF)
      || (codePoint >= 0xFE10 && codePoint <= 0xFE19)
      || (codePoint >= 0xFE30 && codePoint <= 0xFE6F)
      || (codePoint >= 0xFF00 && codePoint <= 0xFF60)
      || (codePoint >= 0xFFE0 && codePoint <= 0xFFE6)
      || (codePoint >= 0x1F300 && codePoint <= 0x1F64F)
      || (codePoint >= 0x1F900 && codePoint <= 0x1F9FF)
      || (codePoint >= 0x20000 && codePoint <= 0x3FFFD)
    )
  )
}

/** 计算去除 ANSI 控制字符后的终端显示宽度 */
function getDisplayWidth(text) {
  const plain = stripVTControlCharacters(String(text))
  let width = 0
  for (const ch of plain) {
    const codePoint = ch.codePointAt(0) ?? 0
    width += isWideCodePoint(codePoint)
      ? 2
      : 1
  }
  return width
}

/** 按终端显示宽度在右侧补齐空格 */
function padDisplayEnd(text, targetWidth) {
  const str = String(text)
  const missing = Math.max(0, targetWidth - getDisplayWidth(str))
  return `${str}${' '.repeat(missing)}`
}

/** 按字符粒度将超宽片段拆分为多行 */
function splitTokenByWidth(token, maxWidth) {
  const parts = []
  let current = ''
  let currentWidth = 0
  for (const ch of token) {
    const codePoint = ch.codePointAt(0) ?? 0
    const charWidth = isWideCodePoint(codePoint)
      ? 2
      : 1
    if (current && currentWidth + charWidth > maxWidth) {
      parts.push(current)
      current = ch
      currentWidth = charWidth
    }
    else {
      current += ch
      currentWidth += charWidth
    }
  }
  if (current) {
    parts.push(current)
  }
  return parts.length > 0
    ? parts
    : ['']
}

/** 在新行开始放入片段，超出行宽时按字符拆分 */
function startWrappedLine(lines, token, maxWidth) {
  if (getDisplayWidth(token) <= maxWidth)
    return token
  const splitParts = splitTokenByWidth(token, maxWidth)
  lines.push(...splitParts.slice(0, -1))
  return splitParts.at(-1) ?? ''
}

/** 将纯文本按终端显示宽度换行，逗号列表优先在词组边界折行 */
function wrapDisplayText(text, maxWidth) {
  const plain = stripVTControlCharacters(String(text)).trim()
  if (!plain || getDisplayWidth(plain) <= maxWidth)
    return [plain]

  if (plain.includes(', ')) {
    const rawItems = plain.split(', ')
    const tokens = rawItems.map((item, idx) => (idx < rawItems.length - 1
      ? `${item},`
      : item))
    const lines = []
    let current = ''
    for (const token of tokens) {
      if (!current) {
        current = startWrappedLine(lines, token, maxWidth)
        continue
      }
      const candidate = `${current} ${token}`
      if (getDisplayWidth(candidate) <= maxWidth) {
        current = candidate
      }
      else {
        lines.push(current)
        current = startWrappedLine(lines, token, maxWidth)
      }
    }
    if (current) {
      lines.push(current)
    }
    return lines
  }

  const tokens = plain.match(/[\w./:@+-]+|\s+|./gu) ?? [plain]
  const lines = []
  let current = ''
  for (const token of tokens) {
    const isWhitespace = /^\s+$/.test(token)
    if (!current && isWhitespace)
      continue
    const candidate = `${current}${token}`
    if (getDisplayWidth(candidate) <= maxWidth) {
      current = candidate
      continue
    }
    if (current) {
      lines.push(current.trimEnd())
      current = ''
    }
    if (isWhitespace)
      continue
    current = startWrappedLine(lines, token, maxWidth)
  }
  if (current.trimEnd()) {
    lines.push(current.trimEnd())
  }
  return lines.length > 0
    ? lines
    : ['']
}

/** 向标准输出写入一行文本，避免触发 no-console 警告 */
function writeLine(text = '') {
  process.stdout.write(`${text}\n`)
}

/** 打印简洁对齐表格，超宽时自动对最后一列折行 */
function printTable(headers, rows, options = {}) {
  const { fixedWidths = [], wrapLastColumn = true, lastColumnColorCode = '' } = options
  const widths = headers.map((header, idx) => Math.max(
    fixedWidths[idx] ?? 0,
    getDisplayWidth(header),
    ...rows.map(row => getDisplayWidth(row[idx] ?? '')),
  ))

  const lastIdx = headers.length - 1
  const termWidth = Math.max(72, (process.stdout.columns || 100) - 1)
  const leadingWidth = widths.slice(0, lastIdx).reduce((sum, w) => sum + w, 0) + 2 * Math.max(0, lastIdx)
  if (wrapLastColumn && lastIdx >= 0) {
    const lastColLimit = Math.max(24, termWidth - leadingWidth)
    widths[lastIdx] = Math.min(widths[lastIdx], lastColLimit)
  }

  const headerLine = headers
    .map((header, idx) => paint(padDisplayEnd(header, widths[idx]), '1;90'))
    .join('  ')
  const dividerLine = paint(widths.map(width => '-'.repeat(width)).join('  '), '90')
  writeLine(headerLine)
  writeLine(dividerLine)

  const continuationIndent = ' '.repeat(leadingWidth)
  for (const row of rows) {
    const leadingCells = row
      .slice(0, lastIdx)
      .map((cell, idx) => padDisplayEnd(cell ?? '', widths[idx]))
      .join('  ')
    const rawLastCell = String(row[lastIdx] ?? '')
    const wrappedLines = wrapLastColumn
      ? wrapDisplayText(rawLastCell, widths[lastIdx])
      : [rawLastCell]
    const firstLastText = paint(wrappedLines[0] ?? '', lastColumnColorCode)
    const firstRowText = lastIdx > 0
      ? `${leadingCells}  ${firstLastText}`
      : firstLastText
    writeLine(firstRowText)
    for (const extraLine of wrappedLines.slice(1)) {
      writeLine(`${continuationIndent}${paint(extraLine, lastColumnColorCode)}`)
    }
  }
}

/** 读取长期忽略清单，并与命令行 --ignore 合并 */
function buildIgnoreReasons(cliIgnoreSet, ignoreConfigPath) {
  const reasonMap = new Map()
  if (existsSync(ignoreConfigPath)) {
    let parsed
    try {
      parsed = JSON.parse(readFileSync(ignoreConfigPath, 'utf8'))
    }
    catch (error) {
      throw new Error(`解析忽略配置文件失败 (${ignoreConfigPath}): ${error.message}`, { cause: error })
    }
    const ignoreEntries = parsed?.ignore
    if (ignoreEntries && typeof ignoreEntries === 'object' && !Array.isArray(ignoreEntries)) {
      for (const [pkgName, reason] of Object.entries(ignoreEntries)) {
        const trimmedName = pkgName.trim()
        if (!trimmedName)
          continue
        reasonMap.set(
          trimmedName,
          typeof reason === 'string' && reason.trim()
            ? reason.trim()
            : 'ignore.json 配置忽略',
        )
      }
    }
  }
  for (const pkgName of cliIgnoreSet) {
    if (!reasonMap.has(pkgName)) {
      reasonMap.set(pkgName, '命令行 --ignore 忽略')
    }
  }
  return reasonMap
}

/** 读取逗号分隔的包名参数值 */
function parseCommaValues(argv, index, flagName) {
  const arg = argv[index]
  if (arg === flagName) {
    const nextValue = argv[index + 1]
    if (!nextValue || nextValue.startsWith('-')) {
      throw new Error(`${flagName} 参数后需要指定逗号分隔的包名`)
    }
    return {
      values: nextValue.split(',').map(item => item.trim()).filter(Boolean),
      step: 1,
    }
  }
  return {
    values: arg.slice(`${flagName}=`.length).split(',').map(item => item.trim()).filter(Boolean),
    step: 0,
  }
}

/** 解析命令行选项，统一支持 check 与 update 子命令 */
function parseCliArgs(argv, allowUpdateOptions) {
  const flags = {
    patch: false,
    minor: false,
    all: false,
    dryRun: false,
    noInstall: false,
    includeIgnored: false,
    help: false,
    only: new Set(),
    ignore: new Set(),
  }

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    if (arg === '--') {
      continue
    }
    if (arg === '-h' || arg === '--help') {
      flags.help = true
    }
    else if (arg === '--include-ignored') {
      flags.includeIgnored = true
    }
    else if (arg === '--ignore' || arg.startsWith('--ignore=')) {
      const { values, step } = parseCommaValues(argv, i, '--ignore')
      for (const name of values) {
        flags.ignore.add(name)
      }
      i += step
    }
    else if (allowUpdateOptions && arg === '--patch') {
      flags.patch = true
    }
    else if (allowUpdateOptions && arg === '--minor') {
      flags.minor = true
    }
    else if (allowUpdateOptions && arg === '--all') {
      flags.all = true
    }
    else if (allowUpdateOptions && arg === '--dry-run') {
      flags.dryRun = true
    }
    else if (allowUpdateOptions && arg === '--no-install') {
      flags.noInstall = true
    }
    else if (allowUpdateOptions && (arg === '--only' || arg.startsWith('--only='))) {
      const { values, step } = parseCommaValues(argv, i, '--only')
      for (const name of values) {
        flags.only.add(name)
      }
      i += step
    }
    else {
      throw new Error(`未知参数: ${arg}（使用 --help 查看说明）`)
    }
  }
  return flags
}

/** 补齐单个检查范围的默认配置 */
function normalizeScope(scope, index) {
  const id = scope.id ?? `scope-${index}`
  const label = scope.label ?? id
  const rootDir = scope.rootDir ?? WORKSPACE_ROOT
  const subdirs = scope.subdirs ?? WORKSPACE_SUBDIRS
  const includeCatalog = scope.includeCatalog ?? true
  const fetchLatest = scope.fetchLatest ?? (({ rootDir: targetRoot }) => fetchLatestVersions(targetRoot))
  return {
    id,
    label,
    rootDir,
    subdirs,
    includeCatalog,
    fetchLatest,
  }
}

/** 拼装多范围检查或更新的标签摘要 */
function formatScopeSummary(scopes) {
  return scopes.length > 1
    ? scopes.map(scope => scope.label).join('、')
    : ''
}

/** 补齐 runDepsCheck 的运行选项默认值 */
function normalizeDepsOptions(options = {}) {
  const isMultiScope = Array.isArray(options.scopes) && options.scopes.length > 0
  const scopes = isMultiScope
    ? options.scopes.map((scope, index) => normalizeScope(scope, index))
    : [
        normalizeScope({
          id: 'default',
          label: '',
          rootDir: options.rootDir,
          subdirs: options.subdirs,
          includeCatalog: options.includeCatalog,
          fetchLatest: options.fetchLatest,
        }, 0),
      ]
  return {
    rootDir: options.rootDir ?? scopes[0].rootDir,
    scopes,
    isMultiScope: scopes.length > 1,
    syncLockfile: options.syncLockfile ?? null,
  }
}

/** 扫描单个范围并复用共享版本缓存完成依赖分析 */
function inspectScope(scope, sharedLatestByPkg, onLoaded) {
  const manifests = loadWorkspaceManifests(scope.rootDir, scope.subdirs)
  const rootName = getRootManifestName(manifests)
  const workspaceYamlPath = join(scope.rootDir, 'pnpm-workspace.yaml')
  const catalog = loadWorkspaceCatalog(workspaceYamlPath, scope.includeCatalog)
  const depNames = collectTrackableDepNames(manifests, catalog, scope.includeCatalog)
  if (onLoaded) {
    onLoaded({
      scope,
      manifests,
      catalog,
      depNames,
    })
  }

  if (!scope.includeCatalog && depNames.length === 0) {
    return {
      scope,
      manifests,
      rootName,
      workspaceYamlPath,
      catalog,
      depNames,
      emptyDirectDeps: true,
      outdated: [],
      drifted: [],
      catalogIssues: [],
    }
  }

  const fetchedLatest = scope.fetchLatest({
    rootDir: scope.rootDir,
    depNames,
    manifests,
    catalog,
    sharedLatestByPkg,
  })
  const effectiveLatestByPkg = new Map(sharedLatestByPkg)
  if (fetchedLatest) {
    for (const [depName, info] of fetchedLatest) {
      effectiveLatestByPkg.set(depName, info)
      sharedLatestByPkg.set(depName, info)
    }
  }
  const { outdated, drifted, catalogIssues } = analyzeDependencies(
    manifests,
    catalog,
    effectiveLatestByPkg,
    { includeCatalog: scope.includeCatalog, rootName },
  )
  return {
    scope,
    manifests,
    rootName,
    workspaceYamlPath,
    catalog,
    depNames,
    emptyDirectDeps: false,
    outdated,
    drifted,
    catalogIssues,
  }
}

/** 打印单个范围的漂移、catalog 提示、待升级与已忽略依赖报告 */
function printScopeCheckReport(result, flags, ignoreReasons, hasIgnoreConfig) {
  const { scope, rootName, outdated, drifted, catalogIssues } = result

  if (drifted.length > 0) {
    writeLine(`\n${paint('[跨包版本不一致]', '1;33')} ${paint(`(${drifted.length})`, '90')}`)
    const driftRows = drifted.map(entry => [
      entry.name,
      paint(entry.versions.join(', '), '33'),
      [
        ...new Set(entry.usages.map(u => `${shortenWorkspaceName(u.workspaceName, rootName)}(${u.usesCatalog ? CATALOG_SPEC : u.version})`)),
      ].join(', '),
    ])
    printTable(
      ['Package', 'Versions', 'Locations'],
      driftRows,
      { lastColumnColorCode: '90' },
    )
  }

  if (scope.includeCatalog && catalogIssues.length > 0) {
    writeLine(`\n${paint('[catalog 规范提示]', '1;35')} ${paint(`(${catalogIssues.length})`, '90')}`)
    const issueRows = catalogIssues.map(issue => [
      issue.name,
      paint(issue.kind, '35'),
      issue.locations,
    ])
    printTable(
      ['Package', 'Suggestion', 'Locations'],
      issueRows,
      { lastColumnColorCode: '90' },
    )
  }

  const activeOutdated = flags.includeIgnored
    ? outdated
    : outdated.filter(entry => !ignoreReasons.has(entry.name))
  const ignoredOutdated = flags.includeIgnored
    ? []
    : outdated.filter(entry => ignoreReasons.has(entry.name))

  if (activeOutdated.length === 0) {
    writeLine(`\n${paint('当前可升级的外部依赖均已是最新版本。', '32')}`)
  }
  else {
    const outdatedHeaders = [
      'Package',
      'Current',
      'Latest',
      'Workspaces',
    ]
    const outdatedEntries = activeOutdated.map((entry) => {
      const shortNames = entry.workspaces.map(workspaceName => shortenWorkspaceName(workspaceName, rootName))
      let workspaceSummary = shortNames.join(', ')
      if (entry.inCatalog) {
        workspaceSummary = shortNames.length > 0
          ? `catalog (${shortNames.join(', ')})`
          : 'catalog'
      }
      return {
        level: entry.level,
        cells: [
          entry.isDeprecated
            ? `${entry.name} ${paint('[deprecated]', '31')}`
            : entry.name,
          paint(entry.currentDisplay, '90'),
          formatLatestVersion(entry.latest, entry.level),
          workspaceSummary,
        ],
      }
    })
    const sharedLeadingWidths = [0, 1, 2].map(colIdx =>
      Math.max(
        getDisplayWidth(outdatedHeaders[colIdx]),
        ...outdatedEntries.map(item => getDisplayWidth(item.cells[colIdx])),
      ),
    )

    const levelSections = [
      { level: 'patch', title: '补丁更新 (patch，建议直接更新)', colorCode: '1;32' },
      { level: 'minor', title: '次版本更新 (minor，通常兼容)', colorCode: '1;33' },
      { level: 'major', title: '大版本更新 (major，需确认变更日志)', colorCode: '1;31' },
    ]

    for (const section of levelSections) {
      const group = outdatedEntries.filter(item => item.level === section.level)
      if (group.length === 0)
        continue
      writeLine(`\n${paint(`[${section.title}]`, section.colorCode)} ${paint(`(${group.length})`, '90')}`)
      printTable(
        outdatedHeaders,
        group.map(item => item.cells),
        { fixedWidths: sharedLeadingWidths, lastColumnColorCode: '90' },
      )
    }
  }

  if (ignoredOutdated.length > 0) {
    const ignoredMeta = hasIgnoreConfig
      ? `(${ignoredOutdated.length}，配置见 ${IGNORE_CONFIG_REL_PATH})`
      : `(${ignoredOutdated.length})`
    writeLine(`\n${paint('[已忽略的更新]', '1;36')} ${paint(ignoredMeta, '90')}`)
    const ignoredRows = ignoredOutdated.map(entry => [
      entry.name,
      `${paint(entry.currentDisplay, '90')} -> ${formatLatestVersion(entry.latest, entry.level)} ${paint(`(${entry.level})`, '90')}`,
      ignoreReasons.get(entry.name),
    ])
    printTable(
      ['Package', 'Version', 'Reason'],
      ignoredRows,
      { lastColumnColorCode: '90' },
    )
  }
}

/** 按清单首项识别根包名，用于在输出中简写为 root */
function getRootManifestName(manifests) {
  return manifests[0]?.relPath === 'package.json'
    ? manifests[0].name
    : ''
}

/** 输出过期与版本漂移检查报告 */
function runCheck(argv = [], config = normalizeDepsOptions()) {
  const flags = parseCliArgs(argv, false)
  const hasIgnoreConfig = existsSync(IGNORE_CONFIG_PATH)
  const scopeSummary = formatScopeSummary(config.scopes)
  if (flags.help) {
    const ignoreOptionLine = hasIgnoreConfig
      ? `  --ignore <pkg1,pkg2>  临时忽略指定包名（与 ${IGNORE_CONFIG_REL_PATH} 合并）`
      : '  --ignore <pkg1,pkg2>  临时忽略指定包名'
    const helpLines = ['用法: pnpm deps:outdated [选项]']
    if (scopeSummary) {
      helpLines.push(`检查范围: ${scopeSummary}`)
    }
    helpLines.push(
      '',
      '选项:',
      ignoreOptionLine,
      '  --include-ignored     把已忽略的包一并归入常规更新分组显示',
    )
    writeLine(helpLines.join('\n'))
    return
  }

  const ignoreReasons = buildIgnoreReasons(flags.ignore, IGNORE_CONFIG_PATH)
  const sharedLatestByPkg = new Map()
  if (scopeSummary) {
    writeLine(`检查范围: ${scopeSummary}`)
  }

  const results = config.scopes.map(scope => inspectScope(
    scope,
    sharedLatestByPkg,
    config.isMultiScope
      ? null
      : ({ manifests, catalog }) => {
          if (scope.includeCatalog) {
            writeLine(`正在检查 ${manifests.length} 个工作区清单与 catalog（${catalog.entries.size} 个共享版本）...`)
          }
          else {
            writeLine(`正在检查 ${manifests.length} 个清单的直接第三方依赖...`)
          }
        },
  ))

  for (const result of results) {
    if (config.isMultiScope) {
      writeLine(`\n${paint(`=== ${result.scope.label} ===`, '1;34')}`)
      if (result.scope.includeCatalog) {
        writeLine(`共 ${result.manifests.length} 个工作区清单与 catalog（${result.catalog.entries.size} 个共享版本）`)
      }
      else {
        writeLine(`共 ${result.manifests.length} 个清单，${result.depNames.length} 个直接第三方依赖`)
      }
    }
    if (result.emptyDirectDeps) {
      writeLine(`\n${paint('未发现直接第三方依赖，无需检查更新。', '32')}`)
      if (!config.isMultiScope)
        return
      continue
    }
    printScopeCheckReport(result, flags, ignoreReasons, hasIgnoreConfig)
  }

  writeLine('\n常用更新命令:')
  writeLine('  pnpm deps:update --patch            # 仅更新全部 patch 补丁版本并安装')
  writeLine('  pnpm deps:update --minor            # 更新全部 patch + minor 版本并安装')
  writeLine('  pnpm deps:update --minor --dry-run  # 仅预览将修改的文件，不落盘不安装')
  writeLine('  pnpm deps:update --only <pkg>       # 仅更新指定包到最新版')
  writeLine('  pnpm deps:update --ignore pkg       # 本次额外忽略指定包')
  writeLine('  pnpm deps:update --all              # 更新全部未忽略依赖（含 major）')
}

/** 判断某个可升级包是否命中更新范围 */
function matchesScope(entry, flags, scope) {
  if (flags.only.size > 0) {
    return flags.only.has(entry.name)
  }
  if (scope === 'all')
    return true
  if (scope === 'minor')
    return entry.level === 'patch' || entry.level === 'minor'
  return entry.level === 'patch'
}

/** 按原缩进与行尾换行风格写回 package.json */
function formatManifestLikeOriginal(manifest, rawText) {
  const newline = rawText.includes('\r\n')
    ? '\r\n'
    : '\n'
  const endsWithNewline = rawText.endsWith('\n')
  const serialized = `${JSON.stringify(manifest, null, 2).replaceAll('\n', newline)}${endsWithNewline ? newline : ''}`
  return serialized
}

/** 读取文件快照，用于失败时恢复原状态或删除新建文件 */
function snapshotFile(filePath) {
  if (!existsSync(filePath)) {
    return {
      exists: false,
      content: null,
    }
  }
  return {
    exists: true,
    content: readFileSync(filePath),
  }
}

/** 按快照恢复单个文件，若原本不存在则删除新生成的文件 */
function restoreFileSnapshot(filePath, snapshot) {
  if (!snapshot)
    return
  try {
    if (snapshot.exists) {
      writeFileSync(filePath, snapshot.content)
    }
    else {
      rmSync(filePath, { force: true })
    }
  }
  catch {
    process.stderr.write(`回滚以下文件失败，请手动核对: ${filePath}\n`)
  }
}

/** 写回或锁文件同步失败时按备份内容尽量回滚已触及的文件 */
function restoreBackups(backups, writtenPaths) {
  const failedPaths = []
  for (let i = writtenPaths.length - 1; i >= 0; i--) {
    const filePath = writtenPaths[i]
    if (!backups.has(filePath))
      continue
    try {
      writeFileSync(filePath, backups.get(filePath), 'utf8')
    }
    catch {
      failedPaths.push(filePath)
    }
  }
  if (failedPaths.length > 0) {
    process.stderr.write(`回滚以下文件失败，请手动核对: ${failedPaths.join(', ')}\n`)
  }
}

/** 默认在工作区根目录执行 pnpm install 更新依赖与锁文件 */
function runDefaultSyncLockfile({ rootDir }) {
  writeLine('\n正在执行 pnpm install 更新依赖与锁文件...')
  const installResult = spawnSync('pnpm', ['install', '--no-frozen-lockfile'], {
    cwd: rootDir,
    stdio: 'inherit',
  })
  if (installResult.error) {
    throw new Error(`执行 pnpm install 失败: ${installResult.error.message}`, { cause: installResult.error })
  }
  if (installResult.status !== 0) {
    throw new Error(`执行 pnpm install 失败（退出码 ${installResult.status ?? 1}）`)
  }
}

/** 执行依赖更新流程 */
function runUpdate(argv = [], config = normalizeDepsOptions()) {
  const flags = parseCliArgs(argv, true)
  const hasIgnoreConfig = existsSync(IGNORE_CONFIG_PATH)
  const scopeSummary = formatScopeSummary(config.scopes)
  if (flags.help) {
    const onlyOptionLine = hasIgnoreConfig
      ? '  --only <pkg1,pkg2> 仅更新指定包名到最新版（可覆盖 ignore.json）'
      : '  --only <pkg1,pkg2> 仅更新指定包名到最新版'
    const ignoreOptionLine = hasIgnoreConfig
      ? `  --ignore <pkg>     临时忽略指定包（与 ${IGNORE_CONFIG_REL_PATH} 合并）`
      : '  --ignore <pkg>     临时忽略指定包'
    const includeIgnoredLine = hasIgnoreConfig
      ? '  --include-ignored  连同 ignore.json 中的包一并更新'
      : '  --include-ignored  不按忽略配置过滤，连同已忽略项一并更新'
    const dryRunLine = config.isMultiScope
      ? '  --dry-run          仅预览将改动的依赖文件，不写文件不安装也不更新锁文件'
      : '  --dry-run          仅预览将改动的 package.json，不写文件不执行 pnpm install'
    const noInstallLine = config.isMultiScope
      ? '  --no-install       修改依赖文件后跳过安装与锁文件更新'
      : '  --no-install       修改 package.json 后跳过 pnpm install'
    const helpLines = ['用法: pnpm deps:update [选项]']
    if (scopeSummary) {
      helpLines.push(`更新范围: ${scopeSummary}`)
    }
    helpLines.push(
      '',
      '选项:',
      '  --patch            仅更新补丁版本 (patch)',
      '  --minor            更新补丁和次版本 (patch + minor)',
      '  --all              更新全部未忽略版本（含 major 大版本）',
      onlyOptionLine,
      ignoreOptionLine,
      includeIgnoredLine,
      dryRunLine,
      noInstallLine,
    )
    writeLine(helpLines.join('\n'))
    return
  }

  if (scopeSummary) {
    writeLine(`更新范围: ${scopeSummary}`)
  }

  // 1. 未指定升级范围时，默认只预览补丁和次版本更新
  const hasExplicitScope = flags.patch || flags.minor || flags.all || flags.only.size > 0
  let effectiveScope = 'patch'
  if (flags.all) {
    effectiveScope = 'all'
  }
  else if (flags.minor || !hasExplicitScope) {
    effectiveScope = 'minor'
  }
  const effectiveDryRun = flags.dryRun || !hasExplicitScope

  if (!hasExplicitScope) {
    writeLine('未指定更新级别，默认按 --minor --dry-run 预览（加 --patch / --minor / --all / --only 才会实际修改）。')
  }

  const ignoreReasons = buildIgnoreReasons(flags.ignore, IGNORE_CONFIG_PATH)
  const sharedLatestByPkg = new Map()

  // 2. 先完成全部范围的只读检查，任一范围失败时直接退出且不写入任何文件
  const results = config.scopes.map(scope => inspectScope(scope, sharedLatestByPkg))
  if (!config.isMultiScope && results[0].emptyDirectDeps) {
    writeLine('未发现直接第三方依赖，无需检查更新。')
    return
  }

  // 3. 在升级范围内筛选依赖、应用忽略规则并计算全部待写入变更
  const skippedIgnoredNames = new Set()
  const plannedWrites = []
  let selectedCount = 0

  for (const result of results) {
    if (result.emptyDirectDeps)
      continue
    const scoped = result.outdated.filter(entry => matchesScope(entry, flags, effectiveScope))
    const selected = []

    for (const entry of scoped) {
      const cliIgnored = flags.ignore.has(entry.name)
      const configIgnored = ignoreReasons.has(entry.name) && !flags.includeIgnored && flags.only.size === 0
      if (cliIgnored || configIgnored) {
        skippedIgnoredNames.add(entry.name)
      }
      else {
        selected.push(entry)
      }
    }

    if (selected.length === 0)
      continue
    selectedCount += selected.length

    const selectedVersionMap = new Map(selected.map(entry => [entry.name, entry.latest]))
    const { scope, manifests, workspaceYamlPath, catalog } = result

    if (scope.includeCatalog) {
      const catalogUpdates = new Map()
      const catalogChanges = []
      for (const entry of selected) {
        const catalogVersion = catalog.entries.get(entry.name)
        if (!catalogVersion)
          continue
        if (compareSemver(entry.latest, catalogVersion) <= 0)
          continue
        const upgradeLevel = classifyUpgrade(catalogVersion, entry.latest)
        catalogUpdates.set(entry.name, entry.latest)
        catalogChanges.push(`catalog.${entry.name}: ${paint(catalogVersion, '90')} -> ${formatLatestVersion(entry.latest, upgradeLevel)}`)
      }

      if (catalogUpdates.size > 0) {
        plannedWrites.push({
          scopeId: scope.id,
          scopeLabel: scope.label,
          filePath: workspaceYamlPath,
          label: 'pnpm-workspace.yaml (catalog)',
          changes: catalogChanges,
          originalContent: catalog.rawText,
          nextContent: updateWorkspaceCatalogText(catalog.rawText, catalogUpdates),
        })
      }
    }

    for (const manifestEntry of manifests) {
      const fileChanges = []
      for (const section of DEP_SECTIONS) {
        const deps = manifestEntry.manifest[section]
        if (!deps || typeof deps !== 'object')
          continue
        for (const [depName, currentSpec] of Object.entries(deps)) {
          if (currentSpec === CATALOG_SPEC)
            continue
          const targetVersion = selectedVersionMap.get(depName)
          if (!targetVersion)
            continue
          if (!isTrackableExternalDep(depName, currentSpec, scope.includeCatalog))
            continue
          if (compareSemver(targetVersion, currentSpec) <= 0)
            continue
          const upgradeLevel = classifyUpgrade(currentSpec, targetVersion)
          deps[depName] = targetVersion
          fileChanges.push(`${section}.${depName}: ${paint(currentSpec, '90')} -> ${formatLatestVersion(targetVersion, upgradeLevel)}`)
        }
      }
      if (fileChanges.length > 0) {
        plannedWrites.push({
          scopeId: scope.id,
          scopeLabel: scope.label,
          filePath: manifestEntry.filePath,
          label: `${manifestEntry.relPath} (${manifestEntry.name})`,
          changes: fileChanges,
          originalContent: manifestEntry.rawText,
          nextContent: formatManifestLikeOriginal(manifestEntry.manifest, manifestEntry.rawText),
        })
      }
    }
  }

  if (skippedIgnoredNames.size > 0) {
    writeLine(`已跳过忽略列表中的 ${skippedIgnoredNames.size} 个包: ${[...skippedIgnoredNames].join(', ')}`)
  }

  if (selectedCount === 0) {
    writeLine('当前更新范围内没有需要升级的依赖。')
    return
  }

  if (plannedWrites.length === 0) {
    writeLine('未发现需要修改的清单或 catalog 配置。')
    return
  }

  const backups = new Map()
  const writtenPaths = []

  if (!effectiveDryRun) {
    for (const writePlan of plannedWrites) {
      if (!backups.has(writePlan.filePath)) {
        backups.set(writePlan.filePath, writePlan.originalContent)
      }
    }
    try {
      for (const writePlan of plannedWrites) {
        writtenPaths.push(writePlan.filePath)
        writeFileSync(writePlan.filePath, writePlan.nextContent, 'utf8')
      }
    }
    catch (error) {
      if (['EACCES', 'EPERM', 'EROFS', 'ENOENT'].includes(error?.code)) {
        writtenPaths.pop()
      }
      restoreBackups(backups, writtenPaths)
      throw error
    }
  }

  // 4. 打印变更清单，仅在实际更新且允许安装时同步锁文件
  const modeLabel = effectiveDryRun
    ? '[Dry Run 预览]'
    : '[已更新清单]'
  writeLine(`\n${modeLabel} 共涉及 ${plannedWrites.length} 个配置文件:`)
  for (const scope of config.scopes) {
    const group = plannedWrites.filter(entry => entry.scopeId === scope.id)
    if (group.length === 0)
      continue
    if (config.isMultiScope) {
      writeLine(`\n${paint(`=== ${scope.label} ===`, '1;34')}`)
    }
    for (const entry of group) {
      writeLine(`- ${entry.label}`)
      for (const change of entry.changes) {
        writeLine(`    ${change}`)
      }
    }
  }

  if (effectiveDryRun) {
    if (!hasExplicitScope) {
      writeLine('\n如确认更新以上次版本及补丁，请执行: pnpm deps:update --minor')
    }
    return
  }

  if (flags.noInstall) {
    const hintText = config.syncLockfile
      ? '已跳过依赖安装与锁文件更新。'
      : '已跳过 pnpm install，请记得手动执行 pnpm install 刷新 pnpm-lock.yaml。'
    writeLine(`\n${hintText}`)
    return
  }

  const changedScopeIds = new Set(plannedWrites.map(item => item.scopeId))
  const lockBackups = []
  const runDefaultInstall = (targetRoot = config.rootDir) => {
    const lockfilePath = join(targetRoot, 'pnpm-lock.yaml')
    lockBackups.push({
      filePath: lockfilePath,
      snapshot: snapshotFile(lockfilePath),
    })
    runDefaultSyncLockfile({ rootDir: targetRoot })
  }

  try {
    if (config.syncLockfile) {
      config.syncLockfile({
        rootDir: config.rootDir,
        changedScopeIds,
        runDefaultInstall,
      })
    }
    else {
      runDefaultInstall(config.rootDir)
    }
  }
  catch (error) {
    for (let i = lockBackups.length - 1; i >= 0; i--) {
      const { filePath, snapshot } = lockBackups[i]
      restoreFileSnapshot(filePath, snapshot)
    }
    restoreBackups(backups, writtenPaths)
    throw error
  }
}

/**
 * 执行依赖检查或更新流程
 *
 * @param {string} subcommand 子命令（check / update）
 * @param {string[]} argv 子命令参数
 * @param {object} options 运行配置项
 */
export function runDepsCheck(subcommand = 'check', argv = [], options = {}) {
  const config = normalizeDepsOptions(options)
  if (subcommand === 'check') {
    runCheck(argv, config)
  }
  else if (subcommand === 'update') {
    runUpdate(argv, config)
  }
  else {
    console.error(`未知子命令: ${subcommand}（支持 check / update）`)
    process.exitCode = 1
  }
}

/** 判断当前模块是否作为 CLI 入口直接执行 */
function isDirectExecution() {
  const entryArg = process.argv[1]
  if (!entryArg)
    return false
  const modulePath = fileURLToPath(import.meta.url)
  try {
    return realpathSync(entryArg) === realpathSync(modulePath)
  }
  catch {
    return pathToFileURL(entryArg).href === import.meta.url
  }
}

function main() {
  const [subcommand = 'check', ...restArgs] = process.argv.slice(2)
  runDepsCheck(subcommand, restArgs)
}

if (isDirectExecution()) {
  main()
}
