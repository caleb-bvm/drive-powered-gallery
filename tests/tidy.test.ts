import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tidyContent, tidyText } from '../src/lib/tidy.ts';

test('drops the space before a comma or period and nothing else', () => {
  assert.equal(tidyText('Retratos, bodas , paisajes y street .'), 'Retratos, bodas, paisajes y street.');
  assert.equal(tidyText('de $ .50 a $1.50'), 'de $ .50 a $1.50');
  assert.equal(tidyText('/api/media/abc/1280'), '/api/media/abc/1280');
});

test('reaches every text in nested content and keeps the rest', () => {
  assert.deepEqual(tidyContent({ a: [{ es: 'uno , dos', n: 3, z: null }] }), { a: [{ es: 'uno, dos', n: 3, z: null }] });
});
