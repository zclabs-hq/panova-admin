<script setup lang="ts">
import type { IpBlockRuleResult, IpBlockSettingResult } from '@panova/framework/service/api'
import type { UseSettingCenterReturn } from '../../composables/useSettingCenter'
import { Plus } from '@lucide/vue'
import { SettingAddressRows, SettingField, SettingItemCard } from '@panova/framework/components/setting'
import { SETTING_DEFINITION_TYPE } from '@panova/framework/enums'
import { Button } from '@panova/ui/components/ui/button'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { IP_RULE_ADDRESS_MAX_LENGTH, IP_RULE_MAX_COUNT, IP_RULE_REMARK_MAX_LENGTH, normalizeIpAddress } from '../../shared/setting-form'

/** IP 黑名单由共享系统设置持有草稿 */
interface Props {
  /** 当前设置层的草稿与更新方法 */
  ctx: UseSettingCenterReturn
}

// 维护 IP 黑名单，每条规则是一个地址或网段加备注
defineOptions({ name: 'IpBlockSettingPanel' })

const props = defineProps<Props>()

const { t } = useI18n()

/** 草稿中的黑名单规则 */
const rules = computed<IpBlockRuleResult[]>(() => props.ctx.draft.value?.ipBlockPolicy.rules ?? [])

/** 规则列表是否显示，与字段行的可见性一致 */
const rulesVisible = computed(() => props.ctx.fieldVisible(SETTING_DEFINITION_TYPE.IP_BLOCK_POLICY, 'rules'))

/** 当前身份能否修改规则 */
const rulesEditable = computed(() => props.ctx.fieldEditable(SETTING_DEFINITION_TYPE.IP_BLOCK_POLICY, 'rules'))

/**
 * 用新的规则列表替换草稿，保存时后端逐条检查地址
 * @param nextRules 新的规则列表
 */
function updateRules(nextRules: IpBlockRuleResult[]) {
  props.ctx.updateField<IpBlockSettingResult, 'rules'>(SETTING_DEFINITION_TYPE.IP_BLOCK_POLICY, view => view.ipBlockPolicy, 'rules', nextRules)
}

/** 在末尾加一条空规则 */
function addRule() {
  updateRules([
    ...rules.value,
    { address: '', remark: null },
  ])
}
</script>

<template>
  <SettingItemCard
    v-if="props.ctx.draft.value"
    sensitive
    :title="t('page.system.setting.meta.group.security_ip_block_policy.label')"
    :description="t('page.system.setting.meta.group.security_ip_block_policy.desc')"
    :setting-key="SETTING_DEFINITION_TYPE.IP_BLOCK_POLICY"
    :override-state="props.ctx.overrideState.value"
    :revert-disabled="props.ctx.saving.value"
    @revert="props.ctx.revertActiveSetting"
  >
    <div class="col">
      <SettingField
        v-slot="{ editable }"
        :ctx="props.ctx"
        :setting-key="SETTING_DEFINITION_TYPE.IP_BLOCK_POLICY"
        field="rules"
        :label="t('page.system.setting.meta.field.security_ip_block_policy.rules')"
        :help="t('page.system.setting.meta.fieldDesc.security_ip_block_policy.rules')"
      >
        <Button
          type="button"
          variant="outline"
          size="sm"
          :disabled="!editable || rules.length >= IP_RULE_MAX_COUNT"
          @click="addRule"
        >
          <Plus class="size-4" aria-hidden="true" />
          {{ t('page.system.setting.panels.ipBlock.addRule') }}
        </Button>
      </SettingField>
      <SettingAddressRows
        v-if="rulesVisible"
        :rows="rules"
        :disabled="!rulesEditable"
        :address-placeholder="t('page.system.setting.panels.ipBlock.addressPlaceholder')"
        :remark-placeholder="t('page.system.setting.panels.ipBlock.remarkPlaceholder')"
        :empty-text="t('page.system.setting.panels.ipBlock.empty')"
        :address-maxlength="IP_RULE_ADDRESS_MAX_LENGTH"
        :remark-maxlength="IP_RULE_REMARK_MAX_LENGTH"
        :normalize-address="normalizeIpAddress"
        :address-errors="index => props.ctx.validationErrors.value[`rules.${index}.address`]"
        @update:rows="updateRules"
      />
    </div>
  </SettingItemCard>
</template>
