<script setup lang="ts">
import type { ExcelSettingResult } from '@panova/framework/service/api'
import type { UseSettingCenterReturn } from '../../composables/useSettingCenter'
import { SettingField, SettingItemCard, SettingNumberField } from '@panova/framework/components/setting'
import { SETTING_DEFINITION_TYPE } from '@panova/framework/enums'
import { useI18n } from 'vue-i18n'

/** Excel 设置面板接收系统设置页面的草稿 */
interface Props {
  /** 当前工作区的设置草稿与更新方法 */
  ctx: UseSettingCenterReturn
}

// 控制并发任务上限、任务面板显示天数和导出单据的分包上限
defineOptions({ name: 'ExcelSettingPanel' })

const props = defineProps<Props>()

const { t } = useI18n()

/** 各字段可填范围，和后端校验一致 */
interface ExcelLimitField {
  key: keyof ExcelSettingResult
  min: number
  max: number
}

/** 各项导入导出限制的取值范围 */
const EXCEL_LIMIT_FIELDS: ExcelLimitField[] = [
  { key: 'maxConcurrent', min: 1, max: 10 },
  { key: 'taskListDays', min: 1, max: 365 },
  { key: 'maxExportDocuments', min: 1, max: 50000 },
  { key: 'zipPartMaxFiles', min: 100, max: 5000 },
  { key: 'zipPartMaxMb', min: 100, max: 2048 },
  { key: 'mergedPdfMaxPages', min: 100, max: 10000 },
]

/**
 * 更新导入导出设置草稿
 * @param key 要更新的任务上限
 * @param value 字段采用的新值
 */
function updateExcelSetting<TKey extends keyof ExcelSettingResult>(
  key: TKey,
  value: ExcelSettingResult[TKey],
) {
  props.ctx.updateField(SETTING_DEFINITION_TYPE.EXCEL_POLICY, view => view.excelPolicy, key, value)
}
</script>

<template>
  <SettingItemCard
    v-if="props.ctx.draft.value"
    :title="t('page.system.setting.meta.group.system_excel.label')"
    :description="t('page.system.setting.meta.group.system_excel.desc')"
    :setting-key="SETTING_DEFINITION_TYPE.EXCEL_POLICY"
    :override-state="props.ctx.overrideState.value"
    :revert-disabled="props.ctx.saving.value"
    @revert="props.ctx.revertActiveSetting"
  >
    <div class="col">
      <SettingField
        v-for="field in EXCEL_LIMIT_FIELDS"
        :key="field.key"
        v-slot="{ editable }"
        :ctx="props.ctx"
        :setting-key="SETTING_DEFINITION_TYPE.EXCEL_POLICY"
        :field="field.key"
        :label="t(`page.system.setting.meta.field.system_excel.${field.key}`)"
        :help="t(`page.system.setting.meta.fieldDesc.system_excel.${field.key}`)"
      >
        <SettingNumberField
          :model-value="props.ctx.draft.value.excelPolicy[field.key]"
          :min="field.min"
          :max="field.max"
          :disabled="!editable"
          @update:model-value="value => updateExcelSetting(field.key, value)"
        />
      </SettingField>
    </div>
  </SettingItemCard>
</template>
