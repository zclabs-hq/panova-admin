<script setup lang="ts">
import type { MonitorAlertSettingResult } from '@panova/framework/service/api'
import type { UseSettingCenterReturn } from '../../composables/useSettingCenter'
import { ArrowRight } from '@lucide/vue'
import { SettingField, SettingItemCard, SettingNumberField } from '@panova/framework/components/setting'
import { useNavigation } from '@panova/framework/composables/useNavigation'
import { SETTING_DEFINITION_TYPE } from '@panova/framework/enums'
import { Button } from '@panova/ui/components/ui/button'
import { Switch } from '@panova/ui/components/ui/switch'
import { useI18n } from 'vue-i18n'

/** 系统监控告警策略由共享系统设置持有草稿 */
interface Props {
  /** 当前设置层的草稿与更新方法 */
  ctx: UseSettingCenterReturn
}

/** 监控告警数值字段的可填范围，与后端校验保持一致 */
interface MonitorAlertNumericField {
  key: Exclude<keyof MonitorAlertSettingResult, 'enabled' | 'notifyOnRecovery'>
  min: number
  max: number
}

// 配置系统监控阈值告警、连续超标次数、重复通知间隔和实例失联判定规则
defineOptions({ name: 'MonitorAlertSettingPanel' })

const props = defineProps<Props>()

const { t } = useI18n()

const { navigateInNamespace } = useNavigation()

/** 消息中心「消息场景」页面路径，用于配置告警接收人与推送渠道 */
const MESSAGE_SCENE_ROUTE_PATH = '/system/message-center/scene'

/** 各监控告警数值字段的范围约束 */
const MONITOR_ALERT_NUMERIC_FIELDS: readonly MonitorAlertNumericField[] = Object.freeze([
  { key: 'cpuThresholdPercent', min: 10, max: 100 },
  { key: 'heapThresholdPercent', min: 10, max: 100 },
  { key: 'dbPoolUsageThresholdPercent', min: 10, max: 100 },
  { key: 'diskUsageThresholdPercent', min: 10, max: 100 },
  { key: 'errorRateThresholdPercent', min: 1, max: 100 },
  { key: 'errorRateMinRequests', min: 1, max: 100_000 },
  { key: 'consecutiveBreaches', min: 1, max: 30 },
  { key: 'cooldownMinutes', min: 1, max: 1_440 },
  { key: 'instanceOfflineSeconds', min: 30, max: 3_600 },
])

/**
 * 更新监控告警策略草稿，字段名与取值类型保持对应
 * @param key 要更新的监控告警字段
 * @param value 与字段对应的配置值
 */
function updateMonitorAlert<TKey extends keyof MonitorAlertSettingResult>(
  key: TKey,
  value: MonitorAlertSettingResult[TKey],
) {
  props.ctx.updateField(SETTING_DEFINITION_TYPE.MONITOR_ALERT_POLICY, view => view.monitorAlertPolicy, key, value)
}

/** 跳转到消息场景管理页面配置告警接收人和渠道 */
function goMessageScenes() {
  void navigateInNamespace(MESSAGE_SCENE_ROUTE_PATH)
}
</script>

<template>
  <SettingItemCard
    v-if="props.ctx.draft.value"
    :title="t('page.system.setting.meta.group.system_monitor_alert_policy.label')"
    :description="t('page.system.setting.meta.group.system_monitor_alert_policy.desc')"
    :setting-key="SETTING_DEFINITION_TYPE.MONITOR_ALERT_POLICY"
    :override-state="props.ctx.overrideState.value"
    :revert-disabled="props.ctx.saving.value"
    @revert="props.ctx.revertActiveSetting"
  >
    <div class="col">
      <SettingField
        v-slot="{ editable }"
        :ctx="props.ctx"
        :setting-key="SETTING_DEFINITION_TYPE.MONITOR_ALERT_POLICY"
        field="enabled"
        :label="t('page.system.setting.meta.field.system_monitor_alert_policy.enabled')"
        :help="t('page.system.setting.meta.fieldDesc.system_monitor_alert_policy.enabled')"
      >
        <Switch
          :model-value="props.ctx.draft.value.monitorAlertPolicy.enabled"
          :disabled="!editable"
          @update:model-value="value => updateMonitorAlert('enabled', value)"
        />
      </SettingField>

      <SettingField
        v-for="field in MONITOR_ALERT_NUMERIC_FIELDS"
        :key="field.key"
        v-slot="{ editable }"
        :ctx="props.ctx"
        :setting-key="SETTING_DEFINITION_TYPE.MONITOR_ALERT_POLICY"
        :field="field.key"
        :label="t(`page.system.setting.meta.field.system_monitor_alert_policy.${field.key}`)"
        :help="t(`page.system.setting.meta.fieldDesc.system_monitor_alert_policy.${field.key}`)"
      >
        <SettingNumberField
          :model-value="props.ctx.draft.value.monitorAlertPolicy[field.key]"
          :min="field.min"
          :max="field.max"
          :disabled="!editable"
          @update:model-value="value => updateMonitorAlert(field.key, value)"
        />
      </SettingField>

      <SettingField
        v-slot="{ editable }"
        :ctx="props.ctx"
        :setting-key="SETTING_DEFINITION_TYPE.MONITOR_ALERT_POLICY"
        field="notifyOnRecovery"
        :label="t('page.system.setting.meta.field.system_monitor_alert_policy.notifyOnRecovery')"
        :help="t('page.system.setting.meta.fieldDesc.system_monitor_alert_policy.notifyOnRecovery')"
      >
        <Switch
          :model-value="props.ctx.draft.value.monitorAlertPolicy.notifyOnRecovery"
          :disabled="!editable"
          @update:model-value="value => updateMonitorAlert('notifyOnRecovery', value)"
        />
      </SettingField>

      <div class="mt-base row-between flex-wrap gap-tight rounded-md bg-muted/50 px-base py-tight">
        <span class="text-caption-muted">
          {{ t('page.system.setting.panels.monitorAlert.sceneHint') }}
        </span>
        <Button variant="outline" size="sm" class="shrink-0" @click="goMessageScenes">
          {{ t('page.system.setting.panels.monitorAlert.goMessageScenes') }}
          <ArrowRight class="size-3.5" aria-hidden="true" />
        </Button>
      </div>
    </div>
  </SettingItemCard>
</template>
