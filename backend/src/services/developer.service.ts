import crypto from 'crypto';
import User from '../models/User.model';
import { AppError } from '../errors/AppError';

const KEY_PREFIX = 'sp_live_';
/** Characters of the key kept for display, including the fixed prefix. */
const DISPLAY_PREFIX_LENGTH = KEY_PREFIX.length + 4;
export const DEFAULT_API_KEY_NAME = 'Unnamed key';

export interface ApiKeySummary {
  /** The key's SHA-256 hash. It is what `GET /api-keys/:keyId/usage` expects as `keyId`. */
  id: string;
  name: string;
  /** `null` for keys issued before display metadata was recorded. */
  prefix: string | null;
  createdAt: Date | null;
}

const hashKey = (apiKey: string): string => crypto.createHash('sha256').update(apiKey).digest('hex');

/**
 * Issues an API key. Only its hash is stored; the plaintext is returned here
 * and nowhere else.
 */
export const createApiKeyForUser = async (
  userId: string,
  name: string = DEFAULT_API_KEY_NAME
): Promise<{ key: string; summary: ApiKeySummary }> => {
  const key = `${KEY_PREFIX}${crypto.randomBytes(32).toString('hex')}`;
  const hash = hashKey(key);
  const detail = {
    hash,
    name,
    prefix: key.slice(0, DISPLAY_PREFIX_LENGTH),
    createdAt: new Date(),
  };

  // One atomic update, so concurrent requests cannot overwrite each other's keys.
  const result = await User.updateOne(
    { _id: userId },
    { $push: { apiKeys: hash, apiKeyDetails: detail } }
  );
  if (result.matchedCount === 0) {
    throw new AppError('User not found', 404, 'USER_NOT_FOUND');
  }

  return {
    key,
    summary: { id: hash, name, prefix: detail.prefix, createdAt: detail.createdAt },
  };
};

export const generateApiKeyForUser = async (userId: string, name?: string): Promise<string> =>
  (await createApiKeyForUser(userId, name)).key;

export const listApiKeysForUser = async (userId: string): Promise<ApiKeySummary[]> => {
  const user = await User.findById(userId).select('apiKeys apiKeyDetails').lean();
  if (!user) {
    throw new AppError('User not found', 404, 'USER_NOT_FOUND');
  }

  const details = new Map((user.apiKeyDetails ?? []).map((detail) => [detail.hash, detail]));
  return (user.apiKeys ?? []).map((hash) => {
    const detail = details.get(hash);
    return {
      id: hash,
      name: detail?.name ?? DEFAULT_API_KEY_NAME,
      prefix: detail?.prefix ?? null,
      createdAt: detail?.createdAt ?? null,
    };
  });
};

/**
 * Revokes a key owned by `userId`. It stops authenticating at once, because
 * `x-api-key` lookups read `User.apiKeys`. Returns `false` when the user has
 * no such key.
 */
export const revokeApiKeyForUser = async (userId: string, keyId: string): Promise<boolean> => {
  const result = await User.updateOne(
    { _id: userId, apiKeys: keyId },
    { $pull: { apiKeys: keyId, apiKeyDetails: { hash: keyId } } }
  );
  return result.modifiedCount > 0;
};
