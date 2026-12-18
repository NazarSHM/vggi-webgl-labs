'use strict';

function smoothstep(a, b, x) {
    const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
}

// Periodic, staggered glazed tiles. The three RGBA maps share a height field.
// The first array row is at t=0, matching WebGL's typed-array texture upload.
function CreateTextureMaps(size = 512) {
    if (!Number.isInteger(size) || size < 64 || size > 1024 || (size & (size - 1))) {
        throw new RangeError('Use a power-of-two texture size from 64 to 1024.');
    }
    const diffuse = new Uint8Array(size * size * 4);
    const specular = new Uint8Array(size * size * 4);
    const normal = new Uint8Array(size * size * 4);
    const height = new Float32Array(size * size);
    const byte = x => Math.round(255 * Math.max(0, Math.min(1, x)));
    const fract = x => x - Math.floor(x);

    for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
            const s = (x + 0.5) / size, t = (y + 0.5) / size;
            const row = Math.floor(t * 6);
            const column = Math.floor(s * 12 + 0.5 * (row % 2));
            const a = fract(s * 12 + 0.5 * (row % 2));
            const b = fract(t * 6);
            const edge = Math.min(a, 1 - a, b, 1 - b);
            const tile = smoothstep(0.018, 0.105, edge);
            const variation = 0.87 + 0.13 * Math.sin(2 * Math.PI * (column / 12 + row / 6));
            const grain = 0.025 * Math.sin(2 * Math.PI * (48 * s + 24 * t))
                        + 0.015 * Math.cos(2 * Math.PI * (24 * s - 36 * t));
            const k = y * size + x, i = 4 * k;
            const glaze = [0.24, 0.68, 0.72];
            const grout = [0.10, 0.16, 0.20];
            for (let c = 0; c < 3; c++) {
                diffuse[i + c] = byte(grout[c] * (1 - tile) + (glaze[c] * variation + grain) * tile);
            }
            diffuse[i + 3] = 255;
            const shine = byte(0.10 + tile * (0.50 + 0.35 * variation));
            specular.set([shine, shine, shine, 255], i);
            height[k] = 0.80 * tile + grain * tile;
        }
    }

    // Central differences with periodic wrapping, then encode tangent-space
    // normal components from [-1, 1] to [0, 255].
    const h = (x, y) => height[((y + size) % size) * size + (x + size) % size];
    for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
            const dx = (h(x + 1, y) - h(x - 1, y)) * 0.5;
            const dy = (h(x, y + 1) - h(x, y - 1)) * 0.5;
            const scale = 5 * size / 512;
            const n = [-scale * dx, -scale * dy, 1];
            const length = Math.hypot(...n);
            const i = 4 * (y * size + x);
            for (let c = 0; c < 3; c++) normal[i + c] = byte(0.5 + 0.5 * n[c] / length);
            normal[i + 3] = 255;
        }
    }
    return { size, diffuse, specular, normal };
}

function UploadTexture(gl, size, pixels, unit) {
    const texture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, size, size, 0, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.generateMipmap(gl.TEXTURE_2D);
    return texture;
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = { CreateTextureMaps, UploadTexture };
}
