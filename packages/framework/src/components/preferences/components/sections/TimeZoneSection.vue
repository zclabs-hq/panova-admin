<script setup lang="ts">
import type { PreferenceSectionProps } from '../../composables/usePreferenceFieldGate'
import { useTimeZoneOptions } from '@panova/framework/composables/useTimeZoneOptions'
import { isBrowserTimeZone } from '@panova/framework/lib/time-zone'
import { OptionSelect } from '@panova/ui/components/ui-ext/select'
import { Button } from '@panova/ui/components/ui/button'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { usePreferenceFieldGate } from '../../composables/usePreferenceFieldGate'
import PreferenceFieldRow from '../PreferenceFieldRow.vue'

// 时区偏好只修改设置草稿，并提示浏览器不支持的时区
defineOptions({ name: 'TimeZoneSection' })

const props = defineProps<PreferenceSectionProps>()

const emit = defineEmits<{
  /** 把时区改动交给设置草稿，不切换当前用户的生效时区 */
  update: [patch: Partial<App.AppSettings>]
}>()

const { t } = useI18n()

/** 时区字段可能被当前工作区权限隐藏或锁定 */
const { visible, editable, readonly } = usePreferenceFieldGate(props)

/** 仅在时区字段可见时加载可选时区 */
const zoneOptions = useTimeZoneOptions(() => visible('timeZone'))

/** 当前草稿时区是否超出浏览器识别范围 */
const unsupported = computed(() => !isBrowserTimeZone(props.settings.timeZone))

/**
 * 把选中的时区写进草稿
 *
 * @param value 选择器回写的标识
 */
function handleSelect(value: string | number | boolean | null | undefined) {
  if (typeof value !== 'string' || value.length === 0)
    return
  emit('update', { timeZone: value })
}
</script>

<template>
  <div v-if="visible('timeZone')" class="col gap-1">
    <PreferenceFieldRow
      :label="t('preferences.timeZone')"
      :description="t('preferences.timeZoneDesc')"
      :readonly="readonly('timeZone')"
    >
      <div class="row w-full min-w-0 gap-tight">
        <!-- OptionSelect 的根节点不接收 class，宽度由外层容器决定 -->
        <div class="min-w-0 flex-1">
          <OptionSelect
            class="w-full"
            search-mode="local"
            :model-value="props.settings.timeZone"
            :options="zoneOptions.options.value"
            :loading="zoneOptions.loading.value"
            :disabled="!editable('timeZone')"
            :placeholder="props.settings.timeZone"
            @open="zoneOptions.reload()"
            @update:model-value="handleSelect"
          />
        </div>
        <Button v-if="zoneOptions.failed.value" type="button" variant="outline" size="sm" @click="zoneOptions.reload()">
          {{ t('common.retry') }}
        </Button>
      </div>
    </PreferenceFieldRow>
    <p v-if="unsupported" class="text-description-muted">
      {{ t('preferences.timeZoneUnsupported') }}
    </p>
  </div>
</template>
