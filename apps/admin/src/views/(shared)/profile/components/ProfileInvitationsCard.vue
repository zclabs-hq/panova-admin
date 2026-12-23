<script setup lang="ts">
import type { UseProfileInvitationsReturn } from '../composables/useProfileInvitations'
import { Building2, Check, RefreshCw, X } from '@lucide/vue'
import { LoadingBar, LoadingState } from '@panova/framework/components/feedback'
import { ConfirmDialog } from '@panova/framework/components/form'
import { AsidePagination } from '@panova/framework/components/page'
import { useDict } from '@panova/framework/composables/useDict'
import { SERVER_PAGE_SIZES } from '@panova/framework/constants'
import { DICT_TYPE } from '@panova/framework/enums'
import { formatDisplayDateTime, fromNow } from '@panova/framework/lib/dayjs'
import { LoadingButton } from '@panova/ui/components/ui-ext/loading-button'
import { Button } from '@panova/ui/components/ui/button'
import { BADGE_BASE_CLASS } from '@panova/ui/lib/tone'
import { useI18n } from 'vue-i18n'
import ProfileSectionCard from './ProfileSectionCard.vue'

// 在个人中心展示收到的租户邀请，供本人接受或拒绝
defineOptions({ name: 'ProfileInvitationsCard' })

const props = defineProps<Props>()

interface Props {
  /** 收到的邀请及其查询、接受和拒绝操作 */
  ctx: UseProfileInvitationsReturn
}

const { t } = useI18n()

/** 邀请状态字典 */
const statusDict = useDict(DICT_TYPE.TENANT_INVITATION_STATUS)
</script>

<template>
  <ProfileSectionCard
    :title="t('page.profile.invitationsTitle')"
    :description="t('page.profile.invitationsDesc')"
  >
    <template #actions>
      <LoadingButton
        variant="ghost"
        size="sm"
        :loading="props.ctx.refreshing.value"
        @click="props.ctx.refresh"
      >
        <template #icon>
          <RefreshCw aria-hidden="true" />
        </template>
        {{ t('common.refresh') }}
      </LoadingButton>
    </template>

    <div v-if="props.ctx.hasError.value" class="row flex-wrap gap-base py-tight">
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
          <div class="flex min-w-0 flex-1 items-start gap-tight">
            <Building2 class="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            <div class="col min-w-0 flex-1 gap-0.5">
              <p class="row min-w-0 flex-wrap gap-x-tight gap-y-1">
                <span class="min-w-0 text-sm font-medium wrap-anywhere">{{ invitation.tenantName }}</span>
                <span class="max-w-full wrap-anywhere" :class="[BADGE_BASE_CLASS, statusDict.colorClass(invitation.status)]">
                  {{ statusDict.label(invitation.status) }}
                </span>
              </p>
              <p v-if="invitation.inviterName || invitation.expireAt" class="row flex-wrap gap-x-base gap-y-0.5 text-caption-muted">
                <span v-if="invitation.inviterName" class="min-w-0 wrap-anywhere">
                  {{ t('page.profile.invitationInviter', { name: invitation.inviterName }) }}
                </span>
                <span v-if="invitation.expireAt" class="min-w-0 wrap-anywhere">
                  {{ t('page.profile.invitationExpireAt', { time: formatDisplayDateTime(invitation.expireAt) }) }}
                </span>
              </p>
            </div>
          </div>

          <div v-if="props.ctx.isActionable(invitation)" class="row flex-wrap justify-end gap-tight sm:shrink-0">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              :disabled="props.ctx.refreshing.value || props.ctx.reject.dialog.submitting?.value"
              @click="props.ctx.accept.handleOpenDialog(invitation)"
            >
              <Check class="size-3.5" aria-hidden="true" />
              {{ t('page.profile.invitationAccept') }}
            </Button>
            <Button
              type="button"
              class="danger-action-state"
              variant="ghost"
              size="sm"
              :disabled="props.ctx.refreshing.value || props.ctx.accept.dialog.submitting?.value"
              @click="props.ctx.reject.handleOpenDialog(invitation)"
            >
              <X class="size-3.5" aria-hidden="true" />
              {{ t('page.profile.invitationReject') }}
            </Button>
          </div>
          <time v-else-if="invitation.handledAt" :datetime="invitation.handledAt" class="self-end text-caption-muted sm:shrink-0 sm:self-center">
            {{ fromNow(invitation.handledAt) }}
          </time>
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
    <div v-else-if="!props.ctx.hasError.value" class="col items-center gap-tight state-empty-muted">
      <Building2 class="size-5 opacity-60" aria-hidden="true" />
      <p>{{ t('page.profile.noInvitations') }}</p>
    </div>

    <ConfirmDialog
      :ctx="props.ctx.accept.dialog"
      :title="t('page.profile.invitationAccept')"
      :destructive="false"
    />
    <ConfirmDialog
      :ctx="props.ctx.reject.dialog"
      :title="t('page.profile.invitationReject')"
    />
  </ProfileSectionCard>
</template>
