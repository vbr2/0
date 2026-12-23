// 初期化契約（InitializableContract）: §16.11。初期化を要するクラスだけが実装する。
export const InitializableContract = Object.freeze({
  name: 'InitializableContract',
  operations: ['initialize'],
});
