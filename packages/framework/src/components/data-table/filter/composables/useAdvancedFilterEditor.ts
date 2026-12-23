import type { InjectionKey, Ref } from 'vue'
import type { AdvancedFilterEditorContext, AdvancedFilterTerms } from '../types'
import { inject, provide } from 'vue'

/** 高级筛选面板交给分组和规则的编辑状态 */
export interface AdvancedFilterEditor {
  /** 草稿状态和编辑操作，由调用方创建一次，面板存续期间不会替换 */
  ctx: AdvancedFilterEditorContext
  /** 调用方替换的用语，随语言切换更新 */
  terms: Readonly<Ref<AdvancedFilterTerms | undefined>>
}

/** 高级筛选编辑状态的注入键 */
const ADVANCED_FILTER_EDITOR_KEY: InjectionKey<AdvancedFilterEditor> = Symbol('advanced-filter-editor')

/**
 * 高级筛选面板把编辑状态交给递归的分组和规则，子组件不再逐层声明 ctx 和 terms
 * @param editor 草稿状态、编辑操作和替换用语
 */
export function provideAdvancedFilterEditor(editor: AdvancedFilterEditor) {
  provide(ADVANCED_FILTER_EDITOR_KEY, editor)
}

/** 读取上层 AdvancedFilterPanel 提供的编辑状态 */
export function injectAdvancedFilterEditor(): AdvancedFilterEditor {
  const editor = inject(ADVANCED_FILTER_EDITOR_KEY)

  if (editor == null) {
    throw new Error('injectAdvancedFilterEditor must be used inside AdvancedFilterPanel')
  }
  return editor
}
