<script setup lang="ts">
import type { SysRoleResult } from '@panova/framework/service/api'
import type { UseRoleDataRulesReturn } from '../composables/useRoleDataRules'
import type { UseRoleFieldRulesReturn } from '../composables/useRoleFieldRules'
import type { UseRoleMenuAssignReturn } from '../composables/useRoleMenuAssign'
import type { RoleAssignTab } from '../composables/useRolePage'
import { CircleQuestionMark, Columns3, KeyRound, Shield, Users } from '@lucide/vue'
import { useAuthStore } from '@panova/framework/stores/auth'
import { ActionIconButton } from '@panova/ui/components/ui-ext/action-icon-button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@panova/ui/components/ui/tabs'
import { Tooltip, TooltipContent, TooltipTrigger } from '@panova/ui/components/ui/tooltip'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import RoleDataRulePanel from './RoleDataRulePanel.vue'
import RoleFieldRulePanel from './RoleFieldRulePanel.vue'
import RoleMenuAssignPanel from './RoleMenuAssignPanel.vue'

/** 授权页签由入口配置用户页内容，菜单和资源规则共用 */
interface Props {
  /** 当前激活的授权页签 */
  modelValue: RoleAssignTab
  /** 当前选中角色；为空时展示引导 */
  role?: Nullable<SysRoleResult>
  /** 用户页签按钮文字 */
  userLabel: string
  /** 用户页标题 */
  userTitle: string
  /** 用户页说明 */
  userDescription: string
  /** 菜单授权的加载、勾选和保存 */
  menuAssign: UseRoleMenuAssignReturn
  /** 当前角色的数据权限草稿 */
  dataRules?: UseRoleDataRulesReturn
  /** 当前角色的字段权限草稿 */
  fieldRules?: UseRoleFieldRulesReturn
  /** 是否显示数据权限页签 */
  showDataScope?: boolean
}

/** 页签变化通知父页面 */
interface Emits {
  /** 用户切换授权页签 */
  'update:modelValue': [value: RoleAssignTab]
}

/** 用户授权页内容由平台和租户入口分别提供 */
interface Slots {
  /** 当前角色传给用户授权页 */
  user: (props: { role: Nullable<SysRoleResult> }) => unknown
}

// 合并菜单、资源规则和用户授权页签
defineOptions({ name: 'RoleAssignTabs' })

const props = withDefaults(defineProps<Props>(), { role: null, showDataScope: false })

const emit = defineEmits<Emits>()

/** 用户授权页由外部插槽渲染 */
defineSlots<Slots>()

const { t } = useI18n()

/** 操作入口按当前身份的权限码显示 */
const authStore = useAuthStore()

/** 读写父页面持有的当前页签 */
const activeTab = computed({
  get: () => props.modelValue,
  set: value => emit('update:modelValue', value),
})

/** 根据角色和当前页签生成标题 */
const title = computed(() => {
  if (!props.role) {
    return t('page.system.role.authorizationEmpty')
  }
  if (activeTab.value === 'menu') {
    return t('page.system.role.assignMenuTitle', { name: props.role.name })
  }
  if (activeTab.value === 'dataRule') {
    return t('page.system.role.dataRuleTitle', { name: props.role.name })
  }
  if (activeTab.value === 'fieldRule') {
    return t('page.system.role.fieldRuleTitle', { name: props.role.name })
  }
  return props.userTitle
})

/** 菜单和资源规则使用本地提示，用户页使用入口说明 */
const description = computed(() => {
  if (activeTab.value === 'menu') {
    return t('page.system.role.assignMenuHint')
  }
  if (activeTab.value === 'dataRule') {
    return t(props.dataRules?.isBuiltinScope.value
      ? 'page.system.role.dataRuleBuiltinHint'
      : 'page.system.role.dataRuleHint')
  }
  if (activeTab.value === 'fieldRule') {
    return t(props.fieldRules?.isBuiltinScope.value
      ? 'page.system.role.fieldRuleBuiltinHint'
      : 'page.system.role.fieldRuleHint')
  }
  return props.userDescription
})
</script>

<template>
  <!-- 放在授权抽屉里，外层抽屉已有边界，这里不再加卡片底色 -->
  <section class="col h-full min-h-0 overflow-hidden">
    <Tabs v-model="activeTab" class="col min-h-0 flex-1 overflow-hidden">
      <div class="row shrink-0 flex-wrap gap-tight border-b px-base py-tight sm:gap-base">
        <TabsList class="tabs-list-compact max-w-full shrink-0 justify-start overflow-x-auto max-sm:w-full max-sm:[&>button]:flex-1">
          <TabsTrigger value="menu" class="tabs-trigger-compact">
            <KeyRound class="hidden size-4 sm:block" aria-hidden="true" />
            {{ t('page.system.role.assignMenu') }}
          </TabsTrigger>
          <TabsTrigger v-if="props.showDataScope && authStore.hasPerm('sys:role:data-rule:list')" value="dataRule" class="tabs-trigger-compact">
            <Shield class="hidden size-4 sm:block" aria-hidden="true" />
            {{ t('page.system.role.dataRule') }}
          </TabsTrigger>
          <TabsTrigger v-if="props.fieldRules && authStore.hasPerm('sys:role:field-rule:list')" value="fieldRule" class="tabs-trigger-compact">
            <Columns3 class="hidden size-4 sm:block" aria-hidden="true" />
            {{ t('page.system.role.fieldRule') }}
          </TabsTrigger>
          <TabsTrigger value="user" class="tabs-trigger-compact">
            <Users class="hidden size-4 sm:block" aria-hidden="true" />
            {{ props.userLabel }}
          </TabsTrigger>
        </TabsList>
        <div class="min-w-0 flex-1">
          <h3 class="truncate text-title-compact" :title="title">
            {{ title }}
          </h3>
        </div>
        <Tooltip>
          <TooltipTrigger as-child>
            <ActionIconButton
              :label="description"
              :tooltip="false"
              :tight="false"
              class="shrink-0 text-muted-foreground"
            >
              <CircleQuestionMark aria-hidden="true" />
            </ActionIconButton>
          </TooltipTrigger>
          <TooltipContent side="bottom" class="max-w-72 text-left">
            {{ description }}
          </TooltipContent>
        </Tooltip>
      </div>

      <TabsContent value="menu" class="tabs-content-fill px-base pt-tight pb-base">
        <RoleMenuAssignPanel :role="props.role" :ctx="props.menuAssign" />
      </TabsContent>

      <TabsContent v-if="props.showDataScope" value="dataRule" class="tabs-content-fill px-base pt-tight pb-base">
        <RoleDataRulePanel v-if="props.dataRules" :role="props.role" :ctx="props.dataRules" />
      </TabsContent>

      <TabsContent v-if="props.fieldRules" value="fieldRule" class="tabs-content-fill px-base pt-tight pb-base">
        <RoleFieldRulePanel :role="props.role" :ctx="props.fieldRules" />
      </TabsContent>

      <TabsContent value="user" class="tabs-content-fill px-base pt-tight pb-base">
        <slot name="user" :role="props.role" />
      </TabsContent>
    </Tabs>
  </section>
</template>
