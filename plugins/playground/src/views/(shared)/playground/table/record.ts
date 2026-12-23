import type { SandboxUser, SandboxUserFormValues } from './shared'
import { t } from '@panova/framework/locales'
import { defineRecord } from '@panova/framework/mechanisms/record'
import { delay } from 'es-toolkit'
import { createSandboxUserForm, createSandboxUserFormSchema, findMockUser } from './shared'

/** 模拟一次读取或保存请求的耗时 */
const MOCK_REQUEST_DELAY = 500

/** 演示用户的记录页配置；详情由本地生成，保存只模拟等待，不修改数据或发送请求 */
export default defineRecord<SandboxUser, SandboxUserFormValues>({
  fetch: async (id) => {
    await delay(MOCK_REQUEST_DELAY)

    const user = findMockUser(id)

    if (!user)
      throw new Error(t('page.playground.table.missingUser', { id }))
    return user
  },
  create: () => delay(MOCK_REQUEST_DELAY),
  update: () => delay(MOCK_REQUEST_DELAY),
  title: (detail, isNew) => (isNew
    ? '新建演示用户'
    : detail?.name ?? '演示用户'),
  description: () => '演示数据只在内存里读写，保存后不会改动表格',
  schema: createSandboxUserFormSchema,
  defaults: createSandboxUserForm,
  fields: () => import('./components/SandboxUserFields.vue'),
})
