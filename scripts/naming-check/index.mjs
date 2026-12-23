import { readdirSync, readFileSync, statSync } from 'node:fs'
import { basename, extname, join, relative } from 'node:path'
import process from 'node:process'

/**
 * 项目命名门禁
 * 代码文件检查文件命名，以及自己声明的名称是否使用禁用后缀或禁用动词；导入的第三方 API、参数、注释、字符串和 Markdown 不检查
 */

const ROOTS = [
  'apps',
  'packages',
  'plugins',
  'scripts',
  'docs',
]
const CODE_EXTENSIONS = new Set(['.ts', '.vue', '.mjs', '.js'])
const SKIP_PREFIXES = new Set(['scripts/naming-check'])
const SKIP_SEGMENT_NAMES = new Set(['node_modules', 'dist', 'public'])
const SKIP_PATH_PATTERNS = [
  /^(?:apps|packages|plugins)\/[^/]+\/src\/components\/ui(?:\/|$)/,
]
const forbiddenVerb = ['res', 'olve'].join('')
const forbiddenSuffixes = [
  'Info',
  'Data',
  'Detail',
  'Wrapper',
  'Container',
  'Box',
  'Holder',
  'Manager',
  'Handler',
  'Helper',
  'Util',
  'Common',
  'Generic',
  'Base',
  'Component',
  'Item',
  'Response',
]
const declarationPattern = new RegExp(
  `\\b(?:interface|type|class|function|const|let|var)\\s+(\\w+(?:${forbiddenSuffixes.join('|')}))\\b`,
)
const vueFilePattern = new RegExp(`^\\w+(?:${forbiddenSuffixes.join('|')})$`)
const defineOptionsPattern = new RegExp(
  `defineOptions\\(\\s*\\{\\s*name:\\s*['"](\\w+(?:${forbiddenSuffixes.join('|')}))['"]`,
)
const verbPattern = new RegExp(`\\b(?:interface|type|enum|class|function|const|let|var)\\s+(\\w*${forbiddenVerb}\\w*)\\b`, 'i')
const violations = []

/** shadcn 生成目录、构建产物、依赖目录与脚本自身不参与扫描 */
function isSkipped(target) {
  const normalized = target.replaceAll('\\', '/')
  const segments = normalized.split('/')
  if (segments.some(segment => SKIP_SEGMENT_NAMES.has(segment))) {
    return true
  }
  if ([...SKIP_PREFIXES].some(prefix => normalized === prefix || normalized.startsWith(`${prefix}/`))) {
    return true
  }
  return SKIP_PATH_PATTERNS.some(pattern => pattern.test(normalized))
}

/** 递归收集扫描根下的文件，调用方再按扩展名选择规则 */
function collectFiles(target, files) {
  if (isSkipped(target)) {
    return
  }
  const stats = statSync(target)
  if (stats.isFile()) {
    files.push(target)
    return
  }
  for (const entry of readdirSync(target)) {
    collectFiles(join(target, entry), files)
  }
}

for (const root of ROOTS) {
  const files = []
  try {
    collectFiles(root, files)
  }
  catch {
    continue
  }
  for (const file of files) {
    const extension = extname(file)
    if (!CODE_EXTENSIONS.has(extension)) {
      continue
    }
    const normalizedRel = relative('.', file).replaceAll('\\', '/')
    if (extension === '.vue') {
      const componentStem = basename(file, '.vue')
      if (vueFilePattern.test(componentStem)) {
        violations.push(`${relative('.', file)} Vue 组件文件名使用禁用后缀：${componentStem}`)
      }
      if (componentStem !== 'index' && !/^\[.+\]$/.test(componentStem) && !/^[A-Z][A-Za-z0-9]*$/.test(componentStem)) {
        violations.push(`${relative('.', file)} Vue 组件文件名须为 PascalCase：${basename(file)}`)
      }
      if (normalizedRel.includes('/views/') && componentStem.endsWith('Filters')) {
        violations.push(`${relative('.', file)} 不单独拆分 *Filters.vue，请用 *Search.vue 或 DataTableToolbar`)
      }
    }
    const fileName = basename(file)
    if (['utils2.ts', 'common.ts'].includes(fileName) && normalizedRel.includes('/src/') && !normalizedRel.includes('/enums/generated/')) {
      violations.push(`${normalizedRel} 禁止创建杂项文件 ${fileName}`)
    }
    if (/\/composables\/[^/]+\.ts$/.test(normalizedRel) && fileName !== 'index.ts' && !/^use[A-Z]/.test(fileName)) {
      violations.push(`${normalizedRel} 组合式函数文件须以 useXxx 命名`)
    }
    const viewsSub = normalizedRel.match(/\/views\/(.+)\/[^/]+$/)?.[1]
    if (viewsSub) {
      for (const seg of viewsSub.split('/')) {
        if (!/^(?:\([a-z-]+\)|_[a-z-]+|[a-z0-9-]+)$/.test(seg)) {
          violations.push(`${normalizedRel} views 下目录须为 kebab-case：${seg}`)
        }
      }
    }
    const lines = readFileSync(file, 'utf8').split(/\r?\n/)
    lines.forEach((line, index) => {
      const declaration = line.match(declarationPattern)?.[1]
      if (declaration) {
        violations.push(`${relative('.', file)}:${index + 1} 项目标识符使用禁用后缀：${declaration}`)
      }
      const componentName = extension === '.vue'
        ? line.match(defineOptionsPattern)?.[1]
        : undefined
      if (componentName) {
        violations.push(`${relative('.', file)}:${index + 1} 组件名使用禁用后缀：${componentName}`)
      }
      const verb = line.match(verbPattern)?.[1]
      if (verb) {
        violations.push(`${relative('.', file)}:${index + 1} 使用禁用英文动词：${verb}`)
      }
    })
  }
}

if (violations.length > 0) {
  console.error(violations.join('\n'))
  process.exitCode = 1
}
else {
  process.stdout.write('naming-check 通过：未发现禁用动词或项目自定义后缀。\n')
}
