'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');

test('starter scripts initialize the full application and draw both families', () => {
    const calls = [];
    const matrixUploads = [];
    const listeners = new Map();
    const noop = () => {};
    const gl = {
        ARRAY_BUFFER: 34962, STATIC_DRAW: 35044, FLOAT: 5126, LINE_STRIP: 3,
        VERTEX_SHADER: 35633, FRAGMENT_SHADER: 35632, COMPILE_STATUS: 35713, LINK_STATUS: 35714,
        DEPTH_TEST: 2929, LEQUAL: 515, COLOR_BUFFER_BIT: 16384, DEPTH_BUFFER_BIT: 256,
        createShader: () => ({}), shaderSource: noop, compileShader: noop,
        getShaderParameter: () => true, getShaderInfoLog: () => '', deleteShader: noop,
        createProgram: () => ({}), attachShader: noop, linkProgram: noop,
        getProgramParameter: () => true, getProgramInfoLog: () => '', deleteProgram: noop,
        useProgram: noop, getAttribLocation: () => 0, getUniformLocation: () => ({}),
        createBuffer: () => ({}), bindBuffer: noop, bufferData: noop,
        enable: noop, depthFunc: noop, viewport: noop, clearColor: noop, clear: noop,
        uniformMatrix4fv: (location, transpose, matrix) => matrixUploads.push(Array.from(matrix)),
        vertexAttribPointer: noop, enableVertexAttribArray: noop, uniform4fv: noop,
        drawArrays: (mode, first, count) => calls.push({ mode, first, count })
    };

    function element(id, values = {}) {
        return { ...values, addEventListener: (event, fn) => listeners.set(id + ':' + event, fn) };
    }
    const elements = {
        webglcanvas: element('canvas', { width: 800, height: 600, clientWidth: 800, clientHeight: 600, getContext: () => gl }),
        status: element('status', { textContent: '', classList: { add: noop } }),
        'show-u': element('show-u', { checked: true }),
        'show-v': element('show-v', { checked: true }),
        'reset-view': element('reset-view')
    };
    const context = vm.createContext({
        document: { getElementById: id => elements[id] },
        window: { addEventListener: (event, fn) => listeners.set('window:' + event, fn) },
        console
    });
    const index = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
    const scripts = [...index.matchAll(/<script\s+defer\s+src="([^"]+)"/g)].map(match => match[1]);
    assert.equal(scripts.length, 5);
    for (const script of scripts) vm.runInContext(fs.readFileSync(path.join(root, script), 'utf8'), context, { filename: script });
    listeners.get('window:DOMContentLoaded')();
    assert.equal(elements.status.textContent, '64 U-curves · 48 V-curves');
    assert.equal(calls.length, 112);
    assert.ok(matrixUploads[0].every(Number.isFinite));

    // Verify that the example geometry fits inside the default view frustum.
    // Multiply the sample points by the actual MVP matrix and clip by w.
    const { AstroidalTorusPoint } = require('../model.js');
    const m = matrixUploads[0];
    for (let i = 0; i < 48; i++) {
        for (let j = 0; j < 64; j++) {
            const [x, y, z] = AstroidalTorusPoint(i * Math.PI / 24, j * Math.PI / 32, 2, 1);
            const clip = [
                m[0] * x + m[4] * y + m[8] * z + m[12],
                m[1] * x + m[5] * y + m[9] * z + m[13],
                m[2] * x + m[6] * y + m[10] * z + m[14],
                m[3] * x + m[7] * y + m[11] * z + m[15]
            ];
            assert.ok(clip[3] > 0);
            assert.ok(clip.slice(0, 3).every(value => Math.abs(value) <= clip[3]), 'point lies outside initial frustum');
        }
    }

    elements['show-u'].checked = false;
    calls.length = 0;
    listeners.get('show-u:change')();
    assert.equal(calls.length, 48);

    elements['show-u'].checked = true;
    calls.length = 0;
    listeners.get('reset-view:click')();
    assert.equal(calls.length, 112);
});
