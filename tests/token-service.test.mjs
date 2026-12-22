import { describe, it, after, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';

process.env.JWT_SECRET = 'test-access-secret';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret';
process.env.COSMOS_ENDPOINT = 'https://localhost:8081/';
process.env.COSMOS_KEY = 'C2y6yDjf5/R+ob0N8A7Cgv30VRDJIWEHLM+4QDU5DE2nQ9nDuVTqobD4b8mGGyPMbIZnqyMsEcaGQy67XIw/Jw==';
process.env.EMAIL_USER = 'test@example.com';
process.env.EMAIL_PASSWORD = 'test-password';

const tokenService = await import('../dist/services/token-service.js');
const { refreshTokensContainer } = await import('../dist/services/containers.js');

const {
  generateAccessToken,
  generateRefreshToken,
  storeRefreshToken,
  validateRefreshToken,
  revokeRefreshToken,
} = tokenService;

const SAMPLE_USER = {
  id: 'user-42',
  email: 'alice@example.com',
  role: 'user',
};

const originalCreate = refreshTokensContainer.items.create.bind(refreshTokensContainer.items);
const originalQuery = refreshTokensContainer.items.query.bind(refreshTokensContainer.items);
const originalItem = refreshTokensContainer.item.bind(refreshTokensContainer);

describe('Auth-Service token-service', () => {
  afterEach(() => {
    refreshTokensContainer.items.create = originalCreate;
    refreshTokensContainer.items.query = originalQuery;
    refreshTokensContainer.item = originalItem;
  });

  after(() => {
    refreshTokensContainer.database.client.dispose();
  });

  it('generateAccessToken signs a JWT with userId, email, role and ~15m TTL', () => {
    const token = generateAccessToken(SAMPLE_USER);
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    assert.equal(decoded.userId, SAMPLE_USER.id);
    assert.equal(decoded.email, SAMPLE_USER.email);
    assert.equal(decoded.role, SAMPLE_USER.role);
    assert.equal(decoded.exp - decoded.iat, 15 * 60);
  });

  it('generateRefreshToken signs a JWT with userId and ~7d TTL', () => {
    const token = generateRefreshToken(SAMPLE_USER);
    const decoded = jwt.verify(token, process.env.JWT_REFRESH_SECRET);

    assert.equal(decoded.userId, SAMPLE_USER.id);
    assert.equal(decoded.exp - decoded.iat, 7 * 24 * 60 * 60);
  });

  it('storeRefreshToken creates a well-formed document in refreshTokensContainer', async () => {
    let savedDoc = null;
    refreshTokensContainer.items.create = async (doc) => {
      savedDoc = doc;
      return { resource: doc };
    };

    const before = Date.now();
    await storeRefreshToken('user-42', 'tok-123');
    const afterMs = Date.now();

    assert.ok(savedDoc);
    assert.match(savedDoc.id, /^user-42_\d+$/);
    assert.equal(savedDoc.userId, 'user-42');
    assert.equal(savedDoc.token, 'tok-123');
    assert.match(savedDoc.createdAt, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);

    const expiresMs = Date.parse(savedDoc.expiresAt);
    const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
    assert.ok(expiresMs >= before + sevenDaysMs - 1000);
    assert.ok(expiresMs <= afterMs + sevenDaysMs + 1000);
  });

  it('validateRefreshToken returns userId when found, null when missing or invalid', async () => {
    const validToken = generateRefreshToken(SAMPLE_USER);
    let capturedSpec = null;

    refreshTokensContainer.items.query = (spec) => {
      capturedSpec = spec;
      return {
        async fetchAll() {
          return { resources: [{ id: 'user-42_1', userId: 'user-42', token: validToken }] };
        },
      };
    };

    const validResult = await validateRefreshToken(validToken);
    assert.equal(validResult, 'user-42');
    assert.equal(capturedSpec.parameters[0].value, validToken);
    assert.equal(capturedSpec.parameters[1].value, 'user-42');

    refreshTokensContainer.items.query = () => ({
      async fetchAll() {
        return { resources: [] };
      },
    });
    assert.equal(await validateRefreshToken(validToken), null);

    let queryCalled = false;
    refreshTokensContainer.items.query = () => {
      queryCalled = true;
      return { async fetchAll() { return { resources: [] }; } };
    };
    assert.equal(await validateRefreshToken('not.a.valid.jwt'), null);
    assert.equal(queryCalled, false);
  });

  it('revokeRefreshToken deletes matched token and is a no-op when absent', async () => {
    const deletedCalls = [];
    refreshTokensContainer.items.query = () => ({
      async fetchAll() {
        return { resources: [{ id: 'user-42_99', userId: 'user-42' }] };
      },
    });
    refreshTokensContainer.item = (id, partitionKey) => ({
      async delete() {
        deletedCalls.push({ id, partitionKey });
      },
    });

    await revokeRefreshToken('some-token');
    assert.deepEqual(deletedCalls, [{ id: 'user-42_99', partitionKey: 'user-42' }]);

    refreshTokensContainer.items.query = () => ({
      async fetchAll() {
        return { resources: [] };
      },
    });
    await revokeRefreshToken('missing-token');
    assert.equal(deletedCalls.length, 1);
  });
});
