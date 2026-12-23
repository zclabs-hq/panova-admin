<script setup lang="ts">
import type { TenantSwitchOptionResult } from '@panova/framework/service/api'
import { BuildingComplex, Check, LoaderCircle } from '@lucide/vue'
import { useNavigation } from '@panova/framework/composables/useNavigation'
import { TOUR_ANCHOR } from '@panova/framework/constants/tour'
import { getNamespace } from '@panova/framework/router/namespaces'
import { fetchTenantOptions } from '@panova/framework/service/api'
import { useAuthStore } from '@panova/framework/stores/auth'
import { Button } from '@panova/ui/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@panova/ui/components/ui/dropdown-menu'
import { toast } from '@panova/ui/lib/toast'
import { useQuery } from '@tanstack/vue-query'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

// 顶栏租户切换器：展示当前租户，多租户成员可在会话内切换
defineOptions({ name: 'TenantSwitcher' })

const { t } = useI18n()

const { navigateTo } = useNavigation()

/** 当前工作区与代入状态决定是否允许切换 */
const authStore = useAuthStore()

/** 平台身份和代入身份都不能在这里切租户，避免绕过各自的会话流程 */
const switchEnabled = computed(() => authStore.isTenantWorkspace && !authStore.isImpersonating)

/** 仅在允许切换时获取当前用户可进入的租户 */
const { data: options } = useQuery({
  queryKey: ['auth', 'tenant-options'],
  queryFn: () => fetchTenantOptions(),
  enabled: switchEnabled,
})

/** 请求未完成时向模板提供空候选列表 */
const tenantOptions = computed<TenantSwitchOptionResult[]>(() => options.value ?? [])

/** 当前租户名优先取会话上下文，再从候选项补齐 */
const currentName = computed(() =>
  authStore.workspace?.tenant?.name
  ?? tenantOptions.value.find(option => option.current)?.tenantName
  ?? '',
)

/** 只在租户工作区且有当前租户名称时展示入口 */
const visible = computed(() => authStore.isTenantWorkspace && currentName.value.length > 0)

/**
 * 切换到指定租户，并在成功后回到租户工作台首页
 * @param option 用户从下拉列表选择的目标租户
 */
async function handleSwitch(option: TenantSwitchOptionResult) {
  if (option.current || authStore.isSwitchingTenant) {
    return
  }

  // 1. 开启身份切换遮罩，拦截切换期间在旧页面发起的操作
  authStore.startSwitchingIdentity({
    from: currentName.value,
    to: option.tenantName,
    message: t('shell.identitySwitch.enterTenant', { tenant: option.tenantName }),
  })
  try {
    // 2. 切换当前租户会话并跳回租户工作区首页
    await authStore.switchTenant(option.tenantId)
    await navigateTo(getNamespace('workspace').defaultPath)
    toast.success(t('shell.tenantSwitcher.success', { tenant: option.tenantName }))
  }
  finally {
    authStore.stopSwitchingIdentity()
  }
}
</script>

<template>
  <!-- 只有一个租户时仅展示名称；多个租户时展开下拉切换，当前租户打勾 -->
  <template v-if="visible">
    <div
      v-if="!switchEnabled || tenantOptions.length <= 1"
      :data-tour="TOUR_ANCHOR.IDENTITY"
      class="row h-control shrink-0 gap-tight px-tight text-caption-muted"
    >
      <BuildingComplex class="size-3.5 shrink-0" aria-hidden="true" />
      <span class="max-w-40 truncate">{{ currentName }}</span>
    </div>
    <DropdownMenu v-else>
      <DropdownMenuTrigger as-child>
        <Button
          :data-tour="TOUR_ANCHOR.IDENTITY"
          variant="ghost"
          size="sm"
          :disabled="authStore.isSwitchingTenant"
          class="h-control justify-between gap-tight border-0 px-tight text-xs text-muted-foreground hover:text-muted-foreground has-[>svg]:px-tight"
        >
          <LoaderCircle v-if="authStore.isSwitchingTenant" class="size-3.5 shrink-0 motion-safe:animate-spin" aria-hidden="true" />
          <BuildingComplex v-else class="size-3.5 shrink-0" aria-hidden="true" />
          <span class="max-w-40 truncate">{{ currentName || t('shell.tenantSwitcher.label') }}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem
          v-for="option in tenantOptions"
          :key="option.tenantId"
          @click="handleSwitch(option)"
        >
          <span class="max-w-56 truncate">{{ option.tenantName }}</span>
          <Check v-if="option.current" class="ml-auto size-4" aria-hidden="true" />
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  </template>
</template>
