'use strict';

let gl;
let surface;
let shProgram;
let spaceball;
let canvas;

const U_SEGMENTS = 48;
const V_SEGMENTS = 64;
const RADIUS = 2;
const ASTROID_RADIUS = 1;
const THETA = 0;
const VIEW_DISTANCE = 8.5;

// Shader wrapper and model-view-projection sequence from ademch/WebGL.
function ShaderProgram(name, program) {
    this.name = name;
    this.prog = program;
    this.iAttribVertex = -1;
    this.iColor = null;
    this.iModelViewProjectionMatrix = null;

    this.Use = function() {
        gl.useProgram(this.prog);
    };
}

function draw() {
    if (!gl || !spaceball || !surface) return;

    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0.035, 0.059, 0.101, 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    shProgram.Use();

    const projection = m4.perspective(Math.PI / 4, canvas.width / canvas.height, 0.1, 100);
    const modelView = spaceball.getViewMatrix();
    const modelViewProjection = m4.multiply(projection, modelView);
    gl.uniformMatrix4fv(shProgram.iModelViewProjectionMatrix, false, modelViewProjection);

    surface.Draw(shProgram,
        document.getElementById('show-u').checked,
        document.getElementById('show-v').checked);
}

function resetView() {
    spaceball.setView(VIEW_DISTANCE, [0, -0.75, 1], [0, 1, 0]);
    draw();
}

function resizeCanvas() {
    // TrackballRotator uses CSS pixel positions, so keep its coordinate space consistent.
    const width = Math.max(1, Math.round(canvas.clientWidth));
    const height = Math.max(1, Math.round(canvas.clientHeight));
    if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
    }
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

function initGL() {
    const program = createProgram(vertexShaderSource, fragmentShaderSource);
    shProgram = new ShaderProgram('Basic', program);
    shProgram.Use();
    shProgram.iAttribVertex = gl.getAttribLocation(program, 'vertex');
    shProgram.iColor = gl.getUniformLocation(program, 'color');
    shProgram.iModelViewProjectionMatrix = gl.getUniformLocation(program, 'ModelViewProjectionMatrix');

    surface = new Model('Astroidal Torus', gl);
    const data = CreateSurfaceData(U_SEGMENTS, V_SEGMENTS, RADIUS, ASTROID_RADIUS, THETA);
    surface.BufferData(data);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
}

function init() {
    canvas = document.getElementById('webglcanvas');
    const status = document.getElementById('status');
    try {
        gl = canvas.getContext('webgl', { antialias: true });
        if (!gl) throw new Error('Your browser does not support WebGL.');
        initGL();
        spaceball = new TrackballRotator(canvas, draw, VIEW_DISTANCE, [0, -0.75, 1], [0, 1, 0]);
        document.getElementById('show-u').addEventListener('change', draw);
        document.getElementById('show-v').addEventListener('change', draw);
        document.getElementById('reset-view').addEventListener('click', resetView);
        window.addEventListener('resize', resizeCanvas);
        resizeCanvas();
        status.textContent = `${V_SEGMENTS} U-curves · ${U_SEGMENTS} V-curves`;
    } catch (error) {
        status.textContent = 'WebGL error: ' + error.message;
        status.classList.add('error');
        console.error(error);
    }
}

window.addEventListener('DOMContentLoaded', init);
