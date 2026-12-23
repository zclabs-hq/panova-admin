import type { JSONContent } from '@panova/rich-text'
import { mergeAttributes, Node } from '@panova/rich-text'

// 模板编辑器的变量节点定义与 {{变量}} 文本互转，变量在编辑器里是不可拆分的整体，保存时还原为占位符

/** 变量名规则，与后端 MessageTemplateText 一致 */
const VARIABLE_NAME = '[a-z][a-z0-9]{0,63}'

/** 模板中的变量占位符 */
const PLACEHOLDER_PATTERN = new RegExp(`\\{\\{\\s*(${VARIABLE_NAME})\\s*\\}\\}`, 'gi')

/** 独占一个段落的变量占位符，表格变量只能这样出现 */
const BLOCK_PLACEHOLDER_PATTERN = new RegExp(`<(p|div)(?:\\s[^>]*)?>\\s*\\{\\{\\s*(${VARIABLE_NAME})\\s*\\}\\}\\s*</\\1>`, 'gi')

/** 变量节点在 HTML 中的标记属性 */
const VARIABLE_ATTR = 'data-variable'

/** 表格变量节点在 HTML 中的标记属性 */
const TABLE_ATTR = 'data-variable-table'

/** 变量节点的配置 */
export interface TemplateVariableOptions {
  /** 由变量名取显示名称，找不到时显示变量名 */
  label: (name: string) => string
}

/** 两种变量节点的差异：节点名、HTML 标记和编辑器中的样式 */
interface VariableNodeSpec {
  /** 节点名 */
  name: string
  /** HTML 中保存变量名的标记属性 */
  attr: string
  /** 渲染的元素 */
  tag: 'span' | 'div'
  /** 编辑器中的样式类 */
  className: string
}

/**
 * 创建变量节点：不可拆分的整体，变量名保存在节点属性中，编辑器里显示变量的名称
 *
 * @param spec 节点名、HTML 标记和样式
 * @returns 变量节点
 */
function createVariableNode(spec: VariableNodeSpec) {
  return Node.create<TemplateVariableOptions>({
    name: spec.name,
    atom: true,
    selectable: true,

    /** 默认直接显示变量名 */
    addOptions() {
      return {
        label: name => name,
      }
    },

    /** 变量名保存在节点属性中，HTML 中通过标记属性保存 */
    addAttributes() {
      return {
        name: {
          default: '',
          parseHTML: element => element.getAttribute(spec.attr) ?? '',
          renderHTML: attributes => ({ [spec.attr]: attributes.name }),
        },
      }
    },

    /** 从带标记属性的元素还原节点 */
    parseHTML() {
      return [
        { tag: `${spec.tag}[${spec.attr}]` },
      ]
    },

    /**
     * 编辑器中显示变量的名称，保存时由 editorHtmlToTemplate 写回占位符
     *
     * @param root0 渲染参数
     * @param root0.node 变量节点
     * @param root0.HTMLAttributes 合并后的 HTML 属性
     * @returns DOM 结构
     */
    renderHTML({ node, HTMLAttributes }) {
      return [
        spec.tag,
        mergeAttributes(HTMLAttributes, { class: spec.className }),
        this.options.label(String(node.attrs.name)),
      ]
    },
  })
}

/** 普通变量：行内节点，纯文本输出为 {{变量名}} */
export const TemplateVariable = createVariableNode({
  name: 'templateVariable',
  attr: VARIABLE_ATTR,
  tag: 'span',
  className: 'message-template-variable',
}).extend({
  group: 'inline',
  inline: true,

  /**
   * 纯文本输出为占位符
   *
   * @param root0 渲染参数
   * @param root0.node 变量节点
   * @returns 占位符文本
   */
  renderText({ node }) {
    return `{{${String(node.attrs.name)}}}`
  },
})

/** 表格变量：独立成块，邮件发送时整块替换为服务端生成的表格 */
export const TemplateTableVariable = createVariableNode({
  name: 'templateTableVariable',
  attr: TABLE_ATTR,
  tag: 'div',
  className: 'message-template-table',
}).extend({
  group: 'block',
  draggable: true,
})

/**
 * 纯文本模板转为编辑器文档，每行一个段落
 *
 * @param source 含 {{变量}} 的文本
 * @returns 编辑器文档
 */
export function plainToDocument(source: string): JSONContent {
  return {
    type: 'doc',
    content: source.split('\n').map(line => ({
      type: 'paragraph',
      content: lineToNodes(line),
    })),
  }
}

/**
 * 把一行文本拆成文字节点和变量节点
 *
 * @param line 一行文本
 * @returns 段落内容，空行返回空数组
 */
function lineToNodes(line: string): JSONContent[] {
  const nodes: JSONContent[] = []

  /** 上一个占位符结束的位置 */
  let cursor = 0

  for (const match of line.matchAll(PLACEHOLDER_PATTERN)) {
    if (match.index > cursor) {
      nodes.push({
        type: 'text',
        text: line.slice(cursor, match.index),
      })
    }
    nodes.push({
      type: TemplateVariable.name,
      attrs: { name: match[1] },
    })
    cursor = match.index + match[0].length
  }
  if (cursor < line.length) {
    nodes.push({
      type: 'text',
      text: line.slice(cursor),
    })
  }
  return nodes
}

/**
 * 邮件正文 HTML 转为编辑器可识别的 HTML：独占段落的表格变量转为块节点，其余占位符转为行内节点
 * 只在没有保存编辑器文档时使用，例如代码中的默认模板
 *
 * @param html 含 {{变量}} 的邮件正文
 * @param tableNames 表格类型的变量名
 * @returns 带变量节点标记的 HTML
 */
export function htmlToEditorHtml(html: string, tableNames: Set<string>) {
  return html
    .replace(BLOCK_PLACEHOLDER_PATTERN, (whole, _tag: string, name: string) =>
      tableNames.has(name)
        ? `<div ${TABLE_ATTR}="${name}"></div>`
        : whole)
    .replace(PLACEHOLDER_PATTERN, (_whole, name: string) => `<span ${VARIABLE_ATTR}="${name}"></span>`)
}

/**
 * 编辑器输出的 HTML 还原为模板正文：变量节点写回 {{变量名}}，表格变量单独成块
 *
 * @param html 编辑器 getHTML() 的结果
 * @returns 保存到后端的邮件正文
 */
export function editorHtmlToTemplate(html: string) {
  return html
    .replace(new RegExp(`<div[^>]*\\s${TABLE_ATTR}="([^"]+)"[^>]*>[\\s\\S]*?</div>`, 'g'), (_whole, name: string) => `<div>{{${name}}}</div>`)
    .replace(new RegExp(`<span[^>]*\\s${VARIABLE_ATTR}="([^"]+)"[^>]*>[\\s\\S]*?</span>`, 'g'), (_whole, name: string) => `{{${name}}}`)
}
