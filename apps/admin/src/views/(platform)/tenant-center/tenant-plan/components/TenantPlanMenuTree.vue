<script setup lang="ts">
import type { TenantMenuSelectState } from '@/views/(platform)/tenant-center/tenant'
import { NoticeBar } from '@panova/ui/components/ui-ext/notice-bar'
import { Button } from '@panova/ui/components/ui/button'
import { useI18n } from 'vue-i18n'
import { TenantMenuSelect } from '@/views/(platform)/tenant-center/tenant'

// 套餐菜单模板：复用租户菜单选择面板，读取失败时就地重试
defineOptions({ name: 'TenantPlanMenuTree' })

const props = defineProps<{
  /** 菜单勾选状态，由套餐表单维护 */
  selection: TenantMenuSelectState
  /** 菜单读取失败 */
  failed: boolean
  /** 已失效的菜单数量，保存时移除 */
  invalidCount: number
}>()

const emit = defineEmits<{
  /** 重新读取可分配菜单 */
  refresh: []
}>()

const { t } = useI18n()
</script>

<template>
  <NoticeBar v-if="props.failed" role="alert" tone="destructive" variant="bordered" class="row-between gap-base">
    {{ t('tenantPlan.menuLoadFailed') }}
    <Button size="sm" variant="outline" @click="emit('refresh')">
      {{ t('common.retry') }}
    </Button>
  </NoticeBar>
  <TenantMenuSelect v-else :module="props.selection" @refresh="emit('refresh')">
    <template v-if="props.invalidCount" #hint>
      <p class="text-caption-muted">
        {{ t('tenantPlan.invalidMenus', { n: props.invalidCount }) }}
      </p>
    </template>
  </TenantMenuSelect>
</template>
