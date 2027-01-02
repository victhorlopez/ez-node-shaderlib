import { CodePiece } from '../core/code_piece.js';
import { ShaderConstructor } from '../core/shader_constructor.js';
import { EZShaderLib } from '../core/shaderlib.js';
import './glsl_helpers.js';

// The variables of main that the function of a material may need, the rest are global
var glsl_locals = {
    fragment: {normal:"vec3", view_dir:"vec3", light_dir:"vec3", half_dir:"vec3", depth:"float", TBN:"mat3", screen_pos:"vec2"},
    vertex: {view_dir:"vec3", pixel_normal_ws:"vec3", reflected_vector:"vec3", depth:"float", screen_pos:"vec2"}
};

/**
 * A target is the adapter between the pieces and a language. All of them have these methods, so the pieces never ask which
 * target is running:
 *
 *   declare(type, name, value)     writes a new variable
 *   uniform(type, name, value)     declares a uniform
 *   operation(op, a, b)            a and b are names of variables, op is one of + - * /
 *   call(name, args, in_type)      calls a function of glsl, in_type is "float" if none of the arguments is a vector
 *   color(rgba)                    a color chosen by a person, as four numbers
 *   sample2D(id, uv)               reads a texture
 *   sampleCube(id, dir, is_sharp)  reads a cubemap. is_sharp is without its smaller copies, if the target has them: where the direction
 *                                  jumps from a pixel to the next one they are seen as lines
 *   readTexture(name, id, uv, texture_type)        declares a variable with a texture, that can be a normal map
 *   branch(type, name, a, b, codes, results)       if a > b, a < b, or they are equal. Each one has its code and its result
 *   fresnel(name, normal, exp)
 *   panner(type, name, uv, dx, dy, time)
 *   reflectedVector()              declares reflected_vector
 *   noise(name, uv, scale, octaves, time, type, func)    declares a float in 0..1. type is the one of uv, vec2 or vec3, and func
 *                                  the helper that it calls: fractalNoise if there is none, ridgedNoise or turbulentNoise
 *   voronoi(name, uv, scale, time, jitter, type)   declares a vec3: distance to the point, distance to the edge, random number
 *   heightToNormal(name, height, next_x, next_y, strength, is_vertex)     declares a normal in world space. The next ones are the
 *                                  height in the next pixels, or null. There are no derivatives in the vertex shader, so it is
 *                                  zero there
 *   declaration                    regular expression that finds the name of the variables that are declared
 *   sceneDepth(name, mode, is_vertex)    declares the depth of what is behind the surface: the distance from the "surface", from the
 *                                  "camera", or from the camera but "linear", from 0 to 1. If the scene can't be read it is far
 *   frontFacing(name, is_vertex)   declares a float, 1 in the front of the surface and 0 in the back
 *   worldNormal(normal, is_vertex) a normal in the space of the object, in world space
 *   localEye()                     the position of the camera in the space of the object. The fragment shader needs worldNormalHeader for it
 *   worldNormalHeader()            what worldNormal has to declare before main in the fragment shader, or nothing
 *   helper(name)                   code of a function that the ones above call, or nothing if the target adds it by itself
 *   materialFunction(call)         the function of a material that is inside another graph, see material_call.js. Returns {name, code, call}:
 *                                  the function and the line that calls it
 *   volumeFunction(call)           the function with the density of a Volume, see material_call.js. Returns the same as materialFunction
 *   getInputDefault(name, material)   value of an input of Output that is not connected, when a material that has it is mixed
 *                                  with one that does not. The same number for the three channels of a color
 *   screen_effects                 only with createPostProcess: the names of the effects that screenEffect can write. The nodes say what
 *                                  the effect is, and with the others the graph has an error
 *   screenEffect(name, effect, color, settings)    declares the image with an effect, a vec4. color is a vec4, or null for the image as
 *                                  it is, and settings the properties of its node. If it has another output, it is in name + "_x"
 *   exportFile(shader, flags)      returns {name, content}, what is given to the user
 *   createPreview(code)            a shader that only shows a ShaderCode, a vec3, without light
 *
 *   createLive(shader)             only for the targets that can do it: a copy of a shader for an editor, with the numbers of the nodes
 *                                  as uniforms. They are in `values`, so a change of a number gives the same code with other values.
 *                                  What is exported does not have them
 *
 *   label                          name shown to people
 *   has_branches                   if `branch` writes the codes. If not, they have to be written before
 *   cubes_in_vertex                if cubemaps can be read in the vertex shader
 *   reads_scene                    if sceneDepth can read the scene
 *
 * This file has the ones that are the same in every dialect of GLSL. A dialect, like three.js, adds this for ShaderConstructor:
 *
 *   vertex_header             first lines of the vertex shader
 *   fragment_header           first lines of the fragment shader
 *   attribute                 keyword of the vertex attributes
 *   vertex_varying            keyword of the varyings, in the vertex shader
 *   fragment_varying          keyword of the varyings, in the fragment shader
 *   position, normal, uv      names of the vertex attributes
 *   matrices                  declaration of the matrices, for the vertex shader
 *   model, mvp                the model matrix, and the one that goes from the model to the screen
 *   instance                  number of the copy of the mesh, a float
 *   eye                       uniform with the position of the camera, in world space
 *   output                    variable with the final color
 *   sample2D, sampleCube, exportFile
 *
 * The rest of the uniforms (u_time, u_light_dir...) have the same name in all of them.
 */
EZShaderLib.glsl = {
    has_branches: true,
    cubes_in_vertex: false,
    declaration: /\b(?:float|vec[234])\s+([A-Za-z_]\w*)\s*[=;]/g,

    getInputDefault: function(name)
    {
        return name == "refraction" ? 1.5 : name == "emission" || name == "vertex offset" ? 0 : 1;
    },

    materialFunction: function(call)
    {
        var lines = call.body.getItems().map(function(item){ return "      " + item.str; })
            .concat(call.outputs.map(function(output){ return "      out_" + output.name + " = " + output.value + ";\n"; })).join("");
        var locals = glsl_locals[call.is_vertex ? "vertex" : "fragment"];
        var used = Object.keys(locals).filter(function(name){ return new RegExp("\\b" + name + "\\b").test(lines); });
        var params = (call.uvs ? ["vec2 " + CodePiece.UVS] : [])
            .concat(used.map(function(name){ return locals[name] + " " + name; }),
                call.outputs.map(function(output){ return "out " + output.type + " out_" + output.name; }));
        var args = (call.uvs ? [call.uvs] : []).concat(used, call.outputs.map(function(output){ return output.variable; }));
        return {
            name: call.name,
            code: "\nvoid " + call.name + "(" + params.join(", ") + ") {\n" + lines + "}\n\n",
            call: call.outputs.map(function(output){ return output.type + " " + output.variable + ";\n      "; }).join("") +
                call.name + "(" + args.join(", ") + ");\n"
        };
    },

    volumeFunction: function() { throw new Error("Volume only works in node materials"); },

    declare: function(type, name, value) { return type + " " + name + " = " + value + ";\n"; },
    uniform: function(type, name) { return "uniform " + type + " " + name + ";\n"; },
    operation: function(op, a, b) { return a + " " + op + " " + b; },
    call: function(name, args) { return name + "(" + args.join(",") + ")"; },
    color: function(rgba) { return "vec4(" + rgba.slice(0, 3).join(",") + ", 1.0)"; },

    readTexture: function(name, id, uv, texture_type)
    {
        var code = this.declare("vec4", name, this.sample2D(id, uv));
        if(texture_type == EZShaderLib.NORMAL_MAP || texture_type == EZShaderLib.TANGENT_MAP)
            code += "      " + name + " = (2.0 * " + name + " )-1.0;\n";
        if(texture_type == EZShaderLib.TANGENT_MAP)
            code += "      " + name + " = vec4(TBN * " + name + ".xyz, 1.0);\n";
        return code;
    },

    branch: function(type, name, a, b, codes, results)
    {
        var bodies = results.map(function(result, i){
            return (codes[i] || "") + (result ? "         " + name + " = " + result + ";\n" : "");
        });
        return type + " " + name + ";\n" +
            "      if(" + a + " > " + b + ")\n" +
            "      {\n" +
            bodies[0] +
            "      } else if (" + a + " < " + b + "){\n" +
            bodies[1] +
            "      } else {\n" +
            bodies[2] +
            "      }\n";
    },

    fresnel: function(name, normal, exp)
    {
        return "float fresnel_" + name + " = dot(" + normal + ", -view_dir);\n" +
            "      float " + name + " = pow( 1.0 - clamp(fresnel_" + name + ",0.0,1.0), " + exp + ");\n";
    },

    panner: function(type, name, uv, dx, dy, time)
    {
        return type + " " + name + " = " + uv + ";\n" +
            "      " + name + ".x += " + dx + " * " + time + ";\n" +
            "      " + name + ".y += " + dy + " * " + time + ";\n";
    },

    noise: function(name, uv, scale, octaves, time, type, func)
    {
        func = func || "fractalNoise";
        if(type == "vec3")
            return this.declare("float", name, func + "(" + uv + " * " + scale + " + vec3(0.0, 0.0, " + time + "), " + octaves + ")");
        return this.declare("float", name, func + "(vec3(" + uv + " * " + scale + ", " + time + "), " + octaves + ")");
    },

    voronoi: function(name, uv, scale, time, jitter, type)
    {
        return this.declare("vec3", name, (type == "vec3" ? "voronoi3(" : "voronoi(") + uv + " * " + scale + ", " + time + ", " + jitter + ")");
    },

    // Mikkelsen 2010, Bump Mapping Unparametrized Surfaces on the GPU
    heightToNormal: function(name, height, next_x, next_y, strength, is_vertex)
    {
        var dx = next_x ? "(" + next_x + " - " + height + ")" : "dFdx(" + height + ")";
        var dy = next_y ? "(" + next_y + " - " + height + ")" : "dFdy(" + height + ")";
        if(is_vertex)
            return this.declare("vec3", name, "vec3(0.0)");
        return "vec3 " + name + "_x = cross(dFdy(v_pos), normal);\n" +
            "      vec3 " + name + "_y = cross(normal, dFdx(v_pos));\n" +
            "      float " + name + "_det = dot(dFdx(v_pos), " + name + "_x);\n" +
            "      vec3 " + name + "_slope = sign(" + name + "_det) * (" + dx + " * " + name + "_x + " + dy + " * " + name + "_y);\n" +
            "      vec3 " + name + " = normalize(abs(" + name + "_det) * normal - " + strength + " * " + name + "_slope);\n";
    },

    // the shader does not have the depth of the scene
    sceneDepth: function(name, mode) { return this.declare("float", name, mode == "linear" ? "1.0" : "1000.0"); },

    frontFacing: function(name, is_vertex) { return this.declare("float", name, is_vertex ? "1.0" : "gl_FrontFacing ? 1.0 : 0.0"); },
    worldNormal: function(normal) { return "normalize((" + this.model + " * vec4(" + normal + ", 0.0)).xyz)"; },
    localEye: function() { return "(inverse(" + this.model + ") * vec4(" + this.eye + ", 1.0)).xyz"; },
    worldNormalHeader: function() { return "uniform mat4 " + this.model + ";\n"; }, // the vertex shader always has it

    helper: function(name) { return EZShaderLib.glsl_helpers[name]; },

    createPreview: function(code) { return ShaderConstructor.createPreview(code); },

    reflectedVector: function()
    {
        return "vec3 pixel_normal_ws = normal;\n" +
            "      vec3 reflected_vector = reflect(view_dir,pixel_normal_ws);\n";
    }
};
