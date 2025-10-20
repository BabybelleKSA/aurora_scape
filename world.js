// world.js
// Utilities for generating fractal-inspired terrain, mirrored seeds, and sky gradients.
// New adventures can import these helpers to keep visual styles consistent.
export const TERRAIN_SIZE = 256;
export const TERRAIN_SEGMENTS = 255; // 256 vertices across
const DEFAULT_NOISE_LAYERS = [
    { frequency: 0.5, amplitude: 18 },
    { frequency: 1.0, amplitude: 12 },
    { frequency: 2.5, amplitude: 6 },
    { frequency: 5.0, amplitude: 2.5 }
];
class SeededRandom {
    constructor(seed = 1) {
        this.seed = seed % 2147483647;
        if (this.seed <= 0) this.seed += 2147483646;
    }
    next() {
        return (this.seed = (this.seed * 16807) % 2147483647);
    }
    nextFloat() {
        return (this.next() - 1) / 2147483646;
    }
}
class GradientNoise {
    constructor(seed = 1) {
        this.random = new SeededRandom(seed);
        this.permutation = new Uint8Array(512);
        const base = new Uint8Array(256);
        for (let i = 0; i < 256; i++) {
            base[i] = i;
        }
        for (let i = 255; i >= 0; i--) {
            const j = Math.floor(this.random.nextFloat() * (i + 1));
            [base[i], base[j]] = [base[j], base[i]];
        }
        for (let i = 0; i < 512; i++) {
            this.permutation[i] = base[i & 255];
        }
    }
    fade(t) {
        return t * t * t * (t * (t * 6 - 15) + 10);
    }
    grad(hash, x, y) {
        const h = hash & 3;
        const u = h < 2 ? x : y;
        const v = h < 2 ? y : x;
        return ((h & 1) === 0 ? u : -u) + ((h & 2) === 0 ? v : -v);
    }
    noise(x, y) {
        const X = Math.floor(x) & 255;
        const Y = Math.floor(y) & 255;
        const xf = x - Math.floor(x);
        const yf = y - Math.floor(y);
        const topRight = this.permutation[X + 1 + this.permutation[Y + 1]];
        const topLeft = this.permutation[X + this.permutation[Y + 1]];
        const bottomRight = this.permutation[X + 1 + this.permutation[Y]];
        const bottomLeft = this.permutation[X + this.permutation[Y]];
        const u = this.fade(xf);
        const v = this.fade(yf);
        const gradTopRight = this.grad(topRight, xf - 1, yf - 1);
        const gradTopLeft = this.grad(topLeft, xf, yf - 1);
        const gradBottomRight = this.grad(bottomRight, xf - 1, yf);
        const gradBottomLeft = this.grad(bottomLeft, xf, yf);
        const lerpBottom = gradBottomLeft + u * (gradBottomRight - gradBottomLeft);
        const lerpTop = gradTopLeft + u * (gradTopRight - gradTopLeft);
        const value = lerpBottom + v * (lerpTop - lerpBottom);
        return (value + 1) / 2; // normalize to [0, 1]
    }
}
export function generateBalancedHeightMap({
    seed = 1337,
    size = TERRAIN_SIZE,
    layers = DEFAULT_NOISE_LAYERS,
    previousMap = null,
    focusPoint = null,
    blendRadius = 32
} = {}) {
    const positiveNoise = new GradientNoise(Math.abs(seed));
    const negativeNoise = new GradientNoise(Math.abs(seed) * -1 || 1);
    const heightMap = new Float32Array(size * size);
    const half = size / 2;
    const blendRadiusSq = blendRadius * blendRadius;
    for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
            const index = y * size + x;
            let heightPos = 0;
            let heightNeg = 0;
            for (const layer of layers) {
                const nx = (x / size - 0.5) * layer.frequency * 3;
                const ny = (y / size - 0.5) * layer.frequency * 3;
                heightPos += positiveNoise.noise(nx + 1.234, ny + 4.321) * layer.amplitude;
                heightNeg += negativeNoise.noise(nx - 2.468, ny - 1.975) * layer.amplitude;
            }
            let height = (heightPos - heightNeg) * 0.5;
            if (focusPoint && previousMap) {
                const dx = x - focusPoint.x;
                const dy = y - focusPoint.y;
                const distSq = dx * dx + dy * dy;
                if (distSq > blendRadiusSq) {
                    height = previousMap[index];
                } else {
                    const t = Math.min(1, distSq / blendRadiusSq);
                    height = height * (1 - t) + previousMap[index] * t;
                }
            }
            const radial = Math.sqrt((x - half) ** 2 + (y - half) ** 2) / half;
            height -= Math.pow(radial, 2) * 14; // slope downwards near edges
            heightMap[index] = height;
        }
    }
    return heightMap;
}
export function buildFractalTexture({ size = 256, palette = ['#1d1d4c', '#9ae7ff', '#ffc6ff'], c = { x: -0.70176, y: -0.3842 } } = {}) {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    const imageData = ctx.createImageData(size, size);
    const maxIter = 96;
    for (let py = 0; py < size; py++) {
        for (let px = 0; px < size; px++) {
            const x0 = (px / size) * 3.5 - 2.5;
            const y0 = (py / size) * 2 - 1;
            let x = 0;
            let y = 0;
            let iteration = 0;
            while (x * x + y * y <= 4 && iteration < maxIter) {
                const xTemp = x * x - y * y + c.x;
                y = 2 * x * y + c.y;
                x = xTemp;
                iteration++;
            }
            const t = iteration / maxIter;
            const color = samplePalette(palette, easeInOut(t));
            const idx = (py * size + px) * 4;
            imageData.data[idx + 0] = color[0];
            imageData.data[idx + 1] = color[1];
            imageData.data[idx + 2] = color[2];
            imageData.data[idx + 3] = 255;
        }
    }
    ctx.putImageData(imageData, 0, 0);
    return canvas;
}
function samplePalette(palette, t) {
    const scaled = t * (palette.length - 1);
    const index = Math.floor(scaled);
    const nextIndex = Math.min(palette.length - 1, index + 1);
    const localT = scaled - index;
    const start = hexToRgb(palette[index]);
    const end = hexToRgb(palette[nextIndex]);
    return [
        Math.round(start[0] + (end[0] - start[0]) * localT),
        Math.round(start[1] + (end[1] - start[1]) * localT),
        Math.round(start[2] + (end[2] - start[2]) * localT)
    ];
}
function hexToRgb(hex) {
    const value = hex.replace('#', '');
    const bigint = parseInt(value, 16);
    return [(bigint >> 16) & 255, (bigint >> 8) & 255, bigint & 255];
}
function easeInOut(t) {
    return t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t;
}
export function applyHeightMapToGeometry(geometry, heightMap, size = TERRAIN_SIZE) {
    const position = geometry.attributes.position;
    for (let i = 0; i < position.count; i++) {
        const x = i % size;
        const y = Math.floor(i / size);
        position.setZ(i, heightMap[y * size + x]);
    }
    position.needsUpdate = true;
    geometry.computeVertexNormals();
}
export function lerpColor(a, b, t) {
    return a.map((value, index) => value + (b[index] - value) * t);
}
export function hexToArray(hex) {
    return hexToRgb(hex);
}
