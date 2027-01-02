import { CodePiece } from '../core/code_piece.js';
import { EZShaderLib } from '../core/shaderlib.js';
import { getGemFacets } from './gem.js';
import { exportTextures, getInstancesComment } from './export_helpers.js';

// The node materials of three.js (MeshStandardNodeMaterial...), written in TSL, that is javascript. The graph only gives the
// inputs of the material, and three.js does the lighting: so it works with the lights, shadows, fog and environment of any scene.
//
// The pieces write the same variables as in GLSL, one per line: "const mul_3 = mul(color_1, float_2);". Only functions are
// used, because javascript has no operators for vectors.

// Inputs of the Output node that each material uses
var LIT = ["albedo", "normal", "emission", "alpha", "alpha clip", "vertex offset", "ao"];
var STANDARD = LIT.concat("metalness", "roughness");
var PHYSICAL = STANDARD.concat("specular", "refraction", "clearcoat", "clearcoat roughness", "sheen", "sheen roughness",
    "iridescence", "transmission", "thickness", "anisotropy", "anisotropy angle");
var MATERIALS = {
    standard: {label: "Standard", type: "MeshStandardNodeMaterial", inputs: STANDARD},
    physical: {label: "Physical", type: "MeshPhysicalNodeMaterial", inputs: PHYSICAL},
    // Light that goes through, like in skin, wax or leaves. It is only calculated if there is a subsurface color
    subsurface: {label: "Subsurface", type: "MeshSSSNodeMaterial", inputs: PHYSICAL.concat("subsurface color", "subsurface distortion",
        "subsurface ambient", "subsurface attenuation", "subsurface power", "subsurface scale")},
    phong: {label: "Phong", type: "MeshPhongNodeMaterial", inputs: LIT.concat("specular", "gloss")},
    lambert: {label: "Lambert", type: "MeshLambertNodeMaterial", inputs: LIT},
    toon: {label: "Toon", type: "MeshToonNodeMaterial", inputs: LIT},
    basic: {label: "Basic", type: "MeshBasicNodeMaterial", inputs: ["albedo", "alpha", "alpha clip", "vertex offset"]}
};

// Only the physically based materials call it albedo
["phong", "lambert", "toon", "basic"].forEach(function(id){ MATERIALS[id].labels = {albedo: "color"}; });

// Property of the material for each input, the ones that are not here need more than that
var PROPERTIES = {
    "albedo": "colorNode",
    "emission": "emissiveNode",
    "alpha": "opacityNode",
    "ao": "aoNode",
    "metalness": "metalnessNode",
    "roughness": "roughnessNode",
    "refraction": "iorNode",
    "clearcoat": "clearcoatNode",
    "clearcoat roughness": "clearcoatRoughnessNode",
    "sheen": "sheenNode",
    "sheen roughness": "sheenRoughnessNode",
    "iridescence": "iridescenceNode",
    "transmission": "transmissionNode",
    "thickness": "thicknessNode",
    "subsurface color": "thicknessColorNode",
    "subsurface distortion": "thicknessDistortionNode",
    "subsurface ambient": "thicknessAmbientNode",
    "subsurface attenuation": "thicknessAttenuationNode",
    "subsurface power": "thicknessPowerNode",
    "subsurface scale": "thicknessScaleNode"
};

var COLORS = ["albedo", "emission", "sheen", "subsurface color"];

// What a graph can call. Anything else is an error, see checkCode.
var FUNCTIONS = ["float", "vec2", "vec3", "vec4", "texture", "cubeTexture", "add", "sub", "mul", "div", "length", "exp", "exp2",
    "sin", "normalize", "cos", "tan", "asin", "acos", "atan", "abs", "sign", "floor", "ceil", "fract", "distance", "dot", "cross",
    "reflect", "mod", "min", "max", "step", "pow", "refract", "mix", "smoothstep", "clamp", "negate", "select", "greaterThan", "lessThan",
    "dFdx", "dFdy", "fwidth", "fractalNoise", "ridgedNoise", "turbulentNoise", "fractalVolumeNoise", "ridgedVolumeNoise", "turbulentVolumeNoise", "voronoi", "voronoi3", "waves", "marchVolume", "traceGem", "bendRay", "rain", "leaveSphere", "leaveBox", "sceneDistance",
    "sceneCameraDistance", "sceneLinearDepth", "sqrt", "log", "frontFacing", "negateOnBackSide", "transformDirection", "modelWorldMatrix"];

// Values of the materials of three.js for the inputs that are not connected, the others are 1
var DEFAULTS = {"emission": 0, "vertex offset": 0, "metalness": 0, "refraction": 1.5, "clearcoat": 0, "clearcoat roughness": 0, "sheen": 0,
    "iridescence": 0, "anisotropy": 0, "anisotropy angle": 0, "transmission": 0, "thickness": 0, "gloss": 30, "subsurface color": 0, "subsurface distortion": 0.1,
    "subsurface ambient": 0, "subsurface attenuation": 0.1, "subsurface power": 2, "subsurface scale": 10};

// Functions that are not in three.js, they are only written if they are used. The same as the ones of glsl_helpers.js, so the
// patterns do not change with the target.
var getFoldedNoise = function(name, value, result){
    return [
        "const " + name + " = (p, octaves) => {",
        "    let sum = float(0.0), total = 0, amplitude = 1;",
        "    for (let i = 0; i < octaves; i++) {",
        "        sum = sum.add(" + value + ".mul(amplitude));",
        "        total += amplitude;",
        "        amplitude *= 0.5;",
        "        p = p.mul(2.0).add(17.3);",
        "    }",
        "    return " + result + ";",
        "};"
    ];
};
// The noises inside of a Volume are the same with a pattern that is calculated only once
var VOLUME_NOISE = "volumeNoise(p)";
var GEM = getGemFacets();
var HELPERS = {
    volumePattern: [
        "// The noise of 16 cells in each direction, that repeats: reading it is much faster than calculating it in each step",
        "const createVolumePattern = () => {",
        "    const cells = 16, size = 64;",
        "    const part = (x) => x - Math.floor(x);",
        "    const gradients = new Float32Array(cells ** 3 * 3);",
        "    for (let i = 0; i < cells ** 3; i++) {",
        "        const [x, y, z] = [part((i % cells) * 0.1031), part((Math.floor(i / cells) % cells) * 0.1030), part(Math.floor(i / cells ** 2) * 0.0973)];",
        "        const sum = x * (y + 33.33) + y * (x + 33.33) + z * (z + 33.33);",
        "        const [a, b, c] = [x + sum, y + sum, z + sum];",
        "        gradients.set([part((a + b) * c) * 2 - 1, part((a + a) * b) * 2 - 1, part((b + a) * a) * 2 - 1], i * 3);",
        "    }",
        "    const soft = (x) => x * x * x * (x * (x * 6 - 15) + 10);",
        "    const data = new Uint16Array(size ** 3);",
        "    for (let i = 0; i < data.length; i++) {",
        "        const point = [i % size, Math.floor(i / size) % size, Math.floor(i / size ** 2)].map((value) => (value + 0.5) * cells / size);",
        "        const cell = point.map(Math.floor);",
        "        const [x, y, z] = point.map(part);",
        "        let value = 0;",
        "        for (let corner = 0; corner < 8; corner++) {",
        "            const [cx, cy, cz] = [corner & 1, (corner >> 1) & 1, corner >> 2];",
        "            const at = ((cell[0] + cx) % cells + ((cell[1] + cy) % cells) * cells + ((cell[2] + cz) % cells) * cells ** 2) * 3;",
        "            value += (gradients[at] * (x - cx) + gradients[at + 1] * (y - cy) + gradients[at + 2] * (z - cz))",
        "                * (cx ? soft(x) : 1 - soft(x)) * (cy ? soft(y) : 1 - soft(y)) * (cz ? soft(z) : 1 - soft(z));",
        "        }",
        "        data[i] = THREE.DataUtils.toHalfFloat(value);",
        "    }",
        "    const pattern = new THREE.Data3DTexture(data, size, size, size);",
        "    pattern.format = THREE.RedFormat;",
        "    pattern.type = THREE.HalfFloatType;",
        "    pattern.minFilter = pattern.magFilter = THREE.LinearFilter;",
        "    pattern.wrapS = pattern.wrapT = pattern.wrapR = THREE.RepeatWrapping;",
        "    pattern.needsUpdate = true;",
        "    return pattern;",
        "};",
        "const volume_pattern = createVolumePattern();"
    ],
    volumeNoise: ["const volumeNoise = (p) => texture3D(volume_pattern, p.div(16.0)).level(0).r;"],
    fractalVolumeNoise: getFoldedNoise("fractalVolumeNoise", VOLUME_NOISE, "clamp(sum.mul(0.9 / total).add(0.5), 0.0, 1.0)"),
    ridgedVolumeNoise: getFoldedNoise("ridgedVolumeNoise", "pow(sub(1.0, min(abs(" + VOLUME_NOISE + ").mul(2.5), 1.0)), 2.0)", "sum.div(total)"),
    turbulentVolumeNoise: getFoldedNoise("turbulentVolumeNoise", "abs(" + VOLUME_NOISE + ")", "clamp(sum.mul(2.2 / total), 0.0, 1.0)"),
    sceneDistance: [
        "// from the surface to what is behind it, in the direction of the camera",
        "const sceneDistance = () => distance(getViewPosition(screenUV, viewportDepthTexture(screenUV).x, cameraProjectionMatrixInverse), positionView);"
    ],
    sceneCameraDistance: [
        "// from the camera to what is behind the surface, straight ahead",
        "const sceneCameraDistance = () => negate(getViewPosition(screenUV, viewportDepthTexture(screenUV).x, cameraProjectionMatrixInverse).z);"
    ],
    sceneLinearDepth: [
        "// the same, from 0 to 1",
        "const sceneLinearDepth = () => div(sub(negate(getViewPosition(screenUV, viewportDepthTexture(screenUV).x, cameraProjectionMatrixInverse).z), cameraNear), sub(cameraFar, cameraNear));"
    ],
    fractalNoise: [
        "const noiseGradient = Fn(([position]) => {",
        "    const p = fract(position.mul(vec3(0.1031, 0.1030, 0.0973))).toVar();",
        "    p.addAssign(dot(p, p.yxz.add(33.33)));",
        "    return fract(p.xxy.add(p.yxx).mul(p.zyx)).mul(2.0).sub(1.0);",
        "}, { position: 'vec3', return: 'vec3' });",
        "const gradientNoise = Fn(([p]) => {",
        "    const i = floor(p).toVar();",
        "    const f = fract(p).toVar();",
        "    const u = f.mul(f).mul(f).mul(f.mul(f.mul(6.0).sub(15.0)).add(10.0)).toVar();",
        "    const corner = (x, y, z) => dot(noiseGradient(i.add(vec3(x, y, z))), f.sub(vec3(x, y, z)));",
        "    const side = (z) => mix(mix(corner(0, 0, z), corner(1, 0, z), u.x), mix(corner(0, 1, z), corner(1, 1, z), u.x), u.y);",
        "    return mix(side(0), side(1), u.z);",
        "}, { p: 'vec3', return: 'float' });",
        "const fractalNoise = (p, octaves) => {",
        "    let sum = float(0.0), total = 0, amplitude = 1;",
        "    for (let i = 0; i < octaves; i++) {",
        "        sum = sum.add(gradientNoise(p).mul(amplitude));",
        "        total += amplitude;",
        "        amplitude *= 0.5;",
        "        p = p.mul(2.0).add(17.3);",
        "    }",
        "    return clamp(sum.mul(0.9 / total).add(0.5), 0.0, 1.0);",
        "};"
    ],
    ridgedNoise: getFoldedNoise("ridgedNoise", "pow(sub(1.0, min(abs(gradientNoise(p)).mul(2.5), 1.0)), 2.0)", "sum.div(total)"),
    turbulentNoise: getFoldedNoise("turbulentNoise", "abs(gradientNoise(p))", "clamp(sum.mul(2.2 / total), 0.0, 1.0)"),
    voronoi: [
        "const voronoiHash = Fn(([cell]) => {",
        "    const p = fract(cell.xyx.mul(vec3(0.1031, 0.1030, 0.0973))).toVar();",
        "    p.addAssign(dot(p, p.yzx.add(33.33)));",
        "    return fract(p.xxy.add(p.yzz).mul(p.zyx));",
        "}, { cell: 'vec2', return: 'vec3' });",
        "const voronoiPoint = Fn(([cell, time, jitter]) => sin(voronoiHash(cell).xy.mul(6.2831853).add(time)).mul(jitter).mul(0.5).add(0.5),",
        "    { cell: 'vec2', time: 'float', jitter: 'float', return: 'vec2' });",
        "// x: distance to the nearest point, y: distance to the edge of the cell, z: random number of the cell",
        "const voronoi = Fn(([p, time, jitter]) => {",
        "    const cell = floor(p).toVar();",
        "    const f = fract(p).toVar();",
        "    const nearest = vec2(8.0).toVar();",
        "    const nearest_cell = vec2(0.0).toVar();",
        "    Loop({ start: -1, end: 1, condition: '<=' }, { start: -1, end: 1, condition: '<=' }, ({ i, j }) => {",
        "        const g = vec2(float(j), float(i)).toVar();",
        "        const r = g.add(voronoiPoint(cell.add(g), time, jitter)).sub(f).toVar();",
        "        If(dot(r, r).lessThan(dot(nearest, nearest)), () => {",
        "            nearest.assign(r);",
        "            nearest_cell.assign(g);",
        "        });",
        "    });",
        "    // https://iquilezles.org/articles/voronoilines/",
        "    const edge = float(8.0).toVar();",
        "    Loop({ start: -2, end: 2, condition: '<=' }, { start: -2, end: 2, condition: '<=' }, ({ i, j }) => {",
        "        const g = nearest_cell.add(vec2(float(j), float(i))).toVar();",
        "        const r = g.add(voronoiPoint(cell.add(g), time, jitter)).sub(f).toVar();",
        "        const side = r.sub(nearest).toVar();",
        "        If(dot(side, side).greaterThan(0.00001), () => {",
        "            edge.assign(min(edge, dot(nearest.add(r).mul(0.5), normalize(side))));",
        "        });",
        "    });",
        "    return vec3(length(nearest), edge, voronoiHash(cell.add(nearest_cell)).z);",
        "}, { p: 'vec2', time: 'float', jitter: 'float', return: 'vec3' });"
    ],
    voronoi3: [
        "const voronoi3Hash = Fn(([cell]) => {",
        "    const p = fract(cell.mul(vec3(0.1031, 0.1030, 0.0973))).toVar();",
        "    p.addAssign(dot(p, p.yxz.add(33.33)));",
        "    return fract(p.xxy.add(p.yxx).mul(p.zyx));",
        "}, { cell: 'vec3', return: 'vec3' });",
        "// x: distance to the nearest point, y: more or less the distance to the edge of the cell, z: random number of the cell",
        "const voronoi3 = Fn(([p, time, jitter]) => {",
        "    const cell = floor(p).toVar();",
        "    const f = fract(p).toVar();",
        "    const nearest = float(8.0).toVar();",
        "    const second = float(8.0).toVar();",
        "    const nearest_cell = vec3(0.0).toVar();",
        "    const range = { start: -1, end: 1, condition: '<=' };",
        "    Loop(range, range, range, ({ i, j, k }) => {",
        "        const g = vec3(float(k), float(j), float(i)).toVar();",
        "        const hash = voronoi3Hash(cell.add(g)).toVar();",
        "        const d = length(g.add(0.5).add(sin(hash.mul(6.2831853).add(time)).mul(jitter).mul(0.5)).sub(f)).toVar();",
        "        If(d.lessThan(nearest), () => {",
        "            second.assign(nearest);",
        "            nearest.assign(d);",
        "            nearest_cell.assign(g);",
        "        }).Else(() => {",
        "            second.assign(min(second, d));",
        "        });",
        "    });",
        "    // not inside of the loop: with Direct3D, that WebGL uses in Windows, the sum is 0 there",
        "    const number = fract(dot(voronoi3Hash(cell.add(nearest_cell)), vec3(1.0)));",
        "    return vec3(nearest, second.sub(nearest).mul(0.5), number);",
        "}, { p: 'vec3', time: 'float', jitter: 'float', return: 'vec3' });"
    ],
    waves: [
        "// x: height in 0..1, yz: how much it changes with the position, w: 1 in the crests",
        "const waves = Fn(([position, time, count, direction, spread, sharpness, pull, detail, variation]) => {",
        "    const p = position.toVar();",
        "    const dp_dx = vec2(1.0, 0.0).toVar();",
        "    const dp_dy = vec2(0.0, 1.0).toVar();",
        "    const sum = vec4(0.0).toVar();",
        "    const total = float(0.0).toVar();",
        "    const frequency = float(1.0).toVar();",
        "    const weight = float(1.0).toVar();",
        "    Loop({ start: int(0), end: int(count), type: 'int', condition: '<' }, ({ i }) => {",
        "        const angle = direction.add(spread.mul(fract(float(i).mul(0.618034).add(0.5)).mul(2.0).sub(1.0))).toVar();",
        "        const dir = vec2(cos(angle), sin(angle)).toVar();",
        "        // each wave changes from place to place, along `side` and across it, so they do not meet again in the same way",
        "        const side = vec2(cos(float(i).mul(2.4)), sin(float(i).mul(2.4))).toVar();",
        "        const across = vec2(side.y.negate(), side.x).mul(0.23).mul(frequency).toVar();",
        "        side.mulAssign(frequency.mul(0.17));",
        "        const place = vec2(dot(side, p), dot(across, p)).add(vec2(5.3, 3.7).mul(float(i))).toVar();",
        "        const ps = sin(place).toVar();",
        "        const pc = cos(place).toVar();",
        "        const drift_x = vec2(dot(side, dp_dx), dot(across, dp_dx)).toVar();",
        "        const drift_y = vec2(dot(side, dp_dy), dot(across, dp_dy)).toVar();",
        "        const size = ps.x.mul(ps.y).mul(variation).mul(0.7).add(1.0).toVar();",
        "        const phase = dot(dir, p).mul(frequency).sub(time.mul(sqrt(frequency))).add(float(i).mul(2.4)).add(pc.x.add(pc.y).mul(variation).mul(2.0)).toVar();",
        "        const s = sin(phase).toVar();",
        "        const c = cos(phase).toVar();",
        "        const shape = weight.mul(size).mul(exp(sharpness.mul(s.sub(1.0)))).toVar();",
        "        const bend = shape.mul(sharpness.mul(c).mul(c).sub(s)).toVar();",
        "        const slope = vec2(dot(dir, dp_dx), dot(dir, dp_dy)).mul(frequency).sub(vec2(dot(ps, drift_x), dot(ps, drift_y)).mul(variation).mul(2.0)).toVar();",
        "        const growth = vec2(dot(pc.mul(ps.yx), drift_x), dot(pc.mul(ps.yx), drift_y)).mul(variation).mul(0.7).mul(shape).div(size).toVar();",
        "        sum.addAssign(vec4(shape, slope.mul(sharpness).mul(c).mul(shape).add(growth), bend.negate()));",
        "        p.subAssign(dir.mul(pull).mul(c).mul(shape));",
        "        dp_dx.subAssign(dir.mul(pull).mul(bend.mul(slope.x).add(c.mul(growth.x))));",
        "        dp_dy.subAssign(dir.mul(pull).mul(bend.mul(slope.y).add(c.mul(growth.y))));",
        "        total.addAssign(weight);",
        "        frequency.mulAssign(1.18);",
        "        weight.mulAssign(detail);",
        "    });",
        "    sum.divAssign(total);",
        "    return vec4(sum.xyz, clamp(sum.w, 0.0, 1.0));",
        "}, { position: 'vec2', time: 'float', count: 'float', direction: 'float', spread: 'float', sharpness: 'float', pull: 'float', detail: 'float', variation: 'float', return: 'vec4' });"
    ],
    leaveSphere: [
        "// how far a ray goes until it leaves the sphere, in the space of the object",
        "const leaveSphere = (start, ray) => {",
        "    const middle = dot(start, ray).toVar();",
        "    return sqrt(max(middle.mul(middle).sub(dot(start, start)).add(0.25), 0.0)).sub(middle);",
        "};"
    ],
    leaveBox: [
        "// the same for the cube. A direction can't be 0, it divides",
        "const leaveBox = (start, ray) => {",
        "    const safe = select(abs(ray).lessThan(0.00001), vec3(0.00001), ray).toVar();",
        "    const sides = max(start.negate().sub(0.5).div(safe), start.negate().add(0.5).div(safe)).toVar();",
        "    return max(min(min(sides.x, sides.y), sides.z), 0.0);",
        "};"
    ],
    marchVolume: [
        "// Goes through the mesh from the camera, and adds the color of what it finds in each step. Each pixel starts in a different part of the",
        "// first step: without it the steps are seen as bands. With shadow_steps it also looks at how much there is between each step and the light.",
        "// xyz: color, w: how much of it is seen",
        "const marchVolume = (inside, leave, start, steps, strength, shadow_steps, direction, bright, dark, refraction = null, gravity = null) => Fn(() => {",
        "    const eye = modelWorldMatrixInverse.mul(vec4(cameraPosition, 1.0)).xyz;",
        "    const ray = normalize(start.sub(eye)).toVar();",
        "    if (refraction !== null) ray.assign(refract(ray, normalize(normalLocal), div(1.0, refraction))); // like inside of glass. The editor gives it as a node",
        "    const stride = leave(start, ray).div(steps).toVar();",
        "    const grain = fract(fract(dot(screenCoordinate.xy, vec2(0.06711056, 0.00583715))).mul(52.9829189)).toVar();",
        "    const light_step = normalize(modelWorldMatrixInverse.mul(vec4(direction, 0.0)).xyz).mul(0.3 / Math.max(shadow_steps, 1)).toVar();",
        "    const behind = float(1.0).toVar(); // how much is still seen of what is behind",
        "    const sum = vec3(0.0).toVar();",
        "    const moved = vec3(start).toVar();",
        "    const bent_stride = float(0.0).toVar();",
        "    const turn = mul(1.5, gravity ?? 0.0, dot(cross(start, ray), cross(start, ray))).toVar();",
        "    Loop({ start: int(0), end: int(steps), type: 'int', condition: '<' }, ({ i }) => {",
        "        if (gravity !== null) { // the ray of a black hole with that radius is not straight, and its steps are shorter near it",
        "            const radius = length(moved).toVar();",
        "            If(radius.lessThan(gravity).or(radius.greaterThan(0.505)), () => { Break(); });",
        "            bent_stride.assign(mul(1.8 / steps, clamp(radius.mul(2.5), 0.25, 1.0)));",
        "            ray.subAssign(moved.mul(bent_stride.mul(turn).div(pow(radius, 5.0))));",
        "            moved.addAssign(ray.mul(bent_stride));",
        "        }",
        "        const place = (gravity !== null ? moved.sub(ray.mul(bent_stride).mul(grain)) : start.add(ray.mul(stride).mul(float(i).add(grain)))).toVar();",
        "        const found = inside(place);",
        "        const amount = max(found.density, 0.0).mul(strength).toVar();",
        "        If(amount.greaterThan(0.001), () => {",
        "            const seen = behind.mul(exp(amount.mul(gravity !== null ? bent_stride : stride).negate()).oneMinus()).toVar();",
        "            const tint = vec3(found.color).toVar();",
        "            if (shadow_steps > 0) {",
        "                const shadow = float(0.0).toVar();",
        "                Loop({ start: int(0), end: int(shadow_steps), type: 'int', condition: '<', name: 'j' }, ({ j }) => {",
        "                    shadow.addAssign(max(inside(place.add(light_step.mul(float(j).add(0.5)))).density, 0.0));",
        "                });",
        "                const depth = shadow.mul(strength).mul(0.3 / shadow_steps).toVar();",
        "                // some of the light arrives after bouncing, so the thick parts are not black",
        "                tint.mulAssign(mix(dark, bright, mix(exp(depth.negate()), exp(depth.mul(-0.2)), 0.4)));",
        "            }",
        "            sum.addAssign(tint.mul(seen));",
        "            behind.subAssign(seen);",
        "        });",
        "        If(behind.lessThan(0.01), () => { Break(); }); // nothing else is seen",
        "    });",
        "    return vec4(sum.div(max(behind.oneMinus(), 0.0001)), behind.oneMinus());",
        "})();"
    ],
    bendRay: [
        "// The light around a black hole in the center of a sphere. xyz: where it goes when it leaves, w: 0 if it falls inside",
        "const bendRay = (start, direction, gravity) => Fn(() => {",
        "    const place = vec3(start).toVar();",
        "    const ray = vec3(direction).toVar();",
        "    const turn = mul(1.5, gravity, dot(cross(start, direction), cross(start, direction))).toVar();",
        "    const escapes = float(1.0).toVar();",
        "    Loop({ start: int(0), end: int(96), type: 'int', condition: '<' }, () => {",
        "        const radius = length(place).toVar();",
        "        If(radius.lessThan(gravity), () => { escapes.assign(0.0); Break(); });",
        "        If(radius.greaterThan(0.505), () => { Break(); });",
        "        const stride = mul(0.01875, clamp(radius.mul(2.5), 0.25, 1.0)).toVar();",
        "        ray.subAssign(place.mul(stride.mul(turn).div(pow(radius, 5.0))));",
        "        place.addAssign(ray.mul(stride));",
        "    });",
        "    return vec4(normalize(ray), escapes);",
        "})();"
    ],
    rain: [
        "const rainHash = Fn(([cell]) => {",
        "    const p = fract(cell.xyx.mul(vec3(0.1031, 0.1030, 0.0973))).toVar();",
        "    p.addAssign(dot(p, p.yzx.add(33.33)));",
        "    return fract(p.xxy.add(p.yzz).mul(p.zyx));",
        "}, { cell: 'vec2', return: 'vec3' });",
        "// Drops that slide, each one in a tall cell that also goes down. xy: from the center of the drop, z: its height, w: the path that it leaves",
        "const rainSlide = Fn(([p, time]) => {",
        "    const column = floor(p.x).toVar();",
        "    const own = rainHash(vec2(column, 7.0)).toVar();",
        "    const y = p.y.mul(0.4).add(time.mul(own.x.mul(0.6).add(0.4)).mul(0.25)).add(own.y.mul(9.0)).toVar();",
        "    const number = rainHash(vec2(column, floor(y))).toVar();",
        "    const f = vec2(fract(p.x), fract(y)).toVar();",
        "    const phase = time.mul(number.y.add(0.6)).add(number.z.mul(6.2831853)).toVar();",
        "    const x = number.x.mul(0.5).add(0.25).add(sin(p.y.mul(3.0).add(number.z.mul(20.0))).mul(0.05)).toVar();",
        "    const center = float(0.4).add(sin(phase.add(sin(phase).mul(0.8))).mul(0.22)).toVar(); // it stops and it slips",
        "    const size = number.z.mul(0.1).add(0.1).mul(step(0.35, number.y)).add(0.0001).toVar();",
        "    const delta = vec2(f.x.sub(x), f.y.sub(center).mul(2.5)).toVar();",
        "    delta.y.mulAssign(select(delta.y.greaterThan(0.0), float(0.7), float(1.0))); // longer at the top",
        "    const drop = sqrt(max(float(1.0).sub(dot(delta, delta).div(size.mul(size))), 0.0)).toVar();",
        "    const above = smoothstep(center, center.add(0.06), f.y).mul(smoothstep(center, 1.0, f.y).oneMinus()).toVar();",
        "    const path = smoothstep(size.mul(0.45), size.mul(0.75), abs(delta.x)).oneMinus().mul(above).mul(step(0.01, size)).toVar();",
        "    // small drops that stay in the path",
        "    const left = vec2(delta.x, fract(p.y.mul(5.0)).sub(0.5).div(5.0)).toVar();",
        "    const left_size = size.mul(0.35).mul(above).add(0.0001).toVar();",
        "    const small = sqrt(max(float(1.0).sub(dot(left, left).div(left_size.mul(left_size))), 0.0)).toVar();",
        "    return vec4(mix(left.div(left_size).mul(step(0.001, small)), delta.div(size), step(0.001, drop)), max(drop, small.mul(0.7)), path);",
        "}, { p: 'vec2', time: 'float', return: 'vec4' });",
        "// Small ones that do not move: they appear and dry",
        "const rainStill = Fn(([p, time]) => {",
        "    const number = rainHash(floor(p)).toVar();",
        "    const life = fract(time.mul(0.08).add(number.z)).toVar();",
        "    const size = number.z.mul(0.2).add(0.08).mul(smoothstep(0.0, 0.05, life)).mul(smoothstep(0.5, 1.0, life).oneMinus()).add(0.0001).toVar();",
        "    const delta = fract(p).sub(number.xy.mul(0.5).add(0.25)).toVar();",
        "    const drop = sqrt(max(float(1.0).sub(dot(delta, delta).div(size.mul(size))), 0.0)).toVar();",
        "    return vec4(delta.div(size).mul(0.35), drop, 0.0); // they are flatter",
        "}, { p: 'vec2', time: 'float', return: 'vec4' });",
        "const rain = Fn(([p, time, amount]) => {",
        "    const near = rainSlide(p, time).toVar();",
        "    const far = rainSlide(p.mul(1.83).add(vec2(5.3, 2.7)), time.mul(1.2)).toVar();",
        "    const still = rainStill(p.mul(5.0), time).mul(step(rainHash(floor(p.mul(5.0)).add(31.0)).x, amount)).toVar();",
        "    const path = max(near.w, far.w).toVar();",
        "    still.mulAssign(step(path, 0.1)); // the ones that slide take them away",
        "    const result = select(near.z.greaterThan(0.0), near, select(far.z.greaterThan(0.0), far, still)).toVar();",
        "    return vec4(result.xy.mul(step(0.0001, result.z)), result.z, path);",
        "}, { p: 'vec2', time: 'float', amount: 'float', return: 'vec4' });"
    ],
    traceGem: [
        "// Follows the light inside of a brilliant cut, until it leaves: gives its direction there. The sides are the ones of the mesh gem",
        "const traceGem = (start, ray, normal, index, bounces) => Fn(() => {",
        "    const place = vec3(start).toVar();",
        "    const inside = refract(ray, normal, float(1.0).div(index)).toVar();",
        "    const result = vec3(0.0).toVar();",
        "    Loop({ start: int(0), end: int(bounces), type: 'int', condition: '<', name: 'j' }, () => {",
        "        const near = float(10.0).toVar();",
        "        const side = vec3(0.0, 1.0, 0.0).toVar();",
        "        const look = (facet, distance) => {",
        "            const speed = dot(facet, inside).toVar();",
        "            const length = distance.sub(dot(facet, place)).div(max(speed, 0.00001)).toVar();",
        "            If(speed.greaterThan(0.00001).and(length.lessThan(near)), () => {",
        "                near.assign(length);",
        "                side.assign(facet);",
        "            });",
        "        };",
        "        look(vec3(0.0, 1.0, 0.0), float(" + GEM.table + "));",
        "        const around = vec2(1.0, 0.0).toVar();",
        "        Loop({ start: int(0), end: int(8), type: 'int', condition: '<' }, () => {",
        "            const turn = (x, y) => vec2(around.x.mul(x).sub(around.y.mul(y)), around.x.mul(y).add(around.y.mul(x)));",
        "            const facet = (x, y, width, height, distance) => {",
        "                const flat = turn(x, y).mul(width);",
        "                look(vec3(flat.x, height, flat.y).toVar(), float(distance));",
        "            };",
        GEM.facets.map(function(facet){ return "            facet(" + facet.join(", ") + ");"; }).join("\n"),
        "            around.assign(turn(" + GEM.turn.join(", ") + "));",
        "        });",
        "        place.addAssign(inside.mul(near));",
        "        result.assign(refract(inside, side.negate(), index));",
        "        If(dot(result, result).greaterThan(0.0), () => { Break(); });",
        "        inside.assign(reflect(inside, side));",
        "        result.assign(inside); // the light that never leaves",
        "    });",
        "    return result;",
        "})();"
    ]
};

// The variables that pieces expect to find, with the ones that they need. They are only written if they are used.
var FRAGMENT_VARIABLES = [
    ["u_time", [], ["const u_time = time;"]],
    ["u_frame_time", [], ["const u_frame_time = deltaTime;"]],
    ["v_coord", [], ["const v_coord = uv();"]],
    ["v_pos", [], ["const v_pos = positionWorld;"]],
    ["v_local_pos", [], ["const v_local_pos = positionLocal;"]],
    ["v_instance", [], ["const v_instance = float(instanceIndex);"]],
    ["v_local_normal", [], ["const v_local_normal = normalLocal;"]],
    ["local_eye", [], ["const local_eye = mul(modelWorldMatrixInverse, vec4(cameraPosition, 1.0)).xyz;"]],
    ["view_dir", ["v_pos"], ["const view_dir = normalize(sub(v_pos, cameraPosition));"]],
    ["depth", [], ["const depth = div(mul(cameraFar, sub(negate(positionView.z), cameraNear)), sub(cameraFar, cameraNear));"]],
    ["screen_pos", [], ["const screen_point = getScreenPosition(positionView, cameraProjectionMatrix); // from the top",
        "const screen_pos = vec2(screen_point.x, sub(1.0, screen_point.y));"]],
    ["normal", [], ["let normal = negateOnBackSide(normalWorldGeometry);"]],
    ["TBN", ["normal", "v_pos", "v_coord"], [
        "// from tangent to world space, http://www.thetenthplanet.de/archives/1180",
        "const dp1 = cross(normal, dFdx(v_pos));",
        "const dp2 = cross(dFdy(v_pos), normal);",
        "const duv1 = dFdx(v_coord);",
        "const duv2 = dFdy(v_coord);",
        "const tangent = add(mul(dp2, duv1.x), mul(dp1, duv2.x));",
        "const bitangent = add(mul(dp2, duv1.y), mul(dp1, duv2.y));",
        "const invmax = inverseSqrt(max(dot(tangent, tangent), dot(bitangent, bitangent)));",
        "const TBN = mat3(mul(tangent, invmax), mul(bitangent, invmax), normal);"
    ]]
];
var VERTEX_VARIABLES = [
    ["u_time", [], ["const u_time = time;"]],
    ["u_frame_time", [], ["const u_frame_time = deltaTime;"]],
    ["v_coord", [], ["const v_coord = uv();"]],
    ["v_pos", [], ["const v_pos = mul(modelWorldMatrix, vec4(positionLocal, 1.0)).xyz;"]],
    ["v_local_pos", [], ["const v_local_pos = positionLocal;"]],
    ["v_instance", [], ["const v_instance = float(instanceIndex);"]],
    ["v_local_normal", [], ["const v_local_normal = normalLocal;"]],
    ["view_dir", ["v_pos"], ["const view_dir = normalize(sub(v_pos, cameraPosition));"]],
    ["local_eye", [], ["const local_eye = mul(modelWorldMatrixInverse, vec4(cameraPosition, 1.0)).xyz;"]],
    ["depth", ["v_pos"], ["const depth = v_pos.z;"]],
    ["screen_pos", ["v_pos"], ["const screen_point = getScreenPosition(mul(cameraViewMatrix, vec4(v_pos, 1.0)).xyz, cameraProjectionMatrix);",
        "const screen_pos = vec2(screen_point.x, sub(1.0, screen_point.y));"]],
    ["normal", [], ["const normal = transformDirection(normalLocal, modelWorldMatrix);"]],
    ["pixel_normal_ws", ["normal"], ["const pixel_normal_ws = normal;"]],
    ["reflected_vector", ["normal", "view_dir"], ["const reflected_vector = reflect(view_dir, normal);"]]
];

var IMPORTS = FUNCTIONS.concat("mat3", "uniform", "uv", "time", "deltaTime", "positionWorld", "positionView", "positionLocal", "instanceIndex",
    "normalLocal", "normalWorldGeometry", "cameraPosition", "cameraNear", "cameraFar", "cameraViewMatrix",
    "cameraProjectionMatrix", "getScreenPosition", "viewportOpaqueMipTexture", "inverseSqrt", "greaterThanEqual", "Fn", "If", "Loop", "int", "Break", "modelWorldMatrixInverse", "screenCoordinate", "texture3D",
    "getViewPosition", "screenUV", "viewportDepthTexture", "cameraProjectionMatrixInverse")
    .filter(function(name){ return !HELPERS[name]; });

function getWords(code)
{
    var words = {};
    (code.replace(/\/\/.*$/gm, "").match(/(^|[^.\w])[A-Za-z_]\w*/gm) || []).forEach(function(word){
        words[word.replace(/^[^A-Za-z_]+/, "")] = true;
    });
    return words;
}

/**
 * Graphs are files that people share, and here their code is javascript that runs in the page. So a line can only be a new
 * variable made with the functions above, numbers and the variables that already exist: there is no way to reach anything else.
 */
function checkCode(lines, known)
{
    var names = Object.create(null);
    FUNCTIONS.concat(known).forEach(function(name){ names[name] = true; });
    lines.forEach(function(line){
        var call = /^const \{ (\w+: \w+(?:, \w+: \w+)*) \} = (material_\w+)\((\w*)\);$/.exec(line);
        if(call){ // the function of a material, its name is in `known`
            checkExpression(call[2] + "(" + call[3] + ")", names, line);
            call[1].split(", ").forEach(function(output){ names[output.split(": ")[1]] = true; });
            return;
        }
        var parts = /^(?:const ([A-Za-z_]\w*)|normal) = (.+?)(?:\.toVar\(\))?;$/.exec(line);
        if(!parts)
            throw new Error("Not a valid line: " + line);
        checkExpression(parts[2], names, line);
        if(parts[1])
            names[parts[1]] = true;
    });
    return names;
}

function checkExpression(code, names, line)
{
    var rest = code.replace(/\s*(?:(\d+(?:\.\d*)?)(?![\w.])|([A-Za-z_]\w*)|\.[xyzwrgba]{1,4}(?!\w)|[(),-])\s*/g, function(text, number, name){
        if(name && !names[name])
            throw new Error(name + " does not exist, in: " + (line || code));
        return "";
    });
    if(rest)
        throw new Error("Not a valid value: " + (line || code));
}

// The functions of the materials that are inside the graph. They can read what is declared before them
function checkFunctions(functions, known)
{
    return functions.reduce(function(known, item){
        var names = checkCode(item.lines, known.concat(item.has_uvs ? CodePiece.UVS : []));
        item.values.forEach(function(value){ checkExpression(value, names); });
        return known.concat(item.name);
    }, known);
}

function joinFunctions(functions)
{
    return functions.reduce(function(code, item){ return code.concat(item.code); }, []);
}

function getLines(piece)
{
    return piece.getItems()
        .reduce(function(lines, item){ return lines.concat(item.str.split("\n")); }, [])
        .map(function(line){ return line.trim().replace(/,(?=\S)/g, ", "); }).filter(Boolean);
}

// The variables that `lines`, `functions` or `values` need, then the functions, and then the lines
function writeStage(variables, functions, lines, values)
{
    functions = joinFunctions(functions);
    var used = getWords(functions.concat(lines, values).join("\n"));
    variables.slice().reverse().forEach(function(variable){
        if(used[variable[0]])
            variable[1].forEach(function(name){ used[name] = true; });
    });
    var before = variables.filter(function(variable){ return used[variable[0]]; });
    return {
        names: before.map(function(variable){ return variable[0]; }),
        code: before.reduce(function(code, variable){ return code.concat(variable[2]); }, []).concat(functions, lines)
    };
}

function getConstantValue(type, value)
{
    var numbers = value.replace(/^vec\d\((.*)\)$/, "$1").split(",").map(Number);
    if(numbers.some(isNaN))
        throw new Error("Not a valid value: " + value);
    return type == "float" ? String(numbers[0]) : "new THREE.Vector" + numbers.length + "(" + numbers.join(", ") + ")";
}

// A post-process has no mesh: it is drawn over the whole screen
var SCREEN_VARIABLES = [
    ["u_time", [], ["const u_time = time;"]],
    ["u_frame_time", [], ["const u_frame_time = deltaTime;"]],
    ["v_coord", [], ["const v_coord = vec2(screenUV.x, screenUV.y.oneMinus()); // from the bottom"]],
    ["screen_pos", [], ["const screen_pos = vec2(screenUV.x, screenUV.y.oneMinus());"]]
];
// How it reads the scene, only what is used. The coordinates of the graph start at the bottom, and the ones of three.js at the top.
var SCREEN_FUNCTIONS = {
    screenColor: ["const screenColor = (p) => input.sample(vec2(p.x, p.y.oneMinus()));"],
    screenPixels: ["const screenPixels = () => vec2(screenSize);"],
    screenDistance: [
        "// from the camera to what is seen, straight ahead",
        "const screenDistance = (p) => {",
        "    const point = vec2(p.x, p.y.oneMinus());",
        "    return getViewPosition(point, depth.sample(point).x, projection_inverse).z.negate();",
        "};"
    ],
    screenLinearDepth: ["const screenLinearDepth = (p) => screenDistance(p).sub(near).div(far.sub(near));"],

    // The effects of three.js draw in images of their own, that have to be disposed later: they are in `passes`
    keepPass: ["const passes = []; // what the effects draw in images of their own, effect.dispose() frees them", "const keepPass = (pass) => { passes.push(pass); return pass; };"],
    getImage: [
        "// what an effect reads, a texture: what is not one yet is drawn before",
        "const getImage = (color) => (color === input ? input : keepPass(rtt(color)));"
    ],
    screenBlur: ["const screenBlur = (color, spread, sigma, resolutionScale) =>",
        "    keepPass(gaussianBlur(getImage(color), spread, sigma, { resolutionScale }));"],
    screenGlow: ["const screenGlow = (color, strength, radius, threshold) => keepPass(bloom(color, strength, radius, threshold)).rgb;"],
    screenOcclusion: [
        "const screenOcclusion = (strength, radius) => {",
        "    const occlusion = keepPass(ao(depth, null, camera));",
        "    occlusion.scale = float(strength);",
        "    occlusion.radius = float(radius);",
        "    return keepPass(denoise(occlusion.getTextureNode(), { depth, camera })).r; // without the grain",
        "};"
    ],
    screenFocus: ["const screenFocus = (color, distance, range, blur) =>",
        "    keepPass(dof(getImage(color), screenDistance(v_coord).negate(), distance, range, blur));"],
    getEdges: [
        "// the edges are found in the colors as they are seen, and not in the linear ones",
        "const getEdges = (color) => keepPass(rtt(vec4(sRGBTransferOETF(max(color.rgb, 0.0)), color.a)));",
        "const fromEdges = (color) => vec4(sRGBTransferEOTF(color.rgb), color.a);"
    ],
    screenFXAA: ["const screenFXAA = (color) => fromEdges(vec4(fxaa(getEdges(color))));"],
    screenSMAA: ["const screenSMAA = (color) => fromEdges(vec4(keepPass(smaa(getEdges(color)))));"]
};
// What each one needs, before it
var SCREEN_NEEDS = {
    screenLinearDepth: ["screenDistance"],
    getImage: ["keepPass"],
    screenBlur: ["getImage"],
    screenGlow: ["keepPass"],
    screenOcclusion: ["keepPass", "depth"],
    screenFocus: ["getImage", "screenDistance"],
    getEdges: ["keepPass"],
    screenFXAA: ["getEdges"],
    screenSMAA: ["getEdges"]
};
// The effects that three.js has apart
var ADDONS = {
    gaussianBlur: "three/addons/tsl/display/GaussianBlurNode.js",
    bloom: "three/addons/tsl/display/BloomNode.js",
    ao: "three/addons/tsl/display/GTAONode.js",
    denoise: "three/addons/tsl/display/DenoiseNode.js",
    dof: "three/addons/tsl/display/DepthOfFieldNode.js",
    fxaa: "three/addons/tsl/display/FXAANode.js",
    smaa: "three/addons/tsl/display/SMAANode.js"
};
var TONE_MAPPINGS = {"ACES Filmic": "acesFilmicToneMapping", AgX: "agxToneMapping", Neutral: "neutralToneMapping", Reinhard: "reinhardToneMapping",
    None: "linearToneMapping"};
var SCREEN_NAMES = Object.keys(SCREEN_FUNCTIONS).filter(function(name){ return /^screen/.test(name); })
    .concat(Object.keys(TONE_MAPPINGS).map(function(mode){ return TONE_MAPPINGS[mode]; }), "input");

// The nodes of these effects, as lines of code. `color` is a vec4, and `type` is vec4 for all of them
var SCREEN_EFFECTS = {
    // The size is the standard deviation. The blur of three.js reads more pixels for the larger ones, so they are drawn in a smaller image.
    // What is left to the exact size is a distance between those pixels, that can change without another shader.
    blur: function(target, name, color, settings){
        var scale = settings.size > 16 ? 0.25 : settings.size > 8 ? 0.5 : 1;
        var size = settings.size * scale;
        var sigma = Math.max(0, Math.ceil((3 * size - 3) / 2));
        return target.declare("vec4", name, "screenBlur(" + [color, getNumber(size / (1 + 2 * sigma / 3)), sigma, scale].join(",") + ")");
    },
    bloom: function(target, name, color, settings){
        return target.declare("vec3", name + "_x", "screenGlow(" + [color, getNumber(settings.strength), getNumber(settings.radius), getNumber(settings.threshold)].join(",") + ")") +
            target.declare("vec4", name, "vec4(add(" + color + ".xyz," + name + "_x)," + color + ".w)");
    },
    occlusion: function(target, name, color, settings){
        return target.declare("float", name + "_x", "screenOcclusion(" + getNumber(settings.strength) + "," + getNumber(settings.radius) + ")") +
            target.declare("vec4", name, "vec4(mul(" + color + ".xyz," + name + "_x)," + color + ".w)");
    },
    focus: function(target, name, color, settings){
        return target.declare("vec4", name, "screenFocus(" + [color, getNumber(settings.distance), getNumber(settings.range), getNumber(settings.blur)].join(",") + ")");
    },
    tone: function(target, name, color, settings){
        return target.declare("vec4", name, "vec4(" + TONE_MAPPINGS[settings.mode] + "(" + color + ".xyz," + getNumber(settings.exposure) + ")," + color + ".w)");
    },
    antialiasing: function(target, name, color, settings){ return target.declare("vec4", name, "screen" + settings.mode + "(" + color + ")"); }
};

function getNumber(value)
{
    return value.toFixed(5);
}
var MESH_VARIABLES = /^(v_pos|v_local_pos|v_instance|v_local_normal|view_dir|depth|normal|TBN|pixel_normal_ws|reflected_vector|negateOnBackSide|modelWorldMatrix|frontFacing|sceneDistance|sceneCameraDistance|sceneLinearDepth) does not exist/;

// What the headers of some pieces declare: samplers {name: glsl type}, and uniforms [[name, value in javascript]]
function readUniforms(pieces)
{
    var samplers = {}, uniforms = [], declared = [];
    pieces.forEach(function(piece){
        var header = piece.getHeader();
        Object.keys(header).forEach(function(id){
            var parts = /^uniform (\w+) ([A-Za-z_]\w*)(?: = (.*))?;\s*$/.exec(header[id]);
            if(!parts)
                throw new Error("Not a valid uniform: " + header[id]);
            var type = parts[1], name = parts[2];
            if(samplers[name] || declared.indexOf(name) != -1)
                return;
            if(/^sampler/.test(type)){
                samplers[name] = type;
            } else {
                declared.push(name);
                uniforms.push([name, getConstantValue(type, parts[3])]);
            }
        });
    });
    return {samplers: samplers, uniforms: uniforms, declared: declared};
}

function declareUniforms(samplers, uniforms)
{
    return Object.keys(samplers).map(function(name){
        return "const " + name + " = textures." + name + " || new THREE." + (samplers[name] == "samplerCube" ? "CubeTexture" : "Texture") + "();";
    }).concat(uniforms.map(function(uniform){ return "const " + uniform[0] + " = uniform(" + uniform[1] + ");"; }));
}

// The functions of HELPERS that the code uses, before it
function addHelpers(code)
{
    var used = getWords(code.join("\n"));
    if(used.ridgedNoise || used.turbulentNoise)
        used.fractalNoise = true; // they use its gradientNoise
    if(used.fractalVolumeNoise || used.ridgedVolumeNoise || used.turbulentVolumeNoise)
        used.volumeNoise = used.volumePattern = true;
    Object.keys(HELPERS).reverse().forEach(function(name){
        if(used[name])
            code = HELPERS[name].concat(code);
    });
    return code;
}

// The images that a file needs, and the function that loads them
function writeLoader(shader, textures_name, load_name)
{
    var textures = {};
    shader.samplers.forEach(function(sampler){
        textures[sampler.uniform] = {name: sampler.name, cube: !!sampler.cube, colorSpace: sampler.color ? "srgb" : ""};
    });
    return exportTextures(null, textures, textures_name) +
        "// Loads the images with the settings that the material needs. If you load them in another way, set colorSpace too.\n" +
        "export async function " + load_name + "(urls) {\n" +
        "    const result = {};\n" +
        "    await Promise.all(Object.entries(" + textures_name + ").map(async ([uniform, { cube, colorSpace }]) => {\n" +
        "        if (!urls[uniform]) return;\n" +
        "        const texture = await new (cube ? THREE.CubeTextureLoader : THREE.TextureLoader)().loadAsync(urls[uniform]);\n" +
        "        texture.colorSpace = colorSpace;\n" +
        "        if (!cube) texture.wrapS = texture.wrapT = THREE.RepeatWrapping;\n" +
        "        result[uniform] = texture;\n" +
        "    }));\n" +
        "    return result;\n" +
        "}\n\n";
}

/**
 * The file of a post-process. It only needs the pass and the camera of the person, so it works in any scene and next to other effects.
 * options.name is the one of its functions, to have several in one page, and options.is_part leaves out the function with the whole pipeline
 */
function exportPostProcess(shader, options)
{
    var id = options.name || "PostProcess";
    var names = {create: "create" + id, pipeline: "create" + id + "Pipeline", load: "load" + id + "Textures"};
    var file = id == "PostProcess" ? "postprocess.js" : id + ".js";
    var has_textures = shader.samplers.length > 0;
    var has_pipeline = !options.is_part;
    var pass = "pass(scene, camera" + (shader.reads_depth ? ", { samples: 0 }" : "") + ")";
    var images = has_textures ? "textures" : "";
    var urls = shader.samplers.map(function(sampler){ return sampler.uniform + ": " + (sampler.cube ? "[px, nx, py, ny, pz, nz]" : "'...'"); });
    var imports = shader.imports.concat(has_pipeline ? "pass" : [], has_pipeline && shader.maps_tones ? "renderOutput" : []);
    var has_passes = /^effect\.dispose = /m.test(shader.material_code);
    var create = names.create + "(scenePass, camera" + (images ? ", { textures }" : "") + ")";
    var content = "// Made with ez-shader-editor. A post-process for three.js (r188 or later): it changes the image of the whole scene, with any material.\n" +
        "// It needs WebGPURenderer, that also works in browsers with only WebGL 2.\n" +
        "//\n" +
        "//   import { " + (has_pipeline ? names.pipeline : names.create) + (has_textures ? ", " + names.load : "") + " } from './" + file + "';\n" +
        (has_textures ? "//   const textures = await " + names.load + "({ " + urls.join(", ") + " });\n" : "") +
        (has_pipeline ?
        "//   const pipeline = " + names.pipeline + "(renderer, scene, camera" + (has_textures ? ", { textures }" : "") + ");\n" +
        "//   renderer.setAnimationLoop(() => pipeline.render()); // and not renderer.render(scene, camera)\n" +
        "//\n" +
        "// With a RenderPipeline of your own, and other effects before or after it:\n" : "") +
        "//   const scenePass = " + pass + ";" + (shader.reads_depth ? " // it reads the depth, and not all the browsers can with more samples" : "") + "\n" +
        "//   pipeline.outputNode = " + create + ";\n" +
        "//\n" +
        "// `color` is the image that it changes, like another effect. Without it, it is the one of the scene. The colors are linear, and " + (shader.maps_tones ? "they already\n" +
        "// have tone mapping, so the renderer must not add its own: renderer.toneMapping = THREE.NoToneMapping\n" : "the tone\n" +
        "// mapping of the renderer comes after it.\n") +
        (has_passes ? "// dispose() of what it returns frees the memory of its images.\n" : "") +
        (has_pipeline || has_textures ? "import * as THREE from 'three/webgpu';\n" : "") +
        "import { " + imports.join(", ") + " } from 'three/tsl';\n" +
        Object.keys(shader.addons).map(function(name){ return "import { " + name + " } from '" + shader.addons[name] + "';\n"; }).join("") + "\n" +
        (has_textures ? writeLoader(shader, id.charAt(0).toLowerCase() + id.slice(1) + "Textures", names.load) : "") +
        (/^effect\.uniforms = /m.test(shader.material_code) ?
        "// The values that can be changed later are in the uniforms of what it returns, like effect.uniforms.name.value = 1\n" : "") +
        "export function " + names.create + "(scenePass, camera, { color = scenePass" + (has_textures ? ", textures = {}" : "") + " } = {}) {\n" +
        shader.material_code.split("\n").concat("return effect;").map(function(line){ return "    " + line + "\n"; }).join("") +
        "}\n" +
        (has_pipeline ? "\n// scenePass.dispose(), " + (has_passes ? "effect.dispose() " : "") + "and dispose() free its memory\n" +
        "export function " + names.pipeline + "(renderer, scene, camera" + (has_textures ? ", { textures } = {}" : "") + ") {\n" +
        "    const scenePass = " + pass + ";\n" +
        "    const effect = " + create + ";\n" +
        "    const pipeline = new THREE.RenderPipeline(renderer, effect);\n" +
        (shader.maps_tones ? "    pipeline.outputColorTransform = false; // it has its own tone mapping, and the one of the renderer would be added to it\n" +
        "    pipeline.outputNode = renderOutput(effect, THREE.NoToneMapping, renderer.outputColorSpace);\n" : "") +
        "    return Object.assign(pipeline, { scenePass, effect });\n" +
        "}\n" : "");
    return {name: file, content: content, create: names.create, pipeline: has_pipeline ? names.pipeline : null, load: has_textures ? names.load : null};
}

EZShaderLib.targets["three-nodes"] = {
    label: "three.js",
    has_branches: false,
    cubes_in_vertex: true,
    reads_scene: true,
    declaration: /\bconst\s+([A-Za-z_]\w*)\s*=/g,
    materials: MATERIALS,
    default_material: "phong", // the most similar to the lighting of the other targets, for the graphs that do not say it

    getMaterial: function(id)
    {
        return Object.prototype.hasOwnProperty.call(MATERIALS, id) ? MATERIALS[id] : MATERIALS[this.default_material];
    },

    getInputDefault: function(name, material_id)
    {
        if(name == "specular" && this.getMaterial(material_id) === MATERIALS.phong)
            return 0.0056; // 0x111111 in linear
        return DEFAULTS.hasOwnProperty(name) ? DEFAULTS[name] : 1;
    },

    // It is inside createMaterial, so it can read the variables that are declared there
    materialFunction: function(call)
    {
        var lines = getLines(call.body);
        var results = call.outputs.map(function(output){ return output.name + ": " + output.value; });
        return {
            name: call.name,
            has_uvs: !!call.uvs,
            lines: lines,
            values: call.outputs.map(function(output){ return output.value; }),
            code: ["const " + call.name + " = (" + (call.uvs ? CodePiece.UVS : "") + ") => {"]
                .concat(lines.concat("return { " + results.join(", ") + " };").map(function(line){ return "    " + line; }), "};"),
            call: "const { " + call.outputs.map(function(output){ return output.name + ": " + output.variable; }).join(", ") + " } = " +
                call.name + "(" + (call.uvs || "") + ");\n"
        };
    },

    // The parameter has the name of the position of the surface, so the nodes that read it get the one of each step
    volumeFunction: function(call)
    {
        var volume = call.volume;
        var values = [call.outputs.density.value, call.outputs.color.value];
        var lines = getLines(call.body).map(function(line){ return line.replace(/\b(fractal|ridged|turbulent)Noise\(/g, "$1VolumeNoise("); });
        return {
            name: call.name,
            has_uvs: false,
            lines: lines,
            values: values,
            code: ["const " + call.name + " = (v_local_pos) => {"]
                .concat(lines.concat("return { density: " + values[0] + ", color: " + values[1] + " };").map(function(line){ return "    " + line; }), "};"),
            call: this.declare("vec4", call.outputs.density.variable, "marchVolume(" + [call.name, volume.shape == "Box" ? "leaveBox" : "leaveSphere", "v_local_pos",
                volume.steps.toFixed(1), volume.strength.toFixed(5), volume.shadow_steps.toFixed(1), volume.direction, volume.bright, volume.dark].concat(volume.refraction > 1 || volume.gravity > 0 ? volume.refraction.toFixed(5) : [], volume.gravity > 0 ? volume.gravity.toFixed(5) : []).join(",") + ")")
        };
    },

    declare: function(type, name, value)
    {
        if(/^-?[\d.]+$/.test(value))
            value = "float(" + value + ")";
        // WebGPU calculates what only has constants while it compiles, and something like 1 / 0 is an error there.
        // With a variable it is the same as in GLSL.
        if(/^\w+\([-\d., ]*\)$/.test(value))
            value += ".toVar()";
        return "const " + name + " = " + value + ";\n";
    },
    operation: function(op, a, b) { return {"+": "add", "-": "sub", "*": "mul", "/": "div"}[op] + "(" + a + "," + b + ")"; },
    uniform: function(type, name, value) { return "uniform " + type + " " + name + " = " + value + ";\n"; },
    // the functions have the same names, but the ones of WebGPU do not accept a float when it makes little sense
    call: function(name, args, in_type)
    {
        if(in_type == "float")
            name = {dot: "mul", normalize: "sign"}[name] || name;
        return name + "(" + args.join(",") + ")";
    },
    readTexture: function(name, id, uv, texture_type)
    {
        var value = this.sample2D(id, uv);
        if(texture_type == EZShaderLib.NORMAL_MAP)
            value = "sub(mul(" + value + ",2.0),1.0)";
        else if(texture_type == EZShaderLib.TANGENT_MAP)
            value = "vec4(mul(TBN,sub(mul(" + value + ".xyz,2.0),1.0)),1.0)";
        return this.declare("vec4", name, value);
    },
    branch: function(type, name, a, b, codes, results)
    {
        return this.declare(type, name, "select(greaterThan(" + a + "," + b + ")," + results[0] +
            ",select(lessThan(" + a + "," + b + ")," + results[1] + "," + results[2] + "))");
    },
    fresnel: function(name, normal, exp)
    {
        return this.declare("float", name, "pow(sub(1.0,clamp(dot(" + normal + ",negate(view_dir)),0.0,1.0))," + exp + ")");
    },
    panner: function(type, name, uv, dx, dy, time)
    {
        return this.declare(type, name, "add(" + uv + ",mul(vec2(" + dx + "," + dy + ")," + time + "))");
    },
    noise: function(name, uv, scale, octaves, time, type, func)
    {
        func = func || "fractalNoise";
        if(type == "vec3")
            return this.declare("float", name, func + "(add(mul(" + uv + "," + scale + "),vec3(0.0,0.0," + time + "))," + octaves + ")");
        return this.declare("float", name, func + "(vec3(mul(" + uv + "," + scale + ")," + time + ")," + octaves + ")");
    },
    voronoi: function(name, uv, scale, time, jitter, type)
    {
        return this.declare("vec3", name, (type == "vec3" ? "voronoi3" : "voronoi") + "(mul(" + uv + "," + scale + ")," + time + "," + jitter + ")");
    },
    heightToNormal: function(name, height, next_x, next_y, strength, is_vertex)
    {
        var dx = next_x ? "sub(" + next_x + "," + height + ")" : "dFdx(" + height + ")";
        var dy = next_y ? "sub(" + next_y + "," + height + ")" : "dFdy(" + height + ")";
        if(is_vertex)
            return this.declare("vec3", name, "vec3(0.0,0.0,0.0)");
        var x = name + "_x", y = name + "_y", det = name + "_det", slope = name + "_slope";
        return this.declare("vec3", x, "cross(dFdy(v_pos),normal)") +
            this.declare("vec3", y, "cross(normal,dFdx(v_pos))") +
            this.declare("float", det, "dot(dFdx(v_pos)," + x + ")") +
            this.declare("vec3", slope, "mul(sign(" + det + "),add(mul(" + dx + "," + x + "),mul(" + dy + "," + y + ")))") +
            this.declare("vec3", name, "normalize(sub(mul(abs(" + det + "),normal),mul(" + slope + "," + strength + ")))");
    },
    sceneDepth: function(name, mode, is_vertex)
    {
        if(is_vertex)
            return this.declare("float", name, mode == "linear" ? "1.0" : "1000.0");
        return this.declare("float", name, {camera: "sceneCameraDistance()", linear: "sceneLinearDepth()"}[mode] || "sceneDistance()");
    },
    // Only in a post-process
    sceneColor: function(name, uv) { return this.declare("vec4", name, "screenColor(" + uv + ")"); },
    // the names end like the ones of other nodes with several values, see isMadeFrom in shader_graph.js
    screenSize: function(name)
    {
        return this.declare("vec2", name, "screenPixels()") + this.declare("vec2", name + "_x", "div(vec2(1.0,1.0)," + name + ")") +
            this.declare("float", name + "_y", "div(" + name + ".x," + name + ".y)");
    },
    screen_effects: Object.keys(SCREEN_EFFECTS),
    screenEffect: function(name, effect, color, settings) { return SCREEN_EFFECTS[effect](this, name, color || "input", settings); },
    sceneDistanceAt: function(name, uv, mode) { return this.declare("float", name, (mode == "linear" ? "screenLinearDepth(" : "screenDistance(") + uv + ")"); },
    frontFacing: function(name, is_vertex) { return this.declare("float", name, is_vertex ? "1.0" : "select(frontFacing,1.0,0.0)"); },
    worldNormal: function(normal, is_vertex)
    {
        var world = "transformDirection(" + normal + ",modelWorldMatrix)";
        return is_vertex ? world : "negateOnBackSide(" + world + ")";
    },
    localEye: function() { return "local_eye"; }, // one of the variables of both shaders
    worldNormalHeader: function() { return ""; },
    helper: function() { return ""; }, // createShader adds the ones of HELPERS
    reflectedVector: function() { return this.declare("vec3", "reflected_vector", "reflect(view_dir,normal)"); },
    sample2D: function(id, uv) { return "texture(" + id + ", " + uv + ")"; },
    sampleCube: function(id, dir, is_sharp) { return "cubeTexture(" + id + ", " + dir + (is_sharp ? ", 0.0" : "") + ")"; },

    // Colors are chosen in sRGB, and three.js calculates the light with linear ones
    color: function(rgba)
    {
        return "vec4(" + EZShaderLib.toLinear(rgba).map(function(value){ return value.toFixed(5); }).join(",") + ")";
    },

    // The material, or the node of a post-process, has the uniforms in live_values, in the order of `values`
    createLive: function(shader)
    {
        var values = [];
        var start = shader.is_postprocess ? /^const input = / : /^const material = /;
        var is_material = false; // before it there are only the functions of HELPERS
        var lines = shader.material_code.split("\n").map(function(line){
            is_material = is_material || start.test(line);
            if(!is_material || !/^\s*(const \w+|normal) = /.test(line))
                return line;
            if(/ = uniform\(/.test(line)) // it gets its value from the globals
                return line.replace(/([(,]\s*)-?\d+(\.\d+)?(e-?\d+)?(?=[,)])/g, "$10");
            return EZShaderLib.replaceValues(line, function(value){ return "live_" + (values.push(value) - 1); });
        });
        if(!values.length)
            return Object.assign({}, shader, {material_code: lines.join("\n"), values: values});
        var names = values.map(function(value, i){ return "live_" + i; });
        lines.splice(lines.findIndex(function(line){ return start.test(line); }) + 1, 0,
            "const [" + names.join(", ") + "] = Array.from({ length: " + names.length + " }, () => uniform(0));");
        lines.push((shader.is_postprocess ? "effect" : "material") + ".live_values = [" + names.join(", ") + "];");
        return Object.assign({}, shader, {
            material_code: lines.join("\n"),
            imports: shader.imports.indexOf("uniform") == -1 ? shader.imports.concat("uniform") : shader.imports,
            values: values
        });
    },

    /**
     * Writes a function body that makes the node of a post-process
     * @param {ShaderCode} code the one of the color, without an output variable the image does not change
     * @return {Object} the same as createShader, with is_postprocess, reads_depth, maps_tones if it has its own tone mapping, and addons,
     *                  the files of three.js of some of the imports: {name: path}
     */
    createPostProcess: function(code)
    {
        var fragment = new CodePiece();
        fragment.merge(code.fragment);
        var found = readUniforms([fragment]);
        var color = code.getOutputVar() ? code.getOutputVar() + ".xyz" : "input.xyz";
        var functions = fragment.writeCalls(false);
        var lines = getLines(fragment);
        var stage = writeStage(SCREEN_VARIABLES, functions, lines, [color]);
        try {
            var names = checkCode(lines, checkFunctions(functions, Object.keys(found.samplers).concat(found.declared, stage.names, SCREEN_NAMES)));
            checkExpression(color, names);
        } catch(error) {
            throw MESH_VARIABLES.test(error.message) ? new Error("A post-process has no mesh, so it can not use its position or its normals") : error;
        }

        var used = getWords(stage.code.join("\n"));
        Object.keys(SCREEN_FUNCTIONS).reverse().forEach(function(name){ // the last ones use the others
            if(used[name])
                (SCREEN_NEEDS[name] || []).forEach(function(other){ used[other] = true; });
        });
        var before = ["const input = convertToTexture(color);"];
        var reads_depth = !!(used.screenDistance || used.depth);
        if(reads_depth)
            before.push("const depth = scenePass.getTextureNode('depth');");
        if(used.screenDistance)
            before.push("const projection_inverse = uniform(camera.projectionMatrixInverse);");
        if(used.screenLinearDepth)
            before.push("const near = reference('near', 'float', camera);", "const far = reference('far', 'float', camera);");
        var functions_code = Object.keys(SCREEN_FUNCTIONS).reduce(function(result, name){ return used[name] ? result.concat(SCREEN_FUNCTIONS[name]) : result; }, []);
        // v_coord is also in the functions of some effects
        var screen = writeStage(SCREEN_VARIABLES, [], functions_code, []).names.filter(function(name){ return stage.names.indexOf(name) == -1; });
        before = SCREEN_VARIABLES.filter(function(variable){ return screen.indexOf(variable[0]) != -1; })
            .reduce(function(result, variable){ return result.concat(variable[2]); }, before).concat(functions_code);

        var result = before.concat(declareUniforms(found.samplers, found.uniforms), stage.code, "const effect = vec4(" + color + ", input.a);");
        if(found.uniforms.length)
            result.push("effect.uniforms = { " + found.uniforms.map(function(uniform){ return uniform[0]; }).join(", ") + " };");
        if(used.keepPass)
            result.push("effect.dispose = () => passes.forEach((pass) => pass.dispose());");
        var material_code = addHelpers(result).join("\n");
        var words = getWords(material_code);
        var addons = {};
        Object.keys(ADDONS).forEach(function(name){
            if(words[name])
                addons[name] = ADDONS[name];
        });
        return {
            is_postprocess: true,
            maps_tones: Object.keys(TONE_MAPPINGS).some(function(mode){ return !!words[TONE_MAPPINGS[mode]]; }),
            addons: addons,
            reads_depth: reads_depth, // then the pass can have only one sample for each pixel
            material_code: material_code,
            imports: IMPORTS.concat("convertToTexture", "reference", "screenSize", "rtt", "sRGBTransferOETF", "sRGBTransferEOTF", Object.keys(TONE_MAPPINGS).map(function(mode){ return TONE_MAPPINGS[mode]; }))
                .filter(function(name){ return words[name]; }),
            uniforms: found.samplers
        };
    },

    /**
     * Runs the code of a post-process
     * @param {Object} scenePass pass(scene, camera) of three.js, for the depth
     * @param {Object} camera the one of the pass
     * @param {Object} color the node of the image to change: the pass, or another effect
     * @param {Object} addons what shader.addons has, by name
     * @return {Object} the node with the new color. If it has dispose of its own, it frees the memory of its images
     */
    createEffect: function(shader, THREE, TSL, textures, scenePass, camera, color, addons)
    {
        var names = Object.keys(shader.addons);
        var create = Function.apply(null, ["THREE", "textures", "scenePass", "camera", "color"].concat(shader.imports, names, shader.material_code + "\nreturn effect;"));
        return create.apply(null, [THREE, textures, scenePass, camera, color].concat(shader.imports.map(function(name){ return TSL[name]; }),
            names.map(function(name){ return addons[name]; })));
    },

    createPreview: function(code) { return this.createShader("basic", {albedo: code}); },

    /**
     * Writes a function body that makes the material
     * @param {String} material_id one of `materials`
     * @param {Object} codes ShaderCode of the connected inputs, by name of the input
     * @return {Object} material_code, imports (names of three/tsl that it uses) and uniforms (glsl type of the textures, by name)
     */
    createShader: function(material_id, codes)
    {
        var material = this.getMaterial(material_id);
        var fragment = new CodePiece();
        var vertex = new CodePiece();
        var vars = {};
        material.inputs.forEach(function(name){
            if(!codes[name] || !codes[name].getOutputVar())
                return;
            vars[name] = codes[name].getOutputVar();
            if(name == "vertex offset")
                vertex.merge(codes[name].vertex);
            else
                fragment.merge(codes[name].fragment);
        });

        // uniforms
        var found = readUniforms([fragment, vertex]);
        var samplers = found.samplers, uniforms = found.uniforms, declared = found.declared;
        if(vars["alpha clip"])
            uniforms.push(["u_alpha_threshold", "0.5"]);
        var known = Object.keys(samplers).concat(declared);

        // values
        var assigned = [];
        var values = {};
        for(var name in vars)
            if(name != "vertex offset")
                values[name] = COLORS.indexOf(name) != -1 ? vars[name] + ".xyz" : vars[name];
        var adds_refraction = vars.refraction && vars.albedo && !vars.transmission;
        Object.keys(PROPERTIES).forEach(function(name){
            if(adds_refraction && (name == "emission" || name == "thickness"))
                return; // they are written with the refraction
            if(values[name])
                assigned.push("material." + PROPERTIES[name] + " = " + values[name] + ";");
        });
        if(vars.normal)
            assigned.push("material.normalNode = transformDirection(normal, cameraViewMatrix); // three.js wants it in view space");
        if(vars.specular)
            assigned.push(material === MATERIALS.phong ? "material.specularNode = vec3(" + vars.specular + ");"
                : "material.specularIntensityNode = " + vars.specular + ";");
        if(vars.anisotropy) // three.js wants a vector in the surface: its direction is where the highlight is long, and its length the strength
            assigned.push("material.anisotropyNode = " + (vars["anisotropy angle"]
                ? "mul(vec2(cos(mul(" + vars["anisotropy angle"] + ", 0.0174533)), sin(mul(" + vars["anisotropy angle"] + ", 0.0174533))), " + vars.anisotropy + ")"
                : "vec2(" + vars.anisotropy + ", 0.0)") + ";");
        if(vars.gloss)
            assigned.push("material.shininessNode = " + vars.gloss + ";");
        if(vars["alpha clip"])
            assigned.push("material.maskNode = greaterThanEqual(" + vars["alpha clip"] + ", u_alpha_threshold);");
        if(adds_refraction){
            // The transmission of three.js is multiplied by the albedo. Here what is behind is added to it, like in the other
            // targets, so the albedo can be a reflection. With a backdrop three.js draws the material after what is behind.
            var thickness = vars.thickness || "1.0";
            assigned.push("const refracted_pos = add(v_pos, mul(refract(view_dir, normal, div(1.0, " + vars.refraction + ")), " + thickness + "));",
                "const refracted_uv = getScreenPosition(mul(cameraViewMatrix, vec4(refracted_pos, 1.0)).xyz, cameraProjectionMatrix);",
                "const refraction_color = viewportOpaqueMipTexture(refracted_uv).xyz;",
                "material.emissiveNode = " + (values.emission ? "add(" + values.emission + ", refraction_color)" : "refraction_color") + ";",
                "material.backdropNode = refraction_color;",
                "material.backdropAlphaNode = float(0.0); // it is already in emissiveNode");
            if(!vars.roughness) assigned.push("material.roughness = 0;");
        } else if(vars.refraction){ // it is seen as glass unless the graph says something else
            if(!vars.transmission) assigned.push("material.transmission = 1;");
            if(!vars.thickness) assigned.push("material.thickness = 1;");
            if(!vars.roughness) assigned.push("material.roughness = 0;");
        }

        var functions = fragment.writeCalls(false);
        var lines = getLines(fragment);
        var stage = writeStage(FRAGMENT_VARIABLES, functions, lines, Object.keys(values).map(function(name){ return values[name]; })
            .concat(vars.normal ? "normal" : [], adds_refraction ? ["normal", "view_dir", "v_pos"] : []));
        var names = checkCode(lines, checkFunctions(functions, known.concat(stage.names)));
        for(var name in values)
            checkExpression(values[name], names);

        var code = ["const material = new THREE." + material.type + "();"];
        code = code.concat(declareUniforms(samplers, uniforms), stage.code, assigned);

        if(vars["vertex offset"]){
            var vertex_functions = vertex.writeCalls(true);
            var vertex_lines = getLines(vertex);
            var vertex_stage = writeStage(VERTEX_VARIABLES, vertex_functions, vertex_lines, [vars["vertex offset"]]);
            checkExpression(vars["vertex offset"], checkCode(vertex_lines, checkFunctions(vertex_functions, known.concat(vertex_stage.names))));
            var offset = codes["vertex offset"].is_vector ? vars["vertex offset"] : "mul(normalLocal, " + vars["vertex offset"] + ")";
            code = code.concat("{ // vertex shader", vertex_stage.code.concat("material.positionNode = add(positionLocal, " + offset + ");").map(function(line){ return "    " + line; }), "}");
        }
        if(uniforms.length)
            code.push("material.uniforms = { " + uniforms.map(function(uniform){ return uniform[0]; }).join(", ") + " };");

        var used = getWords(code.join("\n"));
        if((used.sceneDistance || used.sceneCameraDistance || used.sceneLinearDepth) && !vars.refraction && !vars.transmission)
            code.push("material.backdropNode = vec3(0.0); // only to draw it after what is behind",
                "material.backdropAlphaNode = float(0.0);");
        var material_code = addHelpers(code).join("\n");
        var words = getWords(material_code);
        return {
            material_code: material_code,
            imports: IMPORTS.filter(function(name){ return words[name]; }),
            uniforms: samplers
        };
    },

    /**
     * Runs the code of a shader
     * @param {Object} THREE the module three/webgpu
     * @param {Object} TSL the module three/tsl
     * @param {Object} textures by name of the uniform
     */
    createMaterial: function(shader, THREE, TSL, textures)
    {
        // the pattern is always the same one, so an editor that makes many materials only needs it once
        var call = "= createVolumePattern();";
        var has_pattern = shader.material_code.indexOf(call) != -1;
        if(has_pattern && !this.volume_pattern)
            this.volume_pattern = Function("THREE", HELPERS.volumePattern.join("\n") + "\nreturn volume_pattern;")(THREE);
        var code = has_pattern ? shader.material_code.replace(call, "= shared_pattern;") : shader.material_code;
        var create = Function.apply(null, ["THREE", "textures", "shared_pattern"].concat(shader.imports, code + "\nreturn material;"));
        return create.apply(null, [THREE, textures, this.volume_pattern].concat(shader.imports.map(function(name){ return TSL[name]; })));
    },

    // Properties of the material for the rendering flags of the editor. The strings are names of constants of THREE.
    getMaterialSettings: function(flags)
    {
        flags = flags || {};
        var mode = flags.blending ? flags.blending_mode : null;
        var factors = {
            substractive: ["ZeroFactor", "OneMinusSrcColorFactor"],
            multiplicative: ["ZeroFactor", "SrcColorFactor"],
            screen: ["OneFactor", "OneMinusSrcColorFactor"]
        }[mode] || ["SrcAlphaFactor", "OneMinusSrcAlphaFactor"];
        var is_custom = factors[0] != "SrcAlphaFactor";
        return {
            side: flags.two_sided ? "DoubleSide" : flags.flip_normals ? "BackSide" : "FrontSide",
            depthTest: flags.depth_test !== false,
            depthWrite: flags.depth_write !== false,
            transparent: !!flags.blending,
            blending: mode == "additive" ? "AdditiveBlending" : is_custom ? "CustomBlending" : "NormalBlending",
            blendSrc: factors[0],
            blendDst: factors[1],
            // the alpha of the canvas is not changed, or the page would be seen through the material
            blendSrcAlpha: is_custom ? "ZeroFactor" : null,
            blendDstAlpha: is_custom ? "OneFactor" : null
        };
    },

    /**
     * @param {Object} flags the rendering flags of the editor, only for a material
     * @param {Object} options only for a post-process, see exportPostProcess
     * @return {Object} name and content of the file, and for a post-process the names of its functions
     */
    exportFile: function(shader, flags, options)
    {
        if(shader.is_postprocess)
            return exportPostProcess(shader, options || {});
        var defaults = this.getMaterialSettings({});
        var settings = this.getMaterialSettings(flags);
        var code = shader.material_code.split("\n");
        Object.keys(settings).forEach(function(name){
            var value = settings[name];
            if(value !== defaults[name])
                code.push("material." + name + " = " + (typeof value == "string" ? "THREE." + value : value) + ";");
        });
        if(shader.globals && shader.globals.alpha_threshold && /\bu_alpha_threshold\b/.test(shader.material_code))
            code.push("material.uniforms.u_alpha_threshold.value = " + EZShaderLib.getGlobalValue(shader.globals.alpha_threshold) + ";");

        var has_textures = shader.samplers.length > 0;
        var uses_transmission = /\.(transmission(Node)?|backdropNode) = /.test(shader.material_code);
        return {
            name: "material.three.js",
            content: "// Made with ez-shader-editor. A material of three.js (r188 or later) that works with the lights of your scene.\n" +
                "//\n" +
                "//   import { createMaterial" + (has_textures ? ", loadTextures" : "") + " } from './material.three.js';\n" +
                (has_textures ?
                "//   const urls = { " + shader.samplers.map(function(sampler){
                    return sampler.uniform + ": " + (sampler.cube ? "[px, nx, py, ny, pz, nz]" : "'...'"); }).join(", ") + " };\n" +
                "//   const material = createMaterial(await loadTextures(urls));\n" :
                "//   const material = createMaterial();\n") +
                "//   scene.add(new THREE.Mesh(geometry, material));\n" +
                getInstancesComment(shader, "//\n// ") +
                "//\n" +
                "// It needs WebGPURenderer, that also works in browsers with only WebGL 2. With WebGLRenderer, add this first:\n" +
                "//   import { WebGLNodesHandler } from 'three/addons/tsl/WebGLNodesHandler.js';\n" +
                "//   renderer.setNodesHandler(new WebGLNodesHandler());\n" +
                (uses_transmission ? "// but the transmission of this material is not supported there.\n" : "") +
                "import * as THREE from 'three/webgpu';\n" +
                (shader.imports.length ? "import { " + shader.imports.join(", ") + " } from 'three/tsl';\n" : "") + "\n" +
                (has_textures ?
                writeLoader(shader, "textures", "loadTextures") : "") +
                (/^material\.uniforms = /m.test(shader.material_code) ?
                "// The values that can be changed later are in material.uniforms, like material.uniforms.name.value = 1\n" : "") +
                "export function createMaterial(" + (has_textures ? "textures = {}" : "") + ") {\n" +
                code.concat("return material;").map(function(line){ return "    " + line + "\n"; }).join("") +
                "}\n"
        };
    }
};
