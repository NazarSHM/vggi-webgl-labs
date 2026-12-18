'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { AstroidalTorusPoint, CreateSurfaceData, Model } = require('../model.js');

const EPS = 1e-5;
const R = 2;
const a = 1;
const U = 48;
const V = 64;

function close(actual, expected) {
    assert.ok(Math.abs(actual - expected) < EPS, `${actual} ≠ ${expected}`);
}

test('four astroid cusps at a fixed V', () => {
    const expected = [[R + a, 0, 0], [R, 0, a], [R - a, 0, 0], [R, 0, -a]];
    for (let k = 0; k < 4; k++) {
        AstroidalTorusPoint(k * Math.PI / 2, 0, R, a)
            .forEach((value, i) => close(value, expected[k][i]));
    }
});

test('rotated astroid follows the general formula in the handbook', () => {
    const theta = Math.PI / 4;
    const point = AstroidalTorusPoint(0, 0, R, a, theta);
    close(point[0], R + a * Math.cos(theta));
    close(point[1], 0);
    close(point[2], a * Math.sin(theta));
});

test('sampled points satisfy the implicit astroid-section equation', () => {
    for (let i = 0; i < U; i++) {
        for (let j = 0; j < V; j++) {
            const [x, y, z] = AstroidalTorusPoint(2 * Math.PI * i / U, 2 * Math.PI * j / V, R, a);
            const rho = Math.hypot(x, y);
            const section = Math.abs((rho - R) / a) ** (2 / 3) + Math.abs(z / a) ** (2 / 3);
            close(section, 1);
        }
    }
});

test('both families have the expected number of complete polylines', () => {
    const { uLines, vLines } = CreateSurfaceData(U, V, R, a);
    assert.equal(uLines.lineCount, V);
    assert.equal(uLines.pointsPerLine, U + 1);
    assert.equal(uLines.vertices.length, V * (U + 1) * 3);
    assert.equal(vLines.lineCount, U);
    assert.equal(vLines.pointsPerLine, V + 1);
    assert.equal(vLines.vertices.length, U * (V + 1) * 3);
    assert.ok(uLines.vertices.every(Number.isFinite));
    assert.ok(vLines.vertices.every(Number.isFinite));
});

test('each U- and V-polyline is closed', () => {
    const data = CreateSurfaceData(U, V, R, a);
    for (const { vertices, lineCount, pointsPerLine } of [data.uLines, data.vLines]) {
        for (let line = 0; line < lineCount; line++) {
            const first = line * pointsPerLine * 3;
            const last = first + (pointsPerLine - 1) * 3;
            for (let k = 0; k < 3; k++) close(vertices[first + k], vertices[last + k]);
        }
    }
});

test('each matching U/V intersection shares the same position', () => {
    const { uLines, vLines } = CreateSurfaceData(U, V, R, a);
    for (let i = 0; i < U; i++) {
        for (let j = 0; j < V; j++) {
            const p = (j * (U + 1) + i) * 3;
            const q = (i * (V + 1) + j) * 3;
            for (let k = 0; k < 3; k++) close(uLines.vertices[p + k], vLines.vertices[q + k]);
        }
    }
});

test('invalid geometric and sampling parameters are rejected', () => {
    assert.throws(() => CreateSurfaceData(3, V, R, a), RangeError);
    assert.throws(() => CreateSurfaceData(U, 4.5, R, a), RangeError);
    assert.throws(() => CreateSurfaceData(U, V, R, R), RangeError);
    assert.throws(() => CreateSurfaceData(U, V, Infinity, a), RangeError);
});

test('Model uses a separate drawArrays call for every line strip', () => {
    const drawCalls = [];
    const uploads = [];
    let lastBuffer = null;
    let nextBuffer = 0;
    const gl = {
        ARRAY_BUFFER: 34962, STATIC_DRAW: 35044, FLOAT: 5126, LINE_STRIP: 3,
        createBuffer: () => ++nextBuffer,
        bindBuffer: (target, buffer) => { lastBuffer = buffer; },
        bufferData: (target, vertices, usage) => { uploads.push({ buffer: lastBuffer, vertices, usage }); },
        vertexAttribPointer: () => {}, enableVertexAttribArray: () => {}, uniform4fv: () => {},
        drawArrays: (mode, first, count) => { drawCalls.push({ buffer: lastBuffer, mode, first, count }); }
    };
    const model = new Model('Test', gl);
    const shader = { iAttribVertex: 0, iColor: {} };
    model.BufferData(CreateSurfaceData(U, V, R, a));
    assert.equal(uploads.length, 2);
    assert.equal(uploads[0].usage, gl.STATIC_DRAW);
    model.Draw(shader);
    assert.equal(drawCalls.length, U + V);
    for (let j = 0; j < V; j++) {
        assert.deepEqual(drawCalls[j], { buffer: 1, mode: gl.LINE_STRIP, first: j * (U + 1), count: U + 1 });
    }
    for (let i = 0; i < U; i++) {
        assert.deepEqual(drawCalls[V + i], { buffer: 2, mode: gl.LINE_STRIP, first: i * (V + 1), count: V + 1 });
    }
    drawCalls.length = 0;
    model.Draw(shader, false, true);
    assert.equal(drawCalls.length, U);
    assert.ok(drawCalls.every(call => call.buffer === 2));
});
