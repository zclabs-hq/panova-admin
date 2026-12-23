// 通用富文本编辑器：富文本、单行和多行纯文本三种形态，自定义节点由调用方追加
export { default as RichTextEditor } from './components/RichTextEditor.vue'
export type { RichTextMode, RichTextPreset } from './utils/editor'
export { isBlankRichText, richTextToPlainText } from './utils/editor'
export type { AnyExtension, Editor, JSONContent } from '@tiptap/core'
export { mergeAttributes, Node } from '@tiptap/core'
