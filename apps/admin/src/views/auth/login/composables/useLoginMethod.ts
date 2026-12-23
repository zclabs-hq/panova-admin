import type { IdentityType } from '@panova/framework/service/api'
import type { Ref } from 'vue'
import { STORAGE_KEY } from '@panova/framework/constants'
import { IDENTITY_TYPE, isOAuthIdentityType, OAUTH_IDENTITY_TYPES } from '@panova/framework/enums'
import { storage } from '@panova/framework/lib/storage'
import { computed, ref } from 'vue'

/** 登录页填表单的方式，按图标行从左到右排列 */
const FORM_LOGIN_METHODS: readonly IdentityType[] = Object.freeze([IDENTITY_TYPE.ACCOUNT, IDENTITY_TYPE.EMAIL, IDENTITY_TYPE.PHONE])

/**
 * 凭据校验通过后记住这次使用的方式，下次进入登录页默认打开
 *
 * @param type 本次登录使用的方式
 */
export function rememberLoginMethod(type: IdentityType) {
  storage.local.set(STORAGE_KEY.LOGIN_METHOD, type)
}

/**
 * 按平台配置展示登录方式，优先恢复上次选择，配置失效时回到账号密码
 * 绑定扫码账号时仅允许表单登录
 *
 * @param identityTypes 平台开启的登录方式
 * @param loaded 登录页配置是否已读取完成
 * @param formOnly 是否只允许表单方式，绑定扫码账号时为 true
 * @returns 两组可选的方式、当前方式，以及切换方式的操作
 */
export function useLoginMethod(
  identityTypes: Readonly<Ref<IdentityType[]>>,
  loaded: Readonly<Ref<boolean>>,
  formOnly: Readonly<Ref<boolean>>,
) {
  // 本地存储的值可能被手动改过，不是已知方式时按账号密码处理
  const stored = storage.local.get(STORAGE_KEY.LOGIN_METHOD)

  /** 用户选中的方式 */
  const preferred = ref<IdentityType>(FORM_LOGIN_METHODS.includes(stored) || isOAuthIdentityType(stored)
    ? stored
    : IDENTITY_TYPE.ACCOUNT)

  /** 图标行左侧填表单的方式；账号密码始终可用，配置读取完成前不显示图标行 */
  const formMethods = computed<IdentityType[]>(() => loaded.value
    ? FORM_LOGIN_METHODS.filter(type => type === IDENTITY_TYPE.ACCOUNT || identityTypes.value.includes(type))
    : [])

  /** 图标行右侧的扫码平台 */
  const oauthMethods = computed<IdentityType[]>(() => loaded.value && !formOnly.value
    ? OAUTH_IDENTITY_TYPES.filter(type => identityTypes.value.includes(type))
    : [])

  /** 当前可选的全部方式 */
  const methods = computed<IdentityType[]>(() => [
    ...formMethods.value,
    ...oauthMethods.value,
  ])

  /** 当前展示的方式 */
  const method = computed<IdentityType>(() => {
    if (formOnly.value && isOAuthIdentityType(preferred.value)) {
      return IDENTITY_TYPE.ACCOUNT
    }
    if (!loaded.value || methods.value.includes(preferred.value)) {
      return preferred.value
    }
    return IDENTITY_TYPE.ACCOUNT
  })

  /**
   * 切换到另一种登录方式
   *
   * @param next 目标方式
   */
  function selectMethod(next: IdentityType) {
    preferred.value = next
  }

  return {
    formMethods,
    oauthMethods,
    methods,
    method,
    selectMethod,
  }
}
