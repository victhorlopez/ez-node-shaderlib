// Joins the files of src/ into the bundles of dist/. Nothing has to be installed.
//
//   npm run build   write the bundles
//   npm run check   write nothing, fail if any of them is out of date

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));

// Files are joined in the order listed, so dependencies go first.
// Every .js file under `roots` must be listed: a new file fails the build until it is added.
const bundles = [
    {
        // Assembles the code of the shaders. Works without litegraph and without a page.
        output: 'ez-node-shaderlib.core.js',
        roots: ['src/core', 'src/targets'],
        files: [
            'src/core/shaderlib.js',
            'src/core/code_piece.js',
            'src/core/shader_code.js',
            'src/core/material_call.js',
            'src/core/shader_constructor.js',
            'src/core/pieces/1param_func.js',
            'src/core/pieces/2param_func.js',
            'src/core/pieces/3param_func.js',
            'src/core/pieces/constant_piece.js',
            'src/core/pieces/coordinates/camera_to_pixel_ws_piece.js',
            'src/core/pieces/coordinates/depth_piece.js',
            'src/core/pieces/coordinates/normal_local_piece.js',
            'src/core/pieces/coordinates/pixel_normal_ws_piece.js',
            'src/core/pieces/coordinates/reflected_vector_piece.js',
            'src/core/pieces/coordinates/screen_position_piece.js',
            'src/core/pieces/coordinates/uvs_piece.js',
            'src/core/pieces/coordinates/vec_to_vec_piece.js',
            'src/core/pieces/coordinates/vertex_pos_local_piece.js',
            'src/core/pieces/coordinates/vertex_pos_ws_piece.js',
            'src/core/pieces/frame_time_piece.js',
            'src/core/pieces/if_piece.js',
            'src/core/pieces/instance_id_piece.js',
            'src/core/pieces/operation.js',
            'src/core/pieces/operations/fresnel_piece.js',
            'src/core/pieces/operations/panner_piece.js',
            'src/core/pieces/procedural/procedural_piece.js',
            'src/core/pieces/formula_piece.js',
            'src/core/pieces/textures/texture_sample_cube_piece.js',
            'src/core/pieces/textures/texture_sample_piece.js',
            'src/core/pieces/time_piece.js',
            'src/targets/glsl_helpers.js',
            'src/targets/glsl.js',
            'src/targets/webgl.js',
            'src/targets/three.js',
            'src/targets/three_nodes.js',
            'src/core/exports.js',
        ],
    },
    {
        // The nodes, and the graph and the canvas for them
        output: 'ez-node-shaderlib.litegraph.js',
        roots: ['src/litegraph'],
        files: [
            'src/litegraph/helpers.js',
            'src/litegraph/shader_node.js',
            'src/litegraph/shader_graph.js',
            'src/litegraph/graph_kinds.js',
            'src/litegraph/material_expansion.js',
            'src/litegraph/graph_layout.js',
            'src/litegraph/shader_graph_canvas.js',
            'src/litegraph/node_previews.js',
            'src/litegraph/nodes/1param_node.js',
            'src/litegraph/nodes/2param_node.js',
            'src/litegraph/nodes/3param_node.js',
            'src/litegraph/nodes/formula_node.js',
            'src/litegraph/nodes/constants/color.js',
            'src/litegraph/nodes/constants/constant.js',
            'src/litegraph/nodes/constants/frame_time.js',
            'src/litegraph/nodes/constants/instance_id.js',
            'src/litegraph/nodes/constants/time.js',
            'src/litegraph/nodes/constants/vec2.js',
            'src/litegraph/nodes/constants/vec3.js',
            'src/litegraph/nodes/constants/vec4.js',
            'src/litegraph/nodes/color/colors.js',
            'src/litegraph/nodes/coordinates/cameratopixelws.js',
            'src/litegraph/nodes/coordinates/depth.js',
            'src/litegraph/nodes/coordinates/front_facing.js',
            'src/litegraph/nodes/coordinates/instance_grid.js',
            'src/litegraph/nodes/coordinates/normal_local.js',
            'src/litegraph/nodes/coordinates/pixelnormalws.js',
            'src/litegraph/nodes/coordinates/scenedepth.js',
            'src/litegraph/nodes/coordinates/screen_position.js',
            'src/litegraph/nodes/coordinates/uv_effects.js',
            'src/litegraph/nodes/coordinates/uvs.js',
            'src/litegraph/nodes/coordinates/vertexposlocal.js',
            'src/litegraph/nodes/coordinates/vertexposws.js',
            'src/litegraph/nodes/core/output.js',
            'src/litegraph/nodes/gl/comps_to_vec.js',
            'src/litegraph/nodes/gl/texturesample.js',
            'src/litegraph/nodes/gl/texturesamplecube.js',
            'src/litegraph/nodes/gl/triplanar.js',
            'src/litegraph/nodes/gl/vec_to_components.js',
            'src/litegraph/nodes/gl/vec_to_vec.js',
            'src/litegraph/nodes/math/abs.js',
            'src/litegraph/nodes/math/cos.js',
            'src/litegraph/nodes/math/exp.js',
            'src/litegraph/nodes/math/frac.js',
            'src/litegraph/nodes/math/normalize.js',
            'src/litegraph/nodes/math/sin.js',
            'src/litegraph/nodes/operations/operation.js',
            'src/litegraph/nodes/operations/add.js',
            'src/litegraph/nodes/operations/clamp.js',
            'src/litegraph/nodes/operations/div.js',
            'src/litegraph/nodes/operations/dot.js',
            'src/litegraph/nodes/operations/fresnel.js',
            'src/litegraph/nodes/operations/if.js',
            'src/litegraph/nodes/operations/mix.js',
            'src/litegraph/nodes/operations/mul.js',
            'src/litegraph/nodes/operations/panner.js',
            'src/litegraph/nodes/operations/pow.js',
            'src/litegraph/nodes/operations/reflect.js',
            'src/litegraph/nodes/operations/smoothstep.js',
            'src/litegraph/nodes/operations/sub.js',
            'src/litegraph/nodes/math/functions.js',
            'src/litegraph/nodes/math/formulas.js',
            'src/litegraph/nodes/math/vectors.js',
            'src/litegraph/nodes/procedural/gradient.js',
            'src/litegraph/nodes/procedural/noise.js',
            'src/litegraph/nodes/procedural/voronoi.js',
            'src/litegraph/nodes/procedural/patterns.js',
            'src/litegraph/nodes/procedural/height_to_normal.js',
            'src/litegraph/nodes/materials/convert.js',
            'src/litegraph/nodes/materials/call.js',
            'src/litegraph/nodes/materials/material.js',
            'src/litegraph/nodes/materials/material_mix.js',
            'src/litegraph/nodes/postprocess/scene_color.js',
            'src/litegraph/nodes/postprocess/scene_distance.js',
            'src/litegraph/nodes/postprocess/screen_output.js',
            'src/litegraph/nodes/postprocess/screen_size.js',
            'src/litegraph/nodes/tools/reroute.js',
            'src/litegraph/node_help.js',
        ],
    },
];

function fail(message) {
    console.error(`build: ${message}`);
    process.exit(1);
}

function readText(file) {
    return fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
}

function listScripts(root) {
    return fs.readdirSync(path.join(dir, root), { withFileTypes: true }).flatMap((entry) => {
        const child = `${root}/${entry.name}`;
        if (entry.isDirectory()) return listScripts(child);
        return entry.name.endsWith('.js') ? [child] : [];
    });
}

function buildBundle({ output, roots, files }) {
    const present = roots.flatMap(listScripts);
    const unlisted = present.filter((file) => !files.includes(file));
    const missing = files.filter((file) => !present.includes(file));
    if (unlisted.length) fail(`add to the ${output} list in build.mjs: ${unlisted.join(', ')}`);
    if (missing.length) fail(`listed for ${output} but not found: ${missing.join(', ')}`);

    // The require/declare lines only document dependencies; they are not real modules.
    const sources = files.map((file) =>
        readText(path.join(dir, file)).replace(/^[ \t]*(?:EZ\.)?(?:require|declare)\(.*?\);[ \t]*\n/gm, '').trim());
    return `// Generated from src/ of ez-node-shaderlib by its build.mjs. Do not edit.\n\n${sources.join('\n\n')}\n`;
}

const check = process.argv.includes('--check');
// Build everything first, so an error leaves no half-written set of bundles.
const results = bundles.map((bundle) => ({ output: bundle.output, content: buildBundle(bundle) }));
const outdated = [];

for (const { output, content } of results) {
    const target = path.join(dir, 'dist', output);
    if (fs.existsSync(target) && readText(target) === content) {
        console.log(`up to date  dist/${output}`);
    } else if (check) {
        outdated.push(output);
    } else {
        fs.mkdirSync(path.dirname(target), { recursive: true });
        fs.writeFileSync(target, content);
        console.log(`written     dist/${output}`);
    }
}

if (outdated.length) fail(`out of date, run "npm run build": ${outdated.join(', ')}`);
