import { onScopeDispose, ref, watch, type Ref } from 'vue'

/**
 * A copy of `source` that only updates after it has stopped changing for `delayMs`.
 * Used so search-as-you-type sends one request per pause, not one per keystroke.
 */
export function useDebouncedRef<T>(source: Ref<T>, delayMs = 300): Readonly<Ref<T>> {
  const debounced = ref(source.value) as Ref<T>
  let timer: ReturnType<typeof setTimeout> | undefined

  watch(source, (value) => {
    clearTimeout(timer)
    timer = setTimeout(() => {
      debounced.value = value
    }, delayMs)
  })

  onScopeDispose(() => clearTimeout(timer))

  return debounced
}
