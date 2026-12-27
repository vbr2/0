// 判断事項19件: 3層境界（TI-M-UT03）・所有分担（TI-K12-01）・橋セット現行合わせ（TI-K13-01）
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { AREA_PLACEMENTS, placementFor } from '../src/modeling/area-placements.js';
import { splitThreeLayers, validateReceived, makeEnvelope, makeProvenance } from '../src/modeling/three-layer.js';
const readJson=(r)=>JSON.parse(readFileSync(new URL(r,import.meta.url),'utf8'));

test('モデル層JSONは配置を持たず、配置はエリア層placements.jsonが正本',()=>{
  const placements=readJson('../src/assets/areas/placements.json');
  assert.deepEqual(placements.placements, AREA_PLACEMENTS);
  for(const f of readdirSync(new URL('../src/assets/models/',import.meta.url))){
    const d=readJson(`../src/assets/models/${f}`);
    assert.equal(d.position,undefined,f); assert.equal(d.areaId,undefined,f); assert.equal(d.worldId,undefined,f);
  }
  assert.deepEqual(placementFor('skate-tree').position,[22,0.02,-22]);
  assert.deepEqual(placementFor('shop-building').position,[-27,0,-14]);
});

test('所有分担: 各モデルは単一所有エリアを持ち二重保存がない',()=>{
  const own=readJson('../src/assets/areas/ownership.json');
  const man=readJson('../src/assets/manifests/models-manifest.json');
  assert.equal(man.version,'16'); // TI-K03-01登録で15→16
  for(const p of AREA_PLACEMENTS){
    assert.equal(own.owners[p.modelId],p.areaId,p.modelId);
    const entry=man.models.find(m=>m.modelId===p.modelId);
    if(entry) assert.equal(entry.areaId,p.areaId,p.modelId);
  }
  assert.equal(new Set(Object.keys(own.owners)).size,AREA_PLACEMENTS.length);
});

test('橋セットは現行承認構成（しまなみ連続橋+飛び石）で分担が明記される',()=>{
  const own=readJson('../src/assets/areas/ownership.json');
  assert.deepEqual(own.bridgeSet.models,['kaitaku-shimanami-bridge','kaitaku-shimanami-strait']);
  assert.equal(own.bridgeSet.createdYear,1999);
  assert.equal(own.bridgeSet.artisans.steelBridge,'からくり師');
  assert.equal(own.bridgeSet.artisans.terrainBanks,'庭師');
  for(const id of own.bridgeSet.models){
    const d=readJson(`../src/assets/models/${id}.json`);
    assert.equal(d.published,true,id);
  }
});

test('3層分離と受信検証: 配置埋め込みモデル層は破棄される',()=>{
  const tree=readJson('../src/assets/models/skate-tree.json');
  const layers=splitThreeLayers(tree,'skate');
  assert.equal(layers.model.position,undefined);
  const env=makeEnvelope({model:tree,area:{areaId:'skate'},world:{},provenance:makeProvenance({})});
  assert.equal(validateReceived(env).ok,true);
  const bad=makeEnvelope({model:{...tree,position:[0,0,0]},area:{},world:{},provenance:makeProvenance({})});
  const res=validateReceived(bad); assert.equal(res.ok,false); assert.equal(res.discarded,true);
});
