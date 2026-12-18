'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { AstroidalTorusPoint, CalculateVertexNormals, CreatePeriodicSurfaceData: CreateSurfaceData,
        CreateSurfaceData: CreateTexturedSurfaceData } = require('../model.js');

function close(actual, expected, tolerance = 1e-5) {
    assert.ok(Math.abs(actual - expected) < tolerance, `${actual} != ${expected}`);
}

test('parameterization is unchanged from PA1', () => {
    const expected = [[3, 0, 0], [2, 0, 1], [1, 0, 0], [2, 0, -1]];
    for (let k = 0; k < 4; k++) {
        AstroidalTorusPoint(k * Math.PI / 2, 0, 2, 1)
            .forEach((value, i) => close(value, expected[k][i]));
    }
    const data = CreateSurfaceData();
    for (let i = 0; i < data.vertices.length; i += 3) {
        const [x, y, z] = data.vertices.subarray(i, i + 3);
        close(Math.abs(Math.hypot(x, y) - 2) ** (2 / 3) + Math.abs(z) ** (2 / 3), 1, 1e-4);
    }
});

test('indexed mesh and wireframe sizes follow U and V', () => {
    for (const [u, v] of [[8, 8], [48, 64], [128, 128], [20, 84]]) {
        const data = CreateSurfaceData(u, v);
        assert.equal(data.vertices.length, 3 * u * v);
        assert.equal(data.normals.length, 3 * u * v);
        assert.equal(data.indices.length, 6 * u * v);
        assert.equal(data.uIndices.length, 2 * u * v);
        assert.equal(data.vIndices.length, 2 * u * v);
        assert.ok(data.indices instanceof Uint16Array);
        assert.ok(data.indices.every(i => i < u * v));
    }
});

test('every mesh edge belongs to two oppositely oriented triangles, including seams', () => {
    const { indices } = CreateSurfaceData(12, 16);
    const edges = new Map();
    for (let i = 0; i < indices.length; i += 3) {
        const t = indices.subarray(i, i + 3);
        assert.equal(new Set(t).size, 3);
        for (let k = 0; k < 3; k++) {
            const a = t[k], b = t[(k + 1) % 3];
            const key = a < b ? `${a},${b}` : `${b},${a}`;
            const entry = edges.get(key) || { count: 0, orientation: 0 };
            entry.count++;
            entry.orientation += a < b ? 1 : -1;
            edges.set(key, entry);
        }
    }
    for (const edge of edges.values()) {
        assert.equal(edge.count, 2);
        assert.equal(edge.orientation, 0);
    }
});

test('angle weighting uses the corner angle and unit facet normal', () => {
    // At vertex 0 the first triangle lies in XY (angle 90°, normal +Z);
    // the second lies in XZ (angle 45°, normal +Y).
    const vertices = new Float32Array([0,0,0, 2,0,0, 0,4,0, 1,0,1]);
    const indices = new Uint16Array([0,1,2, 0,3,1]);
    const n = CalculateVertexNormals(vertices, indices);
    close(n[0], 0);
    close(n[1], 1 / Math.sqrt(5));
    close(n[2], 2 / Math.sqrt(5));
});

test('normals are finite, unit length, and face outward at the four cusps', () => {
    for (const [u, v] of [[8, 8], [12, 128], [48, 64], [128, 12], [128, 128]]) {
        const { normals } = CreateSurfaceData(u, v);
        for (let i = 0; i < normals.length; i += 3) {
            close(Math.hypot(...normals.subarray(i, i + 3)), 1);
        }
        // The u range starts at -pi.
        const expected = [[-1,0,0], [0,0,-1], [1,0,0], [0,0,1]];
        for (let k = 0; k < 4; k++) {
            const i = 3 * k * u / 4 * v;
            const n = normals.subarray(i, i + 3);
            assert.ok(n.reduce((sum, x, j) => sum + x * expected[k][j], 0) > 0.9);
        }
    }
});

test('invalid sampling parameters and index overflow are rejected', () => {
    assert.throws(() => CreateSurfaceData(4, 8), RangeError);
    assert.throws(() => CreateSurfaceData(128, 513), RangeError);
    assert.throws(() => CreateSurfaceData(8.5, 8), RangeError);
    assert.throws(() => CreateSurfaceData(8, 8, 1, 1), RangeError);
});

test('textured mesh duplicates seams but keeps position, tangent and normal', () => {
    const u = 48, v = 64, stride = v + 1;
    const data = CreateTexturedSurfaceData(u, v);
    const count = (u + 1) * (v + 1);
    assert.equal(data.vertices.length, count * 3);
    assert.equal(data.texCoords.length, count * 2);
    assert.equal(data.tangents.length, count * 3);
    assert.equal(data.indices.length, u * v * 6);
    assert.ok(data.indices.every(i => i < count));

    function equalSeam(a, b) {
        for (const array of [data.vertices, data.normals, data.tangents]) {
            assert.deepEqual(array.subarray(a * 3, a * 3 + 3), array.subarray(b * 3, b * 3 + 3));
        }
    }
    for (let i = 0; i <= u; i++) {
        equalSeam(i * stride, i * stride + v);
        assert.equal(data.texCoords[2 * i * stride], 0);
        assert.equal(data.texCoords[2 * (i * stride + v)], 1);
    }
    for (let j = 0; j <= v; j++) {
        equalSeam(j, u * stride + j);
        assert.equal(data.texCoords[2 * j + 1], 0);
        assert.equal(data.texCoords[2 * (u * stride + j) + 1], 1);
    }
});

test('each triangle has locally continuous UV coordinates and tangent follows s', () => {
    const u = 12, v = 16;
    const { indices, texCoords, tangents, normals } = CreateTexturedSurfaceData(u, v);
    for (let k = 0; k < indices.length; k += 3) {
        const [a, b, c] = Array.from(indices.subarray(k, k + 3), id => texCoords.subarray(id * 2, id * 2 + 2));
        const determinant = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
        close(determinant, 1 / (u * v));
    }
    for (let k = 0; k < tangents.length / 3; k++) {
        const t = tangents.subarray(3 * k, 3 * k + 3);
        const vAngle = 2 * Math.PI * texCoords[2 * k];
        close(t[0], -Math.sin(vAngle));
        close(t[1], Math.cos(vAngle));
        close(t[2], 0);
        close(Math.hypot(...t), 1);
        // Gram-Schmidt preserving T cannot become singular on this mesh.
        const n = normals.subarray(3 * k, 3 * k + 3);
        const d = t.reduce((sum, val, j) => sum + val * n[j], 0);
        assert.ok(Math.abs(d) < 0.99);
    }
    assert.throws(() => CreateTexturedSurfaceData(255, 256), RangeError);
});
