// The post-process of the three.js target. Run with: node --test
import test from 'node:test';
import assert from 'node:assert/strict';
import { EZShaderLib as lib } from '../src/core/index.js';

const target = lib.targets['three-nodes'];

function create(body, output, includes = { v_coord: 1 }, header = []) {
    return lib.withTarget(target, () => {
        const fragment = new lib.CodePiece(1);
        fragment.setIncludesFromMap(includes);
        header.forEach((line) => fragment.addHeaderLine(line));
        fragment.setBody(body);
        return target.createPostProcess(new lib.ShaderCode(new lib.CodePiece(1), fragment, output));
    });
}

test('without anything connected the image is the same', () => {
    const { material_code, imports } = lib.withTarget(target, () => target.createPostProcess(lib.EMPTY_CODE));
    assert.equal(material_code, 'const input = convertToTexture(color);\nconst effect = vec4(input.xyz, input.a);');
    assert.deepEqual(imports.sort(), ['convertToTexture', 'vec4']);
});

test('it only asks for the depth if it is used', () => {
    const color = create(target.sceneColor('a', 'v_coord'), 'a');
    assert.match(color.material_code, /screenColor\(v_coord\)/);
    assert.doesNotMatch(color.material_code, /depth|camera/);
    const distance = create(target.sceneDistanceAt('a', 'v_coord', 'linear'), 'vec3(a)');
    for (const name of ['depth', 'projection_inverse', 'near', 'far']) assert.match(distance.material_code, new RegExp(`const ${name} = `));
});

test('what needs a mesh is refused', () => {
    assert.throws(() => create('const a = mul(normal, 2.0);\n', 'a', { normal: 1 }), /has no mesh/);
});

test('it can not reach anything of the page', () => {
    assert.throws(() => create('const a = fetch(1.0);\n', 'a'), /does not exist/);
    assert.throws(() => create('const a = scenePass.scene;\n', 'a'));
    assert.throws(() => create('const a = vec3(1.0);\n', 'a); alert(1'));
});

test('a material can not read the image', () => {
    const fragment = new lib.CodePiece(1);
    fragment.setBody('const a = screenColor(v_coord);\n');
    assert.throws(() => lib.withTarget(target, () => target.createShader('basic', { albedo: new lib.ShaderCode(new lib.CodePiece(1), fragment, 'a') })), /does not exist/);
});

test('the numbers of the nodes are uniforms, and the ones of the functions are not', () => {
    const live = target.createLive(create(target.sceneColor('a', 'v_coord') + 'const b = mul(a, 0.250);\n', 'b'));
    assert.deepEqual(live.values, [0.25]);
    assert.match(live.material_code, /effect\.live_values = \[live_0\];$/);
});

test('an effect is its name and its settings, and the target writes it', () => {
    const bloom = create(target.screenEffect('a', 'bloom', null, { strength: 0.5, radius: 0.2, threshold: 1 }), 'a');
    assert.deepEqual(bloom.addons, { bloom: 'three/addons/tsl/display/BloomNode.js' });
    assert.match(bloom.material_code, /screenGlow\(input, 0\.50000, 0\.20000, 1\.00000\)/);
    assert.match(bloom.material_code, /^effect\.dispose = /m);
    assert.equal(bloom.maps_tones, false);
    assert.equal(bloom.reads_depth, false);
    const tone = create(target.screenEffect('a', 'tone', null, { mode: 'AgX', exposure: 1 }), 'a');
    assert.equal(tone.maps_tones, true);
    assert.deepEqual(tone.addons, {});
    assert.doesNotMatch(tone.material_code, /passes/);
    for (const [name, settings] of [['occlusion', { strength: 1, radius: 1 }], ['focus', { distance: 1, range: 1, blur: 1 }]]) assert.equal(create(target.screenEffect('a', name, null, settings), 'a').reads_depth, true);
});

test('the blur reads a limited number of pixels, and a small change is not another shader', () => {
    const write = (size) => /screenBlur\(input,([\d.]+),(\d+),([\d.]+)\)/.exec(target.screenEffect('a', 'blur', null, { size })).slice(1).map(Number);
    for (const size of [0, 0.5, 1, 3, 8, 8.1, 16, 17, 40]) {
        const [spread, sigma, scale] = write(size);
        assert.ok(sigma <= 14, `${size}: ${sigma}`);
        assert.ok(spread <= 1);
        assert.ok(Math.abs(spread * (1 + 2 * sigma / 3) / scale - size) < 0.001);
    }
    assert.deepEqual(write(3).slice(1), write(2.9).slice(1));
});

test('the file with an effect imports it, and does not add another tone mapping', () => {
    const body = target.screenEffect('a', 'antialiasing', null, { mode: 'SMAA' }) + target.screenEffect('b', 'tone', 'a', { mode: 'AgX', exposure: 1 });
    const { content } = target.exportFile({ ...create(body, 'b'), samplers: [], globals: {} });
    assert.match(content, /^import \{ smaa \} from 'three\/addons\/tsl\/display\/SMAANode\.js';$/m);
    assert.match(content, /^ {4}pipeline\.outputColorTransform = false;/m);
    assert.match(content, /^import \{ .*renderOutput.* \} from 'three\/tsl';$/m);
});

// A module without its imports, and the names that it exports
function read({ content }) {
    const names = [...content.matchAll(/^export (?:async )?(?:function|const) (\w+)/gm)].map(([, name]) => name);
    new Function(`${content.replace(/^import .*$/gm, '').replace(/^export /gm, '')}\nreturn [${names.join(', ')}];`)(); // it is valid
    return names;
}

test('the file has a function for the pipeline of the person, and another with the whole one', () => {
    const shader = { ...create(target.sceneDistanceAt('a', 'v_coord', 'camera'), 'vec3(a)'), samplers: [], globals: {} };
    const file = target.exportFile(shader);
    assert.equal(file.name, 'postprocess.js');
    assert.deepEqual(read(file), ['createPostProcess', 'createPostProcessPipeline']);
    assert.match(file.content, /^ {4}const scenePass = pass\(scene, camera, \{ samples: 0 \}\);$/m);
    const color = { ...create(target.sceneColor('a', 'v_coord'), 'a'), samplers: [], globals: {} };
    assert.match(target.exportFile(color).content, /^ {4}const scenePass = pass\(scene, camera\);$/m);
});

test('several files can be in the same page', () => {
    const shader = { ...create(target.sceneColor('a', 'v_coord'), 'a'), samplers: [{ uniform: 'u_x_texture', name: 'x', color: true }], globals: {} };
    const file = target.exportFile(shader, null, { name: 'RainEffect', is_part: true });
    assert.equal(file.name, 'RainEffect.js');
    assert.deepEqual(read(file), ['rainEffectTextures', 'loadRainEffectTextures', 'createRainEffect']);
    assert.equal(file.pipeline, null);
});
