// The post-process of the three.js target. Run with: node --test
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const lib = createRequire(import.meta.url)('../dist/ez-node-shaderlib.core.js');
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
