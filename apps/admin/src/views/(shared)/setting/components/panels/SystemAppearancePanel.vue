<script setup lang="ts">
import type { SystemAppearanceSettingResult } from '@panova/framework/service/api'
import type { UseSettingCenterReturn } from '../../composables/useSettingCenter'
import { SettingField, SettingItemCard } from '@panova/framework/components/setting'
import { SETTING_DEFINITION_TYPE } from '@panova/framework/enums'
import { Textarea, TextInput } from '@panova/ui/components/ui-ext/input'
import { Switch } from '@panova/ui/components/ui/switch'
import { useI18n } from 'vue-i18n'

/** 系统外观由共享系统设置持有草稿 */
interface Props {
  /** 当前设置层的草稿与更新方法 */
  ctx: UseSettingCenterReturn
}

// 配置系统标题和页脚版权
defineOptions({ name: 'SystemAppearancePanel' })

// 系统外观面板只通过系统设置上下文读取和更新草稿
const props = defineProps<Props>()

const { t } = useI18n()

/**
 * 更新系统外观草稿，字段名与取值类型保持对应
 * @param key 要更新的系统外观字段
 * @param value 与字段对应的显示内容
 */
function updateAppearance<TKey extends keyof SystemAppearanceSettingResult>(
  key: TKey,
  value: SystemAppearanceSettingResult[TKey],
) {
  props.ctx.updateField(SETTING_DEFINITION_TYPE.SYSTEM_APPEARANCE, view => view.systemAppearance, key, value)
}
</script>

<template>
  <SettingItemCard
    v-if="props.ctx.draft.value"
    :title="t('page.system.setting.meta.group.system_appearance.label')"
    :description="t('page.system.setting.meta.group.system_appearance.desc')"
    :setting-key="SETTING_DEFINITION_TYPE.SYSTEM_APPEARANCE"
    :override-state="props.ctx.overrideState.value"
    :revert-disabled="props.ctx.saving.value"
    @revert="props.ctx.revertActiveSetting"
  >
    <div class="col">
      <SettingField
        v-slot="{ editable, control }"
        :ctx="props.ctx"
        :setting-key="SETTING_DEFINITION_TYPE.SYSTEM_APPEARANCE"
        field="systemTitle"
        :label="t('page.system.setting.meta.field.system_appearance.systemTitle')"
        :help="t('page.system.setting.meta.fieldDesc.system_appearance.systemTitle')"
      >
        <TextInput
          v-bind="control"
          class="w-full min-w-0"
          :model-value="props.ctx.draft.value.systemAppearance.systemTitle"
          :maxlength="64"
          :disabled="!editable"
          @update:model-value="value => updateAppearance('systemTitle', String(value ?? ''))"
        />
      </SettingField>
      <SettingField
        v-slot="{ editable }"
        :ctx="props.ctx"
        :setting-key="SETTING_DEFINITION_TYPE.SYSTEM_APPEARANCE"
        field="showCopyright"
        :label="t('page.system.setting.meta.field.system_appearance.showCopyright')"
        :help="t('page.system.setting.meta.fieldDesc.system_appearance.showCopyright')"
      >
        <Switch
          :model-value="props.ctx.draft.value.systemAppearance.showCopyright"
          :disabled="!editable"
          @update:model-value="value => updateAppearance('showCopyright', value)"
        />
      </SettingField>
      <!-- 关闭版权展示时隐藏文案输入，仅在开启时允许填写 -->
      <SettingField
        v-slot="{ editable, control }"
        :ctx="props.ctx"
        :setting-key="SETTING_DEFINITION_TYPE.SYSTEM_APPEARANCE"
        field="copyrightText"
        :label="t('page.system.setting.meta.field.system_appearance.copyrightText')"
        :help="t('page.system.setting.meta.fieldDesc.system_appearance.copyrightText')"
        :when="props.ctx.draft.value.systemAppearance.showCopyright"
      >
        <Textarea
          v-bind="control"
          class="w-full min-w-0"
          rows="3"
          :model-value="props.ctx.draft.value.systemAppearance.copyrightText"
          :maxlength="128"
          :disabled="!editable"
          @update:model-value="value => updateAppearance('copyrightText', String(value ?? ''))"
        />
      </SettingField>
    </div>
  </SettingItemCard>
</template>
