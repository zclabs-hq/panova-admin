import type { TransferOption, TransferOptionValue } from './types'
import { computed } from 'vue'

// 列表版和树形版穿梭框共用选中状态、搜索匹配和数据回写，各组件分别处理自己的展示方式

/** 列表穿梭框和树形穿梭框共用的属性 */
interface TransferModelProps {
  modelValue?: TransferOptionValue[]
}

/**
 * 按主文案、次级文案和说明匹配搜索词，不区分大小写
 *
 * @param option 要检查的选项
 * @param keyword 用户输入的搜索词
 * @returns 选项是否包含搜索词；搜索词为空时都算匹配
 */
export function matchTransferOption(option: TransferOption, keyword: string): boolean {
  const kw = keyword.trim().toLowerCase()

  if (!kw) {
    return true
  }
  return (
    option.label.toLowerCase().includes(kw)
    || (option.subLabel ?? '').toLowerCase().includes(kw)
    || (option.description ?? '').toLowerCase().includes(kw)
  )
}

/**
 * 统一穿梭框列表版和树版的选中集合和 v-model 回写
 *
 * @param props 穿梭框当前值
 * @param emit 向父组件回写新选中值的方法
 * @returns 已选集合，以及整批回写和单项增删的方法
 */
export function useTransferModel(
  props: TransferModelProps,
  emit: (event: 'update:modelValue', value: TransferOptionValue[]) => void,
) {
  /** 用集合表示当前已选值，便于两栏判断归属 */
  const selectedSet = computed(() => new Set(props.modelValue ?? []))

  /**
   * 把内部 Set 转回数组并更新父组件的 v-model
   *
   * @param next 最新的已选值集合
   */
  function emitModel(next: Set<TransferOptionValue>) {
    emit('update:modelValue', [...next])
  }

  /**
   * 单项加入或移出已选集合
   *
   * @param value 选项值
   * @param checked 加入为 true，移出为 false
   */
  function setSelected(value: TransferOptionValue, checked: boolean) {
    const next = new Set(selectedSet.value)

    if (checked) {
      next.add(value)
    }
    else {
      next.delete(value)
    }
    emitModel(next)
  }

  return {
    selectedSet,
    emitModel,
    setSelected,
  }
}
