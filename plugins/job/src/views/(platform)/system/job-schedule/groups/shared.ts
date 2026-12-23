import type { JobGroupResult } from '#/service/api'
import { z } from 'zod'
import { JOB_ADDRESS_MODE } from '#/enums'

/** 执行器分组表单的字段结构，校验文案在 form/schema.ts 中补充 */
export const jobGroupFormSchema = z.object({
  appname: z.string(),
  name: z.string(),
  addressType: z.number(),
  addressList: z.string(),
  accessToken: z.string(),
})

/** 执行器分组表单值，结构与提交参数一致 */
export type JobGroupFormValues = z.infer<typeof jobGroupFormSchema>

/** 新建执行器分组的表单初值 */
export function createGroupForm(): JobGroupFormValues {
  return {
    appname: '',
    name: '',
    addressType: JOB_ADDRESS_MODE.AUTOMATIC,
    addressList: '',
    accessToken: '',
  }
}

/**
 * 编辑时只回显可提交的执行器字段；通信令牌不回显，留空提交表示保留原令牌
 * @param row 当前执行器
 */
export function pickGroupForm(row: JobGroupResult): JobGroupFormValues {
  return {
    appname: row.appname,
    name: row.name,
    addressType: row.addressType,
    addressList: row.addressList ?? '',
    accessToken: '',
  }
}
