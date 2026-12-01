/** Lifecycle of a data view: nothing requested yet, first load in flight, data shown, or failed. */
export type LoadStatus = 'idle' | 'loading' | 'ready' | 'error'
