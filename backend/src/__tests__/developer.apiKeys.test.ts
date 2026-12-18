/**
 * API key management: issue, list and revoke keys for the authenticated user.
 *
 * Runs the real router and service against a mocked `User` model, so it needs
 * no database. Authentication is stubbed: a bearer token of `user-<id>` signs
 * in as that user.
 */
import crypto from 'crypto';
import express from 'express';
import request from 'supertest';

import User from '../models/User.model';
import { globalErrorHandler } from '../middlewares/errorHandler';
import developerRoutes from '../routes/developer.routes';
import { userService } from '../services/user.service';

jest.mock('../models/User.model', () => ({
  __esModule: true,
  default: { updateOne: jest.fn(), findById: jest.fn(), findOne: jest.fn() },
}));
jest.mock('../middlewares/auth.middleware', () => ({
  protect: (req: any, res: any, next: any) => {
    const token = String(req.headers.authorization ?? '').replace('Bearer ', '');
    if (!token.startsWith('user-')) {
      res.status(401).json({ success: false, message: 'Access denied. No bearer token provided.' });
      return;
    }
    req.user = { _id: token.slice('user-'.length) };
    next();
  },
}));

const mockedUser = User as unknown as {
  updateOne: jest.Mock;
  findById: jest.Mock;
  findOne: jest.Mock;
};

const sha256 = (value: string) => crypto.createHash('sha256').update(value).digest('hex');
const app = express()
  .use(express.json())
  .use('/api/v1/developer', developerRoutes)
  .use(globalErrorHandler);
const AUTH = { Authorization: 'Bearer user-u1' };

beforeEach(() => {
  mockedUser.updateOne.mockReset().mockResolvedValue({ matchedCount: 1, modifiedCount: 1 });
  mockedUser.findById.mockReset();
  mockedUser.findOne.mockReset();
});

describe('POST /developer/keys', () => {
  it('requires authentication, so a key cannot be minted for an arbitrary userId', async () => {
    const res = await request(app).post('/api/v1/developer/keys').send({ userId: 'someone-else' });

    expect(res.status).toBe(401);
    expect(mockedUser.updateOne).not.toHaveBeenCalled();
  });

  it('issues a key for the token owner and stores only its hash', async () => {
    const res = await request(app)
      .post('/api/v1/developer/keys')
      .set(AUTH)
      .send({ name: '  CI  ', userId: 'someone-else' });

    expect(res.status).toBe(201);
    expect(res.body.key).toMatch(/^sp_live_[a-f0-9]{64}$/);
    expect(res.body.data).toMatchObject({
      id: sha256(res.body.key),
      name: 'CI',
      prefix: res.body.key.slice(0, 12),
    });

    const [filter, update] = mockedUser.updateOne.mock.calls[0];
    expect(filter).toEqual({ _id: 'u1' });
    expect(update.$push.apiKeys).toBe(sha256(res.body.key));
    expect(update.$push.apiKeyDetails).toMatchObject({ hash: sha256(res.body.key), name: 'CI' });
    expect(JSON.stringify(update)).not.toContain(res.body.key);
  });

  it('falls back to a default name', async () => {
    const res = await request(app).post('/api/v1/developer/keys').set(AUTH).send({});

    expect(res.status).toBe(201);
    expect(res.body.data.name).toBe('Unnamed key');
  });

  it.each([[''], ['   '], ['x'.repeat(65)]])('rejects the name %j', async (name) => {
    const res = await request(app).post('/api/v1/developer/keys').set(AUTH).send({ name });

    expect(res.status).toBe(400);
    expect(mockedUser.updateOne).not.toHaveBeenCalled();
  });

  it('reports a user that no longer exists', async () => {
    mockedUser.updateOne.mockResolvedValue({ matchedCount: 0, modifiedCount: 0 });

    const res = await request(app).post('/api/v1/developer/keys').set(AUTH).send({ name: 'CI' });

    expect(res.status).toBe(404);
    expect(res.body.key).toBeUndefined();
  });
});

describe('GET /developer/keys', () => {
  it('requires authentication', async () => {
    expect((await request(app).get('/api/v1/developer/keys')).status).toBe(401);
  });

  it('lists named keys and falls back for keys that predate metadata', async () => {
    const created = new Date('2026-01-02T00:00:00Z');
    mockedUser.findById.mockReturnValue({
      select: () => ({
        lean: async () => ({
          apiKeys: ['h1', 'legacy'],
          apiKeyDetails: [{ hash: 'h1', name: 'CI', prefix: 'sp_live_abcd', createdAt: created }],
        }),
      }),
    });

    const res = await request(app).get('/api/v1/developer/keys').set(AUTH);

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([
      { id: 'h1', name: 'CI', prefix: 'sp_live_abcd', createdAt: created.toISOString() },
      { id: 'legacy', name: 'Unnamed key', prefix: null, createdAt: null },
    ]);
    expect(mockedUser.findById).toHaveBeenCalledWith('u1');
  });
});

describe('DELETE /developer/keys/:keyId', () => {
  const keyId = sha256('some-key');

  it('requires authentication', async () => {
    expect((await request(app).delete(`/api/v1/developer/keys/${keyId}`)).status).toBe(401);
  });

  it('removes the key and its metadata, scoped to the caller', async () => {
    const res = await request(app).delete(`/api/v1/developer/keys/${keyId}`).set(AUTH);

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ id: keyId, revoked: true });
    expect(mockedUser.updateOne).toHaveBeenCalledWith(
      { _id: 'u1', apiKeys: keyId },
      { $pull: { apiKeys: keyId, apiKeyDetails: { hash: keyId } } },
    );
  });

  it("answers 404 for a key the caller does not own, so others' keys are not revealed", async () => {
    mockedUser.updateOne.mockResolvedValue({ matchedCount: 0, modifiedCount: 0 });

    const res = await request(app).delete(`/api/v1/developer/keys/${keyId}`).set(AUTH);

    expect(res.status).toBe(404);
  });

  it('rejects a malformed key id before touching the database', async () => {
    const res = await request(app).delete('/api/v1/developer/keys/not-a-hash').set(AUTH);

    expect(res.status).toBe(400);
    expect(mockedUser.updateOne).not.toHaveBeenCalled();
  });

  it('stops a revoked key authenticating', async () => {
    // `x-api-key` auth looks the hash up in `apiKeys`; revoking removes it there.
    mockedUser.findOne.mockReturnValue({ exec: async () => null });

    await expect(userService.findActiveUserByApiKey('revoked-key')).resolves.toBeNull();
    expect(mockedUser.findOne).toHaveBeenCalledWith({
      apiKeys: sha256('revoked-key'),
      isActive: true,
    });
  });
});
