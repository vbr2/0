// スマホ風OS層 ブラウザUI。
// メニューエリア（ハウス1つ＋アプリストーン9個）とリンク中央の平らな共通2D画面を
// 真上カメラ2か所で切り替える。ストーンは対戦以外で動かさない。
// アプリ画面は浮いたカードにせず影なし・角四角・紺白黄青のレトロ表示。
import { APP_STONES, MENU_HOUSE, stonePosition } from './stone-menu.js';
import { NOTE_FREQUENCIES, NOTE_NAMES } from './os-settings.js';
import { DISPLAY_SURFACES } from './common-screen.js';
import { CURLING_MATCH } from './curling-match.js';

const ICONS = {
  shop: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 10v10h16V10M3 6l1.5-3h15L21 6c0 2-1.5 3-3 3S15 8 15 6c0 2-1.5 3-3 3S9 8 9 6c0 2-1.5 3-3 3S3 8 3 6zM9 20v-6h6v6"/></svg>',
  chainsaw: '<svg viewBox="0 0 24 24" style="transform:scale(1.32)" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3.6 9.2V5.6h5.6v3.6"/><rect x="2.4" y="9.2" width="7.8" height="8.2" rx="1.6" fill="currentColor" stroke="none"/><circle cx="6.3" cy="13.3" r="1.7" fill="#fff" stroke="none"/><path d="M10.2 10.8h9.2a1.8 1.8 0 0 1 0 3.6h-9.2zM12.4 10.8l.8-2M15.6 10.8l.8-2M18.8 10.8l.8-2"/></svg>',
  cube: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3zM4 7.5l8 4.5 8-4.5M12 12v9"/></svg>',
  chat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 5h16v11H9l-5 4V5zM8 9h8M8 12.5h5"/></svg>',
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M4.5 12.5l5 5L19.5 6.5"/></svg>',
  history: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 12a8 8 0 1 1 2.3 5.6M4 12V6m0 6h6M12 8v4l3 2"/></svg>',
  gear: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M19.06 10.57 L21.92 10.70 L21.92 13.30 L19.06 13.43 L18.00 15.98 L19.93 18.09 L18.09 19.93 L15.98 18.00 L13.43 19.06 L13.30 21.92 L10.70 21.92 L10.57 19.06 L8.02 18.00 L5.91 19.93 L4.07 18.09 L6.00 15.98 L4.94 13.43 L2.08 13.30 L2.08 10.70 L4.94 10.57 L6.00 8.02 L4.07 5.91 L5.91 4.07 L8.02 6.00 L10.57 4.94 L10.70 2.08 L13.30 2.08 L13.43 4.94 L15.98 6.00 L18.09 4.07 L19.93 5.91 L18.00 8.02 Z"/><circle cx="12" cy="12" r="3.4" fill="#fff"/></svg>',
  data: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><ellipse cx="12" cy="5.5" rx="7.5" ry="2.8"/><path d="M4.5 5.5v13c0 1.5 3.4 2.8 7.5 2.8s7.5-1.3 7.5-2.8v-13M4.5 12c0 1.5 3.4 2.8 7.5 2.8s7.5-1.3 7.5-2.8"/></svg>',
  car: '<svg viewBox="0 0 24 24" style="transform:scale(1.22)" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M1.8 8.2h3.4l-.8 3M2 16.8v-2.2l2.4-1.3L7.2 9.4C7.8 8.4 8.8 7.9 10.2 7.9h3c1.9 0 3.2.8 4.5 2.2l1.6 1.7 2.2 1c1 .4 1.5 1.2 1.5 2.2v1.8h-2.4M9.4 16.8h5.4M2 16.8h2.6"/><path d="M8.1 11.2l1.6-2h2.9l2.2 2z"/><circle cx="7" cy="16.8" r="2.4"/><circle cx="17.2" cy="16.8" r="2.4"/><circle cx="7" cy="16.8" r=".7" fill="currentColor"/><circle cx="17.2" cy="16.8" r=".7" fill="currentColor"/></svg>',
};

const esc = (v) => String(v ?? '').replace(/[&<>"']/g,
  (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function createOsUi({ root, osLayer, hooks = {} }) {
  const scene = root.querySelector('#os-scene');
  const screenEl = root.querySelector('#os-appscreen');
  const statusEl = root.querySelector('#os-status');
  const bootEl = root.querySelector('#os-boot-screen');
  let audioCtx = null;
  let notesPlayed = 0;
  let gameTimer = null;
  let surfaceId = 'rink-center';

  const log = [];
  const say = (msg) => { statusEl.textContent = msg; log.push(msg); };

  function playNote(note, gain = 0.3) {
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const osc = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.value = NOTE_FREQUENCIES[note] || 440;
      g.gain.setValueAtTime(Math.min(gain, 0.6), audioCtx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + 0.9);
      osc.connect(g).connect(audioCtx.destination);
      osc.start(); osc.stop(audioCtx.currentTime + 0.95);
      notesPlayed += 1;
      return true;
    } catch { return false; }
  }
  osLayer.curling._onCollisionNote = (note, gain) => playNote(note, gain);

  function applySettingsToScreen() {
    const s = osLayer.settingsStore.settings;
    const surfaceScale = DISPLAY_SURFACES[surfaceId].scale / DISPLAY_SURFACES['rink-center'].scale;
    root.style.setProperty('--os-screen', String(s.screenScalePercent * surfaceScale));
    root.style.setProperty('--os-ratio', String(s.aspectW / s.aspectH));
    root.dataset.surface = surfaceId;
  }

  function setCamera(name) {
    root.dataset.camera = name;
    osLayer.screen.setCamera(name);
  }

  // --- ストーン生成（静止位置。対戦以外で動かさない） ---
  const stoneEls = new Map();
  for (const stone of APP_STONES) {
    const pos = stonePosition(stone);
    const btn = document.createElement('button');
    btn.className = 'os-stone' + (stone.id === 'approval' ? ' os-approval-yellow' : '');
    btn.dataset.appId = stone.id;
    btn.setAttribute('aria-label', stone.name);
    btn.style.left = `${pos.x * 100}%`;
    btn.style.top = `${660 + pos.y * 660}px`;
    btn.style.setProperty('--c', stone.color);
    btn.innerHTML = `<span class="os-body"></span><span class="os-band"></span>`
      + `<span class="os-icon">${ICONS[stone.icon]}</span>`
      + `<span class="os-label">${esc(stone.name)}</span>`
      + '<span class="os-badge" hidden></span>';
    btn.addEventListener('click', () => openApp(stone.id));
    scene.appendChild(btn);
    stoneEls.set(stone.id, btn);
  }
  const houseBtn = root.querySelector('#os-house');
  houseBtn.style.left = `${MENU_HOUSE.x * 100}%`;
  houseBtn.style.top = `${660 + MENU_HOUSE.y * 660 - 75}px`;
  houseBtn.addEventListener('click', openChooser);

  function refreshApprovalBadge() {
    const count = osLayer.approval.pendingCount;
    osLayer.menu.setApprovalCount(count);
    const badge = stoneEls.get('approval')?.querySelector('.os-badge');
    if (badge) {
      badge.hidden = !(count > 0 && !osLayer.menu.inGame);
      badge.textContent = String(count);
    }
    root.dataset.approvalCount = String(count);
  }

  function surfaceFooter() {
    return `<div class="os-surface-row"><span>表示面:</span>${
      Object.values(DISPLAY_SURFACES).map((s) =>
        `<button class="os-act os-small${s.id === surfaceId ? ' os-on' : ''}" data-surface="${s.id}">${esc(s.label)}</button>`).join('')
    }</div>`;
  }

  function bindSurfaceFooter() {
    screenEl.querySelectorAll('[data-surface]').forEach((btn) => {
      btn.addEventListener('click', () => {
        surfaceId = btn.dataset.surface;
        applySettingsToScreen();
        const camera = surfaceId === 'stage-wall' ? 'stage-wall-front'
          : surfaceId === 'carnavi' ? 'carnavi-front' : 'center-top';
        root.dataset.osCamera = camera;
        say(`表示面を${DISPLAY_SURFACES[surfaceId].label}へ切り替えました（画面は1つ、拡大率とタップ割り戻しだけ変更）。カメラ: ${camera}`);
        openApp(osLayer.screen.getState().appId || 'settings', { keepSurface: true });
      });
    });
  }

  function showScreen(html) {
    screenEl.innerHTML = html;
    root.classList.add('os-open');
    setCamera('center-top');
    applySettingsToScreen();
    bindSurfaceFooter();
    const close = screenEl.querySelector('.os-close');
    if (close) close.addEventListener('click', closeApp);
  }

  function closeApp() {
    root.classList.remove('os-open', 'os-choosing');
    osLayer.menu.closeApp();
    surfaceId = 'rink-center';
    applySettingsToScreen();
    setCamera('menu-top');
    say('メニューエリアへ戻りました（カメラは真上、ストーンは静止）。');
  }

  function openApp(appId, _opts = {}) {
    if (osLayer.menu.inGame) return;
    const stone = APP_STONES.find((s) => s.id === appId);
    if (!stone) return;
    osLayer.menu.tapStone(appId);
    hooks.onOpenApp?.(appId);
    if (appId === 'approval') return renderApproval();
    if (appId === 'settings') return renderSettings();
    if (appId === 'history') return renderHistory();
    if (appId === 'data') return renderData();
    if (appId === 'timemachine') return renderTimemachine();
    if (appId === 'modeling') return renderModeling();
    if (appId === 'chat') return renderChat();
    // 店舗・開拓
    showScreen(`<button class="os-close" aria-label="閉じる">×</button>
      <h2>${esc(stone.name)}</h2><p>${esc(stone.desc)}</p>
      <p>この画面は浮いたカードではなく、リンク中央の氷面に平らに置かれた共通2D画面です。</p>
      <div class="os-row"><button class="os-act" id="os-enter">入場する</button></div>
      ${surfaceFooter()}`);
    screenEl.querySelector('#os-enter').addEventListener('click', () => {
      hooks.onEnterArea?.(appId);
      say(`${stone.name}へ入場しました（下の3D表示と操作パネルで遊べます）。`);
    });
    say(`${stone.name}をリンク中央の画面で開きました（ストーンは静止）。`);
  }

  function renderApproval() {
    const pending = osLayer.approval.pending();
    showScreen(`<button class="os-close" aria-label="閉じる">×</button>
      <h2>承認待ち</h2>
      ${pending.length ? pending.map((item) => `
        <div class="os-approval-item" data-approval-id="${esc(item.id)}">
          <p><b>対象</b>: ${esc(item.target || item.title)}<br>
          <b>変更内容</b>: ${esc(item.summary)}<br>
          <b>取り消し</b>: ${item.undoable ? '可能（Undoできます）' : '不可'}</p>
          <div class="os-row">
            <button class="os-act" data-decide="approve" data-id="${esc(item.id)}">承認して実行</button>
            <button class="os-act os-ng" data-decide="reject" data-id="${esc(item.id)}">却下</button>
          </div>
        </div>`).join('')
        + '<div class="os-row"><button class="os-act" id="os-approve-all">まとめ承認</button></div>'
        : '<p>承認待ちはありません。</p>'}
      ${surfaceFooter()}`);
    screenEl.querySelectorAll('[data-decide]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const res = await osLayer.approval.decide(btn.dataset.id,
          btn.dataset.decide === 'approve');
        refreshApprovalBadge();
        say(res.status === 'executed' ? '承認して実行しました（黄色のストーンは静止したままです）。'
          : '却下しました（黄色のストーンは静止したままです）。');
        renderApproval();
      });
    });
    screenEl.querySelector('#os-approve-all')?.addEventListener('click', async () => {
      await osLayer.approval.decideAll(true);
      refreshApprovalBadge();
      say('まとめ承認で実行しました。');
      renderApproval();
    });
    say('承認画面をリンク中央に開きました。');
  }

  function renderSettings() {
    const s = osLayer.settingsStore.settings;
    showScreen(`<button class="os-close" aria-label="閉じる">×</button><h2>設定</h2>
      <p>画面サイズ: <b id="os-sv">${s.screenScalePercent}%</b></p>
      <input type="range" id="os-size" min="50" max="96" step="2" value="${s.screenScalePercent}">
      <p>縦横比（横:縦）: <b id="os-av">${s.aspectW}:${s.aspectH}</b></p>
      <label>横 <input type="range" id="os-aw" min="2" max="6" step="0.5" value="${s.aspectW}"></label>
      <label>縦 <input type="range" id="os-ah" min="2" max="6" step="0.5" value="${s.aspectH}"></label>
      <p>各ストーンの衝突音（音符）。IndexedDBに保存します。</p>
      ${APP_STONES.map((stone) => `<div class="os-setrow">
        <span class="os-dot" style="--c:${stone.color}"></span><label>${esc(stone.name)}</label>
        <select data-note="${stone.id}">${NOTE_NAMES.map((n) =>
          `<option ${s.notes[stone.id] === n ? 'selected' : ''}>${n}</option>`).join('')}</select>
      </div>`).join('')}
      ${surfaceFooter()}`);
    const save = async (patch) => {
      await osLayer.saveSettings(patch);
      applySettingsToScreen();
    };
    screenEl.querySelector('#os-size').addEventListener('input', async (e) => {
      screenEl.querySelector('#os-sv').textContent = `${e.target.value}%`;
      await save({ screenScalePercent: Number(e.target.value) });
      say(`画面サイズを${e.target.value}%に保存しました（IndexedDB）。`);
    });
    const onAspect = async () => {
      const aw = Number(screenEl.querySelector('#os-aw').value);
      const ah = Number(screenEl.querySelector('#os-ah').value);
      screenEl.querySelector('#os-av').textContent = `${aw}:${ah}`;
      await save({ aspectW: aw, aspectH: ah });
      say(`縦横比を${aw}:${ah}に保存しました（IndexedDB）。`);
    };
    screenEl.querySelector('#os-aw').addEventListener('input', onAspect);
    screenEl.querySelector('#os-ah').addEventListener('input', onAspect);
    screenEl.querySelectorAll('[data-note]').forEach((sel) => {
      sel.addEventListener('change', async () => {
        await save({ notes: { [sel.dataset.note]: sel.value } });
        playNote(sel.value, 0.25);
        say(`音符を保存しました: ${sel.dataset.note}=${sel.value}`);
      });
    });
    say('設定をリンク中央の画面で開きました。');
  }

  function renderHistory() {
    const audit = osLayer.approval.auditLog();
    showScreen(`<button class="os-close" aria-label="閉じる">×</button><h2>履歴</h2>
      ${audit.length ? `<pre class="os-pre">${esc(audit.map((a) =>
        `${new Date(a.at).toLocaleTimeString()} ${a.type} ${a.actionId || ''}`).join('\n'))}</pre>`
        : '<p>まだ履歴がありません。</p>'}
      ${surfaceFooter()}`);
  }

  function renderData() {
    showScreen(`<button class="os-close" aria-label="閉じる">×</button><h2>データ</h2>
      <p>端末内データはIndexedDB（大きなモデル等は任意OPFS）に保存し、localStorageは使いません。
      共有はモデル／エリア／ワールドの3層のみで、設定・履歴・承認待ちは端末内のみです。</p>
      <div class="os-row"><button class="os-act" id="os-export">設定をエクスポート</button></div>
      <pre class="os-pre" id="os-export-out"></pre>
      ${surfaceFooter()}`);
    screenEl.querySelector('#os-export').addEventListener('click', () => {
      screenEl.querySelector('#os-export-out').textContent =
        JSON.stringify(osLayer.settingsStore.settings, null, 2);
    });
  }

  function renderModeling() {
    osLayer.showArtisanDialog({ state: 'ready' });
    showScreen(`<button class="os-close" aria-label="閉じる">×</button><h2>モデリング</h2>
      <p>職人対話は共通2D画面で扱います。完成モデルはリンク中央に出現し、承認待ち（黄色ストーン）になります。</p>
      <div class="os-row">
        <button class="os-act" id="os-propose-model">完成モデルを提示（承認待ちを作る）</button>
        <button class="os-act os-ng" id="os-open-modeling">モデリング画面を開く</button>
      </div>${surfaceFooter()}`);
    screenEl.querySelector('#os-propose-model').addEventListener('click', async () => {
      await osLayer.presentCompletedModel({ id: 'demo-model', name: '完成モデル（提示）' });
      refreshApprovalBadge();
      say('完成モデルがリンク中央に出現し、承認待ちになりました（黄色ストーンに件数バッジ）。');
      closeApp();
    });
    screenEl.querySelector('#os-open-modeling').addEventListener('click', () => {
      hooks.onOpenModeling?.();
    });
  }

  function renderChat() {
    osLayer.showLlmSetup({});
    showScreen(`<button class="os-close" aria-label="閉じる">×</button><h2>チャット</h2>
      <p>LLMセットアップも共通2D画面で扱います。外部APIは自前中継のみで、
      APIキーはシート専用タブ保管、ブラウザに保存しません。GASへのアクセスはログイン必須です。</p>
      <div class="os-row"><button class="os-act" id="os-open-chat">チャット欄を開く</button></div>
      ${surfaceFooter()}`);
    screenEl.querySelector('#os-open-chat').addEventListener('click', () => {
      hooks.onOpenChat?.();
    });
  }

  function renderTimemachine(keepMessage = null) {
    const year = hooks.getYear?.() ?? osLayer.carTravel.carnavi().year;
    osLayer.carTravel.setYear(year);
    const navi = osLayer.carTravel.carnavi();
    showScreen(`<button class="os-close" aria-label="閉じる">×</button><h2>タイムマシン</h2>
      <div class="os-carnavi" id="os-carnavi">
        <p><b>カーナビ</b> 現在: ${esc(navi.yearLabel)}<br>
        車往来: ${navi.carTravelAvailable ? '可' : '不可（徒歩のみ）'}<br>
        ${esc(navi.availabilityReason)}<br>
        車の位置: ${navi.carAreaId === 'skate' ? 'スケート駐車位置' : '開拓駐車位置'}<br>
        速度しきい値 ${navi.thresholdMps}m/s への接近: <span id="os-threshold-label">${Math.round(navi.thresholdApproach * 100)}%</span></p>
        <div class="os-bar"><div id="os-threshold-bar" style="width:${Math.round(navi.thresholdApproach * 100)}%"></div></div>
      </div>
      <p>往来は経路到着、時代移動は速度しきい値超過で区別します。</p>
      <label>速度 (m/s) <input type="range" id="os-speed" min="0" max="6" step="0.1" value="${navi.speedMps}"></label>
      <div class="os-row">
        <button class="os-act" id="os-travel-kaitaku">車で開拓へ</button>
        <button class="os-act" id="os-travel-skate">車でスケートへ</button>
        <button class="os-act os-ng" id="os-walk-kaitaku">徒歩で開拓へ</button>
      </div>
      <p id="os-travel-msg"></p>
      ${surfaceFooter()}`);
    screenEl.querySelector('#os-speed').addEventListener('input', (e) => {
      osLayer.carTravel.setSpeed(Number(e.target.value));
      const n = osLayer.carTravel.carnavi();
      screenEl.querySelector('#os-threshold-bar').style.width =
        `${Math.round(n.thresholdApproach * 100)}%`;
      screenEl.querySelector('#os-threshold-label').textContent =
        `${Math.round(n.thresholdApproach * 100)}%${n.eraMovement ? '（時代移動）' : n.nearThreshold ? '（接近中）' : ''}`;
    });
    const travel = (to, byCar) => {
      const res = osLayer.carTravel.travel(to, { byCar });
      const msg = res.ok
        ? `${res.mode === 'car' ? '車で' : '徒歩で'}${to === 'kaitaku' ? '開拓' : 'スケート'}へ到着しました。車の位置: ${res.carAreaId}${res.carLeftBehind ? '（車は出発側に残りました）' : ''}`
        : (res.message || '往来できませんでした。');
      screenEl.querySelector('#os-travel-msg').textContent = msg;
      say(msg);
      if (res.ok) hooks.onTravel?.(to, res);
      setTimeout(() => renderTimemachine(msg), 600);
    };
    screenEl.querySelector('#os-travel-kaitaku').addEventListener('click', () => travel('kaitaku', true));
    screenEl.querySelector('#os-travel-skate').addEventListener('click', () => travel('skate', true));
    screenEl.querySelector('#os-walk-kaitaku').addEventListener('click', () => travel('kaitaku', false));
    say(keepMessage || 'タイムマシン（カーナビ）をリンク中央の画面で開きました。');
  }

  // --- カーリング対戦 ---
  function openChooser() {
    if (osLayer.menu.inGame) return;
    showScreen(`<button class="os-close" aria-label="閉じる">×</button>
      <h2>カーリング対戦</h2>
      <p>赤と青が交互に投げ、ハウス中心に一番近いチームが得点します。</p>
      <label>各チームのストーン数
        <select id="os-stone-count"><option>3</option><option selected>4</option><option>5</option></select>
      </label>
      <div class="os-row">
        <button class="os-act os-red" id="os-mode-2p">2人対戦</button>
        <button class="os-act" id="os-mode-ai">AI対戦（あなた＝赤）</button>
      </div>${surfaceFooter()}`);
    const count = () => Number(screenEl.querySelector('#os-stone-count').value);
    screenEl.querySelector('#os-mode-2p').addEventListener('click', () => startMatch('2p', count()));
    screenEl.querySelector('#os-mode-ai').addEventListener('click', () => startMatch('ai', count()));
    say('対戦方式を選んでください（リンク中央の画面）。');
  }

  const gameStoneEls = [];
  function renderGameStones() {
    const state = osLayer.curling.getState();
    const w = scene.clientWidth;
    const scale = w / (CURLING_MATCH.rinkHalfWidthM * 2);
    const toPx = (s) => ({
      x: w / 2 + s.x * scale,
      y: 660 + 330 + s.z * (660 / (CURLING_MATCH.rinkHalfLengthM * 2)),
    });
    state.stones.forEach((stone, i) => {
      let el = gameStoneEls[i];
      if (!el) {
        el = document.createElement('div');
        el.className = 'os-gstone';
        el.innerHTML = '<span class="os-body"></span><span class="os-band"></span><span class="os-handle"></span>';
        scene.appendChild(el);
        gameStoneEls[i] = el;
        attachDrag(el);
      }
      el.style.setProperty('--c', stone.team === 'red' ? '#c0392b' : '#2f6fb2');
      el.classList.toggle('os-current', stone.isCurrent);
      const p = toPx(stone);
      el.style.left = `${p.x}px`;
      el.style.top = `${p.y}px`;
    });
    while (gameStoneEls.length > state.stones.length) {
      gameStoneEls.pop()?.remove();
    }
    const board = root.querySelector('#os-scoreboard');
    if (board) {
      const red = board.querySelector('#os-team-red');
      const blue = board.querySelector('#os-team-blue');
      const msg = board.querySelector('#os-turn-msg');
      if (state.over && state.score) {
        red.textContent = `赤 ${state.score.red}点`;
        blue.textContent = `青 ${state.score.blue}点`;
        msg.textContent = state.score.winner === 'draw'
          ? '引き分けです。' : `${state.score.winner === 'red' ? '赤' : '青'}チームの勝ちです。`;
      } else {
        red.textContent = `赤 ${state.thrown.red}/${state.perTeam}`;
        blue.textContent = `青 ${state.thrown.blue}/${state.perTeam}`;
        msg.textContent = state.moving ? '滑走中…'
          : `${state.mode === 'ai' && state.turn === 'blue' ? 'AI（青）' : state.turn === 'red' ? '赤' : '青'}の番`;
      }
      red.classList.toggle('os-turn', !state.over && state.turn === 'red');
      blue.classList.toggle('os-turn', !state.over && state.turn === 'blue');
    }
    return state;
  }

  function attachDrag(el) {
    let drag = null;
    el.addEventListener('pointerdown', (e) => {
      const state = osLayer.curling.getState();
      if (!state.mode || state.over || state.moving) return;
      if (state.mode === 'ai' && state.turn === 'blue') return;
      drag = { x: e.clientX, y: e.clientY };
      el.setPointerCapture(e.pointerId);
    });
    el.addEventListener('pointerup', (e) => {
      if (!drag) return;
      const dx = e.clientX - drag.x;
      const dy = e.clientY - drag.y;
      drag = null;
      if (Math.hypot(dx, dy) < 14) return;
      const scale = scene.clientWidth / (CURLING_MATCH.rinkHalfWidthM * 2);
      throwCurrent(dx / scale * 0.55, dy / (660 / (CURLING_MATCH.rinkHalfLengthM * 2)) * 0.55);
    });
  }

  function throwCurrent(vx, vz) {
    const res = osLayer.curling.throwCurrent(vx, vz);
    if (res.ok) say(`${res.team === 'red' ? '赤' : '青'}が投げました（音符 ${res.note}）。`);
    return res;
  }

  async function startMatch(mode, perTeam) {
    root.classList.remove('os-open');
    const res = await osLayer.startCurling(mode, perTeam);
    if (!res.ok) { say('対戦を開始できませんでした。'); return res; }
    root.classList.add('os-game');
    setCamera('menu-top');
    stoneEls.forEach((el) => { el.style.display = 'none'; });
    refreshApprovalBadge();
    renderGameStones();
    say(`カーリング対戦開始（${mode === 'ai' ? 'AI対戦' : '2人対戦'}、各${perTeam}個）。黄色く光るストーンをドラッグして投げてください。文字は消えています。`);
    clearInterval(gameTimer);
    let aiWait = 0;
    gameTimer = setInterval(() => {
      const before = osLayer.curling.getState();
      // 実時間より速く進めて対戦の待ち時間を抑える（物理刻みは1/60固定）
      for (let i = 0; i < 8; i++) osLayer.curling.step(1 / 60);
      const state = renderGameStones();
      if (state.mode === 'ai' && state.turn === 'blue' && !state.moving && !state.over) {
        aiWait += 1;
        if (aiWait > 45) { aiWait = 0; osLayer.curling.aiThrow(); }
      } else aiWait = 0;
      if (state.over && !before.over) {
        say(`エンド終了：赤${state.score.red}点 - 青${state.score.blue}点。再戦かメニュー復帰を選んでください。`);
      }
    }, 16);
    return res;
  }

  function endMatch() {
    clearInterval(gameTimer);
    osLayer.endCurlingToMenu();
    root.classList.remove('os-game');
    gameStoneEls.splice(0).forEach((el) => el.remove());
    stoneEls.forEach((el) => { el.style.display = ''; });
    refreshApprovalBadge();
    setCamera('menu-top');
    say('メニューエリアへ戻りました（ストーンの文字が戻りました）。');
  }

  root.querySelector('#os-rematch')?.addEventListener('click', async () => {
    const state = osLayer.curling.getState();
    gameStoneEls.splice(0).forEach((el) => el.remove());
    await startMatch(state.mode || 'ai', state.perTeam || 4);
  });
  root.querySelector('#os-end-game')?.addEventListener('click', endMatch);

  // --- 起動画面（標準サイズ→進捗→指定サイズ配置→メニューカメラ） ---
  function showBootStandard() {
    root.dataset.camera = 'center-top';
    root.classList.add('os-booting');
    bootEl.hidden = false;
    bootEl.dataset.size = 'standard';
    bootEl.querySelector('#os-boot-title').textContent = '起動中（標準サイズ）';
    bootEl.querySelector('#os-boot-progress').textContent = '0%';
    bootEl.querySelector('#os-boot-bar-fill').style.width = '0%';
  }
  function showBootProgress(progress) {
    bootEl.querySelector('#os-boot-progress').textContent =
      `${progress.overall}%（初期化 ${progress.init}% / モデリング ${progress.modeling}%）`;
    bootEl.querySelector('#os-boot-bar-fill').style.width = `${progress.overall}%`;
  }
  function showBootConfigured() {
    bootEl.dataset.size = 'configured';
    const s = osLayer.settingsStore.settings;
    bootEl.style.width = `${s.screenScalePercent}%`;
    bootEl.style.aspectRatio = `${s.aspectW} / ${s.aspectH}`;
    bootEl.querySelector('#os-boot-title').textContent =
      `起動完了（指定サイズ ${s.screenScalePercent}%・${s.aspectW}:${s.aspectH}）`;
    bootEl.querySelector('#os-boot-progress').textContent = '100%';
    bootEl.querySelector('#os-boot-bar-fill').style.width = '100%';
  }
  function finishBootToMenu() {
    bootEl.hidden = true;
    root.classList.remove('os-booting');
    setCamera('menu-top');
    say('メニューエリアが最初の操作画面です。ストーンをタップしてください。ハウスでカーリング対戦が始まります。');
  }

  applySettingsToScreen();
  refreshApprovalBadge();

  return {
    openApp, closeApp, openChooser, startMatch, endMatch, throwCurrent,
    renderGameStones, refreshApprovalBadge, playNote, say,
    showBootStandard, showBootProgress, showBootConfigured, finishBootToMenu,
    setCamera,
    get notesPlayed() { return notesPlayed; },
    get log() { return [...log]; },
    stoneElements: stoneEls,
  };
}
