import type { IdentityType, SettingLoginPageResult } from '@panova/framework/service/api'
import { IDENTITY_TYPE } from '@panova/framework/enums'
import { fetchLoginPageConfig } from '@panova/framework/service/api'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { computed, onMounted, ref } from 'vue'

/**
 * 登录页配置：无鉴权拉取平台的版权和登录方式设置，失败时版权回退到内置文案、不显示“记住我”、只提供账号密码登录
 *
 * @returns 已替换年份占位符的版权文本、是否显示“记住我”、已开启的登录方式及配置是否已读取完成
 */
export function useLoginPageConfig() {
  const currentYear = new Date().getFullYear()

  /** 平台登录页配置；拉取失败保持空，各项使用内置默认值 */
  const config = ref<Nullable<SettingLoginPageResult>>(null)

  /** 配置请求已结束，无论成功与否；之前登录方式按上次的选择展示 */
  const { state: loaded, setTrue: markLoaded } = useBoolean()

  onMounted(async () => {
    config.value = await fetchLoginPageConfig().catch(() => null)
    markLoaded()
  })

  /** 已替换年份的展示文案；配置关闭或拉取失败时用内置版权 */
  const copyrightText = computed(() => {
    const setting = config.value?.copyright

    if (setting?.showCopyright && setting.copyrightText) {
      return setting.copyrightText.replaceAll('{year}', String(currentYear))
    }
    return `© ${currentYear} Panova Admin`
  })

  /** 平台允许“记住我”时才显示勾选项；配置未加载或拉取失败时不显示 */
  const rememberMeEnabled = computed(() => config.value?.rememberMeEnabled === true)

  /** 平台开启的登录方式；拉取失败时只有账号密码 */
  const identityTypes = computed<IdentityType[]>(() => config.value?.identityTypes ?? [IDENTITY_TYPE.ACCOUNT])

  return {
    copyrightText,
    rememberMeEnabled,
    identityTypes,
    loaded,
  }
}
