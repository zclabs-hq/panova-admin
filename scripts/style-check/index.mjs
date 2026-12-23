#!/usr/bin/env node
/** 检查业务 Vue class、TS 静态 class 定义和 CSS @apply；生成层只读 */
import { readFileSync } from 'node:fs'
import { extname, join, relative } from 'node:path'
import process from 'node:process'
import { collectSourceFiles, collectWorkspaceSourceRoots, extractTokenGroups, readClassGroups } from './class-sources.mjs'

const projectRoot = join(import.meta.dirname, '..', '..')
const sourceRoots = process.argv[2]
  ? [process.argv[2]]
  : collectWorkspaceSourceRoots(projectRoot)

// shadcn CLI 生成的 UI 层不检查
const EXCLUDED_PATTERN = /(?:^|\/)src\/components\/ui\//

/**
 * 去掉工作区包前缀，统一按 `src/...` 匹配白名单路径
 *
 * @param {string} relativePath 相对项目根目录的路径
 * @returns {string} 规范化后的 `src/...` 相对路径
 */
function toPackageSourcePath(relativePath) {
  return relativePath.replaceAll('\\', '/').replace(/^(?:apps|packages|plugins)\/[^/]+\//, '')
}

// 变体前缀（sm:/hover:/dark: 等）后跟裸字号，px 与 rem 都算：字号一律走标度
const MAGIC_FONT_PATTERN = /(?:^|:)text-\[[\d.]+(?:px|rem|em)\]$/
const NON_STANDARD_BORDER_PATTERN = /^border-(?:dashed|dotted|double|none|0|transparent|(?:primary|secondary|accent|destructive|warning|success|info|muted)(?:\/|$))/
const SEPARATOR_HEIGHT_PATTERN = /(?:^|:)h-[^\s!]+$/
const SUBTLE_STATUS_BG_PATTERN = /(?:^|:)bg-(?:success|warning|destructive|info)-subtle$/

/**
 * 检查同一组 class 的布局写法、重复对齐设置和字号
 *
 * @param {string[]} tokens 同一条件分支中的样式类
 * @param {{ tag?: string, definition?: string, orientation?: string, inNoticeBar?: boolean }} context 元素标签、样式定义名、方向属性和组件位置标记
 * @returns {string[]} 需要调整的样式及对应说明
 */
function inspectTokens(tokens, { tag, definition, orientation, inNoticeBar }) {
  const has = token => tokens.includes(token)
  const issues = []

  // 裸 flex 布局：flex flex-col → col；flex items-center → row（inline-flex 不含 `flex` 独立 token）
  if (has('flex') && has('flex-col') && definition !== 'col')
    issues.push('`flex flex-col` → `col`')
  else if (has('flex') && has('items-center') && !['row', 'row-between', 'row-center'].includes(definition))
    issues.push('`flex items-center` → `row`（含 justify 用 `row-between/row-center`）')

  if (has('inline-flex') && has('items-center') && definition !== 'row-inline')
    issues.push('`inline-flex items-center` → `row-inline`')

  // row 冗余：row 已含 items-center；主轴对齐走 row-between/row-center
  if (has('row')) {
    if (has('items-center'))
      issues.push('`row` 已含 `items-center`，删除冗余 `items-center`')
    if (has('justify-between'))
      issues.push('`row justify-between` → `row-between`')
    if (has('justify-center'))
      issues.push('`row justify-center` → `row-center`')
  }

  // row 系列的意义就是垂直居中，需要顶部、底部或基线对齐时直接写 flex
  const rowUtility = [
    'row',
    'row-between',
    'row-center',
    'row-inline',
  ].find(has)
  if (rowUtility && tokens.some(token => /^items-(?!center$)/.test(token)))
    issues.push(`\`${rowUtility}\` 已含 \`items-center\`，其他对齐改写 \`flex items-*\``)

  // col 与 flex 不并写
  if (has('col') && has('flex') && definition !== 'col')
    issues.push('`col` 已含 `flex flex-col`，删除冗余 `flex`')

  // 裸字号
  for (const token of tokens) {
    if (MAGIC_FONT_PATTERN.test(token))
      issues.push(`裸字号 \`${token}\` → 用 \`text-xs/sm/base/...\` 标度`)
  }

  // 等宽数字已在 body 全局开启
  if (has('tabular-nums'))
    issues.push('数字已全局等宽，删除 `tabular-nums`')

  // 手拼标题：三 token 齐全才算，避免误伤头像首字母/强调数字（它们用 text-primary/font-bold）
  if (!definition?.startsWith('text-title') && has('font-semibold') && has('text-foreground')) {
    if (has('text-base'))
      issues.push('`text-base font-semibold text-foreground` → `text-title`')
    else if (has('text-lg'))
      issues.push('`text-lg font-semibold text-foreground` → `text-title-lg`')
    else if (has('text-2xl'))
      issues.push('`text-2xl font-semibold text-foreground` → `text-title-page`')
  }

  // 明确的标题标签不再要求颜色 token 齐全；头像、指标和实体大标题不会命中
  if (/^h[1-6]$/.test(tag) && (has('font-semibold') || has('font-medium'))
    && [
      'text-sm',
      'text-base',
      'text-lg',
      'text-2xl',
    ].some(has)) {
    issues.push('标题按职责使用 text-title-compact / text-title / text-title-lg / text-title-page')
  }

  // 辅助文字有统一语义：说明、标签和小号元信息不再手拼字号、字重和颜色
  // 组件标签依赖 tailwind-merge 覆盖字号和颜色，因此保留可合并的原子类
  if (!/^[A-Z]/.test(tag ?? '')) {
    const muted = has('text-muted-foreground')
    if (muted && has('text-xs') && has('font-medium')) {
      if (definition !== 'text-label-muted')
        issues.push('`text-xs font-medium text-muted-foreground` → `text-label-muted`')
    }
    else if (muted && has('text-sm')) {
      if (definition !== 'text-description-muted')
        issues.push('`text-sm text-muted-foreground` → `text-description-muted`')
    }
    else if (muted && has('text-xs') && !has('font-semibold') && definition !== 'text-caption-muted') {
      issues.push('`text-xs text-muted-foreground` → `text-caption-muted`')
    }
  }

  if (['text-caption-muted', 'text-label-muted', 'text-description-muted'].some(has)
    && ['text-xs', 'text-sm', 'text-base'].some(has)) {
    issues.push('辅助文字工具类已包含字号，不再叠加 `text-xs/sm/base`')
  }

  // 录入控件的阴影由 components.css 统一去掉，调用方不再重复声明
  if ([
    'Input',
    'TextInput',
    'Textarea',
    'SelectTrigger',
    'ComboboxInput',
  ].includes(tag)
  && tokens.some(token => /^shadow-(?:none|xs|sm)$/.test(token))) {
    issues.push('录入控件统一无阴影，删除 `shadow-*`')
  }

  if ([
    'Button',
    'Input',
    'SelectTrigger',
    'TabsTrigger',
  ].includes(tag)
  && tokens.some(token => /^(?:h|size)-(?:[789]|10)$/.test(token))) {
    issues.push('控件尺寸使用 control-tight / control / control-spacious / control-prominent')
  }

  // 垂直分隔线：Separator.vue 内置 data-[orientation=vertical]:h-full，普通 h-*（无 !）在 flex 行里会退化为 0px
  if (tag === 'Separator' && orientation === 'vertical'
    && tokens.some(token => !token.startsWith('data-[orientation=vertical]:') && !token.endsWith('!') && SEPARATOR_HEIGHT_PATTERN.test(token))) {
    issues.push('垂直 `<Separator>` 需用 `h-*!`（如 `h-4!` / `h-5!`），否则会被内置 `data-[orientation=vertical]:h-full` 覆盖')
  }

  // 手写卡片和弱化表面：排除工具类定义自身，以及虚线、无边框或自定义边框色等非标准边框
  if (has('border') && !tokens.some(token => NON_STANDARD_BORDER_PATTERN.test(token))) {
    if (has('bg-card') && definition !== 'surface-raised')
      issues.push('`border` + `bg-card` → `surface-raised`')
    else if (has('bg-muted/40') && definition !== 'surface-muted')
      issues.push('`border` + `bg-muted/40` → `surface-muted`')
  }

  // 提示条统一使用 NoticeBar：禁止残留 surface-destructive 或手写左边框浅底提示条
  if (has('surface-destructive'))
    issues.push('`surface-destructive` 已移除，改用 `<NoticeBar tone="destructive" variant="bordered">`')

  if (!inNoticeBar && has('border-l-2') && tokens.some(token => SUBTLE_STATUS_BG_PATTERN.test(token)))
    issues.push('左边框浅底提示条统一改用 `<NoticeBar>`')

  return issues
}

// 原生表单与交互元素只在白名单文件中保留
const NATIVE_ELEMENT_ALLOWLIST = {
  'src/components/ui-ext/plain-button/PlainButton.vue': ['button'],
}

// 模板标签与渲染函数 h() 中的原生表单元素
const NATIVE_ELEMENT_PATTERN = /<(input|select|textarea|button|label|details|summary)(?=[\s>/])|\bh\(\s*['"](input|select|textarea|button|label|details|summary)['"]/g

// 十六进制颜色与 rgb/rgba 字面量（非 hex 的 #anchor、#foo-bar 由右侧负向边界与前缀规则排除）
const COLOR_LITERAL_PATTERN = /(?<!&)#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})(?![\w-])|\brgba?\s*\(/gi
const HEX_REFERENCE_PREFIX_PATTERN = /(?:https?:\/\/[^\s'"`<>]*|\b(?:href|xlink:href|src|id|for|name|to)\s*=\s*['"]?|\burl\(\s*['"]?)$/i

/** 找出原生 HTML table、裸 TooltipProvider、静态 style 属性和裸十六进制颜色 */
function findExtraStyleIssues(content, extension, relativePath) {
  // 1. 规范化包内相对路径并初始化违规记录
  const pkgPath = toPackageSourcePath(relativePath)
  const issues = []

  // 2. 扫描 Vue 模板中的禁用原生标签、静态 style 与 FormField 控件绑定
  if (extension === '.vue') {
    const templateMatch = content.match(/<template>([\s\S]*)<\/template>/)
    if (templateMatch) {
      const tpl = templateMatch[1]
      const tplOffset = templateMatch.index + '<template>'.length
      if (!pkgPath.startsWith('src/components/ui/table/') && !pkgPath.startsWith('src/components/data-table/')) {
        for (const match of tpl.matchAll(/<table(?=[\s>/])/g))
          issues.push({ index: tplOffset + match.index, issue: '禁用原生 `<table>`，改用 `useTablePage` / `useServerDataTable` / `useDataTable` + `DataTable`' })
      }
      if (!['src/App.vue', 'src/components/shell/components/layout/ShellLayout.vue'].includes(pkgPath) && !pkgPath.startsWith('src/components/ui/tooltip/')) {
        for (const match of tpl.matchAll(/<TooltipProvider(?=[\s>/])/g))
          issues.push({ index: tplOffset + match.index, issue: '`TooltipProvider` 只保留在 `App.vue` 与 `ShellLayout.vue`' })
      }
      for (const match of tpl.matchAll(/(?<![:\w-])style\s*=\s*['"]/g))
        issues.push({ index: tplOffset + match.index, issue: '禁止静态内联 `style`，静态样式改用 Tailwind 类，动态值改用 `:style`' })
      for (const match of tpl.matchAll(/<FormField\b[\s\S]*?<\/FormField>/g)) {
        const block = match[0]
        if (/<(?:PlainButton|button)[\s>]/.test(block) && !/\bcontrol\b/.test(block)) {
          issues.push({
            index: tplOffset + match.index,
            issue: 'FormField 包裹自定义交互按钮或卡片时，须解构 `v-slot="{ control }"` 并绑定 `control` 属性以支持首错聚焦',
          })
        }
      }
    }
  }

  // 3. 扫描非主题白名单文件中的硬编码十六进制颜色与 rgb/rgba 字面量
  const allowHex = [
    'src/styles/colors.css',
    'src/styles/appearance.css',
    'src/styles/theme.css',
    'src/composables/useWatermark.ts',
    'src/constants/colors.ts',
  ].includes(pkgPath)
  if (!allowHex) {
    const lines = content.split('\n')
    let pos = 0
    for (const line of lines) {
      const trimmed = line.trim()
      if (!trimmed.startsWith('//') && !trimmed.startsWith('*') && !trimmed.startsWith('/*') && !trimmed.startsWith('<!--') && !line.includes('SIGNATURE_INK_COLOR')) {
        for (const match of line.matchAll(COLOR_LITERAL_PATTERN)) {
          const before = line.slice(0, match.index)
          if (match[0].startsWith('#') && HEX_REFERENCE_PREFIX_PATTERN.test(before))
            continue
          issues.push({ index: pos + match.index, issue: `禁止硬编码颜色 \`${match[0]}\`，使用语义颜色 token` })
        }
      }
      pos += line.length + 1
    }
  }
  return issues
}

/**
 * 找出不在白名单中的原生表单元素
 * @param content 文件内容
 * @param relativePath 相对项目根目录的路径，用于匹配白名单
 */
function findNativeElements(content, relativePath) {
  const allowed = NATIVE_ELEMENT_ALLOWLIST[toPackageSourcePath(relativePath)] ?? []
  const issues = []
  for (const match of content.matchAll(NATIVE_ELEMENT_PATTERN)) {
    const tag = match[1] ?? match[2]
    if (!allowed.includes(tag))
      issues.push({ index: match.index, issue: `原生 \`${tag}\` → 改用组件库；确需保留时补充原因并加入白名单` })
  }
  return issues
}

/**
 * 找出表格操作列的手写写法：操作列统一走 DataTableRowActions，危险色走 destructive
 * @param content 文件内容
 * @param extension 文件扩展名，决定检查模板插槽还是行操作配置
 */
function findRowActionIssues(content, extension) {
  const issues = []
  if (extension === '.vue') {
    for (const match of content.matchAll(/<template #cell-actions[^>]*>([\s\S]*?)\n[ \t]*<\/template>/g)) {
      if (/<(?:Button|ActionIconButton|button)[\s>]/.test(match[1]))
        issues.push({ index: match.index, issue: '操作列手排按钮 → 用 `DataTableRowActions` 配置行操作' })
    }
  }
  if (extension === '.ts' && content.includes('DataTableRowAction')) {
    for (const match of content.matchAll(/class:\s*'[^']*(?:text-destructive|danger-action)[^']*'/g))
      issues.push({ index: match.index, issue: '行操作危险色 → `destructive: true`，class 不写颜色' })
  }
  return issues
}

// 中性悬停只用 hover:bg-accent；以下文件叠在 muted 底或需浅于激活态
const HOVER_OPACITY_ALLOWLIST = new Set([
  'src/components/data-table/components/DataTableRow.vue',
  'src/constants/multi-tab.ts',
])

/**
 * 找出中性悬停底色的透明度变体，含 group-hover:、dark:hover: 等前缀
 * @param content 文件内容
 * @param relativePath 相对项目根目录的路径，用于匹配白名单
 */
function findHoverOpacityIssues(content, relativePath) {
  if (HOVER_OPACITY_ALLOWLIST.has(toPackageSourcePath(relativePath)))
    return []
  return [
    ...content.matchAll(/\bhover:bg-(?:accent|muted)\/\d+/g),
  ].map(match => ({
    index: match.index,
    issue: `\`${match[0]}\` → 中性悬停统一用 \`hover:bg-accent\`；确需保留时补充原因并加入白名单`,
  }))
}

/**
 * 找出样式注释中的句号，范围是 CSS 文件和 Vue 的 style 块；脚本与模板注释由 ESLint 检查
 * @param content 文件内容
 * @param extension 文件扩展名
 */
function findStyleCommentFullStops(content, extension) {
  // 需要检查的样式源码区段
  const blocks = extension === '.css'
    ? [
        { text: content, offset: 0 },
      ]
    : [
        ...content.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g),
      ].map(match => ({ text: match[1], offset: match.index + match[0].indexOf(match[1]) }))
  return blocks.flatMap(({ text, offset }) => [
    ...text.matchAll(/\/\*[\s\S]*?\*\//g),
  ]
    .filter(match => match[0].includes('。'))
    .map(match => ({ index: offset + match.index, issue: '样式注释不写句号：句末直接结束，句中用逗号或分号' })))
}

const violations = []

for (const sourceRoot of sourceRoots) {
  for (const filePath of collectSourceFiles(sourceRoot)) {
    const relativePath = relative(projectRoot, filePath).replaceAll('\\', '/')
    if (EXCLUDED_PATTERN.test(relativePath))
      continue

    const content = readFileSync(filePath, 'utf8')
    if (extname(filePath) !== '.css') {
      for (const { index, issue } of findNativeElements(content, relativePath))
        violations.push({ file: relativePath, line: content.slice(0, index).split('\n').length, issue })
      for (const { index, issue } of findRowActionIssues(content, extname(filePath)))
        violations.push({ file: relativePath, line: content.slice(0, index).split('\n').length, issue })
    }
    for (const { index, issue } of findStyleCommentFullStops(content, extname(filePath)))
      violations.push({ file: relativePath, line: content.slice(0, index).split('\n').length, issue })
    for (const { index, issue } of findHoverOpacityIssues(content, relativePath))
      violations.push({ file: relativePath, line: content.slice(0, index).split('\n').length, issue })
    for (const { index, issue } of findExtraStyleIssues(content, extname(filePath), relativePath))
      violations.push({ file: relativePath, line: content.slice(0, index).split('\n').length, issue })
    const inNoticeBar = toPackageSourcePath(relativePath).startsWith('src/components/ui-ext/notice-bar/')

    for (const group of readClassGroups(content, extname(filePath))) {
      const line = content.slice(0, group.index).split('\n').length
      const seen = new Set()
      for (const tokens of extractTokenGroups(group.text)) {
        for (const issue of inspectTokens(tokens, { ...group, inNoticeBar })) {
          if (seen.has(issue))
            continue
          seen.add(issue)
          violations.push({ file: relativePath, line, issue })
        }
      }
    }
  }
}

if (violations.length > 0) {
  console.error('发现不规范样式写法（布局请用 row/col，字号请走 text-* 标度，中性悬停请用 hover:bg-accent，表单元素请用组件库）：\n')
  for (const violation of violations)
    console.error(`  ${violation.file}:${violation.line}  ${violation.issue}`)
  console.error(`\n共 ${violations.length} 处。语义工具类见 packages/ui/src/styles/utilities.css，字号标度见 Tailwind text-*。`)
  process.exit(1)
}

process.stdout.write('style-check 通过：布局工具类、字号标度、悬停底色、原生元素、表格行操作与样式注释无违规。\n')
