'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { CreateTextureMaps } = require('../textures.js');

test('three distinct RGBA texture maps contain valid nonconstant data', () => {
    const { size, diffuse, specular, normal } = CreateTextureMaps(256);
    for (const map of [diffuse, specular, normal]) {
        assert.ok(map instanceof Uint8Array);
        assert.equal(map.length, size * size * 4);
        const values = new Set();
        for (let i = 0; i < map.length; i += 4) {
            assert.equal(map[i + 3], 255);
            values.add(map[i]);
        }
        assert.ok(values.size > 10);
    }
    assert.notDeepEqual(diffuse, specular);
    assert.notDeepEqual(specular, normal);
    for (let i = 0; i < normal.length; i += 4) {
        const n = Array.from(normal.subarray(i, i + 3), x => x / 255 * 2 - 1);
        assert.ok(Math.abs(Math.hypot(...n) - 1) < 0.008);
        assert.ok(n[2] > 0);
        assert.equal(specular[i], specular[i + 1]);
        assert.equal(specular[i], specular[i + 2]);
    }
});

test('map generation is deterministic and requires a power of two', () => {
    assert.deepEqual(CreateTextureMaps(64), CreateTextureMaps(64));
    for (const size of [0, 100, 2048]) assert.throws(() => CreateTextureMaps(size), RangeError);
});
