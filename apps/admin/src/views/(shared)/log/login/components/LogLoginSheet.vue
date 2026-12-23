<script setup lang="ts">
import type { UseLogLoginPageReturn } from '../composables/useLogLoginPage'
import { FormSection, FormSheet } from '@panova/framework/components/form'
import { LogDetailField, LogFieldGrid } from '@panova/framework/components/log'
import { useDict } from '@panova/framework/composables/useDict'
import { DICT_TYPE } from '@panova/framework/enums'
import { formatDisplayDateTime } from '@panova/framework/lib/dayjs'
import { toDisplayText } from '@panova/utils/display'
import { isPresent } from '@panova/utils/value'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { LogDetailTabs, LogResultBadge, LogSourceBadge, LogTraceSummary } from '../../components'
import { formatLogClient } from '../../shared'

// 展示登录结果、设备及客户端信息
defineOptions({ name: 'LogLoginSheet' })

const props = defineProps<{
  /** 页面提供的查询状态和交互方法 */
  ctx: UseLogLoginPageReturn
}>()

const { t } = useI18n()

/** 代入状态字典 */
const impersonationStatusDict = useDict(DICT_TYPE.IMPERSONATION_STATUS)

/** 登录日志动作字典 */
const loginActionDict = useDict(DICT_TYPE.LOG_LOGIN_ACTION)

/** 登录设备字典 */
const deviceDict = useDict(DICT_TYPE.LOGIN_DEVICE)

/** 下线原因字典 */
const revokeReasonDict = useDict(DICT_TYPE.LOGIN_SESSION_REVOKE_REASON)

/** 当前选中并展示的日志记录 */
const row = computed(() => props.ctx.inspect.row.value)

/** 关闭抽屉时走统一清理流程，同时取消查询并释放当前记录 */
const sheetOpen = computed({
  /** 读取详情抽屉当前的打开状态 */
  get: () => props.ctx.inspect.open.value,
  /**
   * 接收关闭事件并触发页面的详情清理流程
   * @param value 需要切换到的登录日志详情页签
   */
  set: (value) => {
    if (!value) {
      props.ctx.inspect.handleCloseSheet()
    }
  },
})

/** 撤销原因和令牌复用后撤销的会话数都放在撤销说明里，两者都没有时不显示这一节 */
const hasRevoke = computed(() => !!row.value?.revokeReason || isPresent(row.value?.revokedSessionCount))
</script>

<template>
  <FormSheet
    v-model:open="sheetOpen"
    :title="t('route.log.login')"
    width="md"
    hide-footer
  >
    <div
      v-if="row"
      class="col gap-base"
    >
      <LogTraceSummary
        :trace-id="row.traceId"
        page="login"
        :from="props.ctx.appliedRange.value.from"
        :until="props.ctx.appliedRange.value.to"
      />
      <LogDetailTabs :open="sheetOpen" :context="row.context">
        <FormSection :title="t('page.log.sections.login')">
          <LogFieldGrid>
            <LogDetailField :label="t('page.log.login.account')">
              {{ toDisplayText(row.account) }}
            </LogDetailField>
            <LogDetailField :label="t('page.log.result.title')">
              <LogResultBadge :result="row.result" />
            </LogDetailField>
            <LogDetailField :label="t('page.log.loginAction.title')">
              {{ loginActionDict.label(row.action) }}
            </LogDetailField>
            <LogDetailField :label="t('page.log.occurredAt')">
              {{ formatDisplayDateTime(row.occurredAt) }}
            </LogDetailField>
            <LogDetailField :label="t('page.log.login.sessionId')">
              {{ toDisplayText(row.sessionId) }}
            </LogDetailField>
            <LogDetailField :label="t('page.log.source.title')">
              <LogSourceBadge :source="row.source" />
            </LogDetailField>
            <LogDetailField v-if="row.effectiveUserName" :label="t('page.log.effectiveUser')">
              {{ row.effectiveUserName }}
            </LogDetailField>
            <LogDetailField v-if="row.sessionExpiredAt" :label="t('page.log.login.sessionExpiredAt')">
              {{ formatDisplayDateTime(row.sessionExpiredAt) }}
            </LogDetailField>
            <LogDetailField v-if="row.impersonationExpiredAt" :label="t('page.log.login.impersonationExpiredAt')">
              {{ formatDisplayDateTime(row.impersonationExpiredAt) }}
            </LogDetailField>
            <LogDetailField v-if="isPresent(row.impersonationEndStatus)" :label="t('page.log.impersonationEndStatus.title')">
              {{ impersonationStatusDict.label(row.impersonationEndStatus) }}
            </LogDetailField>
          </LogFieldGrid>
        </FormSection>
        <FormSection v-if="hasRevoke" :title="t('page.log.sections.revoke')">
          <LogFieldGrid>
            <LogDetailField v-if="row.revokeReason" :label="t('page.log.login.revokeReason')">
              {{ revokeReasonDict.label(row.revokeReason) }}
            </LogDetailField>
            <LogDetailField v-if="isPresent(row.revokedSessionCount)" :label="t('page.log.login.revokedSessionCount')">
              {{ row.revokedSessionCount }}
            </LogDetailField>
            <LogDetailField v-if="row.replacedBySessionId" :label="t('page.log.login.replacedBySessionId')">
              {{ row.replacedBySessionId }}
            </LogDetailField>
            <LogDetailField v-if="row.replacedSessionClientIp" :label="t('page.log.login.replacedSessionClientIp')">
              {{ row.replacedSessionClientIp }}
            </LogDetailField>
            <LogDetailField v-if="row.replacedSessionCreatedAt" :label="t('page.log.login.replacedSessionCreatedAt')">
              {{ formatDisplayDateTime(row.replacedSessionCreatedAt) }}
            </LogDetailField>
          </LogFieldGrid>
        </FormSection>
        <FormSection v-if="row.errorCode" :title="t('page.log.sections.failure')">
          <dl>
            <LogDetailField :label="t('page.log.errorCode')">
              {{ toDisplayText(row.errorCode) }}
            </LogDetailField>
          </dl>
        </FormSection>
        <FormSection :title="t('page.log.sections.client')">
          <LogFieldGrid>
            <LogDetailField :label="t('page.log.login.device')">
              {{ deviceDict.label(row.loginDevice) }}
            </LogDetailField>
            <LogDetailField :label="t('page.log.client')">
              {{ formatLogClient(row.clientIp, row.clientRegion) }}
            </LogDetailField>
            <LogDetailField :label="t('page.log.login.userAgent')" class="sm:col-span-2">
              {{ toDisplayText(row.userAgent) }}
            </LogDetailField>
          </LogFieldGrid>
        </FormSection>
      </LogDetailTabs>
    </div>
  </FormSheet>
</template>
