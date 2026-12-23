import type { MessageDeliveryResult, MessageTemplateResult, MessageTemplateSceneResult, MessageTemplateTestAddressParams } from '@panova/framework/service/api'
import type { SelectOption } from '@panova/ui/components/ui-ext/select'
import { MESSAGE_SEND_EXTERNAL_PERMISSION } from '@panova/framework/constants'
import { DIRECT_ADDRESS_MESSAGE_CHANNELS, IM_MESSAGE_CHANNELS, MESSAGE_CHANNEL, MESSAGE_VARIABLE_TYPE } from '@panova/framework/enums'
import { isMessageAddress } from '@panova/framework/lib/message-address'
import { toMemberOption } from '@panova/framework/mechanisms/receiver-rule'
import {
  fetchMessageTemplate,
  fetchMessageTemplateTest,
  fetchMessageTemplateTestOptions,
} from '@panova/framework/service/api'
import { useAuthStore } from '@panova/framework/stores/auth'
import { toast } from '@panova/ui/lib/toast'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { createInstanceKeyMap } from '@panova/utils/object'
import { useQuery } from '@tanstack/vue-query'
import { computed, ref, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { savedTemplateId, templateDetailKey, templateQueryScope } from '../shared/template-form'

/** 测试发送最多选择的用户数和地址数，与后端校验一致 */
export const TEMPLATE_TEST_RECEIVER_MAX = 5

/**
 * 已开启的外部渠道，测试发送支持邮件、短信及企业即时通讯渠道，站内信用预览查看
 *
 * @param source 模板或关联的场景，模板取全部关联场景开启的渠道
 * @returns 已开启的外部渠道列表
 */
export function testChannelsOf(source: Nullable<Pick<MessageTemplateResult | MessageTemplateSceneResult, 'channels'>> | undefined): MESSAGE_CHANNEL[] {
  return (source?.channels ?? []).filter(channel => channel !== MESSAGE_CHANNEL.IN_APP)
}

/**
 * 用已保存模板向选定接收人测试发送，不展开接收人规则、不写发送记录
 * 默认使用首个可发送场景、本人接收和示例变量
 *
 * @returns 抽屉状态、表单、候选和提交方法
 */
export function useMessageTemplateTest() {
  const { t } = useI18n()

  /** 当前身份和按钮权限 */
  const authStore = useAuthStore()

  /** 测试发送弹窗是否打开，打开后才读取模板详情和候选成员 */
  const { state: open, setTrue: showDialog, setFalse: hideDialog } = useBoolean()

  /** 测试发送进行中，防止重复提交 */
  const { state: submitting, setTrue: startSubmit, setFalse: stopSubmit } = useBoolean()

  /** 测试的模板；关闭后保留，避免关闭动画期间内容清空 */
  const template = shallowRef<Nullable<MessageTemplateResult>>(null)

  /** 选择的关联场景 */
  const sceneCode = ref('')

  /** 勾选的渠道 */
  const channels = ref<MESSAGE_CHANNEL[]>([])

  /** 选定的内部用户 */
  const userIds = ref<string[]>([])

  /** 填写的外部地址 */
  const addresses = ref<MessageTemplateTestAddressParams[]>([])

  /** 为外部测试地址行保留稳定渲染键 */
  const { keyOf: addressKey, carryKey: carryAddressKey } = createInstanceKeyMap<MessageTemplateTestAddressParams>()

  /** 变量取值 */
  const variables = ref<Record<string, string>>({})

  /** 最近一次发送结果，每个接收人在各渠道一条，再次发送时替换 */
  const results = shallowRef<MessageDeliveryResult[]>([])

  /** 只有本次测试刚保存的详情可直接复用 */
  const { state: justSaved, setValue: setJustSaved } = useBoolean()

  /** 模板详情，用于读取变量和示例值；与编辑抽屉共用缓存 */
  const detailQuery = useQuery({
    queryKey: computed(() => templateDetailKey(savedTemplateId(template.value) ?? '')),
    queryFn: () => fetchMessageTemplate(savedTemplateId(template.value) ?? ''),
    enabled: computed(() => open.value && savedTemplateId(template.value) != null),
    staleTime: computed(() => justSaved.value ? Infinity : 0),
  })

  /** 可选的成员 */
  const receiverQuery = useQuery({
    queryKey: computed(() => [
      ...templateQueryScope(),
      'test-receivers',
    ]),
    queryFn: ({ signal }) => fetchMessageTemplateTestOptions({ signal }),
    enabled: open,
  })

  /** 可以填写的场景变量：表格只用示例值，内置变量由系统填充 */
  const editableVariables = computed(() => (detailQuery.data.value?.variables ?? [])
    .filter(item => !item.builtIn && item.type !== MESSAGE_VARIABLE_TYPE.TABLE))

  /** 成员下拉选项 */
  const userOptions = computed(() => (receiverQuery.data.value?.leaderCandidates ?? []).map(toMemberOption))

  /** 关联场景的选项 */
  const sceneOptions = computed<SelectOption<string>[]>(() => (template.value?.scenes ?? []).map(scene => ({
    value: scene.sceneCode,
    label: scene.sceneName,
    hint: scene.sceneCode,
    searchText: `${scene.sceneName} ${scene.sceneCode}`,
  })))

  /** 选择的场景 */
  const scene = computed(() => template.value?.scenes.find(item => item.sceneCode === sceneCode.value))

  /** 可以测试的渠道：所选场景已开启的邮件、短信及企业即时通讯渠道 */
  const externalChannels = computed(() => testChannelsOf(scene.value))

  /** 支持直接填写外部地址的渠道（邮箱或手机号） */
  const addressChannels = computed(() => externalChannels.value.filter(channel => DIRECT_ADDRESS_MESSAGE_CHANNELS.includes(channel)))

  /** 是否可以填写外部地址 */
  const canExternal = computed(() => authStore.hasPerm(MESSAGE_SEND_EXTERNAL_PERMISSION) && addressChannels.value.length > 0)

  /** 当前已选渠道中是否包含企业即时通讯渠道 */
  const hasImChannel = computed(() => channels.value.some(channel => IM_MESSAGE_CHANNELS.includes(channel)))

  /** 当前已选渠道是否全部为企业即时通讯渠道，用于允许群机器人模式免选接收人 */
  const onlyImChannels = computed(() => channels.value.length > 0 && channels.value.every(channel => IM_MESSAGE_CHANNELS.includes(channel)))

  // 详情返回后用示例值预填变量，已填写的值保留
  watch([open, editableVariables], ([visible, items]) => {
    if (!visible)
      return

    const next: Record<string, string> = {}

    items.forEach((item) => {
      next[item.name] = variables.value[item.name] ?? item.sample ?? ''
    })
    variables.value = next
  })

  /**
   * 打开某个模板的测试发送
   *
   * @param row 已保存的模板
   * @param reuseSaved 是否刚为本次测试保存并读取过详情
   */
  function handleOpenDialog(row: MessageTemplateResult, reuseSaved = false) {
    const selfId = authStore.userProfile?.id

    const initialScene = row.scenes.find(item => testChannelsOf(item).length > 0) ?? row.scenes[0]

    setJustSaved(reuseSaved)
    template.value = row
    sceneCode.value = initialScene?.sceneCode ?? ''
    channels.value = testChannelsOf(initialScene)
    userIds.value = selfId
      ? [
          String(selfId),
        ]
      : []
    addresses.value = []
    variables.value = {}
    results.value = []
    showDialog()
  }

  /**
   * 切换场景，渠道改为该场景开启的外部渠道（邮件、短信及企业即时通讯），不再可用的地址行去掉
   *
   * @param value 场景编码
   */
  function setSceneCode(value: string) {
    sceneCode.value = value
    channels.value = externalChannels.value
    addresses.value = addresses.value.filter(item => addressChannels.value.includes(item.channel))
  }

  /**
   * 渠道勾选框的双向绑定写回
   *
   * @param value 勾选的渠道
   */
  function setChannels(value: MESSAGE_CHANNEL[]) {
    channels.value = value
  }

  /**
   * 成员下拉的双向绑定写回，数量上限由弹窗在写回前截断
   *
   * @param value 用户 ID
   */
  function setUserIds(value: string[]) {
    userIds.value = value
  }

  /** 新增一行外部地址，默认第一个支持外部地址的渠道 */
  function addAddress() {
    const channel = addressChannels.value[0]

    if (channel && addresses.value.length < TEMPLATE_TEST_RECEIVER_MAX) {
      addresses.value = [
        ...addresses.value,
        { channel, address: '' },
      ]
    }
  }

  /**
   * 修改一行外部地址
   *
   * @param index 行号
   * @param patch 修改的字段
   */
  function updateAddress(index: number, patch: Partial<MessageTemplateTestAddressParams>) {
    addresses.value = addresses.value.map((row, i) => (i === index
      ? carryAddressKey(row, {
          ...row,
          ...patch,
        })
      : row))
  }

  /**
   * 删除一行外部地址
   *
   * @param index 行号
   */
  function removeAddress(index: number) {
    addresses.value = addresses.value.filter((_, i) => i !== index)
  }

  /**
   * 变量输入框的写回，按变量名替换整个对象以触发更新
   *
   * @param name 变量名
   * @param value 取值
   */
  function setVariable(name: string, value: string) {
    variables.value = { ...variables.value, [name]: value }
  }

  /** 提交测试发送并等待结果；渠道和接收人必须选择，空地址行忽略，已填写的地址先检查格式 */
  async function handleSubmit() {
    // 1. 整理本次接收人，忽略空地址行并找出格式错误的位置
    const row = template.value

    const templateId = savedTemplateId(row)

    const filledAddresses = addresses.value
      .map(item => ({
        channel: item.channel,
        address: item.address.trim(),
      }))
      .filter(item => item.address !== '')

    // 第一个格式不正确的地址行，序号从 1 开始
    const invalidIndex = addresses.value.findIndex(item => item.address.trim() !== '' && !isMessageAddress(item.channel, item.address)) + 1

    // 2. 场景、渠道、接收人和地址全部通过检查后才允许发送
    if (templateId == null) {
      return
    }
    if (sceneCode.value === '') {
      toast.error(t('page.system.messageTemplate.test.sceneRequired'))
      return
    }
    if (channels.value.length === 0) {
      toast.error(t('page.system.messageTemplate.test.channelRequired'))
      return
    }
    if (userIds.value.length === 0 && filledAddresses.length === 0 && !onlyImChannels.value) {
      toast.error(t('page.system.messageTemplate.test.receiverRequired'))
      return
    }
    if (invalidIndex > 0) {
      toast.error(t('page.system.messageTemplate.test.addressInvalid', { index: invalidIndex }))
      return
    }

    // 3. 用已保存的模板发送一次测试消息，等待结果后恢复按钮状态
    startSubmit()
    try {
      results.value = await fetchMessageTemplateTest(templateId, {
        sceneCode: sceneCode.value,
        channels: channels.value,
        userIds: userIds.value,
        addresses: filledAddresses,
        variables: variables.value,
      })
    }
    finally {
      stopSubmit()
    }
  }

  return {
    open,
    handleCloseDialog: hideDialog,
    template,
    sceneCode,
    sceneOptions,
    setSceneCode,
    loading: computed(() => detailQuery.isFetching.value || receiverQuery.isFetching.value),
    submitting,
    channels,
    setChannels,
    userIds,
    setUserIds,
    userOptions,
    addresses,
    addressKey,
    addAddress,
    updateAddress,
    removeAddress,
    externalChannels,
    addressChannels,
    canExternal,
    hasImChannel,
    variables,
    setVariable,
    results,
    editableVariables,
    handleOpenDialog,
    handleSubmit,
  }
}

export type UseMessageTemplateTestReturn = ReturnType<typeof useMessageTemplateTest>
