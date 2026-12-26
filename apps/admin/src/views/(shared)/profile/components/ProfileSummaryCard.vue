<script setup lang="ts">
import type { UseProfileSummaryCtx } from '../composables/useProfilePage'
import { ChevronDown, ChevronUp } from '@lucide/vue'
import { useDict } from '@panova/framework/composables/useDict'
import { DICT_TYPE, IDENTITY_STATUS } from '@panova/framework/enums'
import { PlainButton } from '@panova/ui/components/ui-ext/plain-button'
import { Avatar, AvatarFallback, AvatarImage } from '@panova/ui/components/ui/avatar'
import { Button } from '@panova/ui/components/ui/button'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@panova/ui/components/ui/collapsible'
import { cn } from '@panova/ui/lib/cn'
import { EMPTY_VALUE_PLACEHOLDER, getAvatarInitial } from '@panova/utils/display'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { getOrgName } from '../shared'

// 个人中心名片展示账号与归属，窄屏可收起，为下方分区腾出空间
defineOptions({ name: 'ProfileSummaryCard' })

const props = defineProps<Props>()

const emit = defineEmits<{
  /** 打开账号安全页 */
  goSecurity: []
}>()

interface Props {
  /** 当前用户显示名、角色、主归属和待处理的登录方式 */
  ctx: UseProfileSummaryCtx
}

const { t } = useI18n()

/** 身份类型字典 */
const identityTypeDict = useDict(DICT_TYPE.IDENTITY_TYPE)

/** 没有显示名时退回通用称呼 */
const name = computed(() => props.ctx.displayName.value.length > 0
  ? props.ctx.displayName.value
  : t('nav.user'))

/** 没有头像图片时使用显示名首字母 */
const avatarFallback = computed(() => getAvatarInitial(props.ctx.displayName.value))

/** 显示名取自昵称或姓名时，分割线下显示账号；只能用账号时提示还没设置昵称 */
const accountLine = computed(() => {
  const user = props.ctx.user.value

  return (user?.nickname ?? '').length > 0 || (user?.realName ?? '').length > 0
    ? (user?.account ?? '')
    : t('page.profile.summary.noNickname')
})

/** 主组织名称，未分配时为空 */
const orgLine = computed(() => {
  const org = props.ctx.primaryOrg.value

  return org
    ? getOrgName(org)
    : ''
})

/** 主部门与主岗位；有主岗位时岗位摘要里已带部门 */
const deptLine = computed(() => {
  const positions = props.ctx.primaryPositionsSummary.value

  if (positions !== EMPTY_VALUE_PLACEHOLDER)
    return positions
  return props.ctx.primaryDept.value?.name ?? ''
})

/** 待处理的邮箱和手机号，未验证在前 */
const todos = computed(() => props.ctx.pendingContacts.value.map(item => ({
  key: item.identityType,
  pending: item.status === IDENTITY_STATUS.UNVERIFIED,
  title: t(item.status === IDENTITY_STATUS.UNVERIFIED
    ? 'page.profile.summary.todoUnverified'
    : 'page.profile.summary.todoUnbound', {
    name: identityTypeDict.label(item.identityType),
  }),
  action: t(item.status === IDENTITY_STATUS.UNVERIFIED
    ? 'page.profile.summary.goVerify'
    : 'page.profile.summary.goBind'),
})))
</script>

<template>
  <Collapsible :open="props.ctx.expanded.value" as-child @update:open="props.ctx.setExpanded">
    <section :aria-label="t('page.profile.summary.label')" class="relative col min-h-0 overflow-hidden rounded-lg surface-raised lg:shrink-0">
      <!-- 展开时按钮放在封面留白处，收起后保留同一个入口，键盘焦点不丢失 -->
      <div :class="cn('z-10 row-between shrink-0 gap-tight px-tight py-1 lg:hidden', props.ctx.expanded.value && 'absolute inset-x-0 top-0')">
        <span v-if="!props.ctx.expanded.value" class="min-w-0 truncate pl-tight text-sm font-medium">
          {{ t('page.profile.summary.label') }}
        </span>
        <CollapsibleTrigger as-child>
          <Button type="button" variant="ghost" size="sm" class="ml-auto">
            <ChevronUp v-if="props.ctx.expanded.value" aria-hidden="true" />
            <ChevronDown v-else aria-hidden="true" />
            {{ t(props.ctx.expanded.value ? 'page.profile.summary.collapse' : 'page.profile.summary.expand') }}
          </Button>
        </CollapsibleTrigger>
      </div>

      <!-- 名片过高时只滚动资料，收起按钮和下方导航始终可用 -->
      <CollapsibleContent class="relative min-h-0 overflow-y-auto overscroll-contain motion-reduce:animate-none lg:overflow-visible">
        <div class="profile-summary-cover relative h-20 overflow-hidden border-b bg-primary/5">
          <span aria-hidden="true" class="profile-summary-wm">{{ avatarFallback }}</span>
          <p class="absolute right-base bottom-1 left-22 truncate text-base leading-tight font-medium text-foreground">
            {{ name }}
          </p>
        </div>
        <Avatar class="absolute top-13 left-base size-14 rounded-xl border-2 border-background bg-primary">
          <AvatarImage v-if="props.ctx.user.value?.avatar?.trim()" :src="props.ctx.user.value.avatar" :alt="name" />
          <AvatarFallback class="rounded-xl bg-primary text-xl font-semibold text-primary-foreground">
            {{ avatarFallback }}
          </AvatarFallback>
        </Avatar>
        <p class="h-6 truncate pt-1 pr-base pl-22 text-description-muted leading-tight">
          {{ accountLine }}
        </p>

        <div class="col gap-base px-base pt-base">
          <div v-if="props.ctx.rolesSummary.value.length > 0" class="row flex-wrap gap-1">
            <span
              v-for="role in props.ctx.rolesSummary.value"
              :key="role.id"
              class="row-inline min-h-control-tight shrink-0 rounded-md border px-tight text-xs text-foreground"
            >
              {{ role.name }}
            </span>
          </div>
          <div class="col gap-0.5 border-t py-base text-sm">
            <p :class="cn('truncate', orgLine.length > 0 ? 'text-foreground' : 'text-muted-foreground')">
              {{ orgLine.length > 0 ? orgLine : t('page.profile.summary.noOrg') }}
            </p>
            <p v-if="orgLine.length > 0 && deptLine.length > 0" class="truncate text-muted-foreground">
              {{ deptLine }}
            </p>
          </div>
        </div>

        <!-- 待处理：逐条列出未验证、未绑定的邮箱和手机号，点了去账号安全 -->
        <div v-if="todos.length > 0" role="list" :aria-label="t('page.profile.summary.todoLabel')" class="profile-summary-todos relative col gap-0.5 p-tight">
          <div v-for="todo in todos" :key="todo.key" role="listitem">
            <PlainButton
              class="option-row h-control w-full interactive-muted text-left text-foreground"
              @click="emit('goSecurity')"
            >
              <span
                aria-hidden="true"
                :class="cn('size-1.5 shrink-0 rounded-full', todo.pending ? 'bg-warning' : 'border border-muted-foreground')"
              />
              <span class="min-w-0 flex-1 truncate">{{ todo.title }}</span>
              <span class="shrink-0 text-primary">{{ todo.action }}</span>
            </PlainButton>
          </div>
        </div>
      </CollapsibleContent>
    </section>
  </Collapsible>
</template>

<style scoped>
/* 封面点阵向右显现，左侧留白给显示名 */
.profile-summary-cover::before {
  content: '';
  position: absolute;
  inset: 0;
  background-image: radial-gradient(circle at 1px 1px, color-mix(in oklab, var(--primary) 20%, transparent) 1px, transparent 1.5px);
  background-size: var(--spacing-loose) var(--spacing-loose);
  -webkit-mask-image: linear-gradient(100deg, transparent 35%, currentcolor 95%);
  mask-image: linear-gradient(100deg, transparent 35%, currentcolor 95%);
}

/* 封面右上角的首字水印 */
.profile-summary-wm {
  position: absolute;
  top: -0.5rem;
  right: var(--spacing-base);
  font-size: 6rem;
  font-weight: 700;
  line-height: 1;
  color: color-mix(in oklab, var(--primary) 7%, transparent);
  pointer-events: none;
  user-select: none;
}

/* 待处理上方的分割线左右各内缩一档 */
.profile-summary-todos::before {
  content: '';
  position: absolute;
  top: 0;
  right: var(--spacing-base);
  left: var(--spacing-base);
  border-top: 1px solid var(--border);
}
</style>
