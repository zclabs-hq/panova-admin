<script setup lang="ts">
import type { IdentityStatusResult } from '@panova/framework/service/api'
import type { IdentityDialogFocus, UseProfileIdentitiesReturn } from '../composables/useProfileIdentities'
import { Eye, EyeOff, KeyRound } from '@lucide/vue'
import { LoadFailure } from '@panova/framework/components/feedback'
import { useDict } from '@panova/framework/composables/useDict'
import { CONTACT_IDENTITY_ICONS, DICT_TYPE, getOAuthPlatformLabel, getOAuthPlatformMeta, IDENTITY_STATUS, IDENTITY_TYPE } from '@panova/framework/enums'
import { formatDate, fromNow } from '@panova/framework/lib/dayjs'
import { useAuthStore } from '@panova/framework/stores/auth'
import { ActionIconButton } from '@panova/ui/components/ui-ext/action-icon-button'
import { NoticeBar } from '@panova/ui/components/ui-ext/notice-bar'
import { Button } from '@panova/ui/components/ui/button'
import { Skeleton } from '@panova/ui/components/ui/skeleton'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { IdentityStatusBadge } from '@/views/(shared)/system/user'
import { findIdentityStatus, listOAuthRows, PROFILE_CONTACT_TYPES } from '../shared'
import ProfileSectionCard from './ProfileSectionCard.vue'

// 账号安全的登录方式卡片：账号密码、邮箱、手机号各一行，邮箱和手机号默认掩码，可以查看完整地址，下方是已启用或已绑定的第三方账号，绑定后可以扫码登录
defineOptions({ name: 'ProfileLoginMethodsCard' })

const props = defineProps<Props>()

const emit = defineEmits<{
  /** 打开修改密码弹窗 */
  changePassword: []
  /** 打开验证弹窗；不带参数时一起处理全部待办 */
  openDialog: [focus?: IdentityDialogFocus]
}>()

interface Props {
  /** 页面级的登录方式状态 */
  identities: UseProfileIdentitiesReturn
  /** 当前登录账号 */
  account: string
}

const { t } = useI18n()

/** 操作入口按当前身份的权限码显示 */
const authStore = useAuthStore()

/** 身份类型字典 */
const identityTypeDict = useDict(DICT_TYPE.IDENTITY_TYPE)

/** 账号行的补充说明 */
const accountNote = computed(() => {
  const account = findIdentityStatus(props.identities.statuses.value, IDENTITY_TYPE.ACCOUNT)

  if (!account)
    return ''

  return account.credentialUpdatedAt
    ? t('page.profile.identity.note.passwordUpdatedAt', {
        time: fromNow(account.credentialUpdatedAt),
      })
    : t('page.profile.identity.note.passwordNeverChanged')
})

/** 邮箱和手机号的行数据 */
const contactRows = computed(() => PROFILE_CONTACT_TYPES.flatMap((type) => {
  const status = findIdentityStatus(props.identities.statuses.value, type)

  return status
    ? [
        { type, status },
      ]
    : []
}))

/** 第三方账号的行数据 */
const oauthRows = computed(() => listOAuthRows(props.identities.statuses.value))

/**
 * 第三方账号行的补充说明
 *
 * @param row 状态
 * @param platform 平台名称
 * @returns 说明文案
 */
function oauthNote(row: IdentityStatusResult, platform: string): string {
  if (row.status === IDENTITY_STATUS.UNBOUND)
    return t('page.profile.identity.note.oauthUnbound', { platform })
  return row.verifiedAt
    ? t('page.profile.identity.note.boundAt', {
        date: formatDate(row.verifiedAt),
      })
    : ''
}

/** 待处理的邮箱和手机号 */
const pending = computed(() => props.identities.pendingContacts.value)

/** 两项及以上待处理时，提示可以一起处理 */
const batch = computed(() => {
  if (pending.value.length < 2)
    return null

  const allUnverified = pending.value.every(item => item.status === IDENTITY_STATUS.UNVERIFIED)

  const allUnbound = pending.value.every(item => item.status === IDENTITY_STATUS.UNBOUND)

  if (allUnverified) {
    return {
      title: t('page.profile.identity.batch.allUnverified'),
      action: t('page.profile.identity.batch.verifyAll'),
    }
  }
  if (allUnbound) {
    return {
      title: t('page.profile.identity.batch.allUnbound'),
      action: t('page.profile.identity.batch.bindAll'),
    }
  }
  return {
    title: t('page.profile.identity.batch.mixed'),
    action: t('page.profile.identity.batch.handleAll'),
  }
})

/**
 * 邮箱和手机号行的补充说明
 *
 * @param row 状态
 * @returns 说明文案
 */
function contactNote(row: IdentityStatusResult): string {
  if (row.status === IDENTITY_STATUS.VERIFIED) {
    return row.verifiedAt
      ? t('page.profile.identity.note.verifiedAt', {
          date: formatDate(row.verifiedAt),
        })
      : ''
  }
  if (row.status === IDENTITY_STATUS.UNVERIFIED)
    return t('page.profile.identity.note.unverified')
  return t(row.identityType === IDENTITY_TYPE.EMAIL
    ? 'page.profile.identity.note.emailUnbound'
    : 'page.profile.identity.note.phoneUnbound')
}
</script>

<template>
  <!-- 登录方式：多项待处理时顶部给出一起处理的入口，下面逐行列出三种方式 -->
  <ProfileSectionCard
    :title="t('page.profile.identity.title')"
    :description="t('page.profile.identity.desc')"
  >
    <LoadFailure
      v-if="props.identities.failed.value"
      :retrying="props.identities.refreshing.value"
      class="my-tight"
      @retry="props.identities.refresh"
    />
    <!-- 放在 ProfileSectionCard 默认插槽里，父级没有 gap，上下留白只能由提示条自己给 -->
    <NoticeBar v-if="batch" tone="warning" class="my-tight row flex-wrap gap-x-base gap-y-tight">
      <div class="col min-w-0 flex-1 gap-0.5">
        <p class="text-sm font-medium text-foreground">
          {{ batch.title }}
        </p>
        <p class="text-caption-muted">
          {{ t('page.profile.identity.batch.desc') }}
        </p>
      </div>
      <Button v-if="authStore.hasPerm('sys:user:me:identity')" type="button" size="sm" @click="emit('openDialog')">
        {{ batch.action }}
      </Button>
    </NoticeBar>

    <div v-if="props.identities.loading.value" class="col gap-tight py-tight">
      <Skeleton v-for="index in 3" :key="index" class="h-control-spacious" />
    </div>

    <div v-else class="col">
      <!-- 账号密码 -->
      <div class="row flex-wrap gap-x-base gap-y-tight py-tight">
        <div class="flex min-w-0 flex-1 items-start gap-tight">
          <KeyRound class="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <div class="col min-w-0 flex-1 gap-0.5">
            <p class="text-sm text-foreground">
              {{ identityTypeDict.label(IDENTITY_TYPE.ACCOUNT) }}
            </p>
            <p class="text-caption-muted">
              <span class="text-foreground/80">{{ t('page.profile.identity.accountValue', { account: props.account }) }}</span>
              <template v-if="accountNote">
                · {{ accountNote }}
              </template>
            </p>
          </div>
        </div>
        <Button
          v-if="authStore.hasPerm('sys:user:me:password')"
          type="button"
          variant="outline"
          size="sm"
          @click="emit('changePassword')"
        >
          {{ t('page.profile.changePassword') }}
        </Button>
      </div>

      <!-- 邮箱和手机号 -->
      <div
        v-for="row in contactRows"
        :key="row.type"
        class="row flex-wrap gap-x-base gap-y-tight border-t divider-soft py-tight"
      >
        <div class="flex min-w-0 flex-1 items-start gap-tight">
          <component :is="CONTACT_IDENTITY_ICONS[row.type]" class="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <div class="col min-w-0 flex-1 gap-0.5">
            <p class="row flex-wrap gap-x-tight gap-y-1 text-sm text-foreground">
              {{ identityTypeDict.label(row.type) }}
              <IdentityStatusBadge :status="row.status.status" />
            </p>
            <p class="row flex-wrap gap-x-1 text-caption-muted">
              <template v-if="row.status.status !== IDENTITY_STATUS.UNBOUND">
                <span class="text-foreground/80">{{ props.identities.displayValue(row.type) }}</span>
                <ActionIconButton
                  :label="props.identities.revealLabel(row.type)"
                  :aria-pressed="props.identities.revealed[row.type] ? 'true' : 'false'"
                  @click="props.identities.toggleReveal(row.type)"
                >
                  <EyeOff v-if="props.identities.revealed[row.type]" />
                  <Eye v-else />
                </ActionIconButton>
                <span>·</span>
              </template>
              <span>{{ contactNote(row.status) }}</span>
            </p>
          </div>
        </div>
        <div v-if="authStore.hasPerm('sys:user:me:identity')" class="row gap-tight">
          <template v-if="row.status.status === IDENTITY_STATUS.VERIFIED">
            <Button type="button" variant="ghost" size="sm" class="danger-action-state" @click="emit('openDialog', { identityType: row.type, mode: 'unbind' })">
              {{ t('page.profile.identity.action.unbind') }}
            </Button>
            <Button type="button" variant="outline" size="sm" @click="emit('openDialog', { identityType: row.type, mode: 'change' })">
              {{ t('page.profile.identity.action.change') }}
            </Button>
          </template>
          <Button
            v-else-if="row.status.status === IDENTITY_STATUS.UNVERIFIED"
            type="button"
            :variant="batch ? 'outline' : 'default'"
            size="sm"
            @click="emit('openDialog', { identityType: row.type, mode: 'verify' })"
          >
            {{ t('page.profile.identity.action.goVerify') }}
          </Button>
          <Button
            v-else
            type="button"
            variant="outline"
            size="sm"
            @click="emit('openDialog', { identityType: row.type, mode: 'change' })"
          >
            {{ t('page.profile.identity.action.bind') }}
          </Button>
        </div>
      </div>

      <!-- 第三方账号 -->
      <template v-if="oauthRows.length > 0">
        <p class="pt-base pb-tight text-label-muted">
          {{ t('page.profile.identity.oauthGroup') }}
        </p>
        <div
          v-for="row in oauthRows"
          :key="row.identityType"
          class="row flex-wrap gap-x-base gap-y-tight py-tight"
        >
          <div class="flex min-w-0 flex-1 items-start gap-tight">
            <component :is="getOAuthPlatformMeta(row.identityType).icon" class="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            <div class="col min-w-0 flex-1 gap-0.5">
              <p class="text-sm text-foreground">
                {{ getOAuthPlatformLabel(row.identityType, t) }}
              </p>
              <p class="row flex-wrap gap-x-1 text-caption-muted">
                <template v-if="row.status.status !== IDENTITY_STATUS.UNBOUND && row.status.maskedValue">
                  <span class="text-foreground/80">{{ row.status.maskedValue }}</span>
                  <span>·</span>
                </template>
                <span>{{ oauthNote(row.status, getOAuthPlatformLabel(row.identityType, t)) }}</span>
              </p>
            </div>
          </div>
          <div v-if="authStore.hasPerm('sys:user:me:identity')" class="row gap-tight">
            <Button
              v-if="row.status.status !== IDENTITY_STATUS.UNBOUND"
              type="button"
              variant="ghost"
              size="sm"
              class="danger-action-state"
              @click="emit('openDialog', { identityType: row.identityType, mode: 'unbind' })"
            >
              {{ t('page.profile.identity.action.unbind') }}
            </Button>
            <Button
              v-else
              type="button"
              variant="outline"
              size="sm"
              @click="emit('openDialog', { identityType: row.identityType, mode: 'bind' })"
            >
              {{ t('page.profile.identity.action.bind') }}
            </Button>
          </div>
        </div>
      </template>
    </div>
  </ProfileSectionCard>
</template>
