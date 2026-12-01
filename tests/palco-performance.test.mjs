import test from 'node:test';
import assert from 'node:assert/strict';
import { palcoInicial, proximoPalco } from '../src/adventure/palcoAutomatico.mjs';

test('inicia em qualidade adaptada em hardware com poucos recursos', () => {
  assert.equal(palcoInicial({ deviceMemory: 2, hardwareConcurrency: 2 }), 2);
  assert.equal(palcoInicial({ deviceMemory: 4, hardwareConcurrency: 4 }), 2);
  assert.equal(palcoInicial({ deviceMemory: 4, hardwareConcurrency: 8 }), 1);
  assert.equal(palcoInicial({ deviceMemory: 16, hardwareConcurrency: 16 }), 0);
});

test('o palco baixa imediatamente e só sobe após duas medições boas', () => {
  assert.deepEqual(proximoPalco({ palco: 0, folgas: 0 }, 35), { palco: 1, folgas: 0 });
  assert.deepEqual(proximoPalco({ palco: 1, folgas: 0 }, 16), { palco: 1, folgas: 1 });
  assert.deepEqual(proximoPalco({ palco: 1, folgas: 1 }, 16), { palco: 0, folgas: 0 });
});
