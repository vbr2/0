/**
 * テクスチャ不使用の色分け・質感カタログ（3Dモデリング設計規約準拠）。
 * 木目・大理石風・水・氷は画像ではなくプロシージャルShaderで表す。
 */
export const MATERIAL_CATALOG = {
  wood: { color: '#7c5338', roughness: 0.85, metalness: 0.0, shaderPattern: 'wood-grain' },
  foliage: { color: '#1f5f3b', roughness: 0.82, metalness: 0.0 },
  stone: { color: '#8f969e', roughness: 0.9, metalness: 0.05 },
  marble: { color: '#e8e6e1', roughness: 0.35, metalness: 0.0, shaderPattern: 'marble-vein' },
  plaster: { color: '#e5ddd0', roughness: 0.88, metalness: 0.0 },
  metal: { color: '#9ca3af', roughness: 0.35, metalness: 0.85 },
  ice: { color: '#dbeafe', roughness: 0.15, metalness: 0.1, shaderPattern: 'ice-reflect' },
  water: { color: '#2e7fb8', roughness: 0.1, metalness: 0.0, opacity: 0.75, shaderPattern: 'water-reflect' },
  fabric: { color: '#b45309', roughness: 0.95, metalness: 0.0 },
  clay: { color: '#a9714b', roughness: 0.9, metalness: 0.0 },
  ceramic: { color: '#c0392b', roughness: 0.4, metalness: 0.0 },
  accent: { color: '#38bdf8', roughness: 0.45, metalness: 0.15 },
};

export function getMaterialSpec(name) {
  const spec = MATERIAL_CATALOG[name] || MATERIAL_CATALOG.stone;
  return { ...spec }; // 常に map / texture なし
}

// プロシージャルShader定義（画像テクスチャを使わない表面表現）
export function proceduralShader(pattern, baseColor) {
  const patterns = {
    'wood-grain': 'float g = sin((vPos.x + vPos.y * 0.35) * 90.0) * 0.5 + 0.5;',
    'marble-vein': 'float g = sin((vPos.x * 6.0 + sin(vPos.y * 14.0)) * 3.14159) * 0.5 + 0.5;',
    'water-reflect': 'float g = sin(vPos.x * 22.0 + uTime * 1.7) * sin(vPos.z * 19.0 - uTime * 1.3) * 0.5 + 0.5;',
    'ice-reflect': 'float g = pow(max(0.0, sin(vPos.x * 9.0) * sin(vPos.z * 7.0)), 3.0);',
  };
  const body = patterns[pattern] || 'float g = 0.0;';
  return {
    type: 'procedural',
    pattern: pattern || 'flat',
    uniforms: { baseColor: baseColor || '#ffffff', uTime: 0 },
    fragment: `varying vec3 vPos; uniform vec3 baseColor; uniform float uTime;\nvoid main(){ ${body} vec3 c = baseColor * (0.88 + 0.24 * g); gl_FragColor = vec4(c, 1.0); }`,
  };
}
