<script setup lang="ts">
import type { OAuthAuthorizeResult, OAuthIdentityType } from '@panova/framework/service/api'
import { ExternalLink, LoaderCircle, QrCode, RefreshCw, ShieldCheck } from '@lucide/vue'
import { useOAuthQrEmbed } from '@panova/framework/composables/business/useOAuthQrEmbed'
import { IDENTITY_TYPE } from '@panova/framework/enums'
import { Button } from '@panova/ui/components/ui/button'
import { Separator } from '@panova/ui/components/ui/separator'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { useElementSize } from '@vueuse/core'
import { computed, toRef, useId, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'

// 授权区域与微信展示模式切换，获取参数和提交结果由调用方处理
defineOptions({ name: 'OAuthAuthorizationPanel' })

const props = defineProps<{
  /** 当前扫码平台 */
  identityType: OAuthIdentityType
  /** 当前授权参数 */
  authorization: Nullable<OAuthAuthorizeResult>
  /** 正在获取授权参数 */
  fetching?: boolean
  /** 授权参数已到期 */
  expired?: boolean
  /** 获取参数失败的提示 */
  errorMessage?: string
  /** 是否已同意协议；未同意时不获取二维码 */
  agreed: boolean
  /** 是否正在提交登录 */
  loading?: boolean
  /** 由调用方接管外框内的状态遮罩，保持切换期间外框高度不变 */
  overlayActive?: boolean
}>()

const emit = defineEmits<{
  /** 重新获取授权参数 */
  reload: []
  /** 前往官方授权页 */
  navigate: [url: string]
  /** 组件在页面内返回授权码 */
  authCode: [code: string, state: string]
}>()

/** 调用方自定义的状态遮罩与底部说明 */
defineSlots<{
  /** 在 overlayActive 为 true 时覆盖在扫码框上方 */
  overlay?: () => unknown
  /** 在 overlayActive 为 true 时替换底部提示行，沿用固定高度避免跳动 */
  footer?: () => unknown
}>()

const { t } = useI18n()

/** 微信扫码模式，默认允许官方快速登录 */
const { state: scanOnly, toggle: toggleScanOnly } = useBoolean()

/** 显示二维码的元素 ID，转换后供平台组件使用 */
const containerId = `oauth-frame-${useId().replaceAll(/\W/g, '')}`

/** 平台名称 */
const platform = computed(() => t(`auth.oauth.platform.${props.identityType}`))

/** 当前授权参数 */
const authorization = toRef(props, 'authorization')

/** 嵌入的二维码 */
const { status } = useOAuthQrEmbed({
  containerId,
  authorization,
  scanOnly,
  onNavigate: url => emit('navigate', url),
  onAuthCode: (code, state) => emit('authCode', code, state),
})

/** 二维码上方的遮罩：未同意协议、加载、失败或到期时显示 */
const overlay = computed<Nullable<'consent' | 'loading' | 'error' | 'expired' | 'failed'>>(() => {
  if (!props.agreed)
    return 'consent'
  if (props.loading || props.fetching || status.value === 'loading')
    return 'loading'
  if (props.errorMessage)
    return 'error'
  if (props.expired)
    return 'expired'
  if (status.value === 'failed')
    return status.value
  return authorization.value ? null : 'loading'
})

/** 是否展示跳转平台授权页的兜底入口 */
const showFallback = computed(() =>
  Boolean(authorization.value?.authorizeUrl && status.value === 'ready' && !props.expired),
)

/** 扫码外框节点，用于按当前字号档位下的实际渲染尺寸计算缩放比例 */
const frameRef = useTemplateRef<HTMLElement>('frame')

/** 外框内容区实际宽高（不含边框） */
const { width: frameWidth, height: frameHeight } = useElementSize(frameRef)

/** 各平台官方内嵌组件的原生渲染尺寸 */
const nativeSize = computed(() => {
  if (props.identityType === IDENTITY_TYPE.WECOM)
    return { width: 320, height: 400 }
  if (props.identityType === IDENTITY_TYPE.WECHAT)
    return { width: 300, height: 400 }
  return { width: 300, height: 300 }
})

/** 按平台官方组件宽高比设置外框尺寸，高度沿用间距标度随字号档位缩放 */
const frameSizeClass = computed(() => {
  if (props.identityType === IDENTITY_TYPE.WECOM)
    return 'h-48 aspect-4/5'
  if (props.identityType === IDENTITY_TYPE.WECHAT)
    return 'h-48 aspect-3/4'
  return 'size-48'
})

/** 让官方组件按原生尺寸渲染后居中并等比缩入外框 */
const mountStyle = computed(() => {
  const { width, height } = nativeSize.value

  const ratio = frameWidth.value > 0 && frameHeight.value > 0
    ? Math.min(frameWidth.value / width, frameHeight.value / height)
    : 0

  return {
    width: `${width}px`,
    height: `${height}px`,
    transform: `translate(-50%, -50%) scale(${ratio})`,
  }
})

/** 切换时复用有效参数，到期后由业务流程重新获取 */
function handleToggleMode() {
  if (props.loading || props.fetching)
    return
  if (props.expired)
    emit('reload')
  toggleScanOnly()
}

/** 重新获取授权参数 */
function handleReload() {
  emit('reload')
}

/** 前往平台授权页扫码 */
function handleLeave() {
  if (authorization.value?.authorizeUrl)
    emit('navigate', authorization.value.authorizeUrl)
}
</script>

<template>
  <div class="col items-center gap-tight">
    <div
      ref="frame"
      class="relative overflow-hidden rounded-lg border bg-background"
      :class="frameSizeClass"
    >
      <div :id="containerId" class="absolute top-1/2 left-1/2 row-center" :style="mountStyle" />

      <div
        v-if="props.overlayActive || overlay"
        role="status"
        class="absolute inset-0 col items-center justify-center gap-tight bg-background p-tight text-center"
      >
        <slot v-if="props.overlayActive" name="overlay" />
        <template v-else-if="overlay === 'consent'">
          <ShieldCheck class="size-8 text-muted-foreground" aria-hidden="true" />
          <p class="text-caption-muted">
            {{ t('auth.oauth.consentFirst') }}
          </p>
        </template>
        <LoaderCircle v-else-if="overlay === 'loading'" class="size-6 text-muted-foreground motion-safe:animate-spin" :aria-label="t('auth.oauth.loading')" />
        <template v-else-if="overlay === 'error' || overlay === 'expired'">
          <p class="text-caption-muted">
            {{ overlay === 'error' ? props.errorMessage : t('auth.oauth.expired') }}
          </p>
          <Button type="button" variant="outline" size="sm" @click="handleReload">
            <RefreshCw class="size-4" aria-hidden="true" />
            {{ t('auth.oauth.reload') }}
          </Button>
        </template>
        <template v-else>
          <QrCode class="size-8 text-muted-foreground" aria-hidden="true" />
          <p class="text-caption-muted">
            {{ t('auth.oauth.embedFailed', { platform }) }}
          </p>
          <Button type="button" size="sm" @click="handleLeave">
            <ExternalLink class="size-4" aria-hidden="true" />
            {{ t('auth.oauth.goAuthorize', { platform }) }}
          </Button>
        </template>
      </div>
    </div>

    <div class="row-center h-5 gap-tight">
      <slot v-if="props.overlayActive" name="footer" />
      <template v-else>
        <Button
          v-if="props.identityType === IDENTITY_TYPE.WECHAT"
          type="button"
          variant="link"
          size="sm"
          class="h-auto p-0 text-xs leading-none font-normal text-primary"
          :disabled="!props.agreed || props.loading || props.fetching"
          @click="handleToggleMode"
        >
          {{ t(scanOnly ? 'auth.oauth.switchQuick' : 'auth.oauth.switchScan') }}
        </Button>
        <Separator
          v-if="props.identityType === IDENTITY_TYPE.WECHAT && showFallback"
          orientation="vertical"
          class="h-3!"
        />
        <Button
          v-if="showFallback"
          type="button"
          variant="link"
          size="sm"
          class="h-auto p-0 text-xs leading-none font-normal text-muted-foreground hover:text-foreground"
          @click="handleLeave"
        >
          {{ t(props.identityType === IDENTITY_TYPE.WECHAT ? 'auth.oauth.goAuthorize' : 'auth.oauth.fallback', { platform }) }}
        </Button>
      </template>
    </div>
  </div>
</template>
