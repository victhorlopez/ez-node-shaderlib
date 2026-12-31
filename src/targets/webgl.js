/**
 * A target says how to write what is different in each engine. The pieces and ShaderConstructor use:
 *
 *   label                     name shown to people
 *   vertex_header             first lines of the vertex shader
 *   fragment_header           first lines of the fragment shader
 *   attribute                 keyword of the vertex attributes
 *   vertex_varying            keyword of the varyings, in the vertex shader
 *   fragment_varying          keyword of the varyings, in the fragment shader
 *   position, normal, uv      names of the vertex attributes
 *   matrices                  declaration of the matrices, for the vertex shader
 *   model, mvp                the model matrix, and the one that goes from the model to the screen
 *   eye                       uniform with the position of the camera, in world space
 *   output                    variable with the final color
 *   sample2D(id, uv)          reads a texture
 *   sampleCube(id, dir)       reads a cubemap
 *   exportFile(shader, flags) returns {name, content}, what is given to the user
 *
 * The rest of the uniforms (u_time, u_light_dir...) have the same name in all of them.
 */

// WebGL 1, with the names that litegl.js gives to the attributes and ez-render to the uniforms
EZShaderLib.targets.webgl = {
    label: "WebGL",

    vertex_header: "precision mediump float;\n",
    fragment_header: "#extension GL_OES_standard_derivatives : enable\n" +
        "precision mediump float;\n",
    attribute: "attribute",
    vertex_varying: "varying",
    fragment_varying: "varying",
    position: "a_vertex",
    normal: "a_normal",
    uv: "a_coord",
    matrices: "uniform mat4 u_mvp;\n"+
        "uniform mat4 u_model;\n" +
        "uniform mat4 u_viewprojection;\n",
    model: "u_model",
    mvp: "u_mvp",
    eye: "u_eye",
    output: "gl_FragColor",

    sample2D: function(id, uv) { return "texture2D(" + id + ", " + uv + ")"; },
    sampleCube: function(id, dir) { return "textureCube(" + id + ", " + dir + ")"; },

    exportFile: function(shader)
    {
        return {
            name: "shader.webgl.js",
            content: "// Made with ez-shader-editor. Needs the OES_standard_derivatives extension.\n\n" +
                exportTextures(shader) +
                "// Values set in the editor. The matrices, u_eye and u_time have to be given on each frame.\n" +
                "export const uniforms = " + JSON.stringify(EZShaderLib.getUniformValues(shader), null, 4) + ";\n\n" +
                "export const vertexShader = " + toTemplateLiteral(shader.vertex_code) + ";\n\n" +
                "export const fragmentShader = " + toTemplateLiteral(shader.fragment_code) + ";\n"
        };
    }
};

function toTemplateLiteral(code)
{
    return "`" + code.replace(/[\\`]|\$\{/g, "\\$&") + "`";
}

function exportTextures(shader)
{
    var textures = {};
    shader.samplers.forEach(function(sampler){
        textures[sampler.uniform] = {name: sampler.name, cube: sampler.cube};
    });
    return "// Textures of the shader, by uniform. They are not included.\n" +
        "export const textures = " + JSON.stringify(textures, null, 4) + ";\n\n";
}
