<script setup lang="ts">
import type { ComponentPublicInstance } from 'vue'
import type { ProfileEditableSurface } from './composables/useProfileLeaveGuard'
import type { ProfileBlockKey, ProfileSectionKey } from './shared'
import { RotateCcw } from '@lucide/vue'
import { ConfirmDialog } from '@panova/framework/components/form'
import { PageMain } from '@panova/framework/components/page'
import { AppearanceSection, LayoutSection, NavigationSection, TopbarSection } from '@panova/framework/components/preferences'
import { useTourHost } from '@panova/framework/components/tour'
import { TOUR_ANCHOR } from '@panova/framework/constants/tour'
import { isLoginSessionActive } from '@panova/framework/enums'
import { useAppStore } from '@panova/framework/stores/app'
import { PluginSlot, useCapability } from '@panova/kit'
import { Button } from '@panova/ui/components/ui/button'
import { until } from '@vueuse/core'
import { computed, ref, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import ProfileAssignmentsCard from './components/ProfileAssignmentsCard.vue'
import ProfileBasicCard from './components/ProfileBasicCard.vue'
import ProfileIdentityDialog from './components/ProfileIdentityDialog.vue'
import ProfileInvitationsCard from './components/ProfileInvitationsCard.vue'
import ProfileLoginMethodsCard from './components/ProfileLoginMethodsCard.vue'
import ProfileLoginSessionsCard from './components/ProfileLoginSessionsCard.vue'
import ProfilePasswordDialog from './components/ProfilePasswordDialog.vue'
import ProfileSectionCard from './components/ProfileSectionCard.vue'
import ProfileSectionNav from './components/ProfileSectionNav.vue'
import ProfileSignatureCard from './components/ProfileSignatureCard.vue'
import ProfileSignatureDialog from './components/ProfileSignatureDialog.vue'
import ProfileSummaryCard from './components/ProfileSummaryCard.vue'
import ProfileTimeZoneCard from './components/ProfileTimeZoneCard.vue'
import { useProfileInvitations } from './composables/useProfileInvitations'
import { useProfileLeaveGuard } from './composables/useProfileLeaveGuard'
import { useProfilePage } from './composables/useProfilePage'
import { useProfileSections } from './composables/useProfileSections'
import { useProfileSignature } from './composables/useProfileSignature'
import { useProfileTimeZone } from './composables/useProfileTimeZone'
import { PROFILE_SECTIONS } from './shared'

// 个人中心页
defineOptions({ name: 'Profile' })

const { t } = useI18n()

/** 提供当前偏好和时区展示值 */
const appStore = useAppStore()

/** 名片、资料、登录方式、登录设备和归属信息 */
const profile = useProfilePage()

/** 时区选项与保存状态 */
const timeZone = useProfileTimeZone()

/** 审批工作流能力；未启用工作流时隐藏个人中心的审批设置与签名 */
const approvalCapability = useCapability('plugin:approval')

/** 是否具备审批工作流能力 */
const approvalEnabled = computed(() => Boolean(approvalCapability.value))

/** 当前展示的个人中心导航分区 */
const visibleSections = computed(() => PROFILE_SECTIONS.filter(item => item.key !== 'approval' || approvalEnabled.value))

/** 当前分区的滚动容器，各分区在宽屏和窄屏下都在卡片内滚动 */
const scrollRegion = ref<Nullable<HTMLElement>>(null)

/** 左侧导航与右侧页面的切换，以及页内卡片的滚动联动 */
const sections = useProfileSections(scrollRegion, visibleSections)

/** 进入个人中心时读取待处理邀请数，打开「我的邀请」后再读列表 */
const invitations = useProfileInvitations(computed(() => sections.activeSection.value === 'invitations'))

/** 我的签名，具备审批工作流能力且进入审批设置时读取 */
const signature = useProfileSignature(computed(() => approvalEnabled.value && sections.activeSection.value === 'approval'))

/** 基础资料卡片公开的未保存状态 */
const basicSurface = ref<Nullable<ComponentPublicInstance & ProfileEditableSurface>>(null)

/** 离开保护与偏好重置操作 */
const { dirtyLeaveOpen, confirmLeave, handleResetPreferences, handleDirtyStay, handleDirtyDiscard } = useProfileLeaveGuard(basicSurface)

/** 当前页面的导航项，提供读屏用的页面标题 */
const currentSection = computed(() => visibleSections.value.find(item => item.key === sections.activeSection.value) ?? visibleSections.value[0]!)

/** 在线的登录设备数量，显示在导航上 */
const onlineDeviceCount = computed(() => profile.loginSessions.sessions.value.filter(session => isLoginSessionActive(session.status)).length)

/**
 * 切换页面；个人资料有未保存修改时先确认
 *
 * @param key 目标页面
 */
async function handleSelectSection(key: ProfileSectionKey) {
  if (key === sections.activeSection.value)
    return
  if (await confirmLeave())
    sections.selectSection(key)
}

/**
 * 定位到某个页面里的卡片；在别的页面时先切换页面，个人资料有未保存修改时先确认
 *
 * @param section 卡片所在页面
 * @param block 目标卡片
 */
async function handleSelectBlock(section: ProfileSectionKey, block: ProfileBlockKey) {
  if (section === sections.activeSection.value) {
    sections.selectBlock(block)
    return
  }
  if (await confirmLeave())
    sections.selectSectionBlock(section, block)
}

/** 分区过渡结束、导航设置挂载后才显示导航设置导览的第一步 */
const navigationSettings = useTemplateRef<InstanceType<typeof NavigationSection>>('navigationSettings')

// 导航设置导览先切到偏好设置；个人资料有未保存修改且用户选择留下时放弃本次导览
useTourHost('navigation', async () => {
  await handleSelectSection('preferences')
  if (sections.activeSection.value !== 'preferences')
    return false

  await until(navigationSettings).toBeTruthy({ timeout: 2000 })
  return Boolean(navigationSettings.value)
})

/**
 * 登记页内卡片的根元素，返回模板 ref 回调
 *
 * @param key 卡片标识
 * @returns 模板 ref 回调
 */
function blockRef(key: ProfileBlockKey) {
  return (el: unknown) => sections.setBlockEl(key, el)
}
</script>

<template>
  <!-- 导航留在内容滚动区外；窄屏名片、导航和内容卡片使用相同间距，名片和导航最多占一半高度 -->
  <PageMain class="min-h-0">
    <div class="col min-h-0 w-full flex-1 gap-tight lg:grid lg:grid-cols-12 lg:grid-rows-[minmax(0,1fr)] lg:gap-base">
      <aside class="col min-h-0 min-w-0 shrink-0 gap-tight max-lg:max-h-1/2 lg:col-span-3 lg:overflow-y-auto">
        <ProfileSummaryCard :ctx="profile.summary" @go-security="handleSelectSection('security')" />
        <ProfileSectionNav
          class="shrink-0"
          :sections="visibleSections"
          :active="sections.activeSection.value"
          :active-block="sections.activeBlock.value"
          :unverified-count="profile.identities.unverifiedCount.value"
          :online-device-count="onlineDeviceCount"
          :pending-invitation-count="invitations.pendingCount.value"
          @select="handleSelectSection"
          @select-block="handleSelectBlock"
        />
      </aside>

      <!-- 切换页面时旧页面先淡出，新页面淡入并轻微上移；系统要求减少动态效果时直接切换 -->
      <Transition
        mode="out-in"
        enter-active-class="transition duration-200 ease-out motion-reduce:transition-none"
        enter-from-class="translate-y-1 opacity-0"
        leave-active-class="transition-opacity duration-150 ease-in motion-reduce:transition-none"
        leave-to-class="opacity-0"
      >
        <div :key="sections.activeSection.value" class="col min-h-0 min-w-0 flex-1 lg:col-span-9">
          <!-- 当前页面已在左侧导航高亮，标题只留给读屏软件作页面主标题 -->
          <h1 class="sr-only">
            {{ t(currentSection.labelKey) }}
          </h1>

          <!-- 每个页面只用一张大卡片，页内各节以浅分割线隔开；左右内边距放在卡片上，分割线与内容对齐，不贯穿卡片 -->
          <div ref="scrollRegion" class="scroll-y-fill min-w-0 divide-y divide-border/60 overscroll-contain rounded-lg surface-raised px-base">
            <!-- 个人资料：基本信息和组织归属 -->
            <template v-if="sections.activeSection.value === 'profile'">
              <div :ref="blockRef('basic')" class="scroll-mt-tight">
                <ProfileBasicCard ref="basicSurface" :ctx="profile.basic" />
              </div>
              <div :ref="blockRef('assignment')" class="scroll-mt-tight">
                <ProfileAssignmentsCard :ctx="profile.assignments" />
              </div>
            </template>

            <ProfileInvitationsCard
              v-else-if="sections.activeSection.value === 'invitations'"
              :ctx="invitations"
            />

            <!-- 审批设置：我的签名，审批代理等扩展能力由插件通过槽位挂载 -->
            <template v-else-if="sections.activeSection.value === 'approval' && approvalEnabled">
              <ProfileSignatureCard
                :ctx="signature"
                :signer-name="profile.summary.displayName.value"
                @draw="signature.handleOpenDialog"
              />
              <PluginSlot name="profile:approval" :slot-props="{ active: sections.activeSection.value === 'approval' }" />
            </template>

            <!-- 账号安全：账号密码、邮箱和手机号 -->
            <ProfileLoginMethodsCard
              v-else-if="sections.activeSection.value === 'security'"
              :identities="profile.identities"
              :account="profile.summary.user.value?.account ?? ''"
              @change-password="profile.password.handleOpenDialog"
              @open-dialog="profile.identities.handleOpenDialog"
            />

            <ProfileLoginSessionsCard v-else-if="sections.activeSection.value === 'devices'" :ctx="profile.loginSessions" />

            <!-- 偏好设置：修改后自动保存，时区在保存成功后生效 -->
            <template v-else>
              <div :ref="blockRef('timeZone')" class="scroll-mt-tight">
                <ProfileTimeZoneCard
                  :time-zone="appStore.settings.timeZone"
                  :options="timeZone.options.value"
                  :loading="timeZone.loading.value"
                  :saving="timeZone.saving.value"
                  :failed="timeZone.failed.value"
                  :can-query="timeZone.canQuery.value"
                  :can-save="timeZone.canSave.value"
                  @select="timeZone.handleTimeZoneSelect"
                  @open="timeZone.reload"
                  @retry="timeZone.reload"
                />
              </div>
              <div :ref="blockRef('appearance')" class="scroll-mt-tight">
                <ProfileSectionCard
                  :title="t('preferences.section.appearance')"
                  :description="t('page.profile.appearanceDesc')"
                >
                  <template #actions>
                    <Button type="button" variant="ghost" size="sm" @click="handleResetPreferences">
                      <RotateCcw class="size-4" />
                      {{ t('common.resetDefaults') }}
                    </Button>
                  </template>
                  <AppearanceSection :settings="appStore.settings" @update="appStore.applyPreferencePatch" />
                </ProfileSectionCard>
              </div>
              <div :ref="blockRef('navigation')" class="scroll-mt-tight">
                <ProfileSectionCard
                  :title="t('preferences.section.navigation')"
                  :description="t('page.profile.navigationDesc')"
                >
                  <NavigationSection ref="navigationSettings" :settings="appStore.settings" @update="appStore.applyPreferencePatch" />
                </ProfileSectionCard>
              </div>
              <div :ref="blockRef('layout')" class="scroll-mt-tight">
                <ProfileSectionCard
                  :title="t('preferences.section.layout')"
                  :description="t('page.profile.layoutDesc')"
                >
                  <LayoutSection :settings="appStore.settings" @update="appStore.applyPreferencePatch" />
                </ProfileSectionCard>
              </div>
              <div :ref="blockRef('topbar')" :data-tour="TOUR_ANCHOR.PROFILE_TOPBAR" class="scroll-mt-tight">
                <ProfileSectionCard
                  :title="t('preferences.section.topbar')"
                  :description="t('page.profile.topbarDesc')"
                >
                  <TopbarSection :settings="appStore.settings" @update="appStore.applyPreferencePatch" />
                </ProfileSectionCard>
              </div>
            </template>
          </div>
        </div>
      </Transition>
    </div>

    <ProfilePasswordDialog :ctx="profile.password" />
    <ProfileSignatureDialog
      v-if="approvalEnabled"
      :open="signature.dialogOpen.value"
      :saving="signature.saving.value"
      @update:open="open => !open && signature.handleCloseDialog()"
      @save="signature.handleSave"
    />
    <ProfileIdentityDialog :identities="profile.identities" :flow="profile.identityFlow" />

    <!-- 有未保存改动时切换页面或离开的二次确认 -->
    <ConfirmDialog
      :open="dirtyLeaveOpen"
      :title="t('page.profile.discardUnsavedTitle')"
      :message="t('page.profile.discardUnsavedMessage')"
      :destructive="false"
      :ok-text="t('page.profile.discardAndContinue')"
      :cancel-text="t('page.profile.keepEditing')"
      @update:open="(open) => { if (!open) handleDirtyStay() }"
      @confirm="handleDirtyDiscard"
      @cancel="handleDirtyStay"
    />
  </PageMain>
</template>
