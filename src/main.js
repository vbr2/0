// 合成ルート: 具象クラスの生成と配線はここでのみ行う（§16.8・§16.10・§16.11）。
// 骨格段階では登録簿への登録、イベント発行、組み込みフォールバックの最小動作のみ。
// 3D表示・ゲーム本体・モデリング生産は未実装。エリアは全て未公開（published=false）のため入場しない。
import { EventBus } from './remote/event-bus.js';
import { ClassRegistry } from './remote/class-registry.js';
import { RemoteCommandExecutor } from './remote/remote-command-executor.js';
import { GameEngine } from './engine/game-engine.js';
import { AreaManager } from './engine/area-manager.js';
import { CameraController } from './engine/camera-controller.js';
import { InputMidiManager } from './engine/input-midi-manager.js';
import { PhysicsCore } from './engine/physics-core.js';
import { SkateArea } from './areas/skate-area.js';
import { IceSurfaceMonitor } from './areas/ice-surface-monitor.js';
import { KaitakuArea } from './areas/kaitaku-area.js';
import { MusicBallAttraction } from './areas/music-ball-attraction.js';
import { ShopArea } from './areas/shop-area.js';
import { CirculationWalker } from './areas/circulation-walker.js';
import { AcousticZoneManager } from './areas/acoustic-zone-manager.js';
import { TimeMachineService } from './time-machine/time-machine-service.js';
import { AgingController } from './time-machine/aging-controller.js';
import { EncyclopediaManager } from './time-machine/encyclopedia-manager.js';
import { ArtisanPresenter } from './modeling/artisan-presenter.js';
import { ModelGeneratorClient } from './modeling/model-generator-client.js';
import { ModelValidationGate } from './modeling/model-validation-gate.js';
import { ModelingApp } from './modeling/app/ModelingApp.js';
import { RemoteCodeFetcher } from './net/remote-code-fetcher.js';
import { RemoteCodeSignatureVerifier } from './net/remote-code-signature-verifier.js';
import { RemoteCodeVersionManager } from './net/remote-code-version-manager.js';
import { RemoteCodeActivator } from './net/remote-code-activator.js';
import { RemoteCodeLoader } from './net/remote-code-loader.js';
import { AnalyticsReporter } from './net/analytics-reporter.js';
import { IssueTabReporter } from './net/issue-tab-reporter.js';
import { LlmChatService } from './net/llm-chat-service.js';
import { P2pSyncManager } from './net/p2p-sync-manager.js';

export function bootstrap({ publishedAreaIds = [] } = {}) {
  const eventBus = new EventBus();
  const registry = new ClassRegistry({ eventBus });
  const executor = new RemoteCommandExecutor({ registry, eventBus });
  const remoteCodeLoader = new RemoteCodeLoader({
    fetcher: new RemoteCodeFetcher(),
    verifier: new RemoteCodeSignatureVerifier(),
    versionManager: new RemoteCodeVersionManager(),
    activator: new RemoteCodeActivator(),
    eventBus,
  });
  const areaManager = new AreaManager({ publishedAreaIds, eventBus });

  // エリア生成関数の登録（AreaFactory）。生成と配線は合成ルートのみ。
  areaManager.registerArea('skate', () => new SkateArea());
  areaManager.registerArea('kaitaku', () => new KaitakuArea());
  areaManager.registerArea('shop', () => new ShopArea());

  const instances = [
    eventBus, registry, executor, remoteCodeLoader,
    new GameEngine({ eventBus }), areaManager,
    new CameraController(), new InputMidiManager(), new PhysicsCore(),
    new SkateArea(), new IceSurfaceMonitor(),
    new KaitakuArea(), new MusicBallAttraction(),
    new ShopArea(), new CirculationWalker(), new AcousticZoneManager(),
    new TimeMachineService({ eventBus }), new AgingController(), new EncyclopediaManager(),
    new ArtisanPresenter(), new ModelGeneratorClient(), new ModelValidationGate(), new ModelingApp(),
    new AnalyticsReporter(), new IssueTabReporter(), new LlmChatService(), new P2pSyncManager(),
  ];
  const results = instances.map((instance) => registry.register(instance));

  // 骨格では実取得を行わず、組み込みフォールバックで起動を止めない。
  const remoteCode = remoteCodeLoader.loadOnStartup();

  return { eventBus, registry, executor, areaManager, remoteCodeLoader, remoteCode, results };
}

const isBrowser = typeof document !== 'undefined';
const isNodeMain = typeof process !== 'undefined' && process.argv?.[1]?.endsWith('src/main.js');

if (isBrowser || isNodeMain) {
  const app = bootstrap();
  const summary = {
    skeleton: true,
    registered: app.registry.list().map((entry) => entry.stableId),
    remoteCode: app.remoteCode,
    note: '3D表示・ゲーム本体・モデリング生産は未実装。エリアは全て未公開のため入場しません。',
  };
  if (isBrowser) {
    document.getElementById('app').textContent = JSON.stringify(summary, null, 2);
  } else {
    console.log(JSON.stringify(summary, null, 2));
  }
}
