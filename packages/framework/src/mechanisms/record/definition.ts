import type { StandardSchemaV1 } from '@tanstack/vue-form'
import type { Component } from 'vue'

// 按 ID 打开记录页的声明模型：页面在 record.ts 里声明的内容及其类型

/** 新建记录时路由参数 `id` 的固定取值 */
export const RECORD_NEW_ID = 'new'

/** 动态导入字段组件时返回的模块 */
export interface RecordFieldsModule {
  /** 默认导出的字段组件 */
  default: Component
}

/**
 * 页面目录下 `record.ts` 的声明：读取与保存接口、标题、表单规则和字段组件
 * 路由会据此注册 `父路径/:id`，由全局记录页完成详情读取、表单编辑和保存
 */
export interface RecordDefinition<TDetail = unknown, TForm = unknown> {
  /** 按 ID 读取详情 */
  fetch: (id: string) => Promise<TDetail>
  /** 保存新建记录 */
  create: (value: TForm) => Promise<unknown>
  /** 保存已有记录；使用详情中的 ID、版本等字段和当前表单值 */
  update: (detail: TDetail, value: TForm) => Promise<unknown>
  /** 页面与页签标题；新建或编辑详情尚未读取时，详情为 null */
  title: (detail: Nullable<TDetail>, isNew: boolean) => string
  /** 标题下方的说明；不传时不显示 */
  description?: (detail: Nullable<TDetail>, isNew: boolean) => string
  /** 创建表单时取得的整表校验规则 */
  schema: () => StandardSchemaV1<TForm>
  /** 根据详情生成表单值；初始化时先传 null，编辑详情读取后再传入详情重置表单 */
  defaults: (detail: Nullable<TDetail>) => TForm
  /** 字段组件，接收 `form` 与 `formId`，可与编辑抽屉共用 */
  fields: () => Promise<RecordFieldsModule>
  /** 是否显示保存按钮，页面创建时按新建或编辑判断；未提供时显示 */
  canSubmit?: (isNew: boolean) => boolean
  /** 保存成功后、关闭页签前执行，例如让列表查询失效 */
  onSaved?: () => Promise<void> | void
}

/**
 * 声明页面的记录页，只用于推断详情与表单值的类型
 *
 * @param definition 记录页声明
 * @returns 原样返回的声明
 */
export function defineRecord<TDetail, TForm>(definition: RecordDefinition<TDetail, TForm>): RecordDefinition<TDetail, TForm> {
  return definition
}
