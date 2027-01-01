/**
 * 合成ルート（src/main.js）。
 * 具象クラスの生成・配線・インターフェース注入・ClassRegistryへの登録は本ファイルのみが行う。
 */
import { EventBus } from './remote/event-bus.js';
import { ClassRegistry } from './remote/class-registry.js';
import { RemoteCommandExecutor } from './remote/remote-command-executor.js';

import { RemoteCodeFetcher } from './net/remote-code-fetcher.js';
import { RemoteCodeSignatureVerifier } from './net/remote-code-signature-verifier.js';
import { RemoteCodeVersionManager } from './net/remote-code-version-manager.js';
import { RemoteCodeActivator } from './net/remote-code-activator.js';
import { RemoteCodeLoader } from './net/remote-code-loader.js';
import { IssueTabReporter } from './net/issue-tab-reporter.js';
import { AnalyticsReporter } from './net/analytics-reporter.js';
import { P2pSyncManager } from './net/p2p-sync-manager.js';
import { LlmChatService } from './net/llm-chat-service.js';
import { createIntentClassifier } from './net/intent-classifier.js';
import { IndexedDbStore } from './engine/indexed-db-store.js';

import { AreaFactory } from './engine/contracts.js';
import { GameEngine } from './engine/game-engine.js';
import { AreaManager } from './engine/area-manager.js';
import { CameraController } from './engine/camera-controller.js';
import { ChatUi } from './engine/chat-ui.js';
import { LoadingOverlay } from './engine/loading-overlay.js';
import { InputMidiManager } from './engine/input-midi-manager.js';
import { PhysicsCore } from './engine/physics-core.js';

import { TendonMatrix } from './avatar/tendon-matrix.js';
import { MotionPlayer } from './avatar/motion-player.js';
import { AvatarController } from './avatar/avatar-controller.js';
import { loadMotionAssets } from './avatar/motion-assets.js';

import { ModelManifestLoader } from './models/model-manifest-loader.js';
import { VisibilityEvaluator } from './models/visibility-evaluator.js';
import { ModelPlacementManager } from './models/model-placement-manager.js';

import { MusicXmlDriver } from './audio/music-xml-driver.js';
import { SpatialAudioEngine } from './audio/spatial-audio-engine.js';

import { TimeMachineService } from './time-machine/time-machine-service.js';
import { AgingController } from './time-machine/aging-controller.js';
import { EncyclopediaManager } from './time-machine/encyclopedia-manager.js';

import { ArtisanPresenter } from './modeling/artisan-presenter.js';
import {
  ApprovalFlow, makeThreeViewEvidence, assertAgentAction, AGENT_ROLES, APPROVAL_TYPES,
} from './modeling/approval-flow.js';
import { ModelGeneratorClient } from './modeling/model-generator-client.js';
import { ModelValidationGate } from './modeling/model-validation-gate.js';
import { CommandExecutor } from './modeling/craft/CommandExecutor.js';
import { ModelingApp } from './modeling/app/ModelingApp.js';
import { ModelingManager } from './modeling/app/ModelingManager.js';
import { SpecValidator } from './modeling/app/SpecValidator.js';
import { LODManager } from './modeling/app/LODManager.js';
import { VerificationEngine } from './modeling/app/VerificationEngine.js';
import { ThreeAdapter } from './modeling/core/ThreeAdapter.js';
import { CacheStore } from './modeling/app/CacheStore.js';
import { ModelManifestBridge } from './modeling/app/ModelManifestBridge.js';
import { CraftFramework } from './modeling/craft/CraftFramework.js';
import { EngineLoader } from './modeling/app/EngineLoader.js';

import { IceSurfaceMonitor } from './areas/ice-surface-monitor.js';
import { SkateArea } from './areas/skate-area.js';
import { MusicBallAttraction } from './areas/music-ball-attraction.js';
import { KaitakuArea } from './areas/kaitaku-area.js';
import { CirculationWalker } from './areas/circulation-walker.js';
import { AcousticZoneManager } from './areas/acoustic-zone-manager.js';
import { ShopArea } from './areas/shop-area.js';
import { ShowProgramManager } from './areas/show-program.js';
import { CurlingGame } from './areas/curling.js';
import { ChronicleTimeline, EraInterlock, Possessions, SCULPTING_STATUS } from './time-machine/chronicle.js';
import { AreaLoader } from './engine/area-loader.js';
import { P2pGroup } from './net/p2p-group.js';
import { LocalRuntimeManager } from './net/local-runtime.js';
import { LocalAssetLoader } from './net/local-asset-loader.js';
import { createMediaPipeRuntime } from './net/mediapipe-runtime.js';
import { RemotePipeline } from './net/remote-pipeline.js';
import { EntryExitSequencer } from './areas/entry-exit.js';
import { REMOTE_CODE_PUBLIC_KEYS } from './remote/public-keys.js';
import { enqueueDeferred } from './engine/boot-schedule.js';
import { OsLayer } from './os/os-layer.js';

export function createApplication(config = {}) {
  // 1. Cross-cutting bus & registry
  const eventBus = new EventBus();
  const classRegistry = new ClassRegistry(eventBus);
  const remoteCommandExecutor = new RemoteCommandExecutor(classRegistry, eventBus);

  // 2. Reporters & LLM
  const issueTabReporter = new IssueTabReporter(eventBus);
  const analyticsReporter = new AnalyticsReporter(eventBus, issueTabReporter.getSessionToken(), '1');
  const indexedDbStore = new IndexedDbStore();
  // wllama／MediaPipe／TF.js排他ロード管理は1つを共有する（同時ロード禁止）
  const localRuntime = new LocalRuntimeManager();
  const assetLoader = new LocalAssetLoader();
  localRuntime.setLoader('mediapipe', () => createMediaPipeRuntime({ assetLoader }));
  const intentClassifier = createIntentClassifier({
    acquireTfjs: async () => {
      if (localRuntime.isActive('wllama') || localRuntime.isActive('mediapipe')) return false;
      const act = await localRuntime.activate('tfjs');
      return act.ok;
    },
  });
  localRuntime.setLoader('tfjs', () => intentClassifier.ensureLoaded(),
    () => intentClassifier.dispose());
  const llmChatService = new LlmChatService(issueTabReporter, eventBus, globalThis.fetch, {
    store: indexedDbStore,
    intentClassifier,
    localRuntime,
    assetLoader,
    // 外部APIは自前中継のみ（GAS入口）。APIキーはブラウザに保持しない。
    settings: { relayEndpoint: config.remoteCode?.endpoint || '',
      defaultModel: config.llm?.api?.defaultModel },
  });

  // 3. RemoteCodeLoader 5-class SRP pipeline
  const remoteCodeFetcher = new RemoteCodeFetcher(config.remoteCode?.endpoint || '');
  const remoteCodeSignatureVerifier = new RemoteCodeSignatureVerifier(config.publicKeys);
  const remoteCodeVersionManager = new RemoteCodeVersionManager();
  const remoteCodeActivator = new RemoteCodeActivator({
    classRegistry,
    eventBus,
    remoteCommandExecutor,
    issueTabReporter,
    analyticsReporter,
  });
  const remoteCodeLoader = new RemoteCodeLoader(
    remoteCodeFetcher,
    remoteCodeSignatureVerifier,
    remoteCodeVersionManager,
    remoteCodeActivator,
    eventBus,
  );

  // 4. TimeMachine (3)
  const timeMachineService = new TimeMachineService(eventBus, config.defaultYear ?? 2026);
  const agingController = new AgingController(eventBus);
  const encyclopediaManager = new EncyclopediaManager(eventBus);

  // 5. Modeling (14)。段階3: 保管庫・エンジンローダー・検証を共有し、
  // 生産経路（ModelingManager）へ職人表示・生成仲介を接続する。
  const artisanPresenter = new ArtisanPresenter(eventBus);
  const modelValidationGate = new ModelValidationGate(eventBus);
  const commandExecutor = new CommandExecutor(eventBus);
  const specValidator = new SpecValidator(eventBus);
  const verificationEngine = new VerificationEngine(eventBus);
  const threeAdapter = new ThreeAdapter(eventBus);
  const cacheStore = new CacheStore(eventBus);
  const modelManifestBridge = new ModelManifestBridge(eventBus);
  const craftFramework = new CraftFramework(eventBus, cacheStore);
  const engineLoader = new EngineLoader(eventBus);
  const lodManager = new LODManager(eventBus, 'low', cacheStore);
  const modelingManager = new ModelingManager(eventBus, {
    engineLoader, specValidator, verificationEngine, cacheStore,
    craftFramework, validationGate: modelValidationGate,
  });
  const modelingApp = new ModelingApp(eventBus, modelingManager);
  const modelGeneratorClient = new ModelGeneratorClient(eventBus, modelingManager);
  artisanPresenter.attachManager(modelingManager);
  // 承認2区分・企画サンプル提示（TI-K04-01／TI-TM-I14）。登録簿の49クラスは変えない。
  const approvalFlow = new ApprovalFlow(modelingManager, eventBus);

  // 6. Core engine subsystems
  const cameraController = new CameraController(eventBus);
  const inputMidiManager = new InputMidiManager(eventBus);
  const physicsCore = new PhysicsCore(eventBus);
  const tendonMatrix = new TendonMatrix();
  const motionPlayer = new MotionPlayer(tendonMatrix, eventBus, { variant: 'male' });
  const avatarController = new AvatarController(tendonMatrix, motionPlayer, eventBus, 'player', 'male');
  // 女性アバター分（登録簿の49クラス構成は変えず、合成ルートで対にする）
  const tendonMatrixFemale = new TendonMatrix();
  const motionPlayerFemale = new MotionPlayer(tendonMatrixFemale, eventBus, { variant: 'female' });
  const avatarControllerFemale = new AvatarController(
    tendonMatrixFemale, motionPlayerFemale, eventBus, 'player', 'female');
  const modelManifestLoader = new ModelManifestLoader(eventBus);
  const visibilityEvaluator = new VisibilityEvaluator(agingController);
  const modelPlacementManager = new ModelPlacementManager(
    modelManifestLoader,
    modelValidationGate,
    visibilityEvaluator,
    eventBus,
  );
  const musicXmlDriver = new MusicXmlDriver(eventBus);
  const spatialAudioEngine = new SpatialAudioEngine(cameraController, eventBus);
  const p2pSyncManager = new P2pSyncManager(timeMachineService, avatarController, eventBus);

  // 7. Areas (7 registered classes) & AreaFactory injection
  const iceSurfaceMonitor = new IceSurfaceMonitor(eventBus);
  const skateArea = new SkateArea(timeMachineService, artisanPresenter, eventBus);
  const musicBallAttraction = new MusicBallAttraction(modelGeneratorClient, encyclopediaManager, eventBus);
  const kaitakuArea = new KaitakuArea(modelValidationGate, agingController, eventBus);
  const circulationWalker = new CirculationWalker(eventBus);
  const acousticZoneManager = new AcousticZoneManager(eventBus);
  const shopArea = new ShopArea(eventBus);
  shopArea.setWallet(kaitakuArea); // 木材所持は開拓側が所有し、店舗の楽器交換が参照する

  // 段階4「エリアごとの遊び」: 登録クラス49件の構成は変えず、エリア内モジュールとして合成する
  const showProgramManager = new ShowProgramManager(indexedDbStore);
  const curlingGame = new CurlingGame(indexedDbStore, { year: timeMachineService.getCurrentYear() });
  const chronicleTimeline = new ChronicleTimeline(indexedDbStore);
  const eraInterlock = new EraInterlock(indexedDbStore);
  const possessions = new Possessions(indexedDbStore);
  // 段階5「基盤の仕上げ」: 登録クラス49件は不変、基盤モジュールとして合成
  const areaLoader = new AreaLoader({ store: indexedDbStore });
  const p2pGroup = new P2pGroup({ selfId: p2pSyncManager.getState().deviceId, year: timeMachineService.getCurrentYear() });
  const remotePipeline = new RemotePipeline({
    store: indexedDbStore,
    endpoint: config.remoteCode?.endpoint || '',
    publicKeyCount: (config.publicKeys || REMOTE_CODE_PUBLIC_KEYS).length,
    executor: async (pending) => remoteCommandExecutor.execute?.(pending) ?? { ok: false, reason: 'NO_COMMAND' },
  });
  issueTabReporter.setSender((kind, rows) => remotePipeline.sendToGas(kind, rows));
  analyticsReporter.setSender((kind, rows) => remotePipeline.sendToGas(kind, rows));
  const entryExit = new EntryExitSequencer({
    releaseTendon: () => { inputMidiManager.clearTendonTargets(); inputMidiManager.setDefaultTendonTarget(null); },
    registerTendon: () => {
      inputMidiManager.setDefaultTendonTarget(motionPlayer);
      inputMidiManager.registerTendonTarget(motionPlayer);
      inputMidiManager.registerTendonTarget(motionPlayerFemale);
    },
    restoreAudio: () => spatialAudioEngine.restoreZone?.(),
    loadArea: (areaId) => areaLoader.loadArea(areaId),
  });

  // スマホ風OS層（登録49クラスの構成は変えず、エンジン系統内の層として合成）
  const osLayer = config.osLayer || new OsLayer({
    store: indexedDbStore, eventBus,
    year: timeMachineService.getCurrentYear(),
    relayEndpoint: config.remoteCode?.endpoint || '',
  });
  osLayer.loadSettings().catch(() => {});
  eventBus.subscribe('engine.area-switched', (e) => {
    if (e?.areaId === 'skate' || e?.areaId === 'kaitaku') {
      osLayer.carTravel._playerAreaId = e.areaId;
    }
  });

  // 共通基盤5カテゴリの画面共通部（TI-E22-01）: チャットUI・ローディングは
  // エンジン側クラスで一元定義し、画面は要素を注入して呼び出すだけにする。
  const createChatUi = (elements) => new ChatUi(elements, eventBus);
  const createLoadingOverlay = (elements) => new LoadingOverlay(elements, eventBus);

  const areaFactory = new AreaFactory();
  areaFactory.registerArea('skate', () => skateArea);
  areaFactory.registerArea('kaitaku', () => kaitakuArea);
  areaFactory.registerArea('shop', () => shopArea);

  const areaManager = new AreaManager(areaFactory, modelPlacementManager, modelValidationGate, eventBus);

  // 8. Top-level engine
  const gameEngine = new GameEngine({
    areaManager,
    cameraController,
    inputMidiManager,
    physicsCore,
    modelManifestLoader,
    p2pSyncManager,
    issueTabReporter,
    llmChatService,
    spatialAudioEngine,
    classRegistry,
    eventBus,
  });

  // Direct wiring: performance priority -> ArtisanPresenter
  // 演奏優先では生産中ジョブを paused_by_audio で保存し、再開で戻す。
  inputMidiManager.onPerformanceStateChange((isActive, reason) => {
    artisanPresenter.onPerformanceStateChanged(isActive, reason);
    if (isActive) {
      modelingManager.pauseProduction('paused_by_audio', reason || 'performance', {
        activeNotesCount: inputMidiManager.getState?.().activeNoteCount ?? 1,
        lastSilenceAt: null, cc123Triggered: false,
      }).catch(() => {});
    } else {
      modelingManager.resumeProduction().catch(() => {});
    }
  });
  // LLM解錠状態をモデリング生産へ連動する。喪失時は
  // paused_by_llm_loss で保存して停止し、復旧後に再開できる。
  // 過去滞在・現在帰還は止めない（タイムマシン側の規則どおり）。
  const syncLlmUnlock = () => {
    const mode = llmChatService.getState?.().mode;
    const unlocked = mode === 'api' || mode === 'local';
    const was = modelingManager.isLlmUnlocked();
    modelingManager.setLlmUnlocked(unlocked);
    if (was && !unlocked) {
      modelingManager.pauseProduction('paused_by_llm_loss', 'llm-unavailable').catch(() => {});
    } else if (!was && unlocked) {
      modelingManager.resumeProduction().catch(() => {});
    }
  };
  eventBus.subscribe('engine.llm-mode-changed', syncLlmUnlock);
  eventBus.subscribe('engine.llm-fallback', syncLlmUnlock);

  // 配線基盤（段階2）: 発音一体駆動の音響シンクとMIDI腱ターゲット。
  // 男女2体を登録し、ライブMIDI倍率を両体へ置換適用する。
  motionPlayer.setAudioSink(spatialAudioEngine);
  motionPlayerFemale.setAudioSink(spatialAudioEngine);
  inputMidiManager.setDefaultTendonTarget(motionPlayer);
  inputMidiManager.registerTendonTarget(motionPlayer);
  inputMidiManager.registerTendonTarget(motionPlayerFemale);
  // 職人表示面は現在エリアで切り替える（スケート=氷面、他=吹き出し）
  eventBus.subscribe('engine.area-switched', (e) => {
    if (e?.areaId) artisanPresenter.setArea(e.areaId);
  });

  // Register ALL 49 instances
  const allInstances = [
    // engine (25)
    gameEngine, areaManager, cameraController, inputMidiManager, physicsCore,
    avatarController, tendonMatrix, motionPlayer, modelManifestLoader,
    modelPlacementManager, visibilityEvaluator, p2pSyncManager, issueTabReporter,
    llmChatService, musicXmlDriver, spatialAudioEngine, classRegistry, eventBus,
    remoteCommandExecutor, remoteCodeLoader, remoteCodeFetcher,
    remoteCodeSignatureVerifier, remoteCodeVersionManager, remoteCodeActivator,
    analyticsReporter,
    // modeling (14)
    artisanPresenter, modelGeneratorClient, modelValidationGate, commandExecutor,
    modelingApp, modelingManager, specValidator, lodManager, verificationEngine,
    threeAdapter, cacheStore, modelManifestBridge, craftFramework, engineLoader,
    // skate (2)
    skateArea, iceSurfaceMonitor,
    // kaitaku (2)
    kaitakuArea, musicBallAttraction,
    // shop (3)
    shopArea, circulationWalker, acousticZoneManager,
    // timemachine (3)
    timeMachineService, agingController, encyclopediaManager,
  ];

  for (const inst of allInstances) {
    classRegistry.register(inst);
  }

  return {
    gameEngine,
    classRegistry,
    eventBus,
    remoteCommandExecutor,
    remoteCodeLoader,
    areaManager,
    timeMachineService,
    agingController,
    encyclopediaManager,
    issueTabReporter,
    analyticsReporter,
    llmChatService,
    intentClassifier,
    avatarController,
    avatarControllerFemale,
    motionPlayer,
    motionPlayerFemale,
    motionPlayers: { male: motionPlayer, female: motionPlayerFemale },
    tendonMatrix,
    tendonMatrixFemale,
    indexedDbStore,
    inputMidiManager,
    p2pSyncManager,
    physicsCore,
    spatialAudioEngine,
    acousticZoneManager,
    cameraController,
    skateArea,
    kaitakuArea,
    shopArea,
    circulationWalker,
    musicBallAttraction,
    iceSurfaceMonitor,
    artisanPresenter,
    approvalFlow, makeThreeViewEvidence, assertAgentAction,
    agentRoles: AGENT_ROLES, approvalTypes: APPROVAL_TYPES,
    modelingManager,
    modelingApp,
    modelGeneratorClient,
    modelValidationGate,
    modelManifestBridge,
    craftFramework,
    engineLoader,
    cacheStore,
    specValidator,
    verificationEngine,
    lodManager,
    showProgramManager,
    curlingGame,
    chronicleTimeline,
    eraInterlock,
    possessions,
    sculptingStatus: SCULPTING_STATUS,
    areaLoader,
    p2pGroup,
    localRuntime,
    remotePipeline,
    entryExit,
    createChatUi,
    createLoadingOverlay,
    osLayer,
  };
}

if (typeof window !== 'undefined') {
  // 設定JSON（第1層: LLM既定モデル・GAS入口）を読み込んでから合成する。
  // 取得失敗時は組み込み既定値で継続する（表示・操作を壊さない）。
  const loadConfig = async () => {
    const fetchJson = async (path) => {
      const res = await fetch(path, { cache: 'no-cache' });
      if (!res.ok) throw new Error(path);
      return res.json();
    };
    const [engineConfig, llmSettings] = await Promise.all([
      fetchJson('./src/config/engine-config.json').catch(() => ({})),
      fetchJson('./src/config/llm-settings.json').catch(() => ({})),
    ]);
    return { ...engineConfig, llm: llmSettings };
  };
  const config = await Promise.race([
    loadConfig(),
    new Promise((resolve) => setTimeout(() => resolve({}), 3000)),
  ]).catch(() => ({}));
  window.__AI_GAME__ = createApplication({ ...config, osLayer: window.__OS_LAYER__ || undefined });
  // 定義・楽譜35件をMotionPlayer（男女）へ読み込む。完了前の意図は保留される。
  // モーション資産はハブ操作可能後の静穏窓を確保してから読み込む
  // （TI-E23-01。完了前の意図は保留され、標準スケートは読込後に開始する）。
  window.__AI_GAME__.motionAssetsReady = enqueueDeferred('motion-assets', 20, () => loadMotionAssets(
    [window.__AI_GAME__.motionPlayer, window.__AI_GAME__.motionPlayerFemale],
  )).then((result) => {
    window.__AI_GAME__.motionAssets = result;
    return result;
  }).catch((e) => {
    console.warn('モーション定義・楽譜の読み込みに失敗しました', e);
    return { ok: false, failed: [String(e?.message || e)] };
  });
  // eras.jsonを正本として読み込む（失敗時はモジュール既定値の写しで継続）
  window.__AI_GAME__.eraDataReady = fetch('./src/assets/time-machine/eras.json', { cache: 'no-cache' })
    .then((res) => { if (!res.ok) throw new Error(`eras.json ${res.status}`); return res.json(); })
    .then((data) => { window.__AI_GAME__.eraData = data; return data; })
    .catch((e) => { console.warn('eras.jsonの読み込みに失敗しました（既定値で継続）', e); return null; });
  window.__AI_GAME__.gameEngine.initialize();
  window.__AI_GAME__.gameEngine.start();
  window.__AI_GAME__.gameEngine.switchArea('skate');
  window.__AI_GAME__.remoteCodeLoader.loadOnStartup();
}
