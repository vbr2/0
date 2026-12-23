// MusicBallAttraction: 骨格。筐体・演奏本体は未実装。ModelGenerator/EncyclopediaRegistrar への依存は合成ルートが注入する（次段階）。
import { OperableBase } from '../remote/identity-contract.js';

export class MusicBallAttraction extends OperableBase {
  constructor() {
    super({
      stableId: 'kaitaku.MusicBallAttraction', className: 'MusicBallAttraction', systemId: 'kaitaku',
      contracts: ['IdentityContract','OperationContract','SnapshotContract','EventSourceContract','StartStopContract','DisposableContract'],
      operations: {
        build: { description: '筐体を建てる（骨格）', run: (a) => this.build(a) },
        playScore: { description: '楽曲を再生する（骨格）', run: (a) => this.playScore(a) },
        replaceScore: { description: '楽曲を交換する（骨格）', run: (a) => this.replaceScore(a) },
        update: { description: '更新する（骨格）', run: (a) => this.update(a) }
      },
    });

  }
  build() { return { ok: false, error: 'not-implemented-skeleton' }; }
  playScore() { return { ok: false, error: 'not-implemented-skeleton' }; }
  replaceScore() { return { ok: false, error: 'not-implemented-skeleton' }; }
  update() { return { ok: false, error: 'not-implemented-skeleton' }; }
  start() { return { ok: true, skeleton: true }; }
  stop() { return { ok: true, skeleton: true }; }
  getSnapshot() { return { ...super.getSnapshot(), ...({}) }; }
}
