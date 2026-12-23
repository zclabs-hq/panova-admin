<script setup lang="ts">
import type { SelectOption } from '@panova/ui/components/ui-ext/select'
import { PreferenceFieldRow } from '@panova/framework/components/preferences'
import { isBrowserTimeZone } from '@panova/framework/lib/time-zone'
import { OptionSelect } from '@panova/ui/components/ui-ext/select'
import { Button } from '@panova/ui/components/ui/button'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import ProfileSectionCard from './ProfileSectionCard.vue'

// 展示当前时区并提供个人偏好修改入口
defineOptions({ name: 'ProfileTimeZoneCard' })

const props = defineProps<{
  /** 当前生效时区 */
  timeZone: string
  /** 可选项 */
  options: SelectOption<string>[]
  /** 正在读取选项 */
  loading: boolean
  /** 正在保存 */
  saving: boolean
  /** 选项是否加载失败 */
  failed: boolean
  /** 是否允许查询选项 */
  canQuery: boolean
  /** 是否允许保存 */
  canSave: boolean
}>()

const emit = defineEmits<{
  /** 用户选中一个时区 */
  select: [value: string]
  /** 重新加载选项 */
  retry: []
  /** 打开选择器时刷新当前偏移 */
  open: []
}>()

const { t } = useI18n()

/** 当前值不在浏览器支持的时区列表时提示 */
const unsupported = computed(() => !isBrowserTimeZone(props.timeZone))

/**
 * 把选择器的值交出去；空值和当前值不重复提交
 *
 * @param value 选择器回写的标识
 */
function handleSelect(value: string | number | boolean | null | undefined) {
  if (typeof value !== 'string' || value.length === 0 || value === props.timeZone)
    return
  emit('select', value)
}
</script>

<template>
  <ProfileSectionCard
    :title="t('preferences.section.timeZone')"
    :description="t('page.profile.timeZoneDesc')"
  >
    <PreferenceFieldRow
      :label="t('preferences.timeZone')"
      :description="t('preferences.timeZoneDesc')"
    >
      <div class="row w-full min-w-0 gap-tight">
        <!-- OptionSelect 的根节点不接收 class，宽度由外层容器决定 -->
        <div v-if="props.canQuery" class="min-w-0 flex-1">
          <OptionSelect
            class="w-full"
            search-mode="local"
            :model-value="props.timeZone"
            :options="props.options"
            :loading="props.loading"
            :disabled="!props.canSave || props.saving"
            :placeholder="props.timeZone"
            @open="emit('open')"
            @update:model-value="handleSelect"
          />
        </div>
        <p v-else class="text-sm">
          {{ props.timeZone }}
        </p>
        <Button v-if="props.failed" type="button" variant="outline" size="sm" @click="emit('retry')">
          {{ t('common.retry') }}
        </Button>
      </div>
    </PreferenceFieldRow>
    <p v-if="unsupported" class="text-description-muted">
      {{ t('page.profile.timeZoneUnsupported') }}
    </p>
  </ProfileSectionCard>
</template>
