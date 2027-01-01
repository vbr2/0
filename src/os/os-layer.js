// スマホ風OS層 本体。統一オブジェクト・アクション・承認・共通2D表示・
// ストーンメニュー・起動順序・カーリング対戦入口・スポーツカー往来を束ねる。
// 氷面モニターはリンク中央の表示面として共通2D表示の一部とし、職人対話・
// LLMセットアップ・承認も同じ共通2D画面で扱う。完成モデルがリンク中央に
// 現れて承認する流れは維持する。
import { OsSettingsStore, NOTE_NAMES } from './os-settings.js';
import { CommonScreen } from './common-screen.js';
import { BootSequence } from './boot-sequence.js';
import { StoneMenu, APP_STONES } from './stone-menu.js';
import { ActionApproval } from './action-approval.js';
import { CurlingMatch } from './curling-match.js';
import { CarTravel } from './car-travel.js';
import { RelayClient } from './relay-client.js';

export class OsLayer {
  constructor({ store = null, eventBus = null, year = 2026,
    relayEndpoint = '', fetchImpl = null, idTokenProvider = null,
    onCollisionNote = null } = {}) {
    this._eventBus = eventBus;
    this.settingsStore = new OsSettingsStore(store);
    this.screen = new CommonScreen(this.settingsStore);
    this.boot = new BootSequence({ screen: this.screen,
      onPhase: (entry) => this._publish('os.boot-phase', entry) });
    this.menu = new StoneMenu({ screen: this.screen });
    this.approval = new ActionApproval({
      onQueueChange: (count) => { this.menu.setApprovalCount(count); },
    });
    this.curling = new CurlingMatch({
      notes: this._noteSequence(), onCollisionNote });
    this.carTravel = new CarTravel({ year });
    this.relay = new RelayClient({ endpoint: relayEndpoint, fetchImpl, idTokenProvider });
    this._iceMessage = null;
    this._artisanState = null;
    this._provisionalModel = null;
    this._registerDefaultActions();
  }

  _publish(type, detail) {
    this._eventBus?.publish({ type, sourceId: 'engine.OsLayer', ...detail });
  }

  _noteSequence() {
    const notes = this.settingsStore.settings.notes;
    return APP_STONES.map((stone) => notes[stone.id]).filter(Boolean);
  }

  _registerDefaultActions() {
    // 完成モデルの本登録・公開は承認必須（外へ出る）。
    this.approval.registerAction('model.publish', {
      title: '完成モデルを本登録して公開', target: 'モデリング完成モデル',
      summary: 'モデルを本登録して公開する', reversible: true,
      external: true, affectsOthers: false,
      execute: async (params) => {
        this._provisionalModel = null;
        this._publish('os.model-published', { modelId: params?.modelId || null });
        return { published: true, modelId: params?.modelId || null };
      },
      undo: async () => { this._publish('os.model-unpublished', {}); },
    });
    // 端末内の表示切替は取り消せる・外へ出ない・他者へ影響しないため自動OK。
    this.approval.registerAction('screen.show-message', {
      title: '中央画面に案内を表示', target: '共通2D画面',
      summary: '案内文を表示する', reversible: true,
      execute: async (params) => { this.showIceMessage(params?.message || ''); return { shown: true }; },
      undo: async () => { this.clearIceMessage(); },
    });
  }

  async loadSettings() {
    const settings = await this.settingsStore.load();
    this.curling._notes = this._noteSequence();
    return settings;
  }

  async saveSettings(patch) {
    const settings = await this.settingsStore.save(patch);
    this.curling._notes = this._noteSequence();
    this._publish('os.settings-saved', { settings });
    return settings;
  }

  // 氷面モニター＝リンク中央の表示面（共通2D表示の一部）。
  showIceMessage(message, kind = 'notice') {
    this._iceMessage = { message: String(message ?? ''), kind };
    this.screen.show('ice-monitor',
      { title: '氷面モニター', message: this._iceMessage.message }, 'rink-center');
    return this._iceMessage;
  }

  clearIceMessage() {
    this._iceMessage = null;
    this.screen.setCamera('menu-top');
  }

  // 職人対話・LLMセットアップも同じ共通2D画面で扱う。
  showArtisanDialog(state) {
    this._artisanState = state;
    this.screen.show('modeling',
      { title: '職人対話', state }, 'rink-center');
    return state;
  }

  showLlmSetup(state = {}) {
    this.screen.show('chat',
      { title: 'LLMセットアップ', state,
        note: '外部APIは自前中継のみ。APIキーはブラウザに保存しません。' },
      'rink-center');
    return this.screen.getState();
  }

  // 完成モデルがリンク中央に出現し、承認待ち（黄色ストーン）になる。
  async presentCompletedModel(model = {}) {
    this._provisionalModel = { ...model, surfaceId: 'rink-center',
      appearedAtCenter: true };
    this.screen.show('approval',
      { title: '完成モデル', model: this._provisionalModel }, 'rink-center');
    const proposal = await this.approval.propose('model.publish',
      { modelId: model.id || null }, { source: 'artisan' });
    return { model: this._provisionalModel, proposal };
  }

  // カーリング対戦入口（ハウス）。対戦中は文字を消す。
  async startCurling(mode = 'ai', perTeam = 4) {
    // 再戦時は対戦中のまま開始し直す（入口は初回のみハウス判定）。
    if (!this.menu.inGame) {
      const entry = this.menu.tapHouse();
      if (!entry.ok) return entry;
    }
    const result = await this.curling.start(mode, perTeam);
    if (result.ok) {
      this.menu.setInGame(true);
      this.screen.setCamera('menu-top');
    }
    return result;
  }

  endCurlingToMenu() {
    const result = this.curling.endToMenu();
    this.menu.setInGame(false);
    this.screen.setCamera('menu-top');
    return result;
  }

  noteNames() { return [...NOTE_NAMES]; }

  getState() {
    return {
      boot: this.boot.getState(),
      screen: this.screen.getState(),
      menu: this.menu.getState(),
      approval: this.approval.getState(),
      curling: this.curling.getState(),
      carTravel: this.carTravel.getState(),
      relay: this.relay.getState(),
      settings: this.settingsStore.settings,
      iceMessage: this._iceMessage,
      provisionalModel: this._provisionalModel,
    };
  }
}
