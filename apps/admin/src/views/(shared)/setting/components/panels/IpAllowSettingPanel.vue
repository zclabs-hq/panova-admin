<script setup lang="ts">
import type { IpAllowScope } from '@panova/framework/enums'
import type { IpAllowSettingResult, IpBlockRuleResult } from '@panova/framework/service/api'
import type { UseSettingCenterReturn } from '../../composables/useSettingCenter'
import { Plus, ShieldCheck } from '@lucide/vue'
import { SettingAddressRows, SettingField, SettingItemCard } from '@panova/framework/components/setting'
import { useDict } from '@panova/framework/composables/useDict'
import { DICT_TYPE, IP_ALLOW_SCOPE, SETTING_DEFINITION_TYPE } from '@panova/framework/enums'
import { SegmentedButtonGroup } from '@panova/ui/components/ui-ext/segmented-button-group'
import { Button } from '@panova/ui/components/ui/button'
import { Switch } from '@panova/ui/components/ui/switch'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { IP_RULE_ADDRESS_MAX_LENGTH, IP_RULE_MAX_COUNT, IP_RULE_REMARK_MAX_LENGTH, normalizeIpAddress } from '../../shared/setting-form'

/** IP 白名单由共享系统设置持有草稿 */
interface Props {
  /** 当前设置层的草稿与更新方法 */
  ctx: UseSettingCenterReturn
}

// 维护平台后台或租户工作区独立的 IP 白名单，显示当前客户端 IP，防止管理员误将自己排除
defineOptions({ name: 'IpAllowSettingPanel' })

const props = defineProps<Props>()

const { t } = useI18n()

/** 白名单生效范围字典 */
const scopeDict = useDict(DICT_TYPE.IP_ALLOW_SCOPE)

/** 白名单生效范围选项 */
const scopeOptions = computed<{ label: string, value: IpAllowScope }[]>(() => [
  {
    label: scopeDict.label(IP_ALLOW_SCOPE.LOGIN_ONLY),
    value: IP_ALLOW_SCOPE.LOGIN_ONLY,
  },
  {
    label: scopeDict.label(IP_ALLOW_SCOPE.ALL_REQUESTS),
    value: IP_ALLOW_SCOPE.ALL_REQUESTS,
  },
])

/** 草稿中的白名单规则 */
const rules = computed<IpBlockRuleResult[]>(() => props.ctx.draft.value?.ipAllowPolicy.rules ?? [])

/** 规则列表是否显示，与字段行的可见性一致 */
const rulesVisible = computed(() => props.ctx.fieldVisible(SETTING_DEFINITION_TYPE.IP_ALLOW_POLICY, 'rules'))

/** 当前身份能否修改规则 */
const rulesEditable = computed(() => props.ctx.fieldEditable(SETTING_DEFINITION_TYPE.IP_ALLOW_POLICY, 'rules'))

/** 服务端识别到的当前客户端 IP */
const currentClientIp = computed(() => props.ctx.clientIp.value ?? '')

/** 当前 IP 是否已直接出现在规则列表中（IPv6 十六进制字母按大小写不敏感匹配） */
const currentIpListed = computed(() => {
  const normalizedIp = currentClientIp.value.trim().toLowerCase()

  return normalizedIp.length > 0
    && rules.value.some(rule => rule.address.trim().toLowerCase() === normalizedIp)
})

/**
 * 更新 IP 白名单草稿字段
 * @param key 要更新的字段名
 * @param value 字段新值
 */
function updateIpAllow<TKey extends keyof IpAllowSettingResult>(
  key: TKey,
  value: IpAllowSettingResult[TKey],
) {
  props.ctx.updateField(SETTING_DEFINITION_TYPE.IP_ALLOW_POLICY, view => view.ipAllowPolicy, key, value)
}

/** 在末尾加一条空规则 */
function addRule() {
  updateIpAllow('rules', [
    ...rules.value,
    { address: '', remark: null },
  ])
}

/** 将当前操作者的客户端 IP 一键追加到白名单规则 */
function addCurrentIp() {
  if (!currentClientIp.value || currentIpListed.value || rules.value.length >= IP_RULE_MAX_COUNT) {
    return
  }

  const nextRule: IpBlockRuleResult = {
    address: currentClientIp.value,
    remark: t('page.system.setting.panels.ipAllow.currentIpRemark'),
  }

  updateIpAllow('rules', [...rules.value, nextRule])
}
</script>

<template>
  <SettingItemCard
    v-if="props.ctx.draft.value"
    sensitive
    :title="t('page.system.setting.meta.group.security_ip_allow_policy.label')"
    :description="t('page.system.setting.meta.group.security_ip_allow_policy.desc')"
    :setting-key="SETTING_DEFINITION_TYPE.IP_ALLOW_POLICY"
    :override-state="props.ctx.overrideState.value"
    :revert-disabled="props.ctx.saving.value"
    @revert="props.ctx.revertActiveSetting"
  >
    <div class="col gap-base">
      <div class="row-between flex-wrap gap-tight rounded-md surface-muted p-tight">
        <div class="text-caption row gap-tight">
          <ShieldCheck class="size-4 shrink-0 text-primary" aria-hidden="true" />
          <span class="text-muted-foreground">{{ t('page.system.setting.panels.ipAllow.currentIpLabel') }}</span>
          <span class="font-mono font-medium text-foreground">
            {{ currentClientIp || t('page.system.setting.panels.ipAllow.currentIpUnknown') }}
          </span>
        </div>
        <Button
          v-if="currentClientIp"
          type="button"
          variant="outline"
          size="sm"
          :disabled="!rulesEditable || currentIpListed || rules.length >= IP_RULE_MAX_COUNT"
          @click="addCurrentIp"
        >
          <Plus class="size-4" aria-hidden="true" />
          {{ t('page.system.setting.panels.ipAllow.addCurrentIp') }}
        </Button>
      </div>

      <div class="col">
        <SettingField
          v-slot="{ editable }"
          :ctx="props.ctx"
          :setting-key="SETTING_DEFINITION_TYPE.IP_ALLOW_POLICY"
          field="enabled"
          :label="t('page.system.setting.meta.field.security_ip_allow_policy.enabled')"
          :help="t('page.system.setting.meta.fieldDesc.security_ip_allow_policy.enabled')"
        >
          <Switch
            :model-value="props.ctx.draft.value.ipAllowPolicy.enabled"
            :disabled="!editable"
            @update:model-value="value => updateIpAllow('enabled', value)"
          />
        </SettingField>

        <SettingField
          v-slot="{ editable }"
          :ctx="props.ctx"
          :setting-key="SETTING_DEFINITION_TYPE.IP_ALLOW_POLICY"
          field="scope"
          :label="t('page.system.setting.meta.field.security_ip_allow_policy.scope')"
          :help="t('page.system.setting.meta.fieldDesc.security_ip_allow_policy.scope')"
        >
          <div class="grid w-full grid-cols-12">
            <SegmentedButtonGroup
              fill
              class="col-span-12 @3xl:col-span-8 @3xl:col-start-5"
              :options="scopeOptions"
              :model-value="props.ctx.draft.value.ipAllowPolicy.scope"
              :disabled="!editable"
              @update:model-value="value => updateIpAllow('scope', value)"
            />
          </div>
        </SettingField>

        <SettingField
          v-slot="{ editable }"
          :ctx="props.ctx"
          :setting-key="SETTING_DEFINITION_TYPE.IP_ALLOW_POLICY"
          field="rules"
          :label="t('page.system.setting.meta.field.security_ip_allow_policy.rules')"
          :help="t('page.system.setting.meta.fieldDesc.security_ip_allow_policy.rules')"
          :error="props.ctx.validationErrors.value.rules"
        >
          <Button
            type="button"
            variant="outline"
            size="sm"
            :disabled="!editable || rules.length >= IP_RULE_MAX_COUNT"
            @click="addRule"
          >
            <Plus class="size-4" aria-hidden="true" />
            {{ t('page.system.setting.panels.ipAllow.addRule') }}
          </Button>
        </SettingField>

        <SettingAddressRows
          v-if="rulesVisible"
          :rows="rules"
          :disabled="!rulesEditable"
          :address-placeholder="t('page.system.setting.panels.ipAllow.addressPlaceholder')"
          :remark-placeholder="t('page.system.setting.panels.ipAllow.remarkPlaceholder')"
          :empty-text="t('page.system.setting.panels.ipAllow.empty')"
          :address-maxlength="IP_RULE_ADDRESS_MAX_LENGTH"
          :remark-maxlength="IP_RULE_REMARK_MAX_LENGTH"
          :normalize-address="normalizeIpAddress"
          :address-errors="index => props.ctx.validationErrors.value[`rules.${index}.address`]"
          @update:rows="nextRules => updateIpAllow('rules', nextRules)"
        />
      </div>
    </div>
  </SettingItemCard>
</template>
