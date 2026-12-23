<script setup lang="ts">
import type { ImpersonationSettingResult } from '@panova/framework/service/api'
import type { UseSettingCenterReturn } from '../../composables/useSettingCenter'
import { SettingField, SettingItemCard, SettingNumberField } from '@panova/framework/components/setting'
import { SETTING_DEFINITION_TYPE } from '@panova/framework/enums'
import { formatDurationFromMinutes } from '@panova/framework/lib/dayjs'
import { useI18n } from 'vue-i18n'

/** 代入策略由共享系统设置持有草稿 */
interface Props {
  /** 当前设置层的草稿与更新方法 */
  ctx: UseSettingCenterReturn
}

// 配置代入令牌的有效时长
defineOptions({ name: 'ImpersonationSettingPanel' })

const props = defineProps<Props>()

const { t } = useI18n()

/**
 * 更新代入策略草稿，字段名与取值类型保持对应
 * @param key 要更新的代入策略字段
 * @param value 与字段对应的有效时长
 */
function updateImpersonationSetting<TKey extends keyof ImpersonationSettingResult>(
  key: TKey,
  value: ImpersonationSettingResult[TKey],
) {
  props.ctx.updateField(SETTING_DEFINITION_TYPE.IMPERSONATION_POLICY, view => view.impersonationPolicy, key, value)
}
</script>

<template>
  <SettingItemCard
    v-if="props.ctx.draft.value"
    sensitive
    :title="t('page.system.setting.meta.group.security_impersonation_policy.label')"
    :description="t('page.system.setting.meta.group.security_impersonation_policy.desc')"
    :setting-key="SETTING_DEFINITION_TYPE.IMPERSONATION_POLICY"
    :override-state="props.ctx.overrideState.value"
    :revert-disabled="props.ctx.saving.value"
    @revert="props.ctx.revertActiveSetting"
  >
    <div class="col">
      <SettingField
        v-slot="{ editable }"
        :ctx="props.ctx"
        :setting-key="SETTING_DEFINITION_TYPE.IMPERSONATION_POLICY"
        field="tokenTtlMinutes"
        :label="t('page.system.setting.meta.field.security_impersonation_policy.tokenTtlMinutes')"
        :help="t('page.system.setting.meta.fieldDesc.security_impersonation_policy.tokenTtlMinutes')"
      >
        <div class="grid w-full min-w-0 grid-cols-12 items-center gap-tight">
          <span class="col-span-6 text-caption-muted">
            ≈ {{ formatDurationFromMinutes(props.ctx.draft.value.impersonationPolicy.tokenTtlMinutes) }}
          </span>
          <SettingNumberField
            class="col-span-6"
            :model-value="props.ctx.draft.value.impersonationPolicy.tokenTtlMinutes"
            :min="5"
            :max="43200"
            :disabled="!editable"
            @update:model-value="value => updateImpersonationSetting('tokenTtlMinutes', value)"
          />
        </div>
      </SettingField>
    </div>
  </SettingItemCard>
</template>
