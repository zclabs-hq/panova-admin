<script setup lang="ts">
import type { IdentityStatus } from '@panova/framework/enums'
import type { ContactIdentityType, IdentityType } from '@panova/framework/service/api'
import type { UseProfileIdentitiesReturn } from '../composables/useProfileIdentities'
import type { IdentityTaskDone, UseProfileIdentityFlowReturn } from '../composables/useProfileIdentityFlow'
import { CircleCheck, ExternalLink, Eye, EyeOff, RefreshCw } from '@lucide/vue'
import { FormDialog, FormField } from '@panova/framework/components/form'
import { OAuthAuthorizationPanel } from '@panova/framework/components/oauth'
import { useDict } from '@panova/framework/composables/useDict'
import { CONTACT_IDENTITY_ICONS, DICT_TYPE, getOAuthPlatformLabel, getOAuthPlatformMeta, IDENTITY_STATUS, IDENTITY_TYPE } from '@panova/framework/enums'
import { VERIFY_CODE_LENGTH } from '@panova/framework/lib/form'
import { ActionIconButton } from '@panova/ui/components/ui-ext/action-icon-button'
import { PhoneInput, TextInput } from '@panova/ui/components/ui-ext/input'
import { LoadingButton } from '@panova/ui/components/ui-ext/loading-button'
import { NoticeBar } from '@panova/ui/components/ui-ext/notice-bar'
import { SegmentedButtonGroup } from '@panova/ui/components/ui-ext/segmented-button-group'
import { Button } from '@panova/ui/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@panova/ui/components/ui/tabs'
import { cn } from '@panova/ui/lib/cn'
import { toOptionalText } from '@panova/utils/value'
import { createReusableTemplate } from '@vueuse/core'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { IdentityStatusBadge } from '@/views/(shared)/system/user'
import { findIdentityStatus, formatCountdown, PROFILE_CONTACT_TYPES } from '../shared'

// 验证与换绑弹窗：先验证身份，再逐项验证、换绑、绑定或解绑邮箱和手机号，或者绑定、解绑一个第三方账号
defineOptions({ name: 'ProfileIdentityDialog' })

const props = defineProps<Props>()

interface Props {
  /** 页面级的登录方式状态和身份验证令牌 */
  identities: UseProfileIdentitiesReturn
  /** 弹窗流程 */
  flow: UseProfileIdentityFlowReturn
}

const { t } = useI18n()

/** 身份类型字典 */
const identityTypeDict = useDict(DICT_TYPE.IDENTITY_TYPE)

/** 单项和批量处理共用的联系方式表单 */
const [DefineContactForm, ReuseContactForm] = createReusableTemplate<{ type: ContactIdentityType }>({ inheritAttrs: false })

/** 本次处理的第三方账号的平台名称，处理邮箱和手机号时为空 */
const oauthPlatform = computed(() => {
  const task = props.flow.oauthTask.value

  return task
    ? getOAuthPlatformLabel(task.identityType, t)
    : ''
})

/** 绑定弹窗是否由外框自定义遮罩接管（完成态或小窗口确认、等待、拦截态） */
const bindOverlayActive = computed(() => {
  const task = props.flow.oauthTask.value

  if (!task || task.mode !== 'bind')
    return false
  return task.done || (props.flow.oauthPopupState.value !== null && !props.flow.oauthExpired.value && !props.flow.oauthBinding.value)
})

/** 授权小窗口遮罩的标题、说明与主按钮文案 */
const popupCopy = computed(() => {
  const state = props.flow.oauthPopupState.value

  if (state === 'confirm') {
    return {
      title: t('page.profile.identity.oauth.popupConfirmTitle'),
      desc: t('page.profile.identity.oauth.popupConfirm'),
      action: t('page.profile.identity.oauth.continueBind'),
    }
  }
  if (state === 'blocked') {
    return {
      title: t('page.profile.identity.oauth.popupBlockedTitle'),
      desc: t('page.profile.identity.oauth.popupBlocked'),
      action: t('page.profile.identity.oauth.openPopup'),
    }
  }
  return {
    title: t('page.profile.identity.oauth.popupWaitingTitle'),
    desc: t('page.profile.identity.oauth.popupWaiting', { platform: oauthPlatform.value }),
    action: t('page.profile.identity.oauth.reopenPopup'),
  }
})

/** 弹窗标题和说明：第三方账号按绑定或解绑显示 */
const dialogCopy = computed(() => {
  const task = props.flow.oauthTask.value

  if (!task) {
    return {
      title: t('page.profile.identity.dialog.title'),
      desc: t('page.profile.identity.dialog.desc'),
    }
  }
  return task.mode === 'bind'
    ? {
        title: t('page.profile.identity.oauth.bindTitle', { platform: oauthPlatform.value }),
        desc: t('page.profile.identity.oauth.bindDesc', { platform: oauthPlatform.value }),
      }
    : {
        title: t('page.profile.identity.oauth.unbindTitle', { platform: oauthPlatform.value }),
        desc: t('page.profile.identity.oauth.unbindDesc'),
      }
})

/** 两步的步骤条 */
const steps = computed(() => [
  {
    key: 'auth',
    label: t('page.profile.identity.dialog.stepAuth'),
  },
  {
    key: 'tasks',
    label: props.flow.oauthTask.value
      ? t(props.flow.oauthTask.value.mode === 'bind'
          ? 'page.profile.identity.oauth.stepBind'
          : 'page.profile.identity.oauth.stepUnbind')
      : t('page.profile.identity.dialog.stepTasks'),
  },
].map((step, index) => ({
  ...step,
  index: index + 1,
  current: props.flow.stage.value === step.key,
  reached: index === 0 || props.flow.stage.value === 'tasks',
})))

/** 验证身份的方式选项：密码，以及已验证的邮箱、手机号验证码 */
const stepUpOptions = computed(() => props.flow.stepUpMethods.value.map(method => ({
  value: method,
  label: t(`page.profile.identity.dialog.stepUpMethod.${method}`),
})))

/** 身份验证码发往的掩码地址 */
const stepUpTarget = computed(() => {
  const method = props.flow.stepUpMethod.value

  return method === IDENTITY_TYPE.ACCOUNT
    ? ''
    : (findIdentityStatus(props.identities.statuses.value, method)?.maskedValue ?? '')
})

/**
 * 读取某一项的状态
 *
 * @param type 邮箱或手机号
 * @returns 验证状态，没有时按未绑定
 */
function statusOf(type: ContactIdentityType): IdentityStatus {
  return findIdentityStatus(props.identities.statuses.value, type)?.status ?? IDENTITY_STATUS.UNBOUND
}

/**
 * 登录方式名称
 *
 * @param type 登录方式
 * @returns 当前语言的名称
 */
function typeName(type: IdentityType): string {
  return identityTypeDict.label(type)
}

/** 处理完成后的行内提示 */
const DONE_NOTE_KEYS: Record<IdentityTaskDone, string> = {
  verify: 'page.profile.identity.dialog.done.verify',
  change: 'page.profile.identity.dialog.done.change',
  bind: 'page.profile.identity.dialog.done.bind',
  unbind: 'page.profile.identity.dialog.done.unbind',
}

/**
 * 某一项的行内提示：处理过的说明结果，未验证的说明原因
 *
 * @param type 邮箱或手机号
 * @returns 提示文案，没有时为空
 */
function noteOf(type: ContactIdentityType): string {
  const done = props.flow.tasks[type].done

  if (done)
    return t(DONE_NOTE_KEYS[done])
  return statusOf(type) === IDENTITY_STATUS.UNVERIFIED
    ? t('page.profile.identity.note.unverified')
    : ''
}

/**
 * 地址输入框的标题：首次绑定时是“邮箱”，其余是“新邮箱”
 *
 * @param type 邮箱或手机号
 * @returns 标题
 */
function addressLabel(type: ContactIdentityType): string {
  return statusOf(type) === IDENTITY_STATUS.UNBOUND
    ? typeName(type)
    : t('page.profile.identity.dialog.newAddress', {
        name: typeName(type),
      })
}

/**
 * 验证码输入框的标题：验证当前地址时说明发往哪里
 *
 * @param type 邮箱或手机号
 * @returns 标题
 */
function codeLabel(type: ContactIdentityType): string {
  return props.flow.tasks[type].mode === 'verify'
    ? t('page.profile.identity.dialog.codeSentTo', { target: props.identities.displayValue(type) ?? '' })
    : t('page.profile.identity.dialog.code')
}

/**
 * 验证码输入框下的说明
 *
 * @param type 邮箱或手机号
 * @returns 说明文案
 */
function codeHint(type: ContactIdentityType): string {
  const task = props.flow.tasks[type]

  if (task.ttlMinutes != null)
    return t('page.profile.identity.dialog.codeSent', { minutes: task.ttlMinutes })
  if (task.mode !== 'change')
    return t('page.profile.identity.dialog.codePaste')
  return statusOf(type) === IDENTITY_STATUS.VERIFIED
    ? t('page.profile.identity.dialog.changeHintVerified', {
        name: typeName(type),
      })
    : t('page.profile.identity.dialog.changeHint', {
        name: typeName(type),
      })
}

/**
 * 发送按钮的文案：倒计时中显示剩余秒数
 *
 * @param seconds 剩余秒数
 * @returns 按钮文案
 */
function sendLabel(seconds: number): string {
  return seconds > 0
    ? t('page.profile.identity.dialog.resendIn', { seconds })
    : t('page.profile.identity.dialog.sendCode')
}

/**
 * 提交按钮的文案
 *
 * @param type 邮箱或手机号
 * @returns 按钮文案
 */
function confirmLabel(type: ContactIdentityType): string {
  if (props.flow.tasks[type].mode === 'verify')
    return t('page.profile.identity.dialog.confirmVerify')

  const status = statusOf(type)

  if (status === IDENTITY_STATUS.UNBOUND)
    return t('page.profile.identity.dialog.confirmBind')
  return status === IDENTITY_STATUS.VERIFIED
    ? t('page.profile.identity.dialog.confirmRebind')
    : t('page.profile.identity.dialog.confirmChange')
}

/**
 * 关闭弹窗；处理到一半也可以关，身份验证令牌保留到过期
 *
 * @param open 弹窗的新状态
 */
function handleOpenChange(open: boolean) {
  if (!open)
    props.identities.handleCloseDialog()
}
</script>

<template>
  <FormDialog
    :open="props.identities.dialogOpen.value"
    :title="dialogCopy.title"
    :description="dialogCopy.desc"
    :width="props.flow.oauthTask.value ? 'sm' : 'md'"
    content-class="col gap-base p-base"
    @update:open="handleOpenChange"
  >
    <!-- 步骤条 -->
    <ol :aria-label="t('page.profile.identity.dialog.steps')" class="row gap-tight">
      <li
        v-for="step in steps"
        :key="step.key"
        :aria-current="step.current ? 'step' : undefined"
        class="col flex-1 gap-1.5"
      >
        <span aria-hidden="true" :class="cn('h-1 rounded-full', step.reached ? 'bg-primary' : 'bg-border')" />
        <span :class="cn('text-xs leading-none', step.current ? 'font-medium text-primary' : step.reached ? 'text-foreground' : 'text-muted-foreground')">
          {{ step.index }}. {{ step.label }}
        </span>
      </li>
    </ol>

    <!-- 第一步：验证身份 -->
    <template v-if="props.flow.stage.value === 'auth'">
      <SegmentedButtonGroup
        v-if="stepUpOptions.length > 1"
        class="self-start"
        :options="stepUpOptions"
        :model-value="props.flow.stepUpMethod.value"
        @update:model-value="props.flow.selectStepUpMethod"
      />

      <FormField
        v-if="props.flow.stepUpMethod.value === IDENTITY_TYPE.ACCOUNT"
        v-slot="{ control }"
        :label="t('page.profile.identity.dialog.password')"
        :hint="stepUpOptions.length > 1 ? '' : t('page.profile.identity.dialog.passwordHint')"
        :errors="props.flow.stepUpError.value ? [props.flow.stepUpError.value] : []"
      >
        <TextInput
          v-bind="control"
          :model-value="props.flow.password.value"
          type="password"
          autocomplete="current-password"
          :placeholder="t('page.profile.identity.dialog.passwordPlaceholder')"
          @update:model-value="props.flow.setPassword"
          @keydown.enter="props.flow.confirmStepUp"
        />
      </FormField>

      <FormField
        v-else
        v-slot="{ control }"
        :label="t('page.profile.identity.dialog.codeSentTo', { target: stepUpTarget })"
        :errors="props.flow.stepUpError.value ? [props.flow.stepUpError.value] : []"
      >
        <div class="row gap-tight">
          <TextInput
            v-bind="control"
            :model-value="props.flow.stepUpCode.value"
            class="min-w-0 flex-1"
            inputmode="numeric"
            :maxlength="VERIFY_CODE_LENGTH"
            autocomplete="one-time-code"
            :placeholder="t('page.profile.identity.dialog.codePlaceholder')"
            @update:model-value="props.flow.setStepUpCode"
            @keydown.enter="props.flow.confirmStepUp"
          />
          <LoadingButton
            type="button"
            variant="outline"
            size="sm"
            class="w-28 shrink-0"
            :loading="props.flow.stepUpCodeSending.value"
            :disabled="props.flow.stepUpResendSeconds.value > 0"
            @click="props.flow.sendStepUpCode"
          >
            {{ sendLabel(props.flow.stepUpResendSeconds.value) }}
          </LoadingButton>
        </div>
      </FormField>

      <div v-if="props.flow.targetTypes.value.length > 0" class="col gap-tight">
        <p class="text-description-muted font-medium">
          {{ t('page.profile.identity.dialog.queueTitle', { count: props.flow.targetTypes.value.length }) }}
        </p>
        <div role="list" class="rounded-lg border">
          <div
            v-for="type in props.flow.targetTypes.value"
            :key="type"
            role="listitem"
            class="row gap-tight px-base py-tight not-first:border-t"
          >
            <component :is="CONTACT_IDENTITY_ICONS[type]" class="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            <span class="w-12 shrink-0 text-sm font-medium">{{ typeName(type) }}</span>
            <span class="row min-w-0 flex-1 gap-1 text-sm text-foreground/80">
              <template v-if="statusOf(type) !== IDENTITY_STATUS.UNBOUND">
                <span class="truncate">{{ props.identities.displayValue(type) }}</span>
                <ActionIconButton :label="props.identities.revealLabel(type)" @click="props.identities.toggleReveal(type)">
                  <EyeOff v-if="props.identities.revealed[type]" />
                  <Eye v-else />
                </ActionIconButton>
              </template>
            </span>
            <IdentityStatusBadge :status="statusOf(type)" />
          </div>
        </div>
      </div>
    </template>

    <!-- 第二步：逐项处理 -->
    <template v-else>
      <NoticeBar role="status" tone="success" class="row flex-wrap gap-x-tight gap-y-1 px-base">
        <CircleCheck class="size-4 shrink-0" aria-hidden="true" />
        <span class="font-medium">{{ t('page.profile.identity.dialog.confirmed') }}</span>
        <span>{{ t('page.profile.identity.dialog.remaining', { time: formatCountdown(props.identities.stepUpRemainingSeconds.value) }) }}</span>
      </NoticeBar>

      <!-- 第三方账号：绑定在当前弹窗内扫码完成，解绑在这里确认 -->
      <OAuthAuthorizationPanel
        v-if="props.flow.oauthTask.value?.mode === 'bind'"
        class="w-full"
        :overlay-active="bindOverlayActive"
        :identity-type="props.flow.oauthTask.value.identityType"
        :authorization="props.flow.oauthAuthorization.value"
        agreed
        :fetching="props.flow.oauthFetching.value"
        :loading="props.flow.oauthBinding.value"
        :expired="props.flow.oauthExpired.value"
        :error-message="props.flow.oauthErrorMessage.value"
        @reload="props.flow.startOAuthBind"
        @navigate="props.flow.leaveOAuth"
        @auth-code="props.flow.completeOAuthBind"
      >
        <template #overlay>
          <template v-if="props.flow.oauthTask.value.done">
            <div class="row-center size-8 rounded-full bg-success-subtle text-success">
              <CircleCheck class="size-4" aria-hidden="true" />
            </div>
            <div class="col items-center gap-1">
              <p class="text-sm font-medium text-foreground">
                {{ t('page.profile.identity.oauth.bound', { platform: oauthPlatform }) }}
              </p>
              <p class="text-caption-muted">
                {{ t('page.profile.identity.oauth.boundHint', { platform: oauthPlatform }) }}
              </p>
            </div>
          </template>
          <template v-else>
            <div
              class="row-center size-8 rounded-full"
              :class="props.flow.oauthPopupState.value === 'confirm' ? 'bg-success-subtle text-success' : 'bg-muted text-muted-foreground'"
            >
              <CircleCheck
                v-if="props.flow.oauthPopupState.value === 'confirm'"
                class="size-4"
                aria-hidden="true"
              />
              <ExternalLink v-else class="size-4" aria-hidden="true" />
            </div>
            <div class="col items-center gap-1">
              <p class="text-sm font-medium text-foreground">
                {{ popupCopy.title }}
              </p>
              <p class="text-caption-muted">
                {{ popupCopy.desc }}
              </p>
            </div>
            <Button type="button" size="sm" @click="props.flow.reopenOAuthPopup">
              <ExternalLink class="size-4" aria-hidden="true" />
              {{ popupCopy.action }}
            </Button>
          </template>
        </template>
        <template #footer>
          <p v-if="props.flow.oauthTask.value.done" class="text-caption-muted leading-none">
            {{ t('page.profile.identity.oauth.doneHint') }}
          </p>
          <Button
            v-else
            type="button"
            variant="link"
            size="sm"
            class="h-auto p-0 text-xs leading-none font-normal text-muted-foreground hover:text-foreground"
            @click="props.flow.startOAuthBind"
          >
            <RefreshCw class="size-3.5" aria-hidden="true" />
            {{ t('auth.oauth.reload') }}
          </Button>
        </template>
      </OAuthAuthorizationPanel>

      <div v-else-if="props.flow.oauthTask.value" class="flex flex-wrap items-start gap-x-base gap-y-tight rounded-lg border p-base">
        <component :is="getOAuthPlatformMeta(props.flow.oauthTask.value.identityType).icon" class="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        <p class="min-w-0 flex-1 text-sm text-foreground/80">
          <template v-if="props.flow.oauthTask.value.done">
            {{ t('page.profile.identity.oauth.unbound', { platform: oauthPlatform }) }}
          </template>
          <template v-else>
            {{ t('page.profile.identity.oauth.unbindText', {
              platform: oauthPlatform,
              name: toOptionalText(findIdentityStatus(props.identities.statuses.value, props.flow.oauthTask.value.identityType)?.maskedValue) ?? oauthPlatform,
            }) }}
          </template>
        </p>
        <LoadingButton
          v-if="!props.flow.oauthTask.value.done"
          type="button"
          variant="ghost"
          size="sm"
          class="danger-action-state"
          :loading="props.flow.oauthSubmitting.value"
          @click="props.flow.confirmOAuthUnbind"
        >
          {{ t('page.profile.identity.dialog.confirmUnbind') }}
        </LoadingButton>
      </div>

      <template v-else>
        <DefineContactForm v-slot="{ type }">
          <div
            v-if="statusOf(type) !== IDENTITY_STATUS.UNBOUND || props.flow.tasks[type].done || !props.flow.tasks[type].mode"
            class="row flex-wrap gap-x-base gap-y-tight"
          >
            <div class="flex min-w-0 flex-1 items-start gap-tight">
              <component :is="CONTACT_IDENTITY_ICONS[type]" class="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              <div class="col min-w-0 flex-1 gap-0.5">
                <p class="row flex-wrap gap-x-tight gap-y-1 text-sm font-medium">
                  {{ typeName(type) }}
                  <IdentityStatusBadge :status="statusOf(type)" />
                </p>
                <p v-if="statusOf(type) !== IDENTITY_STATUS.UNBOUND || noteOf(type)" class="row flex-wrap gap-x-1 text-caption-muted">
                  <template v-if="statusOf(type) !== IDENTITY_STATUS.UNBOUND">
                    <span class="text-foreground/80">{{ props.identities.displayValue(type) }}</span>
                    <ActionIconButton :label="props.identities.revealLabel(type)" @click="props.identities.toggleReveal(type)">
                      <EyeOff v-if="props.identities.revealed[type]" />
                      <Eye v-else />
                    </ActionIconButton>
                  </template>
                  <span v-if="noteOf(type)">{{ statusOf(type) !== IDENTITY_STATUS.UNBOUND ? '· ' : '' }}{{ noteOf(type) }}</span>
                </p>
              </div>
            </div>
            <div class="row shrink-0 gap-tight">
              <Button
                v-if="props.flow.tasks[type].mode && (statusOf(type) === IDENTITY_STATUS.VERIFIED || props.flow.tasks[type].done)"
                type="button"
                variant="ghost"
                size="sm"
                :disabled="props.flow.contactRequestPending.value"
                @click="props.flow.closeTask(type)"
              >
                {{ t('common.cancel') }}
              </Button>
              <template v-else-if="props.flow.tasks[type].mode">
                <Button
                  v-if="statusOf(type) === IDENTITY_STATUS.UNVERIFIED"
                  type="button"
                  variant="ghost"
                  size="sm"
                  :disabled="props.flow.contactRequestPending.value"
                  @click="props.flow.openTask(type, props.flow.tasks[type].mode === 'verify' ? 'change' : 'verify')"
                >
                  {{ t(props.flow.tasks[type].mode === 'verify' ? 'page.profile.identity.action.useAnother' : 'page.profile.identity.action.verify') }}
                </Button>
              </template>
              <template v-else-if="statusOf(type) === IDENTITY_STATUS.UNVERIFIED">
                <Button type="button" variant="ghost" size="sm" @click="props.flow.openTask(type, 'change')">
                  {{ t('page.profile.identity.action.useAnother') }}
                </Button>
                <Button type="button" variant="outline" size="sm" @click="props.flow.openTask(type, 'verify')">
                  {{ t('page.profile.identity.action.verify') }}
                </Button>
              </template>
              <template v-else-if="statusOf(type) === IDENTITY_STATUS.VERIFIED">
                <Button type="button" variant="ghost" size="sm" class="danger-action-state" @click="props.flow.openTask(type, 'unbind')">
                  {{ t('page.profile.identity.action.unbind') }}
                </Button>
                <Button type="button" variant="outline" size="sm" @click="props.flow.openTask(type, 'change')">
                  {{ t('page.profile.identity.action.rebind') }}
                </Button>
              </template>
              <Button v-else type="button" variant="outline" size="sm" @click="props.flow.openTask(type, 'change')">
                {{ t('page.profile.identity.action.bind') }}
              </Button>
            </div>
          </div>

          <!-- 验证、换绑或绑定：填地址和验证码 -->
          <div
            v-if="props.flow.tasks[type].mode === 'verify' || props.flow.tasks[type].mode === 'change'"
            class="col gap-base"
          >
            <FormField
              v-if="props.flow.tasks[type].mode === 'change'"
              v-slot="{ control }"
              :label="addressLabel(type)"
            >
              <PhoneInput
                v-if="type === IDENTITY_TYPE.PHONE"
                v-bind="control"
                :model-value="props.flow.tasks[type].address"
                :country-code="props.flow.tasks[type].countryCode"
                autocomplete="tel-national"
                :placeholder="t('page.profile.identity.dialog.phonePlaceholder')"
                @update:model-value="(v) => props.flow.setTaskAddress(type, v)"
                @update:country-code="(v) => props.flow.setTaskCountryCode(type, v)"
              />
              <TextInput
                v-else
                v-bind="control"
                :model-value="props.flow.tasks[type].address"
                type="email"
                autocomplete="email"
                :placeholder="t('page.profile.identity.dialog.emailPlaceholder')"
                @update:model-value="(v) => props.flow.setTaskAddress(type, v)"
              />
            </FormField>
            <FormField
              v-slot="{ control }"
              :label="codeLabel(type)"
              :hint="codeHint(type)"
              :errors="props.flow.tasks[type].error ? [props.flow.tasks[type].error] : []"
            >
              <div class="row gap-tight">
                <TextInput
                  v-bind="control"
                  :model-value="props.flow.tasks[type].code"
                  class="min-w-0 flex-1"
                  inputmode="numeric"
                  :maxlength="VERIFY_CODE_LENGTH"
                  autocomplete="one-time-code"
                  :placeholder="t('page.profile.identity.dialog.codePlaceholder')"
                  @update:model-value="(v) => props.flow.setTaskCode(type, v)"
                  @keydown.enter="props.flow.confirmTask(type)"
                />
                <LoadingButton
                  type="button"
                  variant="outline"
                  size="sm"
                  class="w-28 shrink-0"
                  :loading="props.flow.taskCodeSending.value === type"
                  :disabled="props.flow.contactRequestPending.value || props.flow.taskResendSeconds(type) > 0"
                  @click="props.flow.sendTaskCode(type)"
                >
                  {{ sendLabel(props.flow.taskResendSeconds(type)) }}
                </LoadingButton>
              </div>
            </FormField>
            <div class="row justify-end">
              <LoadingButton
                type="button"
                size="sm"
                :loading="props.flow.taskSubmitting.value === type"
                :disabled="props.flow.contactRequestPending.value"
                @click="props.flow.confirmTask(type)"
              >
                {{ confirmLabel(type) }}
              </LoadingButton>
            </div>
          </div>

          <!-- 解绑：说明影响后确认 -->
          <div
            v-else-if="props.flow.tasks[type].mode === 'unbind'"
            class="row flex-wrap gap-x-base gap-y-tight"
          >
            <p class="min-w-0 flex-1 text-sm text-foreground/80">
              {{ t('page.profile.identity.dialog.unbindText', { target: findIdentityStatus(props.identities.statuses.value, type)?.maskedValue ?? '' }) }}
            </p>
            <LoadingButton
              type="button"
              variant="ghost"
              size="sm"
              class="danger-action-state"
              :loading="props.flow.taskSubmitting.value === type"
              :disabled="props.flow.contactRequestPending.value"
              @click="props.flow.confirmUnbind(type)"
            >
              {{ t('page.profile.identity.dialog.confirmUnbind') }}
            </LoadingButton>
          </div>
        </DefineContactForm>

        <Tabs
          v-if="props.flow.targetTypes.value.length > 1"
          :model-value="props.flow.activeContactType.value"
          class="col gap-base"
          @update:model-value="props.flow.selectContactTab"
        >
          <TabsList class="tabs-list-compact w-full" :aria-label="t('page.profile.identity.title')">
            <TabsTrigger v-for="type in PROFILE_CONTACT_TYPES" :key="type" :value="type" class="tabs-trigger-compact flex-1">
              {{ typeName(type) }}
              <template v-if="props.flow.tasks[type].done">
                <CircleCheck class="size-4 text-success" aria-hidden="true" />
                <span class="sr-only">{{ noteOf(type) }}</span>
              </template>
            </TabsTrigger>
          </TabsList>

          <TabsContent v-for="type in PROFILE_CONTACT_TYPES" :key="type" :value="type" class="mt-0 col gap-base">
            <ReuseContactForm :type="type" />
          </TabsContent>
        </Tabs>

        <div v-else-if="props.flow.targetTypes.value.length === 1" class="col gap-base">
          <ReuseContactForm :type="props.flow.activeContactType.value" />
        </div>
      </template>
    </template>

    <template #footer>
      <span v-if="props.flow.stage.value === 'tasks' && props.flow.targetTypes.value.length > 0" class="mr-auto text-caption-muted">
        {{ t('page.profile.identity.dialog.progress', { done: props.flow.handledCount.value, total: props.flow.targetTypes.value.length }) }}
      </span>
      <template v-if="props.flow.stage.value === 'auth'">
        <Button type="button" variant="ghost" size="sm" @click="handleOpenChange(false)">
          {{ t('common.cancel') }}
        </Button>
        <LoadingButton type="button" size="sm" :loading="props.flow.stepUpSubmitting.value" @click="props.flow.confirmStepUp">
          {{ t('page.profile.identity.dialog.confirmIdentity') }}
        </LoadingButton>
      </template>
      <Button
        v-else
        type="button"
        size="sm"
        :variant="props.flow.allDone.value ? 'default' : 'ghost'"
        @click="handleOpenChange(false)"
      >
        {{ props.flow.allDone.value ? t('page.profile.identity.dialog.finish') : t('page.profile.identity.dialog.later') }}
      </Button>
    </template>
  </FormDialog>
</template>
