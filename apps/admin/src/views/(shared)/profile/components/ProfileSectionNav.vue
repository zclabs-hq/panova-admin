<script setup lang="ts">
import type { SectionPickerGroup } from '@panova/framework/components/page'
import type { Component } from 'vue'
import type { ProfileBlockKey, ProfileSectionEntry, ProfileSectionKey } from '../shared'
import { ChevronRight, MailPlus, MonitorSmartphone, ShieldCheck, SlidersHorizontal, Stamp, UserRound } from '@lucide/vue'
import { SectionPicker } from '@panova/framework/components/page'
import { PlainButton } from '@panova/ui/components/ui-ext/plain-button'
import { cn } from '@panova/ui/lib/cn'
import { useViewport } from '@panova/utils/composables/useViewport'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

// 个人中心导航：宽屏左栏切换页面并展开当前页面的卡片，窄于 lg 时收成一个选择按钮
defineOptions({ name: 'ProfileSectionNav' })

const props = defineProps<{
  /** 当前展示的页面列表 */
  sections: readonly ProfileSectionEntry[]
  /** 当前选中的页面 */
  active: ProfileSectionKey
  /** 当前页面里高亮的卡片 */
  activeBlock: Nullable<ProfileBlockKey>
  /** 账号安全中尚未验证的邮箱和手机号数量 */
  unverifiedCount: number
  /** 在线的登录设备数量 */
  onlineDeviceCount: number
  /** 未过期待处理邀请的总数，尚未读取时为空 */
  pendingInvitationCount: number | undefined
}>()

const emit = defineEmits<{
  /** 目标页面 */
  select: [key: ProfileSectionKey]
  /** 目标卡片及其所在页面；窄屏浮层可以直接选别的页面的卡片 */
  selectBlock: [section: ProfileSectionKey, key: ProfileBlockKey]
}>()

const { t } = useI18n()

/** 向读屏软件说明计数的含义，查询成功前不读出零条 */
const invitationCountLabel = computed(() => props.pendingInvitationCount == null
  ? ''
  : t('page.profile.nav.pendingInvitations', { count: props.pendingInvitationCount }))

/** 页面图标固定映射 */
const SECTION_ICONS: Record<ProfileSectionKey, Component> = {
  profile: UserRound,
  invitations: MailPlus,
  approval: Stamp,
  security: ShieldCheck,
  devices: MonitorSmartphone,
  preferences: SlidersHorizontal,
}

/** 浮层选项回传的位置：页面，或页面里的卡片 */
interface ProfilePickerTarget {
  section: ProfileSectionKey
  block?: ProfileBlockKey
}

/**
 * 窄屏浮层的分组：有卡片的页面以页面名作标题列出卡片，相邻的无卡片页面合成一组直接列出
 *
 * @param sections 当前展示的页面列表
 * @param active 当前页面
 * @param activeBlock 当前卡片
 * @returns 浮层分组
 */
function buildPickerGroups(
  sections: readonly ProfileSectionEntry[],
  active: ProfileSectionKey,
  activeBlock: Nullable<ProfileBlockKey>,
): SectionPickerGroup<ProfilePickerTarget>[] {
  return sections.reduce<SectionPickerGroup<ProfilePickerTarget>[]>((groups, item) => {
    // 1. 含二级卡片的页面以页面名作为分组标题列出各卡片
    if (item.blocks.length > 0) {
      groups.push({
        key: item.key,
        title: t(item.labelKey),
        options: item.blocks.map(block => ({
          key: block.key,
          label: t(block.labelKey),
          value: { section: item.key, block: block.key },
          current: active === item.key && activeBlock === block.key,
          currentKind: 'location',
        })),
      })
      return groups
    }

    // 2. 无二级卡片的页面合并到相邻无标题分组中直接列出
    const option = {
      key: item.key,
      label: t(item.labelKey),
      value: { section: item.key },
      current: active === item.key,
    }

    const previousGroup = groups.at(-1)

    if (previousGroup != null && previousGroup.title == null) {
      previousGroup.options.push(option)
    }
    else {
      groups.push({
        key: item.key,
        options: [option],
      })
    }
    return groups
  }, [])
}

/** 宽屏左栏常开，窄屏收成按钮 */
const { isCompact } = useViewport()

/** 窄屏浮层的分组 */
const pickerGroups = computed(() => buildPickerGroups(props.sections, props.active, props.activeBlock))

/** 当前页面，窄屏按钮显示它的名称 */
const activeSection = computed(() => props.sections.find(item => item.key === props.active) ?? props.sections[0]!)

/** 当前页面里高亮的卡片，窄屏按钮在页面名称后显示 */
const activeBlockEntry = computed(() => activeSection.value.blocks.find(block => block.key === props.activeBlock) ?? null)

/**
 * 一级项的选中样式：有二级项的页面把底色让给二级项，自身只加深文字
 *
 * @param key 页面标识
 * @param hasBlocks 页面是否列出二级项
 * @returns 一级项按钮的类名
 */
function sectionClass(key: ProfileSectionKey, hasBlocks: boolean) {
  if (props.active !== key)
    return 'profile-nav-idle text-muted-foreground hover:bg-accent hover:text-foreground'
  return hasBlocks
    ? 'font-medium text-foreground hover:bg-accent'
    : 'bg-selection font-medium text-selection-foreground'
}

/**
 * 浮层选中后切换页面或定位卡片
 *
 * @param target 选中的位置
 */
function selectTarget(target: ProfilePickerTarget) {
  if (target.block)
    emit('selectBlock', target.section, target.block)
  else
    emit('select', target.section)
}
</script>

<template>
  <div>
    <span role="status" aria-atomic="true" class="sr-only">{{ invitationCountLabel }}</span>
    <!-- 宽屏：竖排，当前页面展开二级项 -->
    <nav v-if="!isCompact" :aria-label="t('page.profile.navLabel')" class="col gap-0.5">
      <template v-for="item in props.sections" :key="item.key">
        <PlainButton
          :aria-current="props.active === item.key ? 'page' : undefined"
          :aria-expanded="item.blocks.length > 0 ? props.active === item.key : undefined"
          :class="cn(
            'row h-control-spacious w-full min-w-0 cursor-pointer gap-tight rounded-md px-tight text-left text-sm transition-colors',
            sectionClass(item.key, item.blocks.length > 0),
          )"
          @click="emit('select', item.key)"
        >
          <component :is="SECTION_ICONS[item.key]" class="size-4 shrink-0" />
          <span class="flex-1 truncate">{{ t(item.labelKey) }}</span>
          <span
            v-if="item.key === 'devices' && props.onlineDeviceCount > 0"
            class="shrink-0 text-caption-muted"
          >
            {{ t('page.profile.nav.deviceCount', { count: props.onlineDeviceCount }) }}
          </span>
          <span
            v-if="item.key === 'invitations' && (props.pendingInvitationCount ?? 0) > 0"
            class="shrink-0 rounded-full bg-selection px-tight text-xs font-medium text-selection-foreground"
          >
            <span aria-hidden="true">{{ props.pendingInvitationCount }}</span>
            <span class="sr-only">{{ invitationCountLabel }}</span>
          </span>
          <span
            v-if="item.key === 'security' && props.unverifiedCount > 0"
            aria-hidden="true"
            class="size-1.5 shrink-0 rounded-full bg-warning"
          />
          <ChevronRight
            v-if="item.blocks.length > 0"
            aria-hidden="true"
            :class="cn('size-3.5 shrink-0 text-muted-foreground transition-transform', props.active === item.key && 'rotate-90')"
          />
        </PlainButton>

        <!-- 二级项与一级文字左对齐，只在当前页面展开；用网格行高过渡做展开收起，收起时不可聚焦 -->
        <div
          v-if="item.blocks.length > 0"
          :inert="props.active !== item.key"
          :class="cn(
            'grid transition-[grid-template-rows,opacity] duration-200 ease-out motion-reduce:transition-none',
            props.active === item.key ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0',
          )"
        >
          <div class="col min-h-0 gap-0.5 overflow-hidden">
            <PlainButton
              v-for="block in item.blocks"
              :key="block.key"
              :aria-current="props.activeBlock === block.key ? 'location' : undefined"
              :class="cn(
                'row h-control w-full shrink-0 cursor-pointer rounded-md pr-tight pl-shell text-left text-sm transition-colors',
                props.activeBlock === block.key
                  ? 'option-row-selected'
                  : 'profile-nav-idle text-muted-foreground hover:bg-accent hover:text-foreground',
              )"
              @click="emit('selectBlock', item.key, block.key)"
            >
              <span class="truncate">{{ t(block.labelKey) }}</span>
            </PlainButton>
          </div>
        </div>
      </template>
    </nav>

    <!-- 窄屏：一行按钮显示当前页面和卡片，点开后在浮层里切换 -->
    <SectionPicker
      v-else
      :groups="pickerGroups"
      :parent="activeBlockEntry ? t(activeSection.labelKey) : undefined"
      :current="t(activeBlockEntry?.labelKey ?? activeSection.labelKey)"
      :nav-label="t('page.profile.navLabel')"
      @select="selectTarget"
    >
      <template #trigger-suffix>
        <span
          v-if="props.unverifiedCount > 0"
          aria-hidden="true"
          class="size-1.5 shrink-0 rounded-full bg-warning"
        />
      </template>
      <template #option-suffix="{ option }">
        <span
          v-if="!option.value.block && option.value.section === 'devices' && props.onlineDeviceCount > 0"
          class="shrink-0 text-caption-muted"
        >
          {{ t('page.profile.nav.deviceCount', { count: props.onlineDeviceCount }) }}
        </span>
        <span
          v-if="!option.value.block && option.value.section === 'invitations' && (props.pendingInvitationCount ?? 0) > 0"
          class="shrink-0 rounded-full bg-selection px-tight text-xs font-medium text-selection-foreground"
        >
          <span aria-hidden="true">{{ props.pendingInvitationCount }}</span>
          <span class="sr-only">{{ invitationCountLabel }}</span>
        </span>
        <span
          v-if="!option.value.block && option.value.section === 'security' && props.unverifiedCount > 0"
          aria-hidden="true"
          class="size-1.5 shrink-0 rounded-full bg-warning"
        />
      </template>
    </SectionPicker>
  </div>
</template>

<style scoped>
/* 二级目录只在浅色主题下用导航文字层次，深色主题下保持自己的类名 */
:root:not(.dark) .profile-nav-idle:not(:hover):not(:active),
:root:not(.dark) .profile-nav-idle:not(:hover):not(:active) > svg {
  color: var(--navigation-foreground);
}
</style>
