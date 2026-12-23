/**
 * 把重排后的可移动列按原槽位写回完整列顺序，系统列与固定列保持原位不动
 *
 * @param allLeafIds 表格全部叶子列 id，代表当前完整顺序
 * @param sortedMovableIds 拖拽后可移动列的新顺序
 * @param isMovable 判断某列是否参与重排
 * @returns 合并后的完整 columnOrder
 */
export function mergeReorderedColumns(
  allLeafIds: string[],
  sortedMovableIds: string[],
  isMovable: (id: string) => boolean,
): string[] {
  let cursor = 0
  return allLeafIds.map((id) => {
    if (isMovable(id)) {
      return sortedMovableIds[cursor++] ?? id
    }
    return id
  })
}
