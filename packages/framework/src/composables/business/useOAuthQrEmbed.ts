import type { OAuthAuthorizeResult } from '@panova/framework/service/api'
import type { Ref } from 'vue'
import { useIsDark } from '@panova/framework/composables/useTheme'
import { IDENTITY_TYPE } from '@panova/framework/enums'
import { useEventListener, useScriptTag } from '@vueuse/core'
import { onScopeDispose, ref, watch } from 'vue'

/** 企业微信网页扫码组件，加载后挂在 window.ww */
const WECOM_LOGIN_SDK = 'https://wwcdn.weixin.qq.com/node/open/js/wecom-jssdk-2.3.4.js'

/** 飞书网页扫码组件，加载后挂在 window.QRLogin */
const FEISHU_QR_SDK = 'https://lf-package-cn.feishucdn.com/obj/feishu-static/lark/passport/qrcode/LarkSSOSDKWebQRCode-1.0.3.js'

/** 钉钉内嵌二维码组件，加载后挂在 window.DTFrameLogin */
const DINGTALK_QR_SDK = 'https://g.alicdn.com/dingding/h5-dingtalk-login/0.21.0/ddlogin.js'

/** 微信官方登录组件，保留 href 定制样式的能力 */
const WECHAT_LOGIN_SDK = 'https://res.wx.qq.com/connect/zh_CN/htmledition/js/wxLogin.js'

/** 二维码区域的边长，钉钉要求不小于 280 */
const OAUTH_QR_FRAME_SIZE = 300

/** 二维码区域的状态：无授权参数、加载组件中、已显示或加载失败 */
export type OAuthQrEmbedStatus = 'idle' | 'loading' | 'ready' | 'failed'

/** 企业微信 createWWLoginPanel 返回的面板实例 */
interface WeComLoginPanel {
  unmount?: () => void
}

/** 企业微信内嵌组件在页面内返回的授权结果 */
interface WeComLoginResult {
  code: string
  state?: string
}

/** 企业微信 Web 登录组件的配置参数 */
interface WeComLoginOptions {
  el: string
  params: {
    login_type: 'CorpApp'
    appid: string
    agentid: string
    redirect_uri: string
    state: string
    redirect_type: 'callback'
    panel_size: 'small'
    lang: 'zh' | 'en'
  }
  onLoginSuccess: (result: WeComLoginResult) => void
  onLoginFail: () => void
}

/** 飞书 QRLogin 返回的实例，用于核对扫码后收到的消息 */
interface FeishuQrLogin {
  matchOrigin: (origin: string) => boolean
  matchData: (data: unknown) => boolean
}

/** 钉钉 DTFrameLogin 在页面内返回的授权结果 */
interface DingTalkLoginResult {
  redirectUrl: string
  authCode: string
  state: string
}

/** 微信官方组件的参数，onCleanup 由组件写入，用于移除自身消息监听 */
interface WeChatLoginOptions {
  id: string
  appid: string
  scope: string
  redirect_uri: string
  state: string
  self_redirect: false
  href: string
  fast_login?: 0
  color_scheme: 'light' | 'dark'
  onCleanup?: () => void
}

declare global {
  /** 各平台组件挂在 window 上的入口 */
  interface Window {
    ww?: {
      createWWLoginPanel?: (options: WeComLoginOptions) => WeComLoginPanel
    }
    WxLogin?: new (options: WeChatLoginOptions) => object
    QRLogin?: (options: { id: string, goto: string, width: string, height: string, style: string }) => FeishuQrLogin
    DTFrameLogin?: (
      frame: { id: string, width: number, height: number },
      params: Record<string, string>,
      onSuccess: (result: DingTalkLoginResult) => void,
      onFail: (message: string) => void,
    ) => void
  }
}

/** 嵌入二维码的选项 */
export interface OAuthQrEmbedOptions {
  /** 显示二维码的元素 ID，平台组件按此 ID 查找 */
  containerId: string
  /** 当前授权参数，为空时清除二维码 */
  authorization: Readonly<Ref<Nullable<OAuthAuthorizeResult>>>
  /** 微信扫码模式，默认交给官方组件决定是否使用快速登录 */
  scanOnly: Readonly<Ref<boolean>>
  /** 需要离开页面前往平台时调用，例如飞书扫码确认后 */
  onNavigate: (url: string) => void
  /** 在页面内收到授权码时调用，例如钉钉扫码确认后 */
  onAuthCode: (code: string, state: string) => void
}

/**
 * 判断飞书扫码后发来的消息是否带有临时授权码
 *
 * @param data 消息内容
 * @returns 带有字符串 tmp_code 时为 true
 */
function hasTmpCode(data: unknown): data is { tmp_code: string } {
  return typeof data === 'object' && data !== null && 'tmp_code' in data && typeof data.tmp_code === 'string'
}

/**
 * 按需嵌入企业微信、飞书、钉钉或微信官方授权区域，失败时允许前往授权页
 *
 * @param options 容器、授权参数和两种完成方式的回调
 * @returns 二维码区域的状态
 */
export function useOAuthQrEmbed(options: OAuthQrEmbedOptions) {
  /** 二维码区域的状态 */
  const status = ref<OAuthQrEmbedStatus>('idle')

  /** 明暗变化时重新创建官方区域，iframe 不继承父页面主题 */
  const isDark = useIsDark()

  /** 使切换前尚未完成的脚本加载失效 */
  let generation = 0

  /** 企业微信当前挂载的面板实例 */
  let wecomPanel: Nullable<WeComLoginPanel> = null

  /** 企业微信组件脚本 */
  const wecomScript = useScriptTag(WECOM_LOGIN_SDK, undefined, { manual: true })

  /** 微信组件写入的清理入口 */
  let wechatOptions: Nullable<WeChatLoginOptions> = null

  /** 微信组件脚本 */
  const wechatScript = useScriptTag(WECHAT_LOGIN_SDK, undefined, { manual: true })

  /** 当前显示的飞书二维码实例，用于核对消息来源 */
  let feishuQr: Nullable<FeishuQrLogin> = null

  /** 飞书组件脚本 */
  const feishuScript = useScriptTag(FEISHU_QR_SDK, undefined, { manual: true })

  /** 钉钉组件脚本 */
  const dingTalkScript = useScriptTag(DINGTALK_QR_SDK, undefined, { manual: true })

  /** 清空容器里上一次嵌入的二维码 */
  function clearQrFrame() {
    wecomPanel?.unmount?.()
    wecomPanel = null
    wechatOptions?.onCleanup?.()
    wechatOptions = null
    feishuQr = null
    document.getElementById(options.containerId)?.replaceChildren()
  }

  /**
   * 嵌入企业微信二维码，使用 callback 模式在页面内返回授权码
   *
   * @param authorization 授权参数
   * @param isStale 当前加载是否已失效
   */
  async function mountWeCom(authorization: OAuthAuthorizeResult, isStale: () => boolean) {
    await wecomScript.load()
    if (isStale())
      return

    const createPanel = window.ww?.createWWLoginPanel

    if (!createPanel || !authorization.authorizeUrl)
      throw new Error('WWLoginPanel unavailable')

    const params = new URL(authorization.authorizeUrl).searchParams

    const lang = document.documentElement.lang.toLowerCase().startsWith('en')
      ? 'en'
      : 'zh'

    wecomPanel = createPanel({
      el: `#${options.containerId}`,
      params: {
        login_type: 'CorpApp',
        appid: params.get('appid') ?? '',
        agentid: params.get('agentid') ?? '',
        redirect_uri: params.get('redirect_uri') ?? '',
        state: params.get('state') ?? authorization.state,
        redirect_type: 'callback',
        panel_size: 'small',
        lang,
      },
      onLoginSuccess: (result) => {
        if (!isStale() && result.code)
          options.onAuthCode(result.code, result.state ?? authorization.state)
      },
      onLoginFail: () => {
        if (!isStale())
          status.value = 'failed'
      },
    })
  }

  /**
   * 嵌入飞书二维码
   *
   * @param authorization 授权参数
   * @param isStale 当前加载是否已失效
   */
  async function mountFeishu(authorization: OAuthAuthorizeResult, isStale: () => boolean) {
    await feishuScript.load()
    if (isStale())
      return

    const qrLogin = window.QRLogin

    if (!qrLogin)
      throw new Error('QRLogin unavailable')
    feishuQr = qrLogin({
      id: options.containerId,
      goto: authorization.authorizeUrl ?? '',
      width: String(OAUTH_QR_FRAME_SIZE),
      height: String(OAUTH_QR_FRAME_SIZE),
      style: `width:${OAUTH_QR_FRAME_SIZE}px;height:${OAUTH_QR_FRAME_SIZE}px;border:0;overflow:hidden`,
    })
  }

  /**
   * 嵌入钉钉二维码，参数从授权页地址中读取
   *
   * @param authorization 授权参数
   * @param isStale 当前加载是否已失效
   */
  async function mountDingTalk(authorization: OAuthAuthorizeResult, isStale: () => boolean) {
    await dingTalkScript.load()
    if (isStale())
      return

    const frameLogin = window.DTFrameLogin

    if (!frameLogin)
      throw new Error('DTFrameLogin unavailable')

    const params = new URL(authorization.authorizeUrl ?? '').searchParams

    frameLogin(
      { id: options.containerId, width: OAUTH_QR_FRAME_SIZE, height: OAUTH_QR_FRAME_SIZE },
      {
        // 钉钉组件要求回调地址编码后传入
        redirect_uri: encodeURIComponent(params.get('redirect_uri') ?? ''),
        client_id: params.get('client_id') ?? '',
        scope: params.get('scope') ?? 'openid',
        response_type: params.get('response_type') ?? 'code',
        state: params.get('state') ?? authorization.state,
        prompt: params.get('prompt') ?? 'consent',
      },
      (result) => {
        if (!isStale())
          options.onAuthCode(result.authCode, result.state)
      },
      () => {
        if (!isStale())
          status.value = 'failed'
      },
    )
  }

  /**
   * 嵌入微信官方区域，不检测本地微信，扫码模式仅向前端组件传 fast_login
   *
   * @param authorization 授权参数
   * @param isStale 当前加载是否已失效
   */
  async function mountWeChat(authorization: OAuthAuthorizeResult, isStale: () => boolean) {
    await wechatScript.load()
    if (isStale())
      return

    const WxLogin = window.WxLogin

    if (!WxLogin || !authorization.authorizeUrl)
      throw new Error('WxLogin unavailable')

    const params = new URL(authorization.authorizeUrl).searchParams

    // 同源的公开 HTTPS 样式地址，随前端基础路径部署
    const href = new URL(`${import.meta.env.BASE_URL}wechat-login${isDark.value ? '-dark' : ''}.css`, window.location.origin)

    if (href.protocol !== 'https:')
      throw new Error('WxLogin CSS requires HTTPS')
    wechatOptions = {
      id: options.containerId,
      appid: params.get('appid') ?? '',
      scope: params.get('scope') ?? 'snsapi_login',
      redirect_uri: encodeURIComponent(params.get('redirect_uri') ?? ''),
      state: authorization.state,
      self_redirect: false,
      href: encodeURIComponent(href.href),
      color_scheme: isDark.value ? 'dark' : 'light',
      ...(options.scanOnly.value
        ? { fast_login: 0 }
        : {}),
    }
    // 官方构造器写入 iframe 和 onCleanup，没有需保存的实例方法
    // eslint-disable-next-line no-new -- 官方组件通过参数对象提供清理入口
    new WxLogin(wechatOptions)
  }

  /**
   * 按平台嵌入二维码；授权参数在加载组件期间又变化时放弃本次结果
   *
   * @param authorization 授权参数，为空时只清除
   */
  async function mount(authorization: Nullable<OAuthAuthorizeResult>) {
    // 1. 清理旧组件，并使尚未完成的加载和回调失效
    const current = ++generation

    /** 组件被替换或作用域销毁后放弃加载和回调 */
    const isStale = () => current !== generation

    clearQrFrame()
    if (!authorization) {
      status.value = 'idle'
      return
    }

    // 2. 加载对应平台的组件，只允许当前加载更新状态
    status.value = 'loading'
    try {
      if (authorization.identityType === IDENTITY_TYPE.WECOM)
        await mountWeCom(authorization, isStale)
      else if (authorization.identityType === IDENTITY_TYPE.FEISHU)
        await mountFeishu(authorization, isStale)
      else if (authorization.identityType === IDENTITY_TYPE.WECHAT)
        await mountWeChat(authorization, isStale)
      else
        await mountDingTalk(authorization, isStale)
      if (!isStale() && status.value === 'loading')
        status.value = 'ready'
    }
    catch {
      if (!isStale())
        status.value = 'failed'
    }
  }

  // 容器渲染后再嵌入，平台组件按 ID 查找容器
  watch([options.authorization, options.scanOnly, isDark], ([authorization]) => void mount(authorization), { immediate: true, flush: 'post' })

  onScopeDispose(() => {
    generation++
    clearQrFrame()
  })

  // 飞书扫码确认后发来临时授权码，核对来源后跳转到授权页地址完成授权
  useEventListener(window, 'message', (event: MessageEvent) => {
    const authorization = options.authorization.value

    if (!feishuQr || !authorization || !feishuQr.matchOrigin(event.origin) || !feishuQr.matchData(event.data) || !hasTmpCode(event.data))
      return
    options.onNavigate(`${authorization.authorizeUrl}&tmp_code=${encodeURIComponent(event.data.tmp_code)}`)
  })

  return { status }
}
