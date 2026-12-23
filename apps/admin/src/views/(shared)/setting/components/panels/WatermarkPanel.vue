<script setup lang="ts">
import type { WatermarkSettingResult } from '@panova/framework/service/api'
import type { UseSettingCenterReturn } from '../../composables/useSettingCenter'
import { SettingField, SettingItemCard } from '@panova/framework/components/setting'
import { SETTING_DEFINITION_TYPE } from '@panova/framework/enums'
import { SegmentedButtonGroup } from '@panova/ui/components/ui-ext/segmented-button-group'
import { Switch } from '@panova/ui/components/ui/switch'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

/** 页面水印由共享系统设置持有草稿 */
interface Props {
  /** 当前设置层的草稿与更新方法 */
  ctx: UseSettingCenterReturn
}

// 配置页面水印的开关、模式和展示字段
defineOptions({ name: 'WatermarkPanel' })

// 页面水印面板只通过系统设置上下文读取和更新草稿
const props = defineProps<Props>()

const { t } = useI18n()

/** 水印模式选项（明水印 / 暗水印） */
const MODE_OPTIONS = computed<{ label: string, value: WatermarkSettingResult['mode'] }[]>(() => [
  {
    label: t('page.system.setting.panels.watermark.visibleMode'),
    value: 'visible',
  },
  {
    label: t('page.system.setting.panels.watermark.blindMode'),
    value: 'blind',
  },
])

/** 时间格式编码同时作为后端值和界面示例展示 */
const TIME_FORMAT_OPTIONS: { label: string, value: WatermarkSettingResult['timeFormat'] }[] = [
  { label: 'YYYY-MM-DD', value: 'YYYY-MM-DD' },
  { label: 'YYYY-MM-DD HH:mm:ss', value: 'YYYY-MM-DD HH:mm:ss' },
]

/**
 * 更新水印草稿，字段名与取值类型保持对应
 * @param key 要更新的水印设置字段
 * @param value 与字段对应的水印配置
 */
function updateWatermark<TKey extends keyof WatermarkSettingResult>(
  key: TKey,
  value: WatermarkSettingResult[TKey],
) {
  props.ctx.updateField(SETTING_DEFINITION_TYPE.WATERMARK, view => view.watermark, key, value)
}
</script>

<template>
  <SettingItemCard
    v-if="props.ctx.draft.value"
    :title="t('page.system.setting.meta.group.system_watermark.label')"
    :description="t('page.system.setting.meta.group.system_watermark.desc')"
    :setting-key="SETTING_DEFINITION_TYPE.WATERMARK"
    :override-state="props.ctx.overrideState.value"
    :revert-disabled="props.ctx.saving.value"
    @revert="props.ctx.revertActiveSetting"
  >
    <div class="col">
      <SettingField
        v-slot="{ editable }"
        :ctx="props.ctx"
        :setting-key="SETTING_DEFINITION_TYPE.WATERMARK"
        field="enabled"
        :label="t('page.system.setting.meta.field.system_watermark.enabled')"
        :help="t('page.system.setting.meta.fieldDesc.system_watermark.enabled')"
      >
        <Switch
          :model-value="props.ctx.draft.value.watermark.enabled"
          :disabled="!editable"
          @update:model-value="value => updateWatermark('enabled', value)"
        />
      </SettingField>

      <!-- 未启用水印时不呈现任何显示项配置，避免留下无意义的选项 -->
      <template v-if="props.ctx.draft.value.watermark.enabled">
        <SettingField
          v-slot="{ editable }"
          :ctx="props.ctx"
          :setting-key="SETTING_DEFINITION_TYPE.WATERMARK"
          field="mode"
          :label="t('page.system.setting.meta.field.system_watermark.mode')"
          :help="t('page.system.setting.meta.fieldDesc.system_watermark.mode')"
        >
          <div class="grid w-full grid-cols-12">
            <SegmentedButtonGroup
              fill
              class="col-span-12 @3xl:col-span-8 @3xl:col-start-5"
              :options="MODE_OPTIONS"
              :model-value="props.ctx.draft.value.watermark.mode"
              :disabled="!editable"
              @update:model-value="value => updateWatermark('mode', value)"
            />
          </div>
        </SettingField>
        <SettingField
          v-slot="{ editable }"
          :ctx="props.ctx"
          :setting-key="SETTING_DEFINITION_TYPE.WATERMARK"
          field="showName"
          :label="t('page.system.setting.meta.field.system_watermark.showName')"
          :help="t('page.system.setting.meta.fieldDesc.system_watermark.showName')"
        >
          <Switch
            :model-value="props.ctx.draft.value.watermark.showName"
            :disabled="!editable"
            @update:model-value="value => updateWatermark('showName', value)"
          />
        </SettingField>
        <SettingField
          v-slot="{ editable }"
          :ctx="props.ctx"
          :setting-key="SETTING_DEFINITION_TYPE.WATERMARK"
          field="showAccount"
          :label="t('page.system.setting.meta.field.system_watermark.showAccount')"
          :help="t('page.system.setting.meta.fieldDesc.system_watermark.showAccount')"
        >
          <Switch
            :model-value="props.ctx.draft.value.watermark.showAccount"
            :disabled="!editable"
            @update:model-value="value => updateWatermark('showAccount', value)"
          />
        </SettingField>
        <SettingField
          v-slot="{ editable }"
          :ctx="props.ctx"
          :setting-key="SETTING_DEFINITION_TYPE.WATERMARK"
          field="showTenant"
          :label="t('page.system.setting.meta.field.system_watermark.showTenant')"
          :help="t('page.system.setting.meta.fieldDesc.system_watermark.showTenant')"
        >
          <Switch
            :model-value="props.ctx.draft.value.watermark.showTenant"
            :disabled="!editable"
            @update:model-value="value => updateWatermark('showTenant', value)"
          />
        </SettingField>
        <SettingField
          v-slot="{ editable }"
          :ctx="props.ctx"
          :setting-key="SETTING_DEFINITION_TYPE.WATERMARK"
          field="showTime"
          :label="t('page.system.setting.meta.field.system_watermark.showTime')"
          :help="t('page.system.setting.meta.fieldDesc.system_watermark.showTime')"
        >
          <Switch
            :model-value="props.ctx.draft.value.watermark.showTime"
            :disabled="!editable"
            @update:model-value="value => updateWatermark('showTime', value)"
          />
        </SettingField>
        <SettingField
          v-slot="{ editable }"
          :ctx="props.ctx"
          :setting-key="SETTING_DEFINITION_TYPE.WATERMARK"
          field="timeFormat"
          :label="t('page.system.setting.meta.field.system_watermark.timeFormat')"
          :help="t('page.system.setting.meta.fieldDesc.system_watermark.timeFormat')"
          :when="props.ctx.draft.value.watermark.showTime"
        >
          <div class="grid w-full grid-cols-12">
            <SegmentedButtonGroup
              fill
              class="col-span-12 @3xl:col-span-8 @3xl:col-start-5"
              :options="TIME_FORMAT_OPTIONS"
              :model-value="props.ctx.draft.value.watermark.timeFormat"
              :disabled="!editable"
              @update:model-value="value => updateWatermark('timeFormat', value)"
            />
          </div>
        </SettingField>
      </template>
    </div>
  </SettingItemCard>
</template>
