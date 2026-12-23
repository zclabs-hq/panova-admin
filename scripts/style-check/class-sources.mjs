import { existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { parseAst } from 'vite'
import { parse } from 'vue/compiler-sfc'

const WORKSPACE_GROUPS = ['apps', 'packages', 'plugins']

const stripComments = text => text.replace(/\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->/g, match => match.replace(/[^\n]/g, ' '))
const className = name => /class(?:es|name|map)?$/i.test(name) || /_CLASS(?:ES)?$/.test(name)

/** 对象字面量里的 `键: 值`；方法、访问器、简写属性和解构里的属性都不算 */
function isPropertyAssignment(node, parent) {
  return node.type === 'Property'
    && parent?.type === 'ObjectExpression'
    && node.kind === 'init'
    && !node.method
    && !node.shorthand
}

/** 字符串和无插值模板字符串返回文本，其他节点返回 undefined */
function literalText(node) {
  if (node.type === 'Literal' && typeof node.value === 'string')
    return node.value
  if (node.type === 'TemplateLiteral' && node.expressions.length === 0)
    return node.quasis[0].value.cooked ?? node.quasis[0].value.raw
}

/** 变量名的源码文本；ESTree 的绑定节点范围包含类型注解，这里截掉 */
function bindingText(content, id) {
  if (id.type === 'Identifier')
    return id.name
  return content.slice(id.start, id.typeAnnotation?.start ?? id.end).trimEnd()
}

/** 只读取明确承载 class 的静态字面量；文案、注释和动态值不参与判断 */
function scriptClasses(content, offset = 0) {
  // Vite 自带的 Oxc 解析器，节点偏移按 UTF-16 计算，可直接加到 SFC 块的偏移上
  const program = parseAst(content, { lang: 'ts' })
  const groups = []
  const propertyKeys = new WeakSet()
  function visit(node, parent, inClass = false, origin = '') {
    let scoped = inClass

    // 变量名或对象键名像 class 时，下面的字面量都按 class 检查；计算属性键不参与命名判断
    if (node.type === 'VariableDeclarator') {
      origin = bindingText(content, node.id)
      scoped = inClass || className(origin.replace(/['"]/g, ''))
    }
    if (isPropertyAssignment(node, parent) && !node.computed) {
      scoped = inClass || className(content.slice(node.key.start, node.key.end).replace(/['"]/g, ''))
      propertyKeys.add(node.key)
    }
    if (node.type === 'CallExpression' && node.callee.type === 'Identifier' && node.callee.name === 'cn')
      scoped = true

    const text = literalText(node)
    if (scoped && text !== undefined) {
      // 属性名属于元数据，不作为样式值检查
      if (!propertyKeys.has(node)) {
        groups.push({
          text,
          index: offset + node.start,
          tag: '',
          origin,
        })
      }
      return
    }

    // 按字段遍历子节点，类型注解也在其中，与原先 TS 语法树的覆盖范围一致
    for (const value of Object.values(node)) {
      for (const child of [value].flat()) {
        if (typeof child?.type === 'string')
          visit(child, node, scoped, origin)
      }
    }
  }
  visit(program)
  return groups
}

export function readClassGroups(content, extension) {
  if (extension === '.ts')
    return scriptClasses(content)
  const clean = stripComments(content)
  const groups = []
  if (extension === '.vue') {
    const { descriptor } = parse(content)
    for (const script of [descriptor.script, descriptor.scriptSetup]) {
      if (script)
        groups.push(...scriptClasses(script.content, script.loc.start.offset))
    }
    function visit(node) {
      if (node.type === 1) {
        const orientationProp = node.props.find(prop =>
          (prop.type === 6 && prop.name === 'orientation')
          || (prop.type === 7 && prop.name === 'bind' && prop.arg?.content === 'orientation'),
        )
        const orientation = orientationProp?.type === 6
          ? orientationProp.value?.content
          : orientationProp?.exp?.content?.trim().replace(/^(['"])(.*)\1$/, '$2')
        for (const prop of node.props) {
          const value = prop.type === 6 && prop.name === 'class'
            ? prop.value?.content
            : prop.type === 7 && prop.name === 'bind' && prop.arg?.content === 'class'
              ? prop.exp?.content
              : undefined
          if (value != null) {
            groups.push({
              text: value,
              index: prop.loc.start.offset,
              tag: node.tag,
              orientation,
            })
          }
        }
      }
      for (const child of node.children ?? [])
        visit(child)
    }
    if (descriptor.template?.ast)
      visit(descriptor.template.ast)
    for (const style of descriptor.styles) {
      groups.push(...readClassGroups(style.content, '.css').map(group => ({
        ...group,
        index: style.loc.start.offset + group.index,
      })))
    }
  }
  if (extension === '.css') {
    const definitions = []
    for (const match of clean.matchAll(/@utility\s+([\w-]+)\s*\{/g)) {
      let depth = 1
      let end = match.index + match[0].length
      for (; end < clean.length && depth > 0; end++) {
        if (clean[end] === '{')
          depth++
        if (clean[end] === '}')
          depth--
      }
      definitions.push({ name: match[1], start: match.index, end })
    }
    for (const match of clean.matchAll(/@apply\s+([^\s;][^;]*);/g)) {
      groups.push({
        text: match[1],
        index: match.index,
        tag: '',
        definition: definitions.find(def => match.index >= def.start && match.index < def.end)?.name,
      })
    }
  }
  return groups
}

export function extractTokenGroups(classText) {
  const literals = classText.match(/'[^']*'|`[^`]*`/g)
  const segments = literals?.length
    ? literals.map(text => text.slice(1, -1))
    : [classText]
  return segments.map(text => text.split(/\s+/).filter(Boolean))
}

/**
 * 递归收集 Vue、TypeScript 和 CSS 文件，具体排除规则在扫描阶段判断
 *
 * @param {string} dir 要扫描的目录
 * @returns {string[]} 收集到的文件路径
 */
export function collectSourceFiles(dir) {
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter(entry => entry.isFile() && /\.(?:vue|ts|css)$/.test(entry.name))
    .map(entry => join(entry.parentPath, entry.name))
}

/**
 * 收集工作区各包下存在的 `src` 目录
 *
 * @param {string} projectRoot 仓库根目录
 * @returns {string[]} 存在的 `src` 目录路径列表
 */
export function collectWorkspaceSourceRoots(projectRoot) {
  const roots = []
  for (const group of WORKSPACE_GROUPS) {
    const groupDir = join(projectRoot, group)
    if (!existsSync(groupDir))
      continue
    for (const entry of readdirSync(groupDir, { withFileTypes: true })) {
      if (!entry.isDirectory())
        continue
      const srcDir = join(groupDir, entry.name, 'src')
      if (existsSync(srcDir))
        roots.push(srcDir)
    }
  }
  return roots
}
