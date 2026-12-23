<script setup lang="ts">
import type { UseUserTenantsReturn } from '../composables/useUserTenants'
import { LoadingState } from '@panova/framework/components/feedback'
import { FormSheet } from '@panova/framework/components/form'
import { useDict } from '@panova/framework/composables/useDict'
import { DICT_TYPE } from '@panova/framework/enums'
import { BADGE_BASE_CLASS, TONE_CLASS } from '@panova/ui/lib/tone'
import { getUserDisplayName } from '@panova/utils/display'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

// 查看用户所属租户（只读）
defineOptions({ name: 'UserTenantsSheet' })

const props = defineProps<Props>()

interface Props {
  /** 当前用户所属租户列表及弹层加载状态 */
  userTenants: UseUserTenantsReturn
}

const { t } = useI18n()

/** 租户状态字典 */
const tenantStatusDict = useDict(DICT_TYPE.TENANT_STATUS)

/** 标题包含当前用户名称 */
const title = computed(() =>
  t('page.system.user.tenantsTitle', {
    name: getUserDisplayName(props.userTenants.row.value),
  }),
)

/** 关闭抽屉时同步清理当前目标 */
const sheetOpen = computed({
  get: () => props.userTenants.open.value,
  set: (value) => {
    if (!value) {
      props.userTenants.handleCloseSheet()
    }
  },
})
</script>

<template>
  <!-- 只读展示该账号已加入的租户及其状态，供平台管理员核对归属 -->
  <FormSheet
    v-model:open="sheetOpen"
    :title="title"
    :description="t('page.system.user.tenantsHint')"
    width="sm"
    hide-footer
  >
    <div class="col h-full min-h-0 gap-base">
      <LoadingState v-if="props.userTenants.loading.value" :rows="4" />
      <div
        v-else-if="props.userTenants.tenants.value.length === 0"
        class="h-40 state-empty-muted"
      >
        {{ t('page.system.user.noTenants') }}
      </div>
      <ul v-else class="col gap-tight">
        <li
          v-for="tenant in props.userTenants.tenants.value"
          :key="tenant.tenantId"
          class="col gap-1 rounded-md bg-muted/40 p-tight"
        >
          <div class="row-between min-w-0 gap-base">
            <span class="min-w-0 truncate text-sm font-medium">{{ tenant.tenantName }}</span>
            <span class="row-inline shrink-0 gap-1">
              <span
                v-if="tenant.expired"
                class="shrink-0" :class="[BADGE_BASE_CLASS, TONE_CLASS.warning]"
              >
                {{ t('page.system.user.tenantExpired') }}
              </span>
              <span
                class="shrink-0"
                :class="[BADGE_BASE_CLASS, tenantStatusDict.colorClass(tenant.tenantStatus)]"
              >
                {{ tenantStatusDict.label(tenant.tenantStatus) }}
              </span>
            </span>
          </div>
          <p v-if="tenant.tenantFullName" class="min-w-0 truncate text-caption-muted">
            {{ tenant.tenantFullName }}
          </p>
          <span
            v-if="tenant.tenantCode"
            class="w-fit font-mono"
            :class="[BADGE_BASE_CLASS, TONE_CLASS.muted]"
          >
            {{ tenant.tenantCode }}
          </span>
        </li>
      </ul>
    </div>
  </FormSheet>
</template>
