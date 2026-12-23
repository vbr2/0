// 破棄契約（DisposableContract）: §16.11。購読とリソースを解放し、破棄後は通知・操作しない。
export const DisposableContract = Object.freeze({
  name: 'DisposableContract',
  operations: ['dispose'],
});
