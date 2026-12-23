// 状態契約（SnapshotContract）: §16.11。getSnapshot() は秘密情報・会話内容を含めない。
export const SnapshotContract = Object.freeze({
  name: 'SnapshotContract',
  operations: ['getSnapshot'],
});
