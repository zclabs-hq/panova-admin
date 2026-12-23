<script setup lang="ts">
import type { LogExceptionListMode } from '../shared'
import { ResponsiveTabs } from '@panova/ui/components/ui-ext/responsive-tabs'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

// 在异常分组和逐条记录之间切换，并通知页面同步查询条件
defineOptions({ name: 'LogExceptionModeSwitch' })

const props = defineProps<{
  /** 当前展示异常分组还是逐条记录 */
  mode: LogExceptionListMode
}>()

const emit = defineEmits<{
  /** 通知页面切换异常列表模式 */
  change: [mode: LogExceptionListMode]
}>()

const { t } = useI18n()

/** 列表模式选项 */
const modeOptions = computed(() => [
  {
    value: 'group',
    label: t('page.log.exception.byProblem'),
  },
  {
    value: 'time',
    label: t('page.log.exception.byTime'),
  },
])

/**
 * 只向父级发送合法的异常分组或时间模式
 * @param value 模式控件返回的值，只接受 group 或 time
 */
function handleModeChange(value: string | number) {
  if (value === 'group' || value === 'time') {
    emit('change', value)
  }
}
</script>

<template>
  <ResponsiveTabs
    :model-value="props.mode"
    :options="modeOptions"
    :label="t('page.log.exception.listMode')"
    @update:model-value="handleModeChange"
  />
</template>
