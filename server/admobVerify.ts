import crypto from 'node:crypto';

interface GoogleVerifierKey {
  keyId: number;
  pem: string;
  base64: string;
}

let cachedKeys: GoogleVerifierKey[] = [];
let cacheExpiresAt = 0;

const VERIFIER_KEYS_URL = 'https://gstatic.com/admob/reward/verifier-keys.json';

async function fetchGoogleAdMobKeys(): Promise<GoogleVerifierKey[]> {
  if (cachedKeys.length > 0 && Date.now() < cacheExpiresAt) {
    return cachedKeys;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);

  try {
    const res = await fetch(VERIFIER_KEYS_URL, { signal: controller.signal });
    if (!res.ok) {
      throw new Error(`Failed to fetch AdMob SSV keys: HTTP ${res.status}`);
    }
    const data = (await res.json()) as { keys?: GoogleVerifierKey[] };
    if (!Array.isArray(data.keys) || data.keys.length === 0) {
      throw new Error('Invalid AdMob verifier keys payload');
    }
    cachedKeys = data.keys;
    cacheExpiresAt = Date.now() + 6 * 60 * 60 * 1000;
    return cachedKeys;
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Verifies Google AdMob Server-Side Verification (SSV) callback signature.
 * Reference: https://developers.google.com/admob/android/ssv
 */
export async function verifyAdMobSsvQuery(rawOriginalUrl: string): Promise<{
  verified: boolean;
  keyId: string;
  customData: string;
  transactionId: string;
  adUnit: string;
  rewardAmount: number;
  reason?: string;
}> {
  const queryStart = rawOriginalUrl.indexOf('?');
  if (queryStart === -1) {
    return {
      verified: false,
      keyId: '',
      customData: '',
      transactionId: '',
      adUnit: '',
      rewardAmount: 0,
      reason: 'Missing SSV query string',
    };
  }

  const rawQuery = rawOriginalUrl.slice(queryStart + 1);
  const sigMarker = '&signature=';
  const sigIdx = rawQuery.indexOf(sigMarker);
  if (sigIdx === -1) {
    return {
      verified: false,
      keyId: '',
      customData: '',
      transactionId: '',
      adUnit: '',
      rewardAmount: 0,
      reason: 'Missing SSV signature parameter',
    };
  }

  const params = new URLSearchParams(rawQuery);
  const signature = params.get('signature') || '';
  const keyIdStr = params.get('key_id') || '';
  const customData = params.get('custom_data') || '';
  const transactionId = params.get('transaction_id') || '';
  const adUnit = params.get('ad_unit') || '';
  const rewardAmount = Number(params.get('reward_amount') || '0');

  if (!signature || !keyIdStr) {
    return {
      verified: false,
      keyId: keyIdStr,
      customData,
      transactionId,
      adUnit,
      rewardAmount,
      reason: 'Missing signature or key_id',
    };
  }

  const signedPayload = rawQuery.slice(0, sigIdx);

  try {
    const keys = await fetchGoogleAdMobKeys();
    const matched = keys.find((k) => String(k.keyId) === keyIdStr);
    if (!matched) {
      return {
        verified: false,
        keyId: keyIdStr,
        customData,
        transactionId,
        adUnit,
        rewardAmount,
        reason: 'Unknown AdMob SSV key_id',
      };
    }

    const base64Standard = signature.replace(/-/g, '+').replace(/_/g, '/');
    const verifier = crypto.createVerify('SHA256');
    verifier.update(signedPayload, 'utf8');
    verifier.end();

    const isValid = verifier.verify(matched.pem, Buffer.from(base64Standard, 'base64'));
    return {
      verified: isValid,
      keyId: keyIdStr,
      customData,
      transactionId,
      adUnit,
      rewardAmount,
      reason: isValid ? undefined : 'ECDSA signature mismatch',
    };
  } catch (err) {
    return {
      verified: false,
      keyId: keyIdStr,
      customData,
      transactionId,
      adUnit,
      rewardAmount,
      reason: err instanceof Error ? err.message : 'SSV verification error',
    };
  }
}
