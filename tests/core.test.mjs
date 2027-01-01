// The core has to work in Node: without a page, litegraph or a renderer. Run with: node --test
import test from 'node:test';
import assert from 'node:assert/strict';
import { EZShaderLib as lib } from '../src/core/index.js';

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

// What is connected to the vertex offset reads these variables, so they need a value before it
test('the vertex offset has the position and the view direction', () => {
    const { CodePiece, ShaderCode, ShaderConstructor, EMPTY_CODE: none } = lib;
    for (const target of [lib.targets.webgl, lib.targets.three]) {
        for (const [include, variable] of [['v_pos', 'v_pos'], ['v_local_pos', 'v_local_pos'], ['camera_to_pixel_ws', 'view_dir'], ['view_dir', 'view_dir']]) {
            const code = lib.withTarget(target, () => {
                const vertex = new CodePiece(1);
                vertex.setIncludesFromMap({ [include]: 1 });
                vertex.setBody(`float wave = ${variable}.y;\n`);
                const offset = new ShaderCode(vertex, new CodePiece(1), 'wave');
                return ShaderConstructor.createShader({}, none, none, none, none, none, none, none, none, offset).vertex_code;
            });
            const main = code.slice(code.indexOf('void main'));
            const read = main.indexOf('float wave');
            const position = variable === 'v_local_pos' ? 'v_local_pos = ' : 'v_pos = ';
            assert.ok(main.indexOf(`${variable} = `) !== -1 && main.indexOf(`${variable} = `) < read, `${target.label} ${include}`);
            assert.ok(main.indexOf(position) < read, `${target.label} ${include}`);
            assert.ok(main.lastIndexOf(position) > main.indexOf('pos += '), 'the fragment shader gets the final position');
        }
    }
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

test('refraction is added to the albedo, unless the graph uses transmission', () => {
    const target = lib.targets['three-nodes'];
    const create = (...inputs) => lib.withTarget(target, () => {
        const codes = {};
        inputs.forEach((input, i) => {
            const piece = new lib.CodePiece(i);
            const type = input === 'albedo' || input === 'emission' ? 'vec4' : 'float';
            piece.setBody(target.declare(type, `value_${i}`, type === 'vec4' ? 'vec4(0.5,0.5,0.5,1.0)' : '0.5'));
            codes[input] = new lib.ShaderCode(new lib.CodePiece(i), piece, `value_${i}`);
        });
        return target.createShader('physical', codes).material_code;
    });
    const added = create('albedo', 'refraction', 'emission', 'thickness');
    assert.match(added, /material\.emissiveNode = add\(value_2\.xyz, refraction_color\);/);
    assert.match(added, /div\(1\.0, value_1\)\), value_3\)/);
    assert.equal(added.match(/material\.emissiveNode/g).length, 1);
    assert.doesNotMatch(added, /transmission|material\.thickness/);
    for (const code of [create('refraction'), create('albedo', 'refraction', 'transmission')]) {
        assert.match(code, /material\.transmission(Node)? = /);
        assert.doesNotMatch(code, /refraction_color/);
    }
});

test('the anisotropy is a vector with its angle', () => {
    const target = lib.targets['three-nodes'];
    const create = (material, ...inputs) => lib.withTarget(target, () => target.createShader(material, Object.fromEntries(inputs.map((input, i) => {
        const piece = new lib.CodePiece(i);
        piece.setBody(target.declare('float', `value_${i}`, '0.5'));
        return [input, new lib.ShaderCode(new lib.CodePiece(i), piece, `value_${i}`)];
    }))).material_code);
    assert.match(create('physical', 'anisotropy'), /material\.anisotropyNode = vec2\(value_0, 0\.0\);/);
    assert.match(create('subsurface', 'anisotropy', 'anisotropy angle'), /material\.anisotropyNode = mul\(vec2\(cos\(mul\(value_1, .*\), value_0\);/);
    assert.doesNotMatch(create('physical', 'anisotropy angle'), /anisotropyNode/);
    assert.doesNotMatch(create('standard', 'anisotropy'), /anisotropyNode/);
});

test('the functions of the patterns are only written if they are used', () => {
    const { glsl, targets } = lib;
    assert.match(glsl.helper('voronoi'), /vec3 voronoi\(/);
    const nodes = targets['three-nodes'];
    const create = (code) => lib.withTarget(nodes, () => {
        const piece = new lib.CodePiece(1);
        piece.setBody(code);
        return nodes.createShader('basic', { albedo: new lib.ShaderCode(new lib.CodePiece(1), piece, 'value_1') });
    });
    const noise = create(nodes.noise('value_1', 'v_coord', '5.000', '3.0', '0.0'));
    assert.match(noise.material_code, /const fractalNoise = /);
    assert.doesNotMatch(noise.material_code, /voronoi/);
    assert.ok(noise.imports.includes('Fn') && !noise.imports.includes('fractalNoise'));
    assert.equal(new Set(noise.imports).size, noise.imports.length);
    assert.match(create(nodes.voronoi('value_1', 'v_coord', '5.000', '0.0', '1.000')).material_code, /const voronoi = Fn/);
    assert.doesNotMatch(create(nodes.declare('float', 'value_1', '0.5')).material_code, /Fn\(/);
});

test('the light that goes through is only in the subsurface material', () => {
    const code = createMaterial('subsurface power', '3.0', 'subsurface').material_code;
    assert.match(code, /new THREE\.MeshSSSNodeMaterial\(\)/);
    assert.match(code, /material\.thicknessPowerNode = value_1;/);
    assert.match(createMaterial('subsurface color', '0.5', 'subsurface').material_code, /material\.thicknessColorNode = value_1\.xyz;/);
    assert.match(createMaterial('clearcoat', '0.5', 'subsurface').material_code, /material\.clearcoatNode = value_1;/); // it has what Physical has
    assert.doesNotMatch(createMaterial('subsurface color', '0.5', 'physical').material_code, /value_1/);
});
