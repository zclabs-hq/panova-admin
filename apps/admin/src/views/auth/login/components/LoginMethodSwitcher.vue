<script setup lang="ts">
import type { IdentityType } from '@panova/framework/service/api'
import type { Component } from 'vue'
import { KeyRound, Mail, Smartphone } from '@lucide/vue'
import { getOAuthPlatformMeta, IDENTITY_TYPE } from '@panova/framework/enums'
import { PlainButton } from '@panova/ui/components/ui-ext/plain-button'
import { Separator } from '@panova/ui/components/ui/separator'
import { Tooltip, TooltipContent, TooltipTrigger } from '@panova/ui/components/ui/tooltip'
import { cn } from '@panova/ui/lib/cn'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

// 登录方式图标行：左侧填表单的方式，竖线右侧是扫码平台，当前方式高亮，图标位置固定，只显示图标，悬停或键盘聚焦时用提示显示完整名称；选中后标题会换成该方式的名称
defineOptions({ name: 'LoginMethodSwitcher' })

const props = defineProps<{
  /** 填表单的方式，按从左到右的顺序 */
  formMethods: IdentityType[]
  /** 扫码平台，按从左到右的顺序 */
  oauthMethods: IdentityType[]
  /** 当前方式 */
  active: IdentityType
  /** 是否禁止切换，登录提交中为 true */
  disabled?: boolean
}>()

const emit = defineEmits<{
  /** 用户点击的方式 */
  (event: 'select', type: IdentityType): void
}>()

const { t } = useI18n()

/** 每种方式的图标和完整名称的文案 key；扫码平台的图标与个人中心共用 */
const METHOD_TILES: Record<IdentityType, { icon: Component, labelKey: string }> = {
  [IDENTITY_TYPE.ACCOUNT]: { icon: KeyRound, labelKey: 'auth.methodPasswordLabel' },
  [IDENTITY_TYPE.EMAIL]: { icon: Mail, labelKey: 'auth.methodEmailLabel' },
  [IDENTITY_TYPE.PHONE]: { icon: Smartphone, labelKey: 'auth.methodPhoneLabel' },
  [IDENTITY_TYPE.WECOM]: { icon: getOAuthPlatformMeta(IDENTITY_TYPE.WECOM).icon, labelKey: 'auth.oauth.methodLabel.WECOM' },
  [IDENTITY_TYPE.FEISHU]: { icon: getOAuthPlatformMeta(IDENTITY_TYPE.FEISHU).icon, labelKey: 'auth.oauth.methodLabel.FEISHU' },
  [IDENTITY_TYPE.DINGTALK]: { icon: getOAuthPlatformMeta(IDENTITY_TYPE.DINGTALK).icon, labelKey: 'auth.oauth.methodLabel.DINGTALK' },
  [IDENTITY_TYPE.WECHAT]: { icon: getOAuthPlatformMeta(IDENTITY_TYPE.WECHAT).icon, labelKey: 'auth.oauth.methodLabel.WECHAT' },
}

/** 两组方式，扫码平台为空时只有一组 */
const groups = computed(() => [props.formMethods, props.oauthMethods].filter(group => group.length > 0))
</script>

<template>
  <div class="col gap-base">
    <div class="row gap-base">
      <Separator class="flex-1" />
      <span class="text-caption-muted">{{ t('auth.chooseMethod') }}</span>
      <Separator class="flex-1" />
    </div>
    <!-- 圆圈不小于 size-10，图标之间按单元间升一档用 loose -->
    <div role="group" class="row-center gap-loose" :aria-label="t('auth.chooseMethod')">
      <template v-for="(group, index) in groups" :key="index">
        <Separator v-if="index > 0" orientation="vertical" class="h-5!" />
        <Tooltip v-for="type in group" :key="type">
          <TooltipTrigger as-child>
            <PlainButton
              :aria-label="t(METHOD_TILES[type].labelKey)"
              :aria-pressed="type === props.active"
              :disabled="props.disabled"
              :class="cn(
                'row-center size-10 cursor-pointer rounded-full border transition-colors disabled:cursor-not-allowed disabled:opacity-60',
                type === props.active
                  ? 'border-primary bg-primary/10 text-primary'
                  : 'border-border bg-background text-muted-foreground hover:text-foreground',
              )"
              @click="type !== props.active && emit('select', type)"
            >
              <component :is="METHOD_TILES[type].icon" class="size-4.5" aria-hidden="true" />
            </PlainButton>
          </TooltipTrigger>
          <TooltipContent>{{ t(METHOD_TILES[type].labelKey) }}</TooltipContent>
        </Tooltip>
      </template>
    </div>
  </div>
</template>
