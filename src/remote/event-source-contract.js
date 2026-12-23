// 購読契約（EventSourceContract）: §16.11。直接購読は高頻度・局所連携用。
// 横断観測は EventBus に一本化し、同一の出来事を二重通知しない。
export const EventSourceContract = Object.freeze({
  name: 'EventSourceContract',
  operations: ['onEvent'],
});
