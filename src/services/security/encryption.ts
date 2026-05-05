import * as CryptoJS from 'crypto-js';

const ENVELOPE_VERSION = 1;
const DEFAULT_KDF_ITERATIONS = 1000;
const KEY_SIZE_WORDS = 512 / 32;
const AES_KEY_WORDS = 256 / 32;

export interface EncryptedEnvelope {
  __inoutEncrypted: true;
  version: number;
  algorithm: 'AES-256-CBC-HMAC-SHA256';
  kdf: 'PBKDF2-SHA256';
  iterations: number;
  salt: string;
  iv: string;
  ciphertext: string;
  mac: string;
}

interface DerivedKeys {
  encryptionKey: CryptoJS.lib.WordArray;
  macKey: CryptoJS.lib.WordArray;
}

export const createRandomSecret = (bytes: number = 32): string =>
  CryptoJS.enc.Base64.stringify(CryptoJS.lib.WordArray.random(bytes));

const deriveKeys = (
  secret: string,
  salt: CryptoJS.lib.WordArray,
  iterations: number
): DerivedKeys => {
  const keyMaterial = CryptoJS.PBKDF2(secret, salt, {
    keySize: KEY_SIZE_WORDS,
    iterations,
    hasher: CryptoJS.algo.SHA256,
  });

  return {
    encryptionKey: CryptoJS.lib.WordArray.create(
      keyMaterial.words.slice(0, AES_KEY_WORDS),
      32
    ),
    macKey: CryptoJS.lib.WordArray.create(
      keyMaterial.words.slice(AES_KEY_WORDS, AES_KEY_WORDS * 2),
      32
    ),
  };
};

const macPayload = (envelope: Omit<EncryptedEnvelope, 'mac'>): string =>
  [
    envelope.version,
    envelope.algorithm,
    envelope.kdf,
    envelope.iterations,
    envelope.salt,
    envelope.iv,
    envelope.ciphertext,
  ].join('|');

const constantTimeEqual = (left: string, right: string): boolean => {
  if (left.length !== right.length) {
    return false;
  }

  let mismatchCount = 0;
  for (let index = 0; index < left.length; index += 1) {
    mismatchCount += left.charCodeAt(index) === right.charCodeAt(index) ? 0 : 1;
  }
  return mismatchCount === 0;
};

export const encryptString = (
  plaintext: string,
  secret: string,
  iterations: number = DEFAULT_KDF_ITERATIONS
): string => {
  const salt = CryptoJS.lib.WordArray.random(16);
  const iv = CryptoJS.lib.WordArray.random(16);
  const { encryptionKey, macKey } = deriveKeys(secret, salt, iterations);

  const encrypted = CryptoJS.AES.encrypt(plaintext, encryptionKey, {
    iv,
    mode: CryptoJS.mode.CBC,
    padding: CryptoJS.pad.Pkcs7,
  });

  const envelopeWithoutMac: Omit<EncryptedEnvelope, 'mac'> = {
    __inoutEncrypted: true,
    version: ENVELOPE_VERSION,
    algorithm: 'AES-256-CBC-HMAC-SHA256',
    kdf: 'PBKDF2-SHA256',
    iterations,
    salt: CryptoJS.enc.Base64.stringify(salt),
    iv: CryptoJS.enc.Base64.stringify(iv),
    ciphertext: CryptoJS.enc.Base64.stringify(encrypted.ciphertext),
  };

  const mac = CryptoJS.HmacSHA256(macPayload(envelopeWithoutMac), macKey)
    .toString(CryptoJS.enc.Hex);

  return JSON.stringify({
    ...envelopeWithoutMac,
    mac,
  });
};

export const isEncryptedEnvelope = (value: unknown): value is EncryptedEnvelope =>
  Boolean(
    value &&
    typeof value === 'object' &&
    (value as EncryptedEnvelope).__inoutEncrypted === true &&
    typeof (value as EncryptedEnvelope).ciphertext === 'string' &&
    typeof (value as EncryptedEnvelope).mac === 'string'
  );

export const isEncryptedPayload = (payload: string): boolean => {
  try {
    return isEncryptedEnvelope(JSON.parse(payload));
  } catch {
    return false;
  }
};

export const decryptString = (payload: string, secret: string): string => {
  const envelope = JSON.parse(payload);
  if (!isEncryptedEnvelope(envelope)) {
    throw new Error('Invalid encrypted payload');
  }

  if (
    envelope.version !== ENVELOPE_VERSION ||
    envelope.algorithm !== 'AES-256-CBC-HMAC-SHA256' ||
    envelope.kdf !== 'PBKDF2-SHA256'
  ) {
    throw new Error('Unsupported encrypted payload version');
  }

  const salt = CryptoJS.enc.Base64.parse(envelope.salt);
  const iv = CryptoJS.enc.Base64.parse(envelope.iv);
  const { encryptionKey, macKey } = deriveKeys(secret, salt, envelope.iterations);
  const envelopeWithoutMac: Omit<EncryptedEnvelope, 'mac'> = {
    __inoutEncrypted: true,
    version: envelope.version,
    algorithm: envelope.algorithm,
    kdf: envelope.kdf,
    iterations: envelope.iterations,
    salt: envelope.salt,
    iv: envelope.iv,
    ciphertext: envelope.ciphertext,
  };
  const expectedMac = CryptoJS.HmacSHA256(macPayload(envelopeWithoutMac), macKey)
    .toString(CryptoJS.enc.Hex);

  if (!constantTimeEqual(expectedMac, envelope.mac)) {
    throw new Error('Encrypted payload failed integrity check');
  }

  const decrypted = CryptoJS.AES.decrypt(
    CryptoJS.lib.CipherParams.create({
      ciphertext: CryptoJS.enc.Base64.parse(envelope.ciphertext),
    }),
    encryptionKey,
    {
      iv,
      mode: CryptoJS.mode.CBC,
      padding: CryptoJS.pad.Pkcs7,
    }
  );

  const plaintext = decrypted.toString(CryptoJS.enc.Utf8);
  if (!plaintext) {
    throw new Error('Encrypted payload could not be decrypted');
  }

  return plaintext;
};

export const createPinHash = (
  pin: string,
  salt: string,
  iterations: number = DEFAULT_KDF_ITERATIONS
): string =>
  CryptoJS.PBKDF2(pin, CryptoJS.enc.Base64.parse(salt), {
    keySize: 256 / 32,
    iterations,
    hasher: CryptoJS.algo.SHA256,
  }).toString(CryptoJS.enc.Base64);

export const verifyPinHash = (
  pin: string,
  salt: string,
  hash: string,
  iterations: number
): boolean => constantTimeEqual(createPinHash(pin, salt, iterations), hash);
