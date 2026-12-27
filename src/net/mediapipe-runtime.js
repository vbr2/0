/**
 * MediaPipe Holistic Landmarker（@mediapipe/tasks-vision 1.5.0同梱）の
 * 遅延ロードと収録推論。
 * - 検証済みbundle／wasmローダー／wasm／モデルだけを使う。
 * - wasmは検証済みバイト列のBlob URLをlocateFile経由で渡し、
 *   モデルは検証済みバイト列をmodelAssetBufferで渡す。
 *   CDN（gstatic）やメトリクス送信は同梱時パッチで無効化済み。
 * - 収録開始時のみロードする。カメラ取得は利用者操作時のみ行い、
 *   実カメラ確認は実機項目として分ける。
 */
import { LocalAssetLoader } from './local-asset-loader.js';
import { holisticToTendonRows } from './local-runtime.js';

export async function createMediaPipeRuntime({
  assetLoader = new LocalAssetLoader(),
  importImpl = null,
  runningMode = 'VIDEO',
  delegate = 'CPU',
} = {}) {
  const mod = importImpl
    ? await importImpl()
    : await assetLoader.importVerifiedModule('mediapipe-js');
  const { HolisticLandmarker } = mod;
  if (typeof HolisticLandmarker?.createFromOptions !== 'function') {
    throw new Error('HOLISTIC_LANDMARKER_EXPORT_MISSING');
  }
  const [loaderUrl, wasmUrl, modelBytes] = await Promise.all([
    assetLoader.verifiedBlobUrl('mediapipe-wasm-loader', 'text/javascript'),
    assetLoader.verifiedBlobUrl('mediapipe-wasm', 'application/wasm'),
    assetLoader.fetchVerifiedBytes('holistic-model'),
  ]);
  let landmarker;
  try {
    landmarker = await HolisticLandmarker.createFromOptions(
      { wasmLoaderPath: loaderUrl, wasmBinaryPath: wasmUrl },
      {
        baseOptions: { modelAssetBuffer: modelBytes, delegate },
        runningMode,
        outputFaceBlendshapes: true,
        minFaceDetectionConfidence: 0.5,
        minPoseDetectionConfidence: 0.5,
        minHandLandmarksConfidence: 0.5,
      },
    );
  } catch (err) {
    URL.revokeObjectURL(loaderUrl);
    URL.revokeObjectURL(wasmUrl);
    const wrapped = new Error('MEDIAPIPE_LOAD_FAILED');
    wrapped.reason = 'MEDIAPIPE_LOAD_FAILED';
    wrapped.notice = 'MediaPipeの初期化に失敗しました。収録を行わず既存ポーズを使います。';
    wrapped.cause = err;
    throw wrapped;
  }

  let closed = false;
  return {
    kind: 'mediapipe',
    detect(image, timestampMs = performance.now()) {
      if (runningMode === 'VIDEO') return landmarker.detectForVideo(image, timestampMs);
      return landmarker.detect(image);
    },
    detectToTendonRows(image, tendonNames = [], timestampMs = performance.now()) {
      const result = this.detect(image, timestampMs);
      return { result, ...holisticToTendonRows(result, tendonNames) };
    },
    async close() {
      if (closed) return;
      closed = true;
      try { landmarker.close?.(); } finally {
        URL.revokeObjectURL(loaderUrl);
        URL.revokeObjectURL(wasmUrl);
      }
    },
  };
}

/**
 * カメラ収録セッション。getUserMediaは利用者操作で開始したときだけ呼ぶ。
 * 停止時はトラックを止め、ランタイム解放は排他管理側で行う。
 */
export async function startCameraCapture({
  runtime,
  tendonNames = [],
  onRows = null,
  mediaDevices = globalThis.navigator?.mediaDevices,
  documentImpl = globalThis.document,
} = {}) {
  if (!runtime) throw new Error('MEDIAPIPE_RUNTIME_REQUIRED');
  if (!mediaDevices?.getUserMedia) {
    const err = new Error('CAMERA_UNAVAILABLE');
    err.reason = 'CAMERA_UNAVAILABLE';
    err.notice = 'この端末・ブラウザではカメラを利用できません。収録を行わず既存ポーズを使います。';
    throw err;
  }
  const stream = await mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false });
  const video = documentImpl.createElement('video');
  video.srcObject = stream;
  video.playsInline = true;
  video.muted = true;
  await video.play();
  let stopped = false;
  let frameId = null;
  const loop = () => {
    if (stopped) return;
    if (video.readyState >= 2) {
      try {
        const out = runtime.detectToTendonRows(video, tendonNames, performance.now());
        onRows?.(out);
      } catch { /* 1フレームの失敗で収録を止めない */ }
    }
    frameId = requestAnimationFrame(loop);
  };
  frameId = requestAnimationFrame(loop);
  return {
    video,
    stop() {
      stopped = true;
      if (frameId != null) cancelAnimationFrame(frameId);
      for (const track of stream.getTracks()) track.stop();
      video.srcObject = null;
    },
  };
}
