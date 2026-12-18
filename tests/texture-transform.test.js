'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { MovePivot, ScaleTextureCoordinate, INITIAL_PIVOT, WrapParameter } = require('../texture-transform.js');

function close(a, b) { assert.ok(Math.abs(a - b) < 1e-10); }

test('scaling leaves the specified UV point invariant', () => {
    const p = INITIAL_PIVOT;
    for (const k of [0.25, 0.5, 1, 2, 4]) {
        const q = ScaleTextureCoordinate(p.v, p.u, p, k);
        close(q[0], p.v);
        close(q[1], p.u);
    }
});

test('coordinate displacement is scaled relative to the pivot, not the origin', () => {
    const p = INITIAL_PIVOT;
    assert.deepEqual(ScaleTextureCoordinate(0.25, 0.125, p, 1), [0.25, 0.125]);
    const q = ScaleTextureCoordinate(0.25, 0.125, p, 2);
    close(q[0], -0.25);
    close(q[1], -0.375);
    const small = ScaleTextureCoordinate(0.25, 0.125, p, 0.5);
    close(small[0], 0.5);
    close(small[1], 0.375);
});

test('WASD moves the proper surface parameter and wraps at the seams', () => {
    const a = MovePivot(INITIAL_PIVOT, 'A');
    close(a.u, 0.600);
    close(a.v, 0.750);
    const d = MovePivot(a, 'd');
    close(d.u, INITIAL_PIVOT.u);
    const w = MovePivot(d, 'w');
    close(w.v, 0.775);
    close(MovePivot(w, 's').v, INITIAL_PIVOT.v);
    close(MovePivot({ u: 0.99, v: 0.4 }, 'd').u, 0.015);
    close(MovePivot({ u: 0.01, v: 0.4 }, 'a').u, 0.985);
    close(WrapParameter(1.25), 0.25);
    assert.equal(MovePivot(INITIAL_PIVOT, 'q'), null);
});
