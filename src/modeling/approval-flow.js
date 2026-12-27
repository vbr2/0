/**
 * 承認2区分・3面証跡・案内役／職人分離（TI-K04-01／TI-TM-I14）。
 *
 * - 公式サンプル承認（official-sample）: 制作側エージェントの企画サンプル。
 *   提示面は公式サンプル承認欄、承認後にのみ登録・公開（published=true）。
 * - プレイヤー承認（player）: 職人対話で作ったモデルの仮出現承認。
 *   提示面は氷面（スケート）／チャット、承認後は配置確定のみで公開しない。
 * 2区分は画面表示・保存区分（approvalType）・決定経路で分離し、
 * 取り違えた決定は APPROVAL_TYPE_MISMATCH で拒否する。
 * 両区分とも3面証跡（正面・側面・上面の投影実測）と検証結果を提示する。
 *
 * 案内役エージェントは時代移動とストーリー案内のみを担い、
 * モデリング対話・生産は職人が担う。住人役エージェントは置かない。
 */
import { renderMask } from './core/engine-base.js';

export const APPROVAL_TYPES = Object.freeze({
  OFFICIAL: 'official-sample',
  PLAYER: 'player',
});

export const APPROVAL_LABELS = Object.freeze({
  [APPROVAL_TYPES.OFFICIAL]: '公式サンプル承認（制作側の企画サンプル）',
  [APPROVAL_TYPES.PLAYER]: 'プレイヤー承認（職人対話）',
});

// 決定を受け付ける面（区分ごとに分離する）
export const APPROVAL_SURFACES = Object.freeze({
  [APPROVAL_TYPES.OFFICIAL]: Object.freeze(['official_panel']),
  [APPROVAL_TYPES.PLAYER]: Object.freeze(['ice_monitor', 'chat']),
});

export const AGENT_ROLES = Object.freeze({
  guide: Object.freeze({
    label: '案内役',
    can: Object.freeze(['era-travel', 'story-guide', 'area-guide']),
    cannot: Object.freeze(['modeling', 'production', 'approval']),
  }),
  artisan: Object.freeze({
    label: '職人',
    can: Object.freeze(['modeling', 'production', 'sample-presentation']),
    cannot: Object.freeze(['era-travel', 'story-guide']),
  }),
  // 住人役は置かない（役割として存在しない）
});

export function assertAgentAction(role, action) {
  const def = AGENT_ROLES[role];
  if (!def) return { ok: false, reason: `UNKNOWN_AGENT_ROLE:${role}` };
  if (def.cannot.includes(action)) {
    return { ok: false, reason: `AGENT_ROLE_FORBIDDEN:${role}:${action}` };
  }
  if (!def.can.includes(action)) {
    return { ok: false, reason: `AGENT_ACTION_NOT_ASSIGNED:${role}:${action}` };
  }
  return { ok: true, role, action };
}

// 部品列を投影可能なメッシュ部品へ正規化する。
// エンジン生成メッシュ（vertices/faces）はそのまま、部品リスト形式
// （instances）は各インスタンスの外接箱として投影する（証跡表示用）。
export function partsToMeshParts(parts = []) {
  const out = [];
  for (const part of parts) {
    if (Array.isArray(part.vertices) && Array.isArray(part.faces)) {
      out.push(part);
      continue;
    }
    const origin = part.origin || [0, 0, 0];
    for (const inst of part.instances || []) {
      const [cx, cy, cz] = [
        (inst.position?.[0] || 0) + origin[0],
        (inst.position?.[1] || 0) + origin[1],
        (inst.position?.[2] || 0) + origin[2],
      ];
      let hx = 0.05; let hy = 0.05; let hz = 0.05;
      if ((part.geometry || part.kind) === 'plane-instances' && inst.size) {
        // 平面は回転して水平に置かれる（size=[幅,奥行]）
        [hx, hy, hz] = [inst.size[0] / 2, 0.01, inst.size[1] / 2];
      } else if (inst.size) { [hx, hy, hz] = [inst.size[0] / 2, inst.size[1] / 2, inst.size[2] / 2]; }
      else if (inst.radii) { [hx, hy, hz] = inst.radii; }
      else if (inst.height !== undefined) { hx = hz = inst.radius || 0.05; hy = inst.height / 2; }
      else if (inst.radius) { hx = hy = hz = inst.radius; }
      const v = [];
      for (const dx of [-hx, hx]) for (const dy of [-hy, hy]) for (const dz of [-hz, hz]) {
        v.push([cx + dx, cy + dy, cz + dz]);
      }
      // 箱の12三角形（頂点順: x-/x+ × y-/y+ × z-/z+）
      const faces = [
        [0, 1, 3], [0, 3, 2], [4, 6, 7], [4, 7, 5],
        [0, 4, 5], [0, 5, 1], [2, 3, 7], [2, 7, 6],
        [0, 2, 6], [0, 6, 4], [1, 5, 7], [1, 7, 3],
      ];
      out.push({ id: part.id, color: inst.color || part.color, vertices: v, faces });
    }
  }
  return out;
}

function maskRows(mask, rows = 18, cols = 36) {
  const lines = [];
  for (let r = 0; r < rows; r++) {
    let line = '';
    for (let c = 0; c < cols; c++) {
      const gy = Math.floor((r / rows) * mask.grid);
      const gx = Math.floor((c / cols) * mask.grid);
      // 上を+yとして表示するため行を反転する
      line += mask.cells[(mask.grid - 1 - gy) * mask.grid + gx] ? '█' : '·';
    }
    lines.push(line);
  }
  return lines;
}

/**
 * 3面証跡（正面・側面・上面）を実測して返す。
 * 各面の占有率・中心・縦横比・投影図（文字グリッド）を含む。
 */
export function makeThreeViewEvidence(parts = [], { grid = 96 } = {}) {
  const meshParts = partsToMeshParts(parts);
  const views = {};
  for (const view of ['front', 'side', 'top']) {
    const mask = renderMask(meshParts, { grid, view });
    views[view] = {
      view,
      label: view === 'front' ? '正面' : view === 'side' ? '側面' : '上面',
      occupancy: mask.occupancy,
      centerU: mask.centerU,
      centerV: mask.centerV,
      aspect: mask.aspect,
      bbox: mask.bbox,
      rows: maskRows(mask),
    };
  }
  return {
    views,
    elementCount: parts.length,
    meshPartCount: meshParts.length,
  };
}

export class ApprovalFlow {
  constructor(manager, eventBus = null) {
    this._manager = manager;
    this._eventBus = eventBus;
    this._presentations = new Map(); // localModelId -> presentation
  }

  /**
   * 企画サンプル提示（TI-K04-01）: 生産パイプラインで生成し、
   * 3面証跡＋検証結果を添えて承認待ちとして提示する。
   * 承認前は登録・公開されない（published=false、仮出現のみ）。
   */
  async proposeSample({
    spec, craftType = null, areaId = 'kaitaku',
    approvalType = APPROVAL_TYPES.OFFICIAL, author = 'kaitaku-agent',
  } = {}) {
    const roleCheck = assertAgentAction('artisan', 'sample-presentation');
    if (!roleCheck.ok) return { ok: false, reason: roleCheck.reason };
    const result = await this._manager.produce(spec, {
      callMode: 'area', craftType, locationRef: areaId,
      channel: approvalType === APPROVAL_TYPES.OFFICIAL ? 'official_panel' : 'chat',
      author, approvalType,
    });
    if (!result.ok) return result;
    const evidence = makeThreeViewEvidence(result.mesh?.parts || result.model?.parts || []);
    const presentation = {
      localModelId: result.provisional.localModelId,
      approvalType,
      approvalLabel: APPROVAL_LABELS[approvalType],
      surfaces: [...APPROVAL_SURFACES[approvalType]],
      name: spec.name || spec.kind || result.provisional.localModelId,
      areaId,
      triangles: result.mesh?.getTriangleCount?.() ?? null,
      score: result.verification?.score ?? null,
      gates: result.verification?.gates ?? null,
      failedGates: result.verification?.failedGates ?? null,
      evidence,
      published: false,
      approvalState: 'provisional',
    };
    this._presentations.set(presentation.localModelId, presentation);
    this._eventBus?.publish({
      type: 'modeling.sample-presented', sourceId: 'modeling.ApprovalFlow',
      localModelId: presentation.localModelId, approvalType, areaId,
      message: `${presentation.approvalLabel}: 「${presentation.name}」のサンプルを提示しました（3面証跡・検証結果付き）。承認後にのみ登録・公開されます。`,
    });
    return { ok: true, presentation, production: result };
  }

  getPresentation(localModelId) {
    return this._presentations.get(localModelId) || null;
  }

  listPresentations(approvalType = null) {
    return [...this._presentations.values()]
      .filter((p) => !approvalType || p.approvalType === approvalType);
  }

  /**
   * 承認・差し戻し。区分と面が一致しない決定は拒否する（取り違え防止）。
   * 公式サンプル承認の承認でのみ published=true（登録・公開）になる。
   */
  async decide(localModelId, decision, { approvalType, surface } = {}) {
    const presentation = this._presentations.get(localModelId);
    const record = this._manager.getProvisional(localModelId);
    const actualType = presentation?.approvalType || record?.approvalType || APPROVAL_TYPES.PLAYER;
    if (approvalType && approvalType !== actualType) {
      return { ok: false, reason: `APPROVAL_TYPE_MISMATCH:${approvalType}!=${actualType}` };
    }
    const surfaces = APPROVAL_SURFACES[actualType] || [];
    if (surface && !surfaces.includes(surface)) {
      return { ok: false, reason: `APPROVAL_SURFACE_FORBIDDEN:${surface}:${actualType}` };
    }
    const result = await this._manager.decideApproval(
      localModelId, decision, surface || surfaces[0], actualType,
    );
    if (result.ok && presentation) {
      presentation.approvalState = result.record.approvalState;
      presentation.published = result.record.published === true;
    }
    return { ...result, approvalType: actualType, presentation: presentation || null };
  }
}
