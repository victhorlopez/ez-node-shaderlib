// The core has to work in Node: without a page, litegraph or a renderer. Run with: node --test
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const lib = createRequire(import.meta.url)('../dist/ez-node-shaderlib.core.js');

// A color that comes from a texture, moved by the vertex offset
function createShader(target) {
    return lib.withTarget(target, () => {
        const { ShaderConstructor, EMPTY_CODE, CodePiece, ShaderCode } = lib;
        const fragment = new CodePiece(1);
        fragment.addHeaderLine('uniform sampler2D u_image_texture;\n');
        fragment.setIncludesFromMap({ v_coord: 1 });
        fragment.setBody(`vec4 color = ${lib.target.sample2D('u_image_texture', 'v_coord')};\n`);
        const albedo = new ShaderCode(new CodePiece(1), fragment, 'color');
        const sin = lib.CodeLib.sin.getCode({ out_var: 'wave', a: '1.0', scope: CodePiece.VERTEX, out_type: 'float', order: 2 });
        const none = EMPTY_CODE;
        return ShaderConstructor.createShader({}, albedo, none, none, none, none, none, none, none, sin);
    });
}

test('nothing of the page is needed', () => {
    assert.equal(typeof globalThis.LiteGraph, 'undefined');
    assert.equal(typeof globalThis.window, 'undefined');
});

test('each target writes its own code', () => {
    const webgl = createShader(lib.targets.webgl);
    assert.match(webgl.vertex_code, /attribute vec3 a_vertex;/);
    assert.match(webgl.vertex_code, /pos \+= a_normal \* wave;/);
    assert.match(webgl.fragment_code, /texture2D\(u_image_texture, v_coord\)/);

    const three = createShader(lib.targets.three);
    assert.match(three.vertex_code, /in vec3 position;/);
    assert.match(three.vertex_code, /pos \+= normal \* wave;/);
    assert.match(three.fragment_code, /texture\(u_image_texture, v_coord\)/);
    assert.doesNotMatch(three.vertex_code + three.fragment_code, /attribute|varying|texture2D|gl_FragColor|a_vertex|u_mvp|u_eye/);
});

test('the target is restored, also after an error', () => {
    assert.throws(() => lib.withTarget(lib.targets.three, () => { throw new Error('x'); }));
    assert.equal(lib.target, null);
});

test('uniforms are read from the code', () => {
    const uniforms = lib.getUniforms(createShader(lib.targets.webgl));
    assert.equal(uniforms.u_image_texture, 'sampler2D');
    assert.equal(uniforms.u_light_dir, 'vec3');
});

test('every target is a complete adapter', () => {
    const names = [...Object.keys(lib.glsl), 'label', 'sample2D', 'sampleCube', 'exportFile'];
    for (const [id, target] of Object.entries(lib.targets)) {
        assert.deepEqual(names.filter((name) => !(name in target)), [], id);
    }
});

// The code of a node material, with a number connected to an input
function createMaterial(input, value, material = 'physical') {
    const target = lib.targets['three-nodes'];
    return lib.withTarget(target, () => {
        const piece = new lib.CodePiece(1);
        piece.setBody(target.declare('float', 'value_1', value));
        const code = input === 'vertex offset' ? new lib.ShaderCode(piece, new lib.CodePiece(1), 'value_1')
            : new lib.ShaderCode(new lib.CodePiece(1), piece, 'value_1');
        return target.createShader(material, { [input]: code });
    });
}

test('node materials only use the inputs that they have', () => {
    assert.match(createMaterial('roughness', '0.5').material_code, /material\.roughnessNode = value_1;/);
    assert.doesNotMatch(createMaterial('roughness', '0.5', 'phong').material_code, /value_1/);
    assert.match(createMaterial('vertex offset', '0.5').material_code, /material\.positionNode = /);
    assert.match(createMaterial('albedo', '0.5', 'unknown').material_code, /MeshPhongNodeMaterial/);
});

test('graphs can not add their own javascript', () => {
    for (const value of ['alert(1)', '1); alert(1); (1', 'uv', 'float.constructor("x")', '`x`', '"x"', 'float[0]', 'window', '1;\nalert(1)', '1 // x',
        'float(1).toVar().constructor']) {
        assert.throws(() => createMaterial('albedo', value), Error, value);
    }
});
