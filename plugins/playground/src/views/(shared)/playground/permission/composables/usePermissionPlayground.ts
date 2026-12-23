import type { Component } from 'vue'
import { Download, Pencil, Plus, Trash } from '@lucide/vue'
import { useAuthStore } from '@panova/framework/stores/auth'
import { computed, ref } from 'vue'

/** 演示用的按钮权限：编码、文案键与图标 */
export interface DemoPermission {
  code: string
  labelKey: string
  icon: Component
}

/** 模拟的按钮权限，编码格式与后端菜单按钮一致 */
export const DEMO_PERMISSIONS: readonly DemoPermission[] = Object.freeze([
  { code: 'demo:order:create', labelKey: 'common.create', icon: Plus },
  { code: 'demo:order:update', labelKey: 'common.edit', icon: Pencil },
  { code: 'demo:order:delete', labelKey: 'common.delete', icon: Trash },
  { code: 'demo:order:export', labelKey: 'common.export', icon: Download },
])

/** 用来对照当前账号真实权限的编码 */
const REAL_PERMISSION_CODES: readonly string[] = Object.freeze([
  'sys:user:create',
  'sys:role:update',
  'sys:menu:delete',
  'sys:dict:create',
])

/**
 * 权限演示：勾选模拟权限控制按钮显隐，并对照当前账号的真实权限
 *
 * @returns 模拟权限集合、切换方法与真实权限判断结果
 */
export function usePermissionPlayground() {
  /** 当前账号的权限 */
  const authStore = useAuthStore()

  /** 模拟账号拥有的权限编码，默认只有新增和编辑 */
  const granted = ref<Set<string>>(new Set(['demo:order:create', 'demo:order:update']))

  /** 有权限的演示按钮 */
  const visiblePermissions = computed(() => DEMO_PERMISSIONS.filter(item => granted.value.has(item.code)))

  /** 当前账号对各编码的判断结果 */
  const realPermissions = computed(() => REAL_PERMISSION_CODES.map(code => ({
    code,
    granted: authStore.hasPerm(code),
  })))

  /**
   * 判断模拟账号是否拥有权限
   * @param code 权限编码
   */
  function isGranted(code: string) {
    return granted.value.has(code)
  }

  /**
   * 勾选或取消模拟权限
   * @param code 权限编码
   * @param value 是否授予
   */
  function setGranted(code: string, value: boolean) {
    // 替换整个集合，保证依赖它的计算属性重新计算
    const next = new Set(granted.value)

    if (value)
      next.add(code)
    else
      next.delete(code)
    granted.value = next
  }

  return {
    visiblePermissions,
    realPermissions,
    isPlatformAdmin: computed(() => authStore.isPlatformAdmin),
    isGranted,
    setGranted,
  }
}
