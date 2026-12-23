import type { AnyExtension, JSONContent } from '@tiptap/core'
import { Extension, Node } from '@tiptap/core'
import { Image } from '@tiptap/extension-image'
import { TableKit } from '@tiptap/extension-table'
import StarterKit from '@tiptap/starter-kit'

// 富文本编辑器的形态和默认扩展；纯文本形态也用 Tiptap，便于插入变量等行内节点

/** 编辑器形态：单行纯文本、多行纯文本、富文本 */
export type RichTextMode = 'line' | 'text' | 'rich'

/** 富文本可用格式：full 含标题、引用、图片和表格；basic 只有加粗、斜体、首行缩进、链接和列表，用于站内信等短内容 */
export type RichTextPreset = 'full' | 'basic'

/**
 * 单行文本只允许一个段落，多行文本允许多个段落；富文本使用 StarterKit 自带的文档节点
 *
 * @param mode 纯文本形态
 * @returns 文档节点
 */
function createPlainDocument(mode: Exclude<RichTextMode, 'rich'>) {
  return Node.create({
    name: 'doc',
    topNode: true,
    content: mode === 'line'
      ? 'paragraph'
      : 'paragraph+',
  })
}

/** 单行文本屏蔽回车，标题、短信文案等不能换行 */
const SingleLine = Extension.create({
  name: 'richTextSingleLine',
  /** 回车和软回车都不换行 */
  addKeyboardShortcuts() {
    return {
      'Enter': () => true,
      'Shift-Enter': () => true,
    }
  },
})

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    firstLineIndent: {
      /** 切换光标所在段落的首行缩进 */
      toggleFirstLineIndent: () => ReturnType
    }
  }
}

/** 首行缩进两个字，中文正文常用；写成 text-indent 内联样式，后端白名单保留该样式 */
const FirstLineIndent = Extension.create({
  name: 'firstLineIndent',
  /** 段落增加缩进属性，从已有正文的 text-indent 读回 */
  addGlobalAttributes() {
    return [
      {
        types: ['paragraph'],
        attributes: {
          indent: {
            default: false,
            parseHTML: element => element.style.textIndent !== '' && element.style.textIndent !== '0px',
            renderHTML: attributes => attributes.indent
              ? { style: 'text-indent: 2em' }
              : {},
          },
        },
      },
    ]
  },
  /** 选区内的段落一起切换；以光标所在段落是否已缩进决定加还是去 */
  addCommands() {
    return {
      toggleFirstLineIndent: () => ({ editor, commands }) =>
        commands.updateAttributes('paragraph', { indent: !editor.isActive('paragraph', { indent: true }) }),
    }
  },
})

/**
 * 按形态组合基础扩展，调用方的扩展追加在后面
 *
 * @param mode 编辑器形态
 * @param preset 富文本可用格式，纯文本形态忽略
 * @returns 基础扩展
 */
export function createBaseExtensions(mode: RichTextMode, preset: RichTextPreset = 'full'): AnyExtension[] {
  if (mode === 'rich' && preset === 'basic') {
    // 只注册工具栏上有的格式，粘贴进来的标题、表格等会被编辑器过滤
    return [
      StarterKit.configure({
        blockquote: false,
        code: false,
        codeBlock: false,
        heading: false,
        horizontalRule: false,
        strike: false,
        underline: false,
        link: { openOnClick: false, autolink: false, defaultProtocol: 'https' },
      }),
      FirstLineIndent,
    ]
  }
  if (mode === 'rich') {
    return [
      StarterKit.configure({
        heading: {
          levels: [2, 3],
        },
        code: false,
        codeBlock: false,
        link: { openOnClick: false, autolink: false, defaultProtocol: 'https' },
      }),
      FirstLineIndent,
      Image,
      TableKit.configure({
        table: { resizable: false },
      }),
    ]
  }

  // 纯文本只保留段落、文字和撤销
  const plain = StarterKit.configure({
    document: false,
    blockquote: false,
    bold: false,
    bulletList: false,
    code: false,
    codeBlock: false,
    dropcursor: false,
    gapcursor: false,
    hardBreak: false,
    heading: false,
    horizontalRule: false,
    italic: false,
    listItem: false,
    listKeymap: false,
    link: false,
    orderedList: false,
    strike: false,
    underline: false,
    trailingNode: false,
  })

  return mode === 'line'
    ? [
        createPlainDocument('line'),
        plain,
        SingleLine,
      ]
    : [
        createPlainDocument('text'),
        plain,
      ]
}

/**
 * 纯文本转为编辑器文档，每行一个段落
 *
 * @param source 纯文本
 * @returns 编辑器文档
 */
export function plainTextToDocument(source: string): JSONContent {
  return {
    type: 'doc',
    content: source.split('\n').map(line => ({
      type: 'paragraph',
      content: line === ''
        ? []
        : [
            { type: 'text', text: line },
          ],
    })),
  }
}

/**
 * 富文本转为纯文字，用于统计字数
 *
 * @param html 编辑器输出的 HTML
 * @returns 去掉标签后的文字
 */
export function richTextToPlainText(html: string) {
  return new DOMParser().parseFromString(html, 'text/html').body.textContent ?? ''
}

/**
 * 判断富文本是否没有实际内容：去掉标签后只剩空白，且没有图片
 *
 * @param html 编辑器输出的 HTML
 * @returns 没有实际内容时返回 true
 */
export function isBlankRichText(html: string) {
  return html.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').trim() === '' && !/<img\b/i.test(html)
}
