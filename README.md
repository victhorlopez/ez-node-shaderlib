ez-node-shaderlib
=========

Writes the code of a shader from a graph of nodes. It is the part of [ez-shader-editor](https://github.com/victhorlopez/ez-shader-editor) that generates the shaders.

 * `src/core` assembles the code from pieces. It does not need litegraph, a renderer or a page, so it also works in Node.
 * `src/targets` has an adapter for each engine: `webgl` (GLSL ES 1.0), `three` (three.js, GLSL ES 3.0) and `three-nodes` (the node materials of three.js, in TSL).
 * `src/litegraph` has the nodes for [litegraph.js](https://github.com/jagenjo/litegraph.js), and the graph and the canvas for them.

Usage
-----
They are modules. `litegraph.js` is a plain script, so it has to be in the page before them. Litegraph is not modified, so other graphs of the page work as always.

    <script src="litegraph.js"></script>
    <script type="module">
        import { EZShaderLib } from "./dist/ez-node-shaderlib.core.js";
        import { ShaderGraph, ShaderGraphCanvas } from "./dist/ez-node-shaderlib.litegraph.js";
    </script>

The one of the core is enough to only write shaders, and it does not need litegraph. `npm run build` makes both files, they are not in git.

    var graph = new ShaderGraph();                        // instead of LGraph
    var canvas = new ShaderGraphCanvas("#canvas", graph); // instead of LGraphCanvas
    var color = LiteGraph.createNode("constants/Color");
    var output = LiteGraph.createNode("core/Output");
    graph.add(color);
    graph.add(output);
    color.connect(0, output, 0);

    var shader = graph.generateShader(EZShaderLib.targets.three);
    // shader.vertex_code, shader.fragment_code, shader.samplers and shader.globals
    var file = EZShaderLib.targets.three.exportFile(shader);
    // file.name and file.content

`three-nodes` gives `material_code` instead of the vertex and fragment code. It makes a material that is lit by the lights of the scene:

    graph.material = "standard"; // or physical, subsurface, phong, lambert, toon, basic
    var file = EZShaderLib.targets["three-nodes"].exportFile(graph.generateShader(EZShaderLib.targets["three-nodes"]));

If a node has a title, its variable has it in the name: `node.setTitle("Inner speed")` makes `mul_12` be `mul_Inner_speed`. Accents, spaces and
other symbols are taken out, and the id is added if another node already has that name.

The nodes do not load images by themselves: replace `LiteGraph.shader_textures`, see `src/litegraph/nodes/gl/texturesample.js`.

A saved graph can be a node of another one:

    var node = LiteGraph.createNode("materials/Material");
    graph.add(node);
    node.setMaterial(graph.addMaterial("Lava", saved_graph));
    node.connect(0, output, output.findInputSlot("material"));

The graph keeps a copy in `graph.materials`, and it is saved with it. `src/litegraph/material_expansion.js` explains how its shader is written, and `src/core/material_call.js` how each material gets its own function.

Adding a node
-----
Register it with `LiteGraph.registerShaderNodeType`, that also gives it the methods of `ShaderNode`. The files of `src/litegraph/nodes` are examples.
Import `LiteGraph` from `src/litegraph/helpers.js`, and add the new file to `src/litegraph/nodes/index.js`, that has the order of the palette.
Write what it is for in `src/litegraph/node_help.js`: people read it, and also the agents that make graphs.

Adding a target
-----
Write a file in `src/targets`, and import it in `src/core/index.js`. `glsl.js` explains the methods that every target has. The pieces only use them, so they never have to
know which target is running: what is different in an engine goes in its target, not in the pieces.

A dialect of GLSL starts from `EZShaderLib.glsl` and changes what it needs, like `webgl.js`. Another language writes all of them, like
`three_nodes.js`. That one is javascript that runs in the page, so it also checks that a graph can't add code of its own.

Building and testing
-----
Needs Node.js, and `npm install`, except inside ez-shader-editor, that already has what it needs. `npm run build` writes `dist`, and `npm test` tests the core.
Each file imports what it uses. `npm run lint`, that is also in `npm test`, finds the names that are not imported.
