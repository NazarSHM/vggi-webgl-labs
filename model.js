'use strict';

const TWO_PI = 2 * Math.PI;

// Astroidal torus, Krivoshapko & Ivanov, p. 121.
function AstroidalTorusPoint(u, v, R, a, theta = 0) {
    const x = a * Math.cos(u) ** 3;
    const z = a * Math.sin(u) ** 3;
    const radialDistance = R + x * Math.cos(theta) - z * Math.sin(theta);
    return [
        radialDistance * Math.cos(v),
        radialDistance * Math.sin(v),
        x * Math.sin(theta) + z * Math.cos(theta)
    ];
}

function subtract(a, b) {
    return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function cross(a, b) {
    return [a[1] * b[2] - a[2] * b[1],
            a[2] * b[0] - a[0] * b[2],
            a[0] * b[1] - a[1] * b[0]];
}

function dot(a, b) {
    return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

// Facet Angle Weighted Average: each corner contributes its facet's
// unit normal multiplied by the interior angle at that corner.
function CalculateVertexNormals(vertices, indices) {
    const sums = new Float64Array(vertices.length);
    const point = index => vertices.subarray(3 * index, 3 * index + 3);

    for (let i = 0; i < indices.length; i += 3) {
        const ids = [indices[i], indices[i + 1], indices[i + 2]];
        const p = ids.map(point);
        const face = cross(subtract(p[1], p[0]), subtract(p[2], p[0]));
        const length = Math.hypot(...face);
        if (length === 0) continue;
        const normal = face.map(c => c / length);

        for (let k = 0; k < 3; k++) {
            const e1 = subtract(p[(k + 1) % 3], p[k]);
            const e2 = subtract(p[(k + 2) % 3], p[k]);
            const angle = Math.atan2(Math.hypot(...cross(e1, e2)), dot(e1, e2));
            const offset = 3 * ids[k];
            for (let c = 0; c < 3; c++) sums[offset + c] += angle * normal[c];
        }
    }

    const normals = new Float32Array(vertices.length);
    for (let i = 0; i < sums.length; i += 3) {
        const length = Math.hypot(sums[i], sums[i + 1], sums[i + 2]);
        if (length > 0) {
            for (let c = 0; c < 3; c++) normals[i + c] = sums[i + c] / length;
        }
    }
    return normals;
}

function CreateSurfaceData(uSegments = 48, vSegments = 64, R = 2, a = 1, theta = 0) {
    if (!Number.isInteger(uSegments) || !Number.isInteger(vSegments) ||
        uSegments < 8 || vSegments < 8 || uSegments * vSegments > 65536 ||
        !Number.isFinite(R) || !Number.isFinite(a) || !Number.isFinite(theta) ||
        R <= a || a <= 0) {
        throw new RangeError('Invalid surface parameters or index range.');
    }

    const count = uSegments * vSegments;
    const vertices = new Float32Array(3 * count);
    const indices = new Uint16Array(6 * count);
    const uIndices = new Uint16Array(2 * count);
    const vIndices = new Uint16Array(2 * count);
    const index = (i, j) => (i % uSegments) * vSegments + j % vSegments;

    for (let i = 0; i < uSegments; i++) {
        for (let j = 0; j < vSegments; j++) {
            const k = index(i, j);
            vertices.set(AstroidalTorusPoint(-Math.PI + i * TWO_PI / uSegments,
                j * TWO_PI / vSegments, R, a, theta), 3 * k);

            // Both parameters are periodic; wrap indices without duplicating
            // seam vertices, so all adjacent facets contribute to the normals.
            const b = index(i, j + 1);
            const c = index(i + 1, j);
            const d = index(i + 1, j + 1);
            indices.set([k, b, d, k, d, c], 6 * k);
            uIndices.set([k, c], 2 * k);
            vIndices.set([k, b], 2 * k);
        }
    }

    return { vertices, indices, normals: CalculateVertexNormals(vertices, indices),
             uIndices, vIndices };
}

// The indexed VBO approach used in the teacher's PA2 example.
function Model(name, context) {
    this.name = name;
    const gl = context;
    this.vertexBuffer = gl.createBuffer();
    this.normalBuffer = gl.createBuffer();
    this.indexBuffer = gl.createBuffer();
    this.uBuffer = gl.createBuffer();
    this.vBuffer = gl.createBuffer();

    this.BufferData = function(data) {
        function upload(target, buffer, values) {
            gl.bindBuffer(target, buffer);
            gl.bufferData(target, values, gl.STATIC_DRAW);
        }
        upload(gl.ARRAY_BUFFER, this.vertexBuffer, data.vertices);
        upload(gl.ARRAY_BUFFER, this.normalBuffer, data.normals);
        upload(gl.ELEMENT_ARRAY_BUFFER, this.indexBuffer, data.indices);
        upload(gl.ELEMENT_ARRAY_BUFFER, this.uBuffer, data.uIndices);
        upload(gl.ELEMENT_ARRAY_BUFFER, this.vBuffer, data.vIndices);
        this.count = data.indices.length;
        this.lineCount = data.uIndices.length;
    };

    this.Draw = function(shader, showSurface, showU, showV) {
        gl.bindBuffer(gl.ARRAY_BUFFER, this.vertexBuffer);
        gl.vertexAttribPointer(shader.iAttribVertex, 3, gl.FLOAT, false, 0, 0);
        gl.enableVertexAttribArray(shader.iAttribVertex);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.normalBuffer);
        gl.vertexAttribPointer(shader.iAttribNormal, 3, gl.FLOAT, false, 0, 0);
        gl.enableVertexAttribArray(shader.iAttribNormal);

        if (showSurface) {
            gl.uniform1i(shader.iLighting, 1);
            gl.uniform4fv(shader.iColor, [0.26, 0.65, 0.86, 1]);
            gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.indexBuffer);
            gl.enable(gl.POLYGON_OFFSET_FILL);
            gl.polygonOffset(1, 1);
            gl.drawElements(gl.TRIANGLES, this.count, gl.UNSIGNED_SHORT, 0);
            gl.disable(gl.POLYGON_OFFSET_FILL);
        }
        gl.uniform1i(shader.iLighting, 0);
        if (showU) {
            gl.uniform4fv(shader.iColor, [0.20, 0.79, 0.93, 1]);
            gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.uBuffer);
            gl.drawElements(gl.LINES, this.lineCount, gl.UNSIGNED_SHORT, 0);
        }
        if (showV) {
            gl.uniform4fv(shader.iColor, [1.00, 0.76, 0.27, 1]);
            gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.vBuffer);
            gl.drawElements(gl.LINES, this.lineCount, gl.UNSIGNED_SHORT, 0);
        }
    };
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = { AstroidalTorusPoint, CalculateVertexNormals, CreateSurfaceData, Model };
}
