import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import getLocalISOMod from '../dist/helpers/getLocalISO.js';

const getLocalISO = getLocalISOMod.default ?? getLocalISOMod;

describe('Auth-Service getLocalISO', () => {
  it('returns canonical ISO-8601 UTC timestamp with dot milliseconds and Z suffix', () => {
    const before = Date.now();
    const iso = getLocalISO();
    const after = Date.now();

    assert.match(iso, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
    const parsedMs = Date.parse(iso);
    assert.ok(parsedMs >= before - 5 && parsedMs <= after + 5);
  });
});
