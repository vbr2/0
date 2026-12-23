/**
 * 遠隔取得コード署名検証用の公開鍵リスト（ECDSA P-256 JWK）。
 * 秘密鍵はシート・GAS・公開リポジトリへ置かない。
 * 鍵交代は新鍵を active として追加し、旧鍵を migrating として90日間併存させる。
 */
export const REMOTE_CODE_PUBLIC_KEYS = [
  // 本番鍵生成後に { key_id, generation, status: 'active' | 'migrating' | 'revoked', jwk: { kty, crv, x, y } } を登録する。
];
