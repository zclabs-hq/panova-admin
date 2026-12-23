import type { StorageKey, StorageKeyName, StorageValue } from '@panova/framework/constants/storage'
import type {
  ContactIdentityType,
  ImpersonationSession,
  ImpersonationStartParams,
  ImpersonationTokenResult,
  OAuthIdentityType,
  TenantOption,
} from '@panova/framework/service/api'
import { authSessionStorage } from '@panova/framework/lib/auth-session-storage'
import { useAppStore } from '@panova/framework/stores/app'
import { useDictStore } from '@panova/framework/stores/dict'
import { useMenuStore } from '@panova/framework/stores/menu'
import { useMultiTabStore } from '@panova/framework/stores/multi-tab'
import { useTableLayoutStore } from '@panova/framework/stores/table-layout'
import { shallowRef, watch } from 'vue'

/** 登录第一步结果，分别表示直接登录、选择租户或绑定已有账号 */
export type LoginOutcome =
  | { status: 'authenticated' }
  | { status: 'tenant-selection', preAuthToken: string, tenantOptions: TenantOption[] }
  | { status: 'binding', bindToken: string, identityType: OAuthIdentityType, displayName: Nullable<string> }

/** 身份切换遮罩展示的起点、终点和说明，起点与终点都有时才显示两侧头像 */
export interface IdentitySwitchTarget {
  /** 切换前的租户或用户名称 */
  from?: Nullable<string>
  /** 切换后的租户或用户名称 */
  to?: Nullable<string>
  /** 遮罩上的说明文案 */
  message: string
}

/** 登录凭据，密码提交前计算摘要，邮箱或手机号配合验证码使用 */
export type LoginCredential =
  | { identityType: 'ACCOUNT', account: string, password: string }
  | { identityType: ContactIdentityType, account: string, code: string }

/**
 * 创建与认证会话存储同步的状态
 *
 * @param key 认证会话使用的统一存储 key
 * @param onRemoteChange 其他标签页更新认证存储后执行的回调
 * @returns 与其他标签页认证会话保持同步的状态
 */
export function authSessionRef<TKey extends StorageKeyName>(
  key: StorageKey<TKey>,
  onRemoteChange?: (value: StorageValue<TKey>, previous: StorageValue<TKey>) => void,
) {
  // 1. 读取当前存储值，本页修改时同步写回认证存储
  const state = shallowRef<StorageValue<TKey>>(authSessionStorage.get(key))

  // 正在同步其他标签页的值，此时不再向存储写回
  let applyingRemoteValue = false

  watch(
    state,
    (value) => {
      if (applyingRemoteValue) {
        return
      }
      if (value === null) {
        authSessionStorage.remove(key)
      }
      else {
        authSessionStorage.set(key, value)
      }
    },
    { flush: 'sync' },
  )

  // 2. 其他标签页更新时同步本页状态，期间暂停写回，避免重复广播
  authSessionStorage.subscribe((message) => {
    if (message.key !== key.name) {
      return
    }

    const previous = state.value

    const next = authSessionStorage.get(key)

    if (Object.is(next, previous)) {
      return
    }
    applyingRemoteValue = true
    state.value = next
    applyingRemoteValue = false
    onRemoteChange?.(state.value, previous)
  })
  return state
}

/**
 * 判断登录账号是否为 `admin`，不区分大小写
 *
 * @param account 要判断的登录账号
 * @returns 账号为 admin 时返回 true
 */
export function isAdminAccount(account?: Nullable<string>): boolean {
  return account?.toLowerCase() === 'admin'
}

/**
 * 清空会话附属状态，reset 删除持久化标签，suspend 保留可恢复快照
 *
 * @param multiTab 需要随身份切换重置或恢复的多页签状态
 */
export function resetSessionStores(multiTab: 'reset' | 'suspend' = 'reset') {
  const menuStore = useMenuStore()

  menuStore.resetMenu()

  useDictStore().reset()

  if (multiTab === 'suspend')
    useMultiTabStore().suspendTabsRuntime()
  else
    useMultiTabStore().resetTabs()

  useAppStore().clearPreferenceSync()

  useTableLayoutStore().clear()
}

/**
 * 整理身份代入成功后需要保存在浏览器中的会话信息
 *
 * @param result 代入接口返回的会话和展示信息
 * @param params 发起代入时选择的租户、用户和原因
 * @returns 刷新页面后恢复顶部代入提示所需的会话信息
 */
export function createImpersonationSession(
  result: ImpersonationTokenResult,
  params: ImpersonationStartParams,
): ImpersonationSession {
  return {
    sessionId: result.sessionId,
    expiredAt: result.expiredAt,
    actorRealName: result.actorRealName,
    targetRealName: result.targetRealName,
    targetAccount: result.targetAccount,
    targetTenantName: result.targetTenantName,
    reason: result.reason,
    targetTenantId: params.targetTenantId,
    targetUserId: params.targetUserId,
  }
}
