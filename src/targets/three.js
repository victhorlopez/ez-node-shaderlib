import { EZShaderLib } from '../core/shaderlib.js';
import './glsl.js';
import { exportTextures, getInstancesComment, toTemplateLiteral } from './webgl.js';

// three.js, as a RawShaderMaterial. It is GLSL ES 3.0: three.js only works with WebGL 2, and the
// derivatives used by the normal maps are not available there with GLSL ES 1.0.
// The matrices and cameraPosition are given by three.js. It also adds the #version line.
EZShaderLib.targets.three = Object.assign({}, EZShaderLib.glsl, {
    label: "three.js",

    vertex_header: "precision highp float;\n",
    fragment_header: "precision highp float;\n" +
        "out vec4 frag_color;\n",
    attribute: "in",
    vertex_varying: "out",
    fragment_varying: "in",
    position: "position",
    normal: "normal",
    uv: "uv",
    matrices: "uniform mat4 modelMatrix;\n" +
        "uniform mat4 modelViewMatrix;\n" +
        "uniform mat4 projectionMatrix;\n",
    model: "modelMatrix",
    mvp: "projectionMatrix * modelViewMatrix",
    instance: "float(gl_InstanceID)",
    eye: "cameraPosition",
    output: "frag_color",

    localEye: function() { return "(inverse(" + this.model + ") * vec4(" + this.eye + ", 1.0)).xyz"; },
    sample2D: function(id, uv) { return "texture(" + id + ", " + uv + ")"; },
    sampleCube: function(id, dir) { return "texture(" + id + ", " + dir + ")"; },

    // The uniform u_values has four of the `values` in each vector, the number of uniforms is limited
    createLive: function(shader)
    {
        var values = [];
        var codes = [shader.vertex_code, shader.fragment_code].map(function(code){
            var start = code.search(/^void (main|material_\w+)\(/m); // the functions of the materials are before main
            return [code.slice(0, start), EZShaderLib.replaceValues(code.slice(start), function(value){
                var i = values.push(value) - 1;
                return "u_values[" + Math.floor(i / 4) + "]." + "xyzw".charAt(i % 4);
            })];
        }).map(function(parts){
            return parts.join(values.length ? "uniform vec4 u_values[" + Math.ceil(values.length / 4) + "];\n" : "");
        });
        return Object.assign({}, shader, {vertex_code: codes[0], fragment_code: codes[1], values: values});
    },

    // Properties of the material for the rendering flags of the editor. The strings are names of constants of THREE.
    getMaterialSettings: function(flags)
    {
        flags = flags || {};
        var factors = flags.blending && {
            additive: ["SrcAlphaFactor", "OneFactor"],
            substractive: ["ZeroFactor", "OneMinusSrcColorFactor"],
            multiplicative: ["ZeroFactor", "SrcColorFactor"],
            alpha_blended: ["SrcAlphaFactor", "OneMinusSrcAlphaFactor"],
            screen: ["OneFactor", "OneMinusSrcColorFactor"]
        }[flags.blending_mode];
        factors = factors || ["OneFactor", "ZeroFactor"]; // replaces what is behind
        var settings = {
            side: flags.two_sided ? "DoubleSide" : flags.flip_normals ? "BackSide" : "FrontSide",
            depthTest: flags.depth_test !== false,
            depthWrite: flags.depth_write !== false,
            transparent: !!flags.blending,
            blending: "CustomBlending",
            blendSrc: factors[0],
            blendDst: factors[1],
            // The canvas of three.js has alpha. It is not changed, or the page would be seen through the material.
            blendSrcAlpha: "ZeroFactor",
            blendDstAlpha: "OneFactor"
        };
        return settings;
    },

    exportFile: function(shader, flags)
    {
        var values = EZShaderLib.getUniformValues(shader);
        var uniforms = Object.keys(values).map(function(name){
            return "            " + name + ": { value: " + JSON.stringify(values[name]) + " },\n";
        });
        shader.samplers.forEach(function(sampler){
            uniforms.push("            " + sampler.uniform + ": { value: textures." + sampler.uniform + " || null },\n");
        });
        var settings = this.getMaterialSettings(flags);
        var options = Object.keys(settings).map(function(name){
            var value = settings[name];
            return "        " + name + ": " + (typeof value == "string" ? "THREE." + value : value) + ",\n";
        });
        return {
            name: "shader.three.js",
            content: "// Made with ez-shader-editor.\n" +
                "import * as THREE from 'three';\n\n" +
                exportTextures(shader) +
                "// `textures` has a THREE.Texture or THREE.CubeTexture for each uniform of the list above.\n" +
                getInstancesComment(shader, "// ") +
                "// Update material.uniforms.u_time.value on each frame, in seconds, if the shader is animated.\n" +
                "// Colors are written as they are, without tone mapping or conversion to sRGB, like in the editor.\n" +
                "export function createMaterial(textures = {}) {\n" +
                "    return new THREE.RawShaderMaterial({\n" +
                "        glslVersion: THREE.GLSL3,\n" +
                options.join("") +
                "        uniforms: {\n" + uniforms.join("") + "        },\n" +
                "        vertexShader,\n" +
                "        fragmentShader,\n" +
                "    });\n" +
                "}\n\n" +
                "const vertexShader = " + toTemplateLiteral(shader.vertex_code) + ";\n\n" +
                "const fragmentShader = " + toTemplateLiteral(shader.fragment_code) + ";\n"
        };
    }
});
