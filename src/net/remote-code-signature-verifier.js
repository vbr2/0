import { attachContracts } from '../remote/operable-base.js';
import { REMOTE_CODE_PUBLIC_KEYS } from '../remote/public-keys.js';

export const SIGNATURE_DOMAIN_PREFIX = 'ai-game-remote-code/v1';

const encoder = new TextEncoder();

/**
 * 署名対象バイト列の正規化（ゲームエンジン詳細設計書 §16.11）。
 * 各項目を「4バイト Big-Endian バイト長 + UTF-8 バイト列」で連結する。
 */
export function buildCanonicalPayloadBytes(payload) {
  const fields = [
    SIGNATURE_DOMAIN_PREFIX,
    String(payload.code_id ?? ''),
    String(payload.kind ?? ''),
    String(payload.version ?? ''),
    String(payload.key_id ?? ''),
    payload.disabled ? '1' : '0',
    String(payload.chunk_count ?? 1),
    String(payload.body_length ?? String(payload.body ?? '').length),
    String(payload.body_sha256 ?? ''),
    String(payload.body ?? ''),
  ];
  const encodedParts = fields.map((s) => encoder.encode(s));
  const totalBytes = encodedParts.reduce((sum, u8) => sum + 4 + u8.byteLength, 0);
  const out = new Uint8Array(totalBytes);
  const view = new DataView(out.buffer);
  let offset = 0;
  for (const part of encodedParts) {
    view.setUint32(offset, part.byteLength, false); // big-endian
    offset += 4;
    out.set(part, offset);
    offset += part.byteLength;
  }
  return out;
}

export async function sha256Hex(text) {
  const bytes = encoder.encode(String(text));
  const hashBuffer = await globalThis.crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function base64UrlToBytes(b64u) {
  const padded = String(b64u).replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  const bin = atob(padded + '='.repeat(padLen));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}

export class RemoteCodeSignatureVerifier {
  constructor(publicKeys = REMOTE_CODE_PUBLIC_KEYS) {
    this._publicKeys = Array.isArray(publicKeys) ? publicKeys.slice() : [];
    this._lastResult = null;

    attachContracts(this, {
      stableId: 'engine.RemoteCodeSignatureVerifier',
      className: 'RemoteCodeSignatureVerifier',
      systemId: 'engine',
      contracts: [],
      operations: {
        verify: {
          params: [{ name: 'payload', type: 'object', required: true }],
          handler: ({ payload }) => this.verify(payload),
        },
      },
      snapshot: () => ({ lastResult: this._lastResult }),
    });
  }

  async verify(payload) {
    if (!payload || typeof payload !== 'object') {
      this._lastResult = { ok: false, reason: 'INVALID_PAYLOAD' };
      return this._lastResult;
    }

    const keyEntry = this._publicKeys.find((k) => k.key_id === payload.key_id);
    if (!keyEntry) {
      this._lastResult = { ok: false, reason: 'UNKNOWN_KEY_ID' };
      return this._lastResult;
    }
    if (keyEntry.status === 'revoked') {
      this._lastResult = { ok: false, reason: 'KEY_REVOKED' };
      return this._lastResult;
    }
    if (typeof payload.signature !== 'string' || payload.signature.length !== 86) {
      this._lastResult = { ok: false, reason: 'INVALID_SIGNATURE_LENGTH' };
      return this._lastResult;
    }

    const body = String(payload.body ?? '');
    if (body.length !== Number(payload.body_length)) {
      this._lastResult = { ok: false, reason: 'BODY_LENGTH_MISMATCH' };
      return this._lastResult;
    }

    const digest = await sha256Hex(body);
    if (digest !== payload.body_sha256) {
      this._lastResult = { ok: false, reason: 'DIGEST_MISMATCH' };
      return this._lastResult;
    }

    try {
      const cryptoKey = await globalThis.crypto.subtle.importKey(
        'jwk',
        keyEntry.jwk,
        { name: 'ECDSA', namedCurve: 'P-256' },
        false,
        ['verify'],
      );
      const canonicalBytes = buildCanonicalPayloadBytes(payload);
      const signatureBytes = base64UrlToBytes(payload.signature);
      if (signatureBytes.byteLength !== 64) {
        this._lastResult = { ok: false, reason: 'INVALID_SIGNATURE_BYTES' };
        return this._lastResult;
      }
      const valid = await globalThis.crypto.subtle.verify(
        { name: 'ECDSA', hash: 'SHA-256' },
        cryptoKey,
        signatureBytes,
        canonicalBytes,
      );
      this._lastResult = valid
        ? { ok: true, generation: Number(keyEntry.generation ?? 1), digest }
        : { ok: false, reason: 'SIGNATURE_INVALID' };
      return this._lastResult;
    } catch (err) {
      this._lastResult = {
        ok: false,
        reason: err instanceof Error ? err.message : 'VERIFY_ERROR',
      };
      return this._lastResult;
    }
  }
}
