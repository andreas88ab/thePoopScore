import assert from 'node:assert/strict';
import { test } from 'node:test';
import { codeFrom } from '../../site/js/sync.js';

test('the code is found in a pasted link, in an address and on its own', () => {
  for (const text of ['https://example.com/#code=abc123', ' https://example.com/#code=abc123\n', '#code=abc123', ' abc123 ']) {
    assert.equal(codeFrom(text), 'abc123');
  }
});
