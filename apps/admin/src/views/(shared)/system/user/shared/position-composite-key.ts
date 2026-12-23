/** 岗位与部门复合选择值的分隔符，两种转换必须一致 */
const POSITION_KEY_SEPARATOR = ':'

/**
 * 组合岗位和部门 ID；同一岗位挂在多个部门时，选择值仍保持唯一
 *
 * @param positionId 岗位 ID
 * @param deptId 岗位所属部门 ID
 * @returns `positionId:deptId` 格式的岗位选择值
 */
export function buildPositionCompositeKey(positionId: string, deptId: string): string {
  return `${positionId}${POSITION_KEY_SEPARATOR}${deptId}`
}

/**
 * 把组合选择值拆回接口所需的岗位和部门 ID
 *
 * @param key `positionId:deptId` 格式的岗位选择值
 * @returns 岗位 ID 和部门 ID
 */
export function parsePositionCompositeKey(key: string): { positionId: string, deptId: string } {
  const separatorIndex = key.indexOf(POSITION_KEY_SEPARATOR)

  return {
    positionId: key.slice(0, separatorIndex),
    deptId: key.slice(separatorIndex + 1),
  }
}
