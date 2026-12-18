'use strict';

let gl;
let surface;
let shProgram;
let spaceball;
let canvas;
let textureObjects;
let lightAngle = 0;
let previousTime;
let pivot = { ...INITIAL_PIVOT };
let textureScale = 1;

const RADIUS = 2;
const ASTROID_RADIUS = 1;
const THETA = 0;
const VIEW_DISTANCE = 8.5;

function ShaderProgram(name, program) {
    this.name = name;
    this.prog = program;
    this.iAttribVertex = gl.getAttribLocation(program, 'vertex');
    this.iAttribNormal = gl.getAttribLocation(program, 'normal');
    this.iAttribTangent = gl.getAttribLocation(program, 'tangent');
    this.iAttribTexCoord = gl.getAttribLocation(program, 'tex');
    this.iColor = gl.getUniformLocation(program, 'color');
    this.iLighting = gl.getUniformLocation(program, 'lighting');
    this.iModelViewProjectionMatrix = gl.getUniformLocation(program, 'ModelViewProjectionMatrix');
    this.iModelViewMatrix = gl.getUniformLocation(program, 'ModelViewMatrix');
    this.iNormalMatrix = gl.getUniformLocation(program, 'NormalMatrix');
    this.iLightPosition = gl.getUniformLocation(program, 'lightPosition');
    this.iDiffuseMap = gl.getUniformLocation(program, 'diffuseMap');
    this.iSpecularMap = gl.getUniformLocation(program, 'specularMap');
    this.iNormalMap = gl.getUniformLocation(program, 'normalMap');
    this.iUseDiffuse = gl.getUniformLocation(program, 'useDiffuseMap');
    this.iUseSpecular = gl.getUniformLocation(program, 'useSpecularMap');
    this.iUseNormal = gl.getUniformLocation(program, 'useNormalMap');
    this.iTexturePivot = gl.getUniformLocation(program, 'texturePivot');
    this.iTextureScale = gl.getUniformLocation(program, 'textureScale');
    this.iShowPivot = gl.getUniformLocation(program, 'showPivot');
    this.Use = function() { gl.useProgram(this.prog); };
}

function draw() {
    if (!gl || !spaceball || !surface) return;

    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0.035, 0.059, 0.101, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    shProgram.Use();

    const aspect = canvas.width / canvas.height;
    const fov = 2 * Math.atan(Math.tan(Math.PI / 8) / Math.min(1, aspect));
    const projection = m4.perspective(fov, aspect, 0.1, 100);
    const modelView = spaceball.getViewMatrix();
    const modelViewProjection = m4.multiply(projection, modelView);
    const normalMatrix = m4.transpose(m4.inverse(modelView));
    gl.uniformMatrix4fv(shProgram.iModelViewProjectionMatrix, false, modelViewProjection);
    gl.uniformMatrix4fv(shProgram.iModelViewMatrix, false, modelView);
    gl.uniformMatrix4fv(shProgram.iNormalMatrix, false, normalMatrix);

    // Circular point-light trajectory in object space; transform on the CPU.
    const light = [4.2 * Math.cos(lightAngle), 4.2 * Math.sin(lightAngle), 2.5];
    gl.uniform3fv(shProgram.iLightPosition, m4.transformPoint(modelView, light));

    for (let unit = 0; unit < textureObjects.length; unit++) {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, textureObjects[unit]);
    }
    gl.uniform1i(shProgram.iDiffuseMap, 0);
    gl.uniform1i(shProgram.iSpecularMap, 1);
    gl.uniform1i(shProgram.iNormalMap, 2);
    gl.uniform1i(shProgram.iUseDiffuse, Number(document.getElementById('map-diffuse').checked));
    gl.uniform1i(shProgram.iUseSpecular, Number(document.getElementById('map-specular').checked));
    gl.uniform1i(shProgram.iUseNormal, Number(document.getElementById('map-normal').checked));
    gl.uniform2fv(shProgram.iTexturePivot, [pivot.v, pivot.u]);
    gl.uniform1f(shProgram.iTextureScale, textureScale);
    gl.uniform1i(shProgram.iShowPivot, Number(document.getElementById('show-pivot').checked));

    surface.Draw(shProgram,
        document.getElementById('show-surface').checked,
        document.getElementById('show-u').checked,
        document.getElementById('show-v').checked);
}

function animate(time) {
    if (previousTime !== undefined && document.getElementById('animate-light').checked) {
        const delta = Math.min((time - previousTime) / 1000, 0.1);
        lightAngle = (lightAngle + 0.85 * delta) % (2 * Math.PI);
    }
    previousTime = time;
    draw();
    requestAnimationFrame(animate);
}

function updateSurface() {
    const u = Number(document.getElementById('u-segments').value);
    const v = Number(document.getElementById('v-segments').value);
    document.getElementById('u-value').textContent = u;
    document.getElementById('v-value').textContent = v;
    const data = CreateSurfaceData(u, v, RADIUS, ASTROID_RADIUS, THETA);
    surface.BufferData(data);
    document.getElementById('status').textContent =
        `${data.vertices.length / 3} vertices · ${data.indices.length / 3} triangles`;
    draw();
}

function resetView() {
    spaceball.setView(VIEW_DISTANCE, [0, -0.75, 1], [0, 1, 0]);
    draw();
}

function updateTextureControls() {
    document.getElementById('scale-value').textContent = textureScale.toFixed(2) + '×';
    document.getElementById('pivot-u').textContent = pivot.u.toFixed(3);
    document.getElementById('pivot-v').textContent = pivot.v.toFixed(3);
    draw();
}

function handlePivotKey(event) {
    if (event.ctrlKey || event.altKey || event.metaKey) return;
    // Use the physical Latin key position even with a Ukrainian layout.
    const key = /^Key[A-Z]$/.test(event.code || '') ? event.code.slice(3) : event.key;
    const next = MovePivot(pivot, key);
    if (!next) return;
    event.preventDefault();
    pivot = next;
    updateTextureControls();
}

function resetTexture() {
    pivot = { ...INITIAL_PIVOT };
    textureScale = 1;
    document.getElementById('texture-scale').value = '1';
    updateTextureControls();
}

function resizeCanvas() {
    canvas.width = Math.max(1, Math.round(canvas.clientWidth));
    canvas.height = Math.max(1, Math.round(canvas.clientHeight));
    draw();
}

function compileShader(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        const message = gl.getShaderInfoLog(shader);
        gl.deleteShader(shader);
        throw new Error(message);
    }
    return shader;
}

function createProgram(vSource, fSource) {
    const vertexShader = compileShader(gl.VERTEX_SHADER, vSource);
    const fragmentShader = compileShader(gl.FRAGMENT_SHADER, fSource);
    const program = gl.createProgram();
    gl.attachShader(program, vertexShader);
    gl.attachShader(program, fragmentShader);
    gl.linkProgram(program);
    gl.deleteShader(vertexShader);
    gl.deleteShader(fragmentShader);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        const message = gl.getProgramInfoLog(program);
        gl.deleteProgram(program);
        throw new Error(message);
    }
    return program;
}

function init() {
    canvas = document.getElementById('webglcanvas');
    const status = document.getElementById('status');
    try {
        gl = canvas.getContext('webgl', { antialias: true });
        if (!gl) throw new Error('Your browser does not support WebGL.');
        shProgram = new ShaderProgram('Phong', createProgram(vertexShaderSource, fragmentShaderSource));
        const maps = CreateTextureMaps();
        textureObjects = [maps.diffuse, maps.specular, maps.normal]
            .map((pixels, unit) => UploadTexture(gl, maps.size, pixels, unit));
        surface = new Model('Astroidal Torus', gl);
        gl.enable(gl.DEPTH_TEST);
        gl.depthFunc(gl.LEQUAL);
        spaceball = new TrackballRotator(canvas, draw, VIEW_DISTANCE, [0, -0.75, 1], [0, 1, 0]);

        for (const id of ['u-segments', 'v-segments']) {
            document.getElementById(id).addEventListener('input', updateSurface);
        }
        for (const id of ['show-surface', 'show-u', 'show-v', 'animate-light', 'map-diffuse', 'map-specular', 'map-normal', 'show-pivot']) {
            document.getElementById(id).addEventListener('change', draw);
        }
        document.getElementById('reset-view').addEventListener('click', resetView);
        document.getElementById('texture-scale').addEventListener('input', event => {
            textureScale = Number(event.target.value);
            updateTextureControls();
        });
        document.getElementById('reset-texture').addEventListener('click', resetTexture);
        window.addEventListener('keydown', handlePivotKey);
        window.addEventListener('resize', resizeCanvas);
        updateSurface();
        updateTextureControls();
        resizeCanvas();
        requestAnimationFrame(animate);
    } catch (error) {
        status.textContent = 'WebGL error: ' + error.message;
        status.classList.add('error');
        console.error(error);
    }
}

window.addEventListener('DOMContentLoaded', init);
