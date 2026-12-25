import test from 'node:test';
import assert from 'node:assert/strict';
import { setLabel } from '../src/plural.js';

test('название подхода зависит от количества', () => {
  // Вызываем одну функцию и сравниваем результат с ожидаемым.
  assert.equal(setLabel(1), 'подход');
  assert.equal(setLabel(2), 'подхода');
  assert.equal(setLabel(5), 'подходов');
  assert.equal(setLabel(11), 'подходов');
});
