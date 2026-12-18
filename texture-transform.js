'use strict';

const INITIAL_PIVOT = Object.freeze({ u: 0.625, v: 0.75 });
const PIVOT_STEP = 0.025;

function WrapParameter(value) {
    return ((value % 1) + 1) % 1;
}

// U is the cross-section parameter, V is the angle of revolution.
// The original ControlTask UV array stores [s, t] = [v, u].
function MovePivot(pivot, key) {
    const directions = { a: [-1, 0], d: [1, 0], w: [0, 1], s: [0, -1] };
    const normalizedKey = key.toLowerCase();
    const direction = Object.hasOwn(directions, normalizedKey) ? directions[normalizedKey] : null;
    if (!direction) return null;
    return {
        u: WrapParameter(pivot.u + direction[0] * PIVOT_STEP),
        v: WrapParameter(pivot.v + direction[1] * PIVOT_STEP)
    };
}

// Reference form of the shader's coordinate scaling, also used in tests.
function ScaleTextureCoordinate(s, t, pivot, scale) {
    return [pivot.v + (s - pivot.v) * scale, pivot.u + (t - pivot.u) * scale];
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = { INITIAL_PIVOT, PIVOT_STEP, WrapParameter, MovePivot, ScaleTextureCoordinate };
}
