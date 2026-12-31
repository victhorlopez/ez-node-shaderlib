ez-node-shaderlib
=========

Writes the code of a shader from a graph of nodes. It is the part of [ez-shader-editor](https://github.com/victhorlopez/ez-shader-editor) that generates the shaders.

 * `src/core` assembles the code from pieces. It does not need litegraph, a renderer or a page, so it also works in Node.
 * `src/targets` has what changes from one engine to another: `webgl` (GLSL ES 1.0) and `three` (three.js, GLSL ES 3.0).
 * `src/litegraph` has the nodes for [litegraph.js](https://github.com/jagenjo/litegraph.js), and the changes that they need in it.

Usage
-----
Load `litegraph.js`, `dist/ez-node-shaderlib.core.js` and `dist/ez-node-shaderlib.litegraph.js`, in that order. The last one changes litegraph for the whole page.

    var shader = graph.generateShader(EZShaderLib.targets.three);
    // shader.vertex_code, shader.fragment_code, shader.samplers and shader.globals
    var file = EZShaderLib.targets.three.exportFile(shader);
    // file.name and file.content

The nodes do not load images by themselves: replace `LiteGraph.shader_textures`, see `src/litegraph/nodes/gl/texturesample.js`.

Adding a target
-----
Write a file in `src/targets`. `webgl.js` explains what it has to define. For now a target has to be a dialect of GLSL, because the
types and functions of the pieces are the same in all of them.

Building and testing
-----
Needs Node.js, nothing to install. `npm run build` writes `dist`, and `npm test` checks that it is up to date and tests the core.
New source files must be added to the list in `build.mjs`.
