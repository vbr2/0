// 開始停止契約（StartStopContract）: §16.11。能動クラスだけが実装し、受動クラスに空実装を強いない。
export const StartStopContract = Object.freeze({
  name: 'StartStopContract',
  operations: ['start', 'stop'],
});
