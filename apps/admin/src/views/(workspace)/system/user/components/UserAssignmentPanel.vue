<script setup lang="ts">
import type { UserContextOptionsResult } from '@panova/framework/service/api'
import type { AssignmentScope } from '../composables/useUserAssignment'
import type { UserContextFormValues } from '../shared/user-context'
import { OctagonExclamationPoint, Star, UserCheck } from '@lucide/vue'
import { ActionIconButton } from '@panova/ui/components/ui-ext/action-icon-button'
import { NoticeBar } from '@panova/ui/components/ui-ext/notice-bar'
import { OptionSelect } from '@panova/ui/components/ui-ext/select'
import { TreeOptionTransfer } from '@panova/ui/components/ui-ext/transfer'
import { Skeleton } from '@panova/ui/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@panova/ui/components/ui/tabs'
import { Tooltip, TooltipContent, TooltipTrigger } from '@panova/ui/components/ui/tooltip'
import { cn } from '@panova/ui/lib/cn'
import { TONE_CLASS } from '@panova/ui/lib/tone'
import { computed, ref, toRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { useUserAssignment } from '../composables/useUserAssignment'

/** 组织、部门、岗位归属编辑面板的输入 */
interface Props {
  /** 当前上下文允许选择的组织、部门和岗位 */
  contextOptions?: Nullable<UserContextOptionsResult>
  /** 父表单持有的归属草稿 */
  contextValue: UserContextFormValues
  /** 正在配置的用户 ID，直属上级候选里要排除本人；新增态为空串 */
  userId?: string
  /** 归属候选是否正在加载 */
  loading?: boolean
  /** 归属候选加载失败的提示 */
  error?: string
}

/** 归属草稿修改后交给父表单保存 */
interface Emits {
  /** 当前完整的用户归属草稿 */
  updateContext: [value: UserContextFormValues]
}

interface AssignmentSection {
  scope: AssignmentScope
  titleKey: string
  descKey: string
  searchKey: string
}

// 用户组织、部门、岗位归属配置面板
defineOptions({ name: 'UserAssignmentPanel' })

const props = withDefaults(defineProps<Props>(), {
  contextOptions: null,
  userId: '',
  loading: false,
  error: '',
})

const emit = defineEmits<Emits>()

/** 三个归属页签的标题、说明和搜索文案键 */
const assignmentSections: AssignmentSection[] = [
  {
    scope: 'org',
    titleKey: 'page.system.user.org',
    descKey: 'page.system.user.contextOrgDesc',
    searchKey: 'page.system.user.contextSearchOrg',
  },
  {
    scope: 'dept',
    titleKey: 'page.system.user.dept',
    descKey: 'page.system.user.contextDeptDesc',
    searchKey: 'page.system.user.contextSearchDept',
  },
  {
    scope: 'position',
    titleKey: 'page.system.user.position',
    descKey: 'page.system.user.contextPositionDesc',
    searchKey: 'page.system.user.contextSearchPosition',
  },
]

const { t } = useI18n()

/** 当前组织、部门或岗位页签 */
const activeScope = ref<AssignmentScope>('org')

/** 穿梭框选项、主归属和部门负责人操作 */
const assignment = useUserAssignment({
  contextOptions: toRef(props, 'contextOptions'),
  value: toRef(props, 'contextValue'),
  userId: toRef(props, 'userId'),
  onChange: value => emit('updateContext', value),
})

/** 当前归属页签使用的选项、计数和操作 */
const {
  idsModels,
  treeOptionsMap,
  setPrimary,
  togglePrincipal,
  isPrimary,
  isPrincipal,
  listLeaderOptions,
  getLeaders,
  setLeaders,
  hasInvalidLeader,
  selectedCounts,
  disabledHint,
} = assignment

/**
 * 根据分配页签当前选中数量返回计数徽标样式
 * @param scope 当前归属页签
 */
function getTabCountClass(scope: AssignmentScope): string {
  return selectedCounts.value[scope] > 0
    ? TONE_CLASS.primary
    : TONE_CLASS.muted
}

/** 当前页签的禁用提示或说明文案，展示在页签栏右侧 */
const activeSectionHint = computed(() => {
  const section = assignmentSections.find(item => item.scope === activeScope.value)

  if (!section) {
    return ''
  }
  // 前置条件未满足时展示禁用提示，否则展示当前页签说明
  return disabledHint(section.scope) || t(section.descKey)
})

/**
 * 将组织、部门或岗位设置为用户主归属
 *
 * @param scope 要设为主归属的类型
 * @param value 当前输入或选择的值
 */
function handleSetPrimary(scope: AssignmentScope, value: string) {
  // 已是主归属时按钮保持可用，悬停才能看到提示；再次点击不重复写入
  if (isPrimary(scope, value))
    return
  setPrimary(scope, value)
}

/**
 * 切换用户是否为当前部门负责人
 *
 * @param value 当前输入或选择的值
 */
function handleTogglePrincipal(value: string) {
  togglePrincipal(value)
}

/** 穿梭框候选列表标题 */
const sourceTitle = computed(() => t('page.system.user.contextCandidates'))

/** 穿梭框已选列表标题 */
const targetTitle = computed(() => t('common.selected'))
</script>

<template>
  <!-- 用户归属配置：关联组织、部门和岗位，可设置主归属和部门负责人 -->
  <section class="col min-h-0 min-w-0 flex-1 gap-base">
    <NoticeBar
      v-if="props.error"
      tone="destructive"
      variant="bordered"
      class="shrink-0"
    >
      {{ props.error }}
    </NoticeBar>

    <div v-if="props.loading" class="col min-h-0 flex-1 gap-tight">
      <Skeleton class="h-control" />
      <Skeleton class="min-h-0 flex-1 rounded-lg" />
    </div>

    <Tabs
      v-else
      v-model="activeScope"
      class="col min-h-0 flex-1 gap-tight"
    >
      <div class="row shrink-0 flex-wrap gap-x-base gap-y-tight">
        <TabsList class="tabs-list-compact shrink-0">
          <TabsTrigger
            v-for="section in assignmentSections"
            :key="section.scope"
            :value="section.scope"
            class="tabs-trigger-compact"
          >
            {{ t(section.titleKey) }}
            <span
              :class="cn(
                'row-center h-4 min-w-5 rounded px-1 text-xs font-medium transition-colors',
                getTabCountClass(section.scope),
              )"
            >
              {{ selectedCounts[section.scope] }}
            </span>
          </TabsTrigger>
        </TabsList>
        <p class="min-w-0 text-caption-muted">
          {{ activeSectionHint }}
        </p>
      </div>

      <TabsContent
        v-for="section in assignmentSections"
        :key="section.scope"
        :value="section.scope"
        class="tabs-content-fill"
      >
        <!-- 穿梭框：左侧候选、右侧已选；星标设置主归属，部门页签可设置部门负责人 -->
        <TreeOptionTransfer
          v-model="idsModels[section.scope].value"
          fill
          :tree="treeOptionsMap[section.scope].value"
          :source-title="sourceTitle"
          :target-title="targetTitle"
          :search-placeholder="t(section.searchKey)"
        >
          <template #assigned-actions="{ option }">
            <!-- 部门页签：每个部门归属各选一个直属上级，上级失效时标红并提示 -->
            <Tooltip v-if="section.scope === 'dept' && hasInvalidLeader(String(option.value))">
              <TooltipTrigger as-child>
                <OctagonExclamationPoint class="size-3.5 text-destructive" :aria-label="t('page.system.user.leaderInvalid')" />
              </TooltipTrigger>
              <TooltipContent>{{ t('page.system.user.leaderInvalid') }}</TooltipContent>
            </Tooltip>
            <OptionSelect
              v-if="section.scope === 'dept'"
              :model-value="getLeaders(String(option.value))"
              multiple
              :options="listLeaderOptions(String(option.value))"
              clearable
              :placeholder="t('page.system.user.leaderPlaceholder')"
              :search-placeholder="t('page.system.user.leaderSearch')"
              search-mode="local"
              align="end"
              :class="cn('w-44', hasInvalidLeader(String(option.value)) && 'border-destructive')"
              @update:model-value="(leaderIds) => setLeaders(String(option.value), leaderIds)"
            />
            <Tooltip>
              <TooltipTrigger as-child>
                <ActionIconButton
                  :label="t('common.setPrimary')"
                  :tooltip="false"
                  :aria-pressed="isPrimary(section.scope, option.value)"
                  @click="handleSetPrimary(section.scope, String(option.value))"
                >
                  <Star :class="cn(isPrimary(section.scope, option.value) && 'fill-current')" aria-hidden="true" />
                </ActionIconButton>
              </TooltipTrigger>
              <TooltipContent>
                {{ isPrimary(section.scope, option.value) ? t('common.primaryMark') : t('common.setPrimary') }}
              </TooltipContent>
            </Tooltip>
            <Tooltip v-if="section.scope === 'dept'">
              <TooltipTrigger as-child>
                <ActionIconButton
                  :label="t('page.system.user.principal')"
                  :tooltip="false"
                  :aria-pressed="isPrincipal(option.value)"
                  @click="handleTogglePrincipal(String(option.value))"
                >
                  <UserCheck aria-hidden="true" />
                </ActionIconButton>
              </TooltipTrigger>
              <TooltipContent>{{ t('page.system.user.principal') }}</TooltipContent>
            </Tooltip>
          </template>
        </TreeOptionTransfer>
      </TabsContent>
    </Tabs>
  </section>
</template>
