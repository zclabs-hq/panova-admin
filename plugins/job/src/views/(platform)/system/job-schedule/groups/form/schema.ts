import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { JOB_ADDRESS_MODE } from '#/enums'
import { isJobExecutorAddress, parseJobAddressList } from '../../shared'
import { jobGroupFormSchema } from '../shared'

/** 执行器分组表单的字段结构，校验在这些字段上追加 */
const { shape } = jobGroupFormSchema

/** 通信令牌的格式：4~255 个非空白字符 */
const ACCESS_TOKEN_PATTERN = /^\S{4,255}$/

/**
 * 执行器表单的基础约束；具体地址是否可注册仍由后端校验
 * @param isEditing 当前是否在编辑已有执行器；编辑时通信令牌可留空，表示保留原令牌
 * @returns 随语言变化的表单规则
 */
export function useGroupFormSchema(isEditing: () => boolean) {
  const { t } = useI18n()

  /** 自动注册地址由服务端发现；手动地址必须填写 HTTP URL */
  const schema = computed(() => jobGroupFormSchema.extend({
    appname: shape.appname.trim().min(4, t('form.invalid')).max(64, t('form.invalid')),
    name: shape.name.trim().min(1, t('form.required')),
  }).superRefine((value, ctx) => {
    // 新增必须填写令牌；编辑留空保留原令牌，填写时按同一格式校验
    if ((value.accessToken.length > 0 || !isEditing()) && !ACCESS_TOKEN_PATTERN.test(value.accessToken)) {
      ctx.addIssue({
        code: 'custom',
        path: ['accessToken'],
        message: t('form.invalid'),
      })
    }
    if (value.addressType !== JOB_ADDRESS_MODE.MANUAL)
      return

    // 手动填写的每个地址都要是完整 URL，空项也按无效处理
    const addresses = parseJobAddressList(value.addressList)

    if (!addresses.length || addresses.some(address => !isJobExecutorAddress(address))) {
      ctx.addIssue({
        code: 'custom',
        path: ['addressList'],
        message: t('form.invalid'),
      })
    }
  }))

  return { schema }
}
