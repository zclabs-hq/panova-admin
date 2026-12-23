<script setup lang="ts">
import type { RecycleBinSettingResult } from '@panova/framework/service/api'
import type { UseSettingCenterReturn } from '../../composables/useSettingCenter'
import { SettingField, SettingItemCard, SettingNumberField } from '@panova/framework/components/setting'
import { SETTING_DEFINITION_TYPE } from '@panova/framework/enums'
import { useI18n } from 'vue-i18n'

/** 回收站策略面板接收系统设置页面的草稿 */
interface Props {
  /** 当前工作区的设置草稿与更新方法 */
  ctx: UseSettingCenterReturn
}

// 配置回收站可恢复记录的自动物理清理保留天数，0 表示永久保留
defineOptions({ name: 'RecycleBinSettingPanel' })

const props = defineProps<Props>()

const { t } = useI18n()

/**
 * 更新回收站策略草稿字段
 *
 * @param key 要更新的策略字段名
 * @param value 字段新值
 */
function updateRecycleBinSetting<TKey extends keyof RecycleBinSettingResult>(
  key: TKey,
  value: RecycleBinSettingResult[TKey],
) {
  props.ctx.updateField(SETTING_DEFINITION_TYPE.RECYCLE_BIN_POLICY, view => view.recycleBinPolicy, key, value)
}
</script>

<template>
  <SettingItemCard
    v-if="props.ctx.draft.value"
    :title="t('page.system.setting.meta.group.system_recycle_bin_policy.label')"
    :description="t('page.system.setting.meta.group.system_recycle_bin_policy.desc')"
    :setting-key="SETTING_DEFINITION_TYPE.RECYCLE_BIN_POLICY"
    :override-state="props.ctx.overrideState.value"
    :revert-disabled="props.ctx.saving.value"
    @revert="props.ctx.revertActiveSetting"
  >
    <div class="col">
      <SettingField
        v-slot="{ editable }"
        :ctx="props.ctx"
        :setting-key="SETTING_DEFINITION_TYPE.RECYCLE_BIN_POLICY"
        field="retentionDays"
        :label="t('page.system.setting.meta.field.system_recycle_bin_policy.retentionDays')"
        :help="t('page.system.setting.meta.fieldDesc.system_recycle_bin_policy.retentionDays')"
      >
        <SettingNumberField
          :model-value="props.ctx.draft.value.recycleBinPolicy.retentionDays"
          :min="0"
          :max="3650"
          :disabled="!editable"
          @update:model-value="value => updateRecycleBinSetting('retentionDays', value)"
        />
      </SettingField>
    </div>
  </SettingItemCard>
</template>
