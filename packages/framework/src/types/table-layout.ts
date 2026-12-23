import { z } from 'zod'

/** 可持久化的列布局；解析失败的布局当没保存过，不能影响表格渲染 */
export const layoutSnapshotSchema = z.object({
  columnOrder: z.array(z.string()).optional(),
  columnSizing: z.record(z.string(), z.number()).optional(),
  columnVisibility: z.record(z.string(), z.boolean()).optional(),
})

/** 数据表格的列布局快照（列顺序、列宽、显隐），与后端个人布局接口交换 */
export type DataTableLayoutSnapshot = z.infer<typeof layoutSnapshotSchema>
