'use strict';

const TWO_PI = 2 * Math.PI;

// Krivoshapko & Ivanov (2015), p. 121: u is the astroid parameter,
// v is the angle of revolution, theta rotates the local astroid axes.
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

// Store each family as a flat array: x, y, z of consecutive polyline vertices.
// The final vertex closes each curve. There is no duplicate polyline at 2π.
function CreateSurfaceData(uSegments = 48, vSegments = 64, R = 2, a = 1, theta = 0) {
    if (!Number.isInteger(uSegments) || !Number.isInteger(vSegments) ||
        uSegments < 4 || vSegments < 4 || !Number.isFinite(R) ||
        !Number.isFinite(a) || !Number.isFinite(theta) || R <= a || a <= 0) {
        throw new RangeError('Expected integer segment counts ≥ 4 and R > a > 0.');
    }

    function createFamily(lineCount, pointsPerLine, getPoint) {
        const vertices = new Float32Array(lineCount * pointsPerLine * 3);
        let offset = 0;
        for (let line = 0; line < lineCount; line++) {
            for (let point = 0; point < pointsPerLine; point++) {
                vertices.set(getPoint(line, point), offset);
                offset += 3;
            }
        }
        return { vertices, lineCount, pointsPerLine };
    }

    // U family: each v is fixed; u traverses the astroidal cross-section.
    const uLines = createFamily(vSegments, uSegments + 1, (j, i) =>
        AstroidalTorusPoint(-Math.PI + i * TWO_PI / uSegments, j * TWO_PI / vSegments, R, a, theta));

    // V family: each u is fixed; v traverses a circle around the z-axis.
    const vLines = createFamily(uSegments, vSegments + 1, (i, j) =>
        AstroidalTorusPoint(-Math.PI + i * TWO_PI / uSegments, j * TWO_PI / vSegments, R, a, theta));

    return { uLines, vLines };
}

// Extension of the Model constructor from the teacher's WebGL starter project.
function Model(name, context) {
    this.name = name;
    this.gl = context;
    this.uBuffer = context.createBuffer();
    this.vBuffer = context.createBuffer();
    this.uLines = null;
    this.vLines = null;

    this.BufferData = function(data) {
        const gl = this.gl;
        this.uLines = data.uLines;
        this.vLines = data.vLines;
        gl.bindBuffer(gl.ARRAY_BUFFER, this.uBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, this.uLines.vertices, gl.STATIC_DRAW);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.vBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, this.vLines.vertices, gl.STATIC_DRAW);
    };

    this.DrawFamily = function(buffer, family, shader, color) {
        const gl = this.gl;
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.vertexAttribPointer(shader.iAttribVertex, 3, gl.FLOAT, false, 0, 0);
        gl.enableVertexAttribArray(shader.iAttribVertex);
        gl.uniform4fv(shader.iColor, color);

        // Draw each polyline separately so unrelated endpoints are not joined.
        for (let line = 0; line < family.lineCount; line++) {
            const first = line * family.pointsPerLine;
            gl.drawArrays(gl.LINE_STRIP, first, family.pointsPerLine);
        }
    };

    this.Draw = function(shader, showU = true, showV = true) {
        if (showU) this.DrawFamily(this.uBuffer, this.uLines, shader, [0.20, 0.79, 0.93, 1]);
        if (showV) this.DrawFamily(this.vBuffer, this.vLines, shader, [1.00, 0.76, 0.27, 1]);
    };
}

// Export the same mathematical implementation for Node.js unit tests.
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { AstroidalTorusPoint, CreateSurfaceData, Model };
}
