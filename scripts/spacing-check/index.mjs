#!/usr/bin/env node
/**
 * 间距写法检查：业务代码不能再用与统一间距相同或接近的数字类名
 *
 * 统一间距定义在 `packages/ui/src/styles/globals.css`：`tight=2u`、`base=4u`、`loose=6u`、`shell=8u`
 * `gap-2`、`p-4`、`py-6`、`gap-8` 与这些间距重复，
 * 请分别改用 `gap-tight`、`p-base`、`py-loose`、`gap-shell`
 * `3` 和 `3.5` 夹在 `tight` 与 `base` 之间，会增加额外的间距规格，因此也不允许使用
 *
 * 允许保留：
 * - `0`、`0.5`、`1`、`1.5`：控件微间距；`2.5` 仅允许 padding，供徽章、胶囊等控件内部使用
 * - gap、space、margin 的 `2.5` 仍属于页面节奏，使用语义 token
 * - `5` 或 `10` 以上：用于树缩进、图标偏移等固定尺寸，不按页面间距检查
 * - `packages/ui/src/components/ui/**`：由 `shadcn CLI` 生成，不检查
 */
import { readFileSync } from 'node:fs'
import { extname, join, relative } from 'node:path'
import process from 'node:process'
import { collectSourceFiles, collectWorkspaceSourceRoots, readClassGroups } from '../style-check/class-sources.mjs'

const projectRoot = join(import.meta.dirname, '..', '..')
const sourceRoots = process.argv[2]
  ? [process.argv[2]]
  : collectWorkspaceSourceRoots(projectRoot)

// 不检查自动生成的 UI 组件和根字号配置文件
const EXCLUDED_PATTERNS = [
  /(?:^|\/)src\/components\/ui\//,
  /(?:^|\/)src\/styles\/size\.css$/,
]

// 匹配间距类名前缀，以及与统一间距重复或过于接近的数字
const FORBIDDEN_CLASS_PATTERN
  = /(?<![\w-])(?:gap|gap-x|gap-y|space-x|space-y|p|px|py|pt|pb|pl|pr|m|mx|my|mt|mb|ml|mr)-(?:3\.5|[23468])(?![\w.-])|(?<![\w-])(?:gap(?:-[xy])?|space-[xy]|m[xytrbl]?)-2\.5(?![\w.-])|(?<![\w-])space-[xy]-[^\s'"`]+/g

const SEMANTIC_TIERS = ['tight', 'base', 'loose', 'shell']

const violations = []

for (const sourceRoot of sourceRoots) {
  for (const filePath of collectSourceFiles(sourceRoot)) {
    const relativePath = relative(projectRoot, filePath).replaceAll('\\', '/')
    if (EXCLUDED_PATTERNS.some(pattern => pattern.test(relativePath)))
      continue

    const content = readFileSync(filePath, 'utf8')
    for (const group of readClassGroups(content, extname(filePath))) {
      // 明确的树层级几何白名单，不豁免文件内其他节奏间距
      if (group.origin === 'TREE_INDENT_CLASSES' && /^ml-(?:[0369]|12|15|18)$/.test(group.text))
        continue
      const matches = group.text.match(FORBIDDEN_CLASS_PATTERN) ?? []
      const tokens = group.text.split(/\s+/)
      for (const tier of SEMANTIC_TIERS) {
        if (tokens.includes(`px-${tier}`) && tokens.includes(`py-${tier}`))
          matches.push(`px-${tier} py-${tier} → p-${tier}`)
      }
      if (matches.length > 0)
        violations.push({ file: relativePath, line: content.slice(0, group.index).split('\n').length, classes: matches })
    }
  }
}

if (violations.length > 0) {
  console.error('发现裸数字间距类（应使用 tight/base/loose/shell token）：\n')
  for (const violation of violations)
    console.error(`  ${violation.file}:${violation.line}  ${violation.classes.join(' ')}`)
  console.error(`\n共 ${violations.length} 处。对应关系：2→tight，4→base，6→loose，8→shell；3 档请归入 tight 或 base。`)
  process.exit(1)
}

process.stdout.write('spacing-check 通过：业务代码无裸数字节奏间距。\n')
