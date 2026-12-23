<script setup lang="ts">
import type { TenantInvitationIdentityType } from '@panova/framework/service/api'
import type { SelectOption } from '@panova/ui/components/ui-ext/select'
import type { UseUserInviteReturn } from '../composables/useUserInvite'
import { LoadingBar, LoadingState } from '@panova/framework/components/feedback'
import { FormDialog } from '@panova/framework/components/form'
import { AsidePagination } from '@panova/framework/components/page'
import { useDict } from '@panova/framework/composables/useDict'
import { SERVER_PAGE_SIZES } from '@panova/framework/constants'
import { DICT_TYPE, IDENTITY_TYPE } from '@panova/framework/enums'
import { formatDisplayDateTime } from '@panova/framework/lib/dayjs'
import { InputGroupDivider, InputGroupSelect, InputGroupTextInput } from '@panova/ui/components/ui-ext/input-group'
import { LoadingButton } from '@panova/ui/components/ui-ext/loading-button'
import { Button } from '@panova/ui/components/ui/button'
import { InputGroup } from '@panova/ui/components/ui/input-group'
import { BADGE_BASE_CLASS } from '@panova/ui/lib/tone'
import { computed, useId } from 'vue'
import { useI18n } from 'vue-i18n'

// 在租户工作区邀请已有账号，并查看已发出的邀请
defineOptions({ name: 'UserInviteDialog' })

const props = defineProps<{
  /** 邀请表单、已发出的邀请及提交和撤销操作 */
  ctx: UseUserInviteReturn
}>()

const { t } = useI18n()

/** 查找方式显示在输入框左侧，纯数字账号也可以按账号提交 */
const lookupOptions = computed<SelectOption<TenantInvitationIdentityType>[]>(() => [
  {
    label: t('fields.account'),
    value: IDENTITY_TYPE.ACCOUNT,
  },
  {
    label: t('fields.phone'),
    value: IDENTITY_TYPE.PHONE,
  },
  {
    label: t('fields.email'),
    value: IDENTITY_TYPE.EMAIL,
  },
])

/** 在手机上按查找方式打开相应键盘 */
const inputTypes: Record<TenantInvitationIdentityType, string> = {
  [IDENTITY_TYPE.ACCOUNT]: 'text',
  [IDENTITY_TYPE.PHONE]: 'tel',
  [IDENTITY_TYPE.EMAIL]: 'email',
}

/** 输入框的读屏名称随查找方式切换 */
const identifierLabel = computed(() => lookupOptions.value.find(option => option.value === props.ctx.identityType.value)?.label
  ?? t('fields.account'))

/** 手机号输入提示说明国际区号的填写方式 */
const identifierPlaceholder = computed(() => props.ctx.identityType.value === IDENTITY_TYPE.PHONE
  ? t('page.system.user.invitePhonePlaceholder')
  : t('fields.inputPlaceholder', { label: identifierLabel.value }))

/** 邀请状态字典 */
const statusDict = useDict(DICT_TYPE.TENANT_INVITATION_STATUS)

/** 用标题为已发邀请列表提供读屏名称 */
const invitationListId = useId()

/** 关闭弹窗时结束当前邀请流程 */
const open = computed({
  get: () => props.ctx.open.value,
  set: (v) => {
    if (!v) {
      props.ctx.handleCloseDialog()
    }
  },
})
</script>

<template>
  <FormDialog
    v-model:open="open"
    :title="t('page.system.user.inviteDialogTitle')"
    :description="t('page.system.user.inviteDialogDesc')"
    content-class="col gap-loose p-base"
    :loading="props.ctx.submitting.value"
    :ok-disabled="!props.ctx.canSubmit.value"
    :ok-text="t('page.system.user.inviteSubmit')"
    @submit="props.ctx.handleSubmit"
  >
    <InputGroup>
      <InputGroupSelect
        :model-value="props.ctx.identityType.value"
        variant="field"
        :aria-label="t('page.system.user.inviteLookupType')"
        :options="lookupOptions"
        :clearable="false"
        :disabled="props.ctx.submitting.value"
        @update:model-value="props.ctx.setIdentityType"
      />
      <InputGroupDivider />
      <InputGroupTextInput
        :model-value="props.ctx.identifier.value"
        input-class="pl-tight"
        :type="inputTypes[props.ctx.identityType.value]"
        :aria-label="identifierLabel"
        :placeholder="identifierPlaceholder"
        :disabled="props.ctx.submitting.value"
        :maxlength="128"
        required
        autocomplete="off"
        autocapitalize="none"
        @update:model-value="props.ctx.setIdentifier"
      />
    </InputGroup>

    <section :aria-labelledby="invitationListId" class="col gap-tight border-t divider-soft pt-base">
      <h3 :id="invitationListId" class="text-title">
        {{ t('page.system.user.invitationListTitle') }}
      </h3>

      <div v-if="props.ctx.hasError.value" class="row flex-wrap gap-base">
        <p role="status" class="text-description-muted">
          {{ t('common.loadFailed') }}
        </p>
        <Button size="sm" variant="outline" @click="props.ctx.refresh">
          {{ t('common.retry') }}
        </Button>
      </div>

      <LoadingState v-if="props.ctx.loading.value" :rows="3" class="py-base" />
      <div v-else-if="props.ctx.pageState.value.total > 0" class="relative col" :aria-busy="props.ctx.refreshing.value">
        <LoadingBar v-if="props.ctx.refreshing.value" />
        <ul class="divided-list">
          <li
            v-for="invitation in props.ctx.invitations.value"
            :key="invitation.id"
            class="col gap-tight py-tight sm:flex-row sm:items-start sm:justify-between sm:gap-base"
          >
            <div class="col min-w-0 flex-1 gap-0.5">
              <p class="row min-w-0 flex-wrap gap-x-tight gap-y-1">
                <span class="min-w-0 text-sm font-medium wrap-anywhere">{{ invitation.inviteeAccount }}</span>
                <span class="max-w-full wrap-anywhere" :class="[BADGE_BASE_CLASS, statusDict.colorClass(invitation.status)]">
                  {{ statusDict.label(invitation.status) }}
                </span>
              </p>
              <p v-if="invitation.inviterName || invitation.expireAt" class="row flex-wrap gap-x-base gap-y-0.5 text-caption-muted">
                <span v-if="invitation.inviterName" class="min-w-0 wrap-anywhere">
                  {{ t('page.system.user.invitationInviter', { name: invitation.inviterName }) }}
                </span>
                <span v-if="invitation.expireAt" class="min-w-0 wrap-anywhere">
                  {{ t('page.system.user.invitationExpireAt', { time: formatDisplayDateTime(invitation.expireAt) }) }}
                </span>
              </p>
            </div>

            <LoadingButton
              v-if="props.ctx.isCancelable(invitation)"
              class="danger-action-state self-end sm:shrink-0 sm:self-start"
              variant="ghost"
              size="sm"
              :loading="props.ctx.cancelingIds.value.has(invitation.id)"
              :disabled="props.ctx.refreshing.value"
              @click="props.ctx.handleCancel(invitation)"
            >
              {{ t('page.system.user.invitationCancel') }}
            </LoadingButton>
          </li>
        </ul>
        <AsidePagination
          class="border-t pt-tight"
          :page-state="props.ctx.pageState.value"
          :page-sizes="SERVER_PAGE_SIZES"
          :loading="props.ctx.refreshing.value"
          @page-change="props.ctx.handlePageChange"
          @page-size-change="props.ctx.handlePageSizeChange"
        />
      </div>
      <p v-else-if="!props.ctx.hasError.value" class="state-empty-muted">
        {{ t('page.system.user.noInvitations') }}
      </p>
    </section>
  </FormDialog>
</template>
