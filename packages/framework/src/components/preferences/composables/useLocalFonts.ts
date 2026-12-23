import type { SelectOption } from '@panova/ui/components/ui-ext/select'
import type { MaybeRefOrGetter } from 'vue'
import { isFontFamily, LOCAL_FONT_FAMILIES } from '@panova/framework/constants/typography'
import { toast } from '@panova/ui/lib/toast'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { uniq } from 'es-toolkit'
import { computed, ref, toValue } from 'vue'
import { useI18n } from 'vue-i18n'

/** 浏览器本机字体接口，只读取字体族名称，不读取字体文件 */
interface LocalFontAccess {
  queryLocalFonts: () => Promise<{ family: string }[]>
}

/**
 * 判断浏览器是否提供本机字体读取能力
 * @param target 当前窗口
 * @returns 是否可以请求本机字体列表
 */
function supportsLocalFonts(target: Window): target is Window & LocalFontAccess {
  return target.isSecureContext && 'queryLocalFonts' in target && typeof target.queryLocalFonts === 'function'
}

/**
 * 提供字体选项和手动输入，用户点击并授权后才读取本机字体列表
 * @param currentFamily 当前选中的字体族
 * @returns 字体选项、搜索状态和读取动作
 */
export function useLocalFonts(currentFamily: MaybeRefOrGetter<string>) {
  const { t } = useI18n()

  /** 当前搜索词也可作为新字体名称选择 */
  const keyword = ref('')

  /** 本次打开设置期间已读取的字体名称，不上传字体列表 */
  const localFamilies = ref<string[]>([])

  const { state: loading, setTrue: startLoading, setFalse: stopLoading } = useBoolean()

  /** 仅在可请求授权的浏览器中显示读取入口 */
  const canReadLocalFonts = supportsLocalFonts(window)

  /** 保留已选字体，避免换设备后当前值从选择器中消失 */
  const options = computed<SelectOption<string>[]>(() => {
    const search = keyword.value.trim()

    const families = uniq([
      ...LOCAL_FONT_FAMILIES,
      ...localFamilies.value,
      toValue(currentFamily),
    ])
      .filter(family => family !== 'system' && isFontFamily(family))
      .toSorted((left, right) => left.localeCompare(right))

    const available = [
      {
        value: 'system',
        label: t('preferences.fontSystem'),
      },
      ...families.map(family => ({ value: family, label: family })),
    ]

    const filtered = available.filter(option => `${option.label} ${option.value}`.toLocaleLowerCase().includes(search.toLocaleLowerCase()))

    if (search !== 'system' && isFontFamily(search) && !families.includes(search)) {
      filtered.push({
        value: search,
        label: t('preferences.useFont', { name: search }),
      })
    }
    return filtered
  })

  /** 仅由用户点击触发，让浏览器在需要时请求本机字体访问权限 */
  async function readLocalFonts() {
    if (loading.value || !supportsLocalFonts(window))
      return

    startLoading()
    try {
      const fonts = await window.queryLocalFonts()

      localFamilies.value = fonts.map(font => font.family)
    }
    catch (error) {
      if (error instanceof DOMException && ['NotAllowedError', 'SecurityError'].includes(error.name)) {
        toast.info(t('preferences.localFontsDenied'))
      }
      else {
        toast.error(t('preferences.localFontsFailed'))
      }
    }
    finally {
      stopLoading()
    }
  }

  return {
    options,
    keyword,
    loading,
    canReadLocalFonts,
    readLocalFonts,
  }
}
