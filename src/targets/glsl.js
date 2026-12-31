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
 *   sampleCube(id, dir)            reads a cubemap
 *   readTexture(name, id, uv, texture_type)        declares a variable with a texture, that can be a normal map
 *   branch(type, name, a, b, codes, results)       if a > b, a < b, or they are equal. Each one has its code and its result
 *   fresnel(name, normal, exp)
 *   panner(type, name, uv, dx, dy, time)
 *   reflectedVector()              declares reflected_vector
 *   exportFile(shader, flags)      returns {name, content}, what is given to the user
 *
 *   label                          name shown to people
 *   has_branches                   if `branch` writes the codes. If not, they have to be written before
 *   cubes_in_vertex                if cubemaps can be read in the vertex shader
 *
 * This file has the ones that are the same in every dialect of GLSL. See webgl.js for what a dialect has to add.
 */
EZShaderLib.glsl = {
    has_branches: true,
    cubes_in_vertex: false,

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

    reflectedVector: function()
    {
        return "vec3 pixel_normal_ws = normal;\n" +
            "      vec3 reflected_vector = reflect(view_dir,pixel_normal_ws);\n";
    }
};
