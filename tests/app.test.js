'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

test('application uploads indexed geometry, moves light and responds to controls', () => {
    const root = path.join(__dirname, '..');
    const calls = [], uploads = [], uniforms = [], integers = [], listeners = new Map();
    const textureUploads = [], textureBindings = [], mipmaps = [];
    const frames = [];
    const noop = () => {};
    let activeBuffer;
    let nextBuffer = 0;
    let activeUnit, nextTexture = 0;
    const gl = {
        ARRAY_BUFFER: 34962, ELEMENT_ARRAY_BUFFER: 34963, STATIC_DRAW: 35044,
        FLOAT: 5126, UNSIGNED_SHORT: 5123, TRIANGLES: 4, LINES: 1,
        VERTEX_SHADER: 35633, FRAGMENT_SHADER: 35632, COMPILE_STATUS: 35713, LINK_STATUS: 35714,
        DEPTH_TEST: 2929, LEQUAL: 515, COLOR_BUFFER_BIT: 16384, DEPTH_BUFFER_BIT: 256,
        POLYGON_OFFSET_FILL: 32823,
        TEXTURE0: 33984, TEXTURE_2D: 3553, RGBA: 6408, UNSIGNED_BYTE: 5121,
        TEXTURE_WRAP_S: 10242, TEXTURE_WRAP_T: 10243, REPEAT: 10497,
        TEXTURE_MIN_FILTER: 10241, TEXTURE_MAG_FILTER: 10240, LINEAR: 9729, LINEAR_MIPMAP_LINEAR: 9987,
        createTexture: () => ++nextTexture,
        activeTexture: unit => { activeUnit = unit; },
        bindTexture: (target, texture) => textureBindings.push([activeUnit, target, texture]),
        texImage2D: (...args) => textureUploads.push({ unit: activeUnit, args }),
        texParameteri: noop,
        generateMipmap: target => mipmaps.push([activeUnit, target]),
        createShader: () => ({}), shaderSource: noop, compileShader: noop,
        getShaderParameter: () => true, getShaderInfoLog: () => '', deleteShader: noop,
        createProgram: () => ({}), attachShader: noop, linkProgram: noop,
        getProgramParameter: () => true, getProgramInfoLog: () => '', deleteProgram: noop,
        useProgram: noop, getAttribLocation: (p, name) => ['vertex', 'normal', 'tangent', 'tex'].indexOf(name),
        getUniformLocation: (p, name) => name,
        createBuffer: () => ++nextBuffer,
        bindBuffer: (target, buffer) => { activeBuffer = buffer; },
        bufferData: (target, data) => uploads.push({ target, buffer: activeBuffer, data }),
        enable: noop, disable: noop, polygonOffset: noop, depthFunc: noop,
        viewport: noop, clearColor: noop, clear: noop,
        uniformMatrix4fv: (name, transpose, value) => uniforms.push([name, Array.from(value)]),
        uniform3fv: (name, value) => uniforms.push([name, Array.from(value)]),
        uniform2fv: (name, value) => uniforms.push([name, Array.from(value)]),
        uniform1f: (name, value) => uniforms.push([name, [value]]),
        uniform4fv: noop, uniform1i: (name, value) => integers.push([name, value]), vertexAttribPointer: noop, enableVertexAttribArray: noop,
        drawElements: (mode, count, type, offset) => calls.push({ mode, count, type, offset })
    };
    function element(id, values = {}) {
        return { ...values, addEventListener: (event, fn) => listeners.set(id + ':' + event, fn) };
    }
    const elements = {
        webglcanvas: element('canvas', { width: 800, height: 600, clientWidth: 800,
            clientHeight: 600, getContext: () => gl }),
        status: element('status', { textContent: '', classList: { add: noop } }),
        'u-segments': element('u-segments', { value: '48' }),
        'v-segments': element('v-segments', { value: '64' }),
        'u-value': {}, 'v-value': {},
        'show-surface': element('show-surface', { checked: true }),
        'show-u': element('show-u', { checked: false }),
        'show-v': element('show-v', { checked: false }),
        'animate-light': element('animate-light', { checked: true }),
        'map-diffuse': element('map-diffuse', { checked: true }),
        'map-specular': element('map-specular', { checked: true }),
        'map-normal': element('map-normal', { checked: true }),
        'reset-view': element('reset-view'),
        'show-pivot': element('show-pivot', { checked: true }),
        'texture-scale': element('texture-scale', { value: '1' }),
        'scale-value': {}, 'pivot-u': {}, 'pivot-v': {},
        'reset-texture': element('reset-texture')
    };
    const context = vm.createContext({
        document: { getElementById: id => elements[id] },
        window: { addEventListener: (event, fn) => listeners.set('window:' + event, fn) },
        requestAnimationFrame: fn => frames.push(fn),
        console
    });
    const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
    const scripts = [...html.matchAll(/<script\s+defer\s+src="([^"]+)"/g)].map(m => m[1]);
    for (const script of scripts) vm.runInContext(fs.readFileSync(path.join(root, script), 'utf8'), context);
    listeners.get('window:DOMContentLoaded')();
    assert.equal(elements.status.textContent, '3185 vertices · 6144 triangles');
    assert.equal(uploads.length, 7);
    assert.equal(uploads[0].data.length, 9555);
    assert.equal(uploads[1].data.length, 9555);
    assert.equal(uploads[2].data.length, 9555);
    assert.equal(uploads[3].data.length, 6370);
    assert.equal(uploads[4].target, gl.ELEMENT_ARRAY_BUFFER);
    assert.deepEqual(textureUploads.map(t => t.unit), [gl.TEXTURE0, gl.TEXTURE0 + 1, gl.TEXTURE0 + 2]);
    assert.ok(textureUploads.every(t => t.args[3] === 512 && t.args[4] === 512 && t.args[8].length === 512 * 512 * 4));
    assert.equal(mipmaps.length, 3);
    assert.deepEqual(textureBindings.slice(-3), [[gl.TEXTURE0, gl.TEXTURE_2D, 1],
        [gl.TEXTURE0 + 1, gl.TEXTURE_2D, 2], [gl.TEXTURE0 + 2, gl.TEXTURE_2D, 3]]);
    const uniformInt = name => integers.filter(([key]) => key === name).at(-1)[1];
    assert.equal(uniformInt('diffuseMap'), 0);
    assert.equal(uniformInt('specularMap'), 1);
    assert.equal(uniformInt('normalMap'), 2);
    for (const map of ['diffuse', 'specular', 'normal']) {
        const name = 'use' + map.charAt(0).toUpperCase() + map.slice(1) + 'Map';
        assert.equal(uniformInt(name), 1);
        elements['map-' + map].checked = false;
        listeners.get('map-' + map + ':change')();
        assert.equal(uniformInt(name), 0);
    }
    assert.deepEqual(calls.at(-1), { mode: gl.TRIANGLES, count: 18432, type: gl.UNSIGNED_SHORT, offset: 0 });

    const uniformValue = name => uniforms.filter(([key]) => key === name).at(-1)[1];
    assert.deepEqual(uniformValue('texturePivot'), [0.75, 0.625]);
    assert.deepEqual(uniformValue('textureScale'), [1]);
    elements['texture-scale'].value = '2.5';
    listeners.get('texture-scale:input')({ target: elements['texture-scale'] });
    assert.deepEqual(uniformValue('textureScale'), [2.5]);
    assert.equal(elements['scale-value'].textContent, '2.50×');

    let prevented = false;
    listeners.get('window:keydown')({ key: 'd', preventDefault: () => { prevented = true; } });
    assert.ok(prevented);
    assert.equal(elements['pivot-u'].textContent, '0.650');
    assert.equal(elements['pivot-v'].textContent, '0.750');
    listeners.get('window:keydown')({ key: 'ц', code: 'KeyW', preventDefault: noop });
    assert.equal(elements['pivot-v'].textContent, '0.775');
    assert.ok(Math.abs(uniformValue('texturePivot')[0] - 0.775) < 1e-10);
    assert.ok(Math.abs(uniformValue('texturePivot')[1] - 0.65) < 1e-10);
    elements['show-pivot'].checked = false;
    listeners.get('show-pivot:change')();
    assert.equal(uniformInt('showPivot'), 0);
    listeners.get('reset-texture:click')();
    assert.deepEqual(uniformValue('texturePivot'), [0.75, 0.625]);
    assert.deepEqual(uniformValue('textureScale'), [1]);
    assert.equal(uploads.length, 7, 'scaling and pivot do not rebuild geometry');

    frames.shift()(0);
    const light = () => uniforms.filter(([name]) => name === 'lightPosition').at(-1)[1];
    const first = light();
    const modelView = uniforms.filter(([name]) => name === 'ModelViewMatrix').at(-1)[1];
    const expected = [0, 1, 2].map(i => modelView[i] * 4.2 + modelView[i + 8] * 2.5 + modelView[i + 12]);
    expected.forEach((value, i) => assert.ok(Math.abs(first[i] - value) < 1e-5));
    frames.shift()(100);
    assert.notDeepEqual(light(), first);
    elements['animate-light'].checked = false;
    const paused = light();
    frames.shift()(200);
    assert.deepEqual(light(), paused);
    assert.equal(uploads.length, 7, 'animation should not regenerate geometry');
    assert.equal(textureUploads.length, 3, 'animation should not regenerate textures');

    elements['u-segments'].value = '8';
    listeners.get('u-segments:input')();
    assert.equal(elements.status.textContent, '585 vertices · 1024 triangles');
    assert.equal(uploads.length, 14);
    elements['v-segments'].value = '12';
    listeners.get('v-segments:input')();
    assert.equal(elements.status.textContent, '117 vertices · 192 triangles');

    elements['show-surface'].checked = false;
    elements['show-u'].checked = true;
    elements['show-v'].checked = true;
    calls.length = 0;
    listeners.get('show-u:change')();
    assert.deepEqual(calls.map(c => [c.mode, c.count]), [[gl.LINES, 192], [gl.LINES, 192]]);
    listeners.get('reset-view:click')();
    assert.ok(uniforms.every(([, values]) => values.every(Number.isFinite)));
});
