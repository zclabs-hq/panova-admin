import type { OperationHistoryParams } from '@panova/framework/service/api'
import type { SandboxUser } from './shared'
import { t } from '@panova/framework/locales'
import { defineOperationLog } from '@panova/framework/mechanisms/operation-log'
import { delay } from 'es-toolkit'
import { createMockOperations, findMockUser } from './shared'

/** 模拟一次读取请求的耗时 */
const MOCK_REQUEST_DELAY = 400

/** 模拟操作的基准时刻，页面打开期间固定，同一用户每次读到的操作一致 */
const MOCK_NOW = Date.now()

/**
 * 按 ID 找到演示用户
 *
 * @param id 演示用户 ID
 * @returns 演示用户
 */
function requireMockUser(id: string): SandboxUser {
  const user = findMockUser(id)

  if (!user)
    throw new Error(t('page.playground.table.missingUser', { id }))
  return user
}

/**
 * 按类型和时间范围筛选操作，再按页截取
 *
 * @param id 演示用户 ID
 * @param query 分页和筛选条件
 * @returns 一页操作记录
 */
async function loadMockOperations(id: string, query: OperationHistoryParams) {
  await delay(MOCK_REQUEST_DELAY)

  const matched = createMockOperations(requireMockUser(id), MOCK_NOW)
    .map(operation => operation.item)
    .filter(item => !query.operationTypes?.length || query.operationTypes.includes(item.operationType))
    .filter(item => !query.recordedAt || (item.occurredAt >= query.recordedAt[0] && item.occurredAt < query.recordedAt[1]))

  const { pageNo, pageSize } = query

  return {
    pageNo,
    pageSize,
    total: matched.length,
    totalPages: Math.ceil(matched.length / pageSize),
    data: matched.slice((pageNo - 1) * pageSize, pageNo * pageSize),
  }
}

/** 演示用户的操作日志；操作记录和接口请求由本地按固定规律生成，不发送请求 */
export default defineOperationLog<SandboxUser>({
  fetch: loadMockOperations,
  fetchRequest: async (id, operationId) => {
    await delay(MOCK_REQUEST_DELAY)
    return createMockOperations(requireMockUser(id), MOCK_NOW)
      .find(operation => operation.item.id === operationId)
      ?.request ?? null
  },
  fetchDetail: async (id) => {
    await delay(MOCK_REQUEST_DELAY)
    return requireMockUser(id)
  },
  title: detail => detail.name,
  subject: 'common.entity.user',
  fields: {
    name: { label: 'page.playground.table.field.name' },
    email: { label: 'page.playground.table.field.email' },
    role: { label: 'page.playground.table.field.role' },
    status: { label: 'common.status' },
    team: { label: 'page.playground.table.field.team' },
    city: { label: 'page.playground.table.field.city' },
    score: { label: 'page.playground.table.field.score' },
    bio: { label: 'page.playground.table.field.bio' },
  },
})
