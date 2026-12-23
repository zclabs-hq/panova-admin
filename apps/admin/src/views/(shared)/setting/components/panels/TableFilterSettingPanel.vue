<script setup lang="ts">
import type { TableFilterSettingResult } from '@panova/framework/service/api'
import type { UseSettingCenterReturn } from '../../composables/useSettingCenter'
import { SettingField, SettingItemCard, SettingNumberField } from '@panova/framework/components/setting'
import { SETTING_DEFINITION_TYPE } from '@panova/framework/enums'
import { useI18n } from 'vue-i18n'

/** 高级筛选设置由共享系统设置持有草稿 */
interface Props {
  /** 当前设置层的草稿与更新方法 */
  ctx: UseSettingCenterReturn
}

// 控制每张表的视图数量和筛选表达式复杂度
defineOptions({ name: 'TableFilterSettingPanel' })

const props = defineProps<Props>()

const { t } = useI18n()

/** 各字段可填范围，和后端校验一致 */
interface TableFilterLimitField {
  key: keyof TableFilterSettingResult
  min: number
  max: number
}

/** 各筛选限制字段允许的最小值和最大值 */
const TABLE_FILTER_LIMIT_FIELDS: TableFilterLimitField[] = [
  { key: 'maxViewsPerTable', min: 1, max: 200 },
  { key: 'maxRules', min: 1, max: 200 },
  { key: 'maxDepth', min: 1, max: 10 },
  { key: 'maxSorts', min: 1, max: 20 },
  { key: 'maxMultiValues', min: 1, max: 500 },
]

/**
 * 更新高级筛选策略草稿，字段名与取值类型保持对应
 * @param key 要更新的筛选策略字段
 * @param value 与字段匹配的数字限制
 */
function updateTableFilterSetting<TKey extends keyof TableFilterSettingResult>(
  key: TKey,
  value: TableFilterSettingResult[TKey],
) {
  props.ctx.updateField(SETTING_DEFINITION_TYPE.TABLE_FILTER_POLICY, view => view.tableFilterPolicy, key, value)
}
</script>

<template>
  <SettingItemCard
    v-if="props.ctx.draft.value"
    :title="t('page.system.setting.meta.group.system_table_filter.label')"
    :description="t('page.system.setting.meta.group.system_table_filter.desc')"
    :setting-key="SETTING_DEFINITION_TYPE.TABLE_FILTER_POLICY"
    :override-state="props.ctx.overrideState.value"
    :revert-disabled="props.ctx.saving.value"
    @revert="props.ctx.revertActiveSetting"
  >
    <div class="col">
      <SettingField
        v-for="field in TABLE_FILTER_LIMIT_FIELDS"
        :key="field.key"
        v-slot="{ editable }"
        :ctx="props.ctx"
        :setting-key="SETTING_DEFINITION_TYPE.TABLE_FILTER_POLICY"
        :field="field.key"
        :label="t(`page.system.setting.meta.field.system_table_filter.${field.key}`)"
        :help="t(`page.system.setting.meta.fieldDesc.system_table_filter.${field.key}`)"
      >
        <SettingNumberField
          :model-value="props.ctx.draft.value.tableFilterPolicy[field.key]"
          :min="field.min"
          :max="field.max"
          :disabled="!editable"
          @update:model-value="value => updateTableFilterSetting(field.key, value)"
        />
      </SettingField>
    </div>
  </SettingItemCard>
</template>
