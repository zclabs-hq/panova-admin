<script setup lang="ts">
import type { UseSettingAccessReturn } from '../composables/useSettingAccess'
import { Search } from '@lucide/vue'
import { LoadingState } from '@panova/framework/components/feedback'
import { FormSheet } from '@panova/framework/components/form'
import { PreferenceFieldRow } from '@panova/framework/components/preferences'
import { TextInput } from '@panova/ui/components/ui-ext/input'
import { OptionSelect } from '@panova/ui/components/ui-ext/select'
import { useI18n } from 'vue-i18n'

// 平台字段访问范围配置弹层；状态与 API 流程由 useSettingAccess 提供
defineOptions({ name: 'SettingAccessSheet' })

const props = defineProps<{
  /** 平台字段访问配置的读取、筛选和保存流程 */
  ctx: UseSettingAccessReturn
}>()

const { t } = useI18n()
</script>

<template>
  <FormSheet
    :open="props.ctx.open.value"
    :title="t('page.system.setting.access.title')"
    :description="t('page.system.setting.access.description')"
    width="lg"
    :loading="props.ctx.saving.value"
    :ok-disabled="props.ctx.loading.value || props.ctx.settings.value.length === 0"
    @update:open="props.ctx.setOpen"
    @submit="props.ctx.handleSubmit"
  >
    <LoadingState v-if="props.ctx.loading.value" kind="form" :rows="4" />
    <div v-else class="col gap-base">
      <TextInput
        :model-value="props.ctx.keyword.value"
        :placeholder="t('page.system.setting.access.searchPlaceholder')"
        @update:model-value="props.ctx.handleKeywordUpdate"
      >
        <template #prefix>
          <Search class="size-4" />
        </template>
      </TextInput>

      <div
        v-if="props.ctx.filteredCategories.value.length === 0"
        class="state-empty-muted"
      >
        {{ t('page.system.setting.access.noMatch') }}
      </div>
      <div v-else class="col gap-loose">
        <section
          v-for="category in props.ctx.filteredCategories.value"
          :key="category.category"
          class="col gap-base"
        >
          <h3 class="text-title-compact">
            {{ category.title }}
          </h3>
          <div class="col gap-tight">
            <div
              v-for="setting in category.settings"
              :key="setting.settingKey"
              class="col gap-tight rounded-lg border p-base"
            >
              <div class="col gap-0.5">
                <p class="text-sm font-medium">
                  {{ props.ctx.settingLabel(setting.settingKey) }}
                </p>
                <p class="text-caption-muted">
                  {{ props.ctx.settingDescription(setting.settingKey) }}
                </p>
              </div>
              <PreferenceFieldRow
                v-for="field in setting.fields"
                :key="field.fieldKey"
                :label="props.ctx.fieldLabel(setting.settingKey, field.fieldKey)"
                :description="field.locked ? t('page.system.setting.access.locked') : props.ctx.fieldDescription(setting.settingKey, field.fieldKey)"
              >
                <div class="w-full min-w-0">
                  <OptionSelect
                    :aria-label="props.ctx.fieldLabel(setting.settingKey, field.fieldKey)"
                    :model-value="field.access"
                    :options="props.ctx.accessOptions.value"
                    search-mode="none"
                    :disabled="field.locked"
                    @update:model-value="value => props.ctx.updateAccess(setting.settingKey, field.fieldKey, value)"
                  />
                </div>
              </PreferenceFieldRow>
            </div>
          </div>
        </section>
      </div>
    </div>
  </FormSheet>
</template>
