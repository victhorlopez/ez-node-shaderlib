/**
 * Core of ez-node-shaderlib: assembles the code of a shader from pieces. It knows nothing about litegraph,
 * the renderer or the page, so it also works in Node.
 */
export var EZShaderLib = {};

EZShaderLib.CodeLib = {}; // pieces of the glsl functions and operators, by name
EZShaderLib.targets = {}; // languages the code can be written in, by id, see src/targets

// The target of the code that is being generated. Pieces and ShaderConstructor read it to write
// what changes from one target to another. Use withTarget to change it.
EZShaderLib.target = null;

EZShaderLib.withTarget = function(target, callback)
{
    var previous = EZShaderLib.target;
    EZShaderLib.target = target;
    try {
        return callback();
    } finally {
        EZShaderLib.target = previous;
    }
};

// The name of a variable written as another type, "float" or "vec3"
EZShaderLib.convertType = function(name, from, to)
{
    if(from == to)
        return name;
    if(to == "float")
        return name + ".x";
    return from == "float" ? "vec3(" + name + ")" : from == "vec2" ? "vec3(" + name + ", 0.0)" : name + ".xyz";
};

// Types of texture
EZShaderLib.COLOR_MAP = 0;
EZShaderLib.NORMAL_MAP = 1;
EZShaderLib.TANGENT_MAP = 2;
EZShaderLib.SPECULAR_MAP = 3;
EZShaderLib.BUMP_MAP = 4;

// The uniforms declared in the code of a shader, as {name: glsl type}
EZShaderLib.getUniforms = function(shader)
{
    var uniforms = {};
    (shader.vertex_code + "\n" + shader.fragment_code).replace(/^\s*uniform (\w+) (\S+);/gm, function(line, type, name){
        uniforms[name] = type;
    });
    return uniforms;
};

// Values of the uniforms that do not depend on the renderer, as {name: number or array}
EZShaderLib.getUniformValues = function(shader)
{
    var types = EZShaderLib.getUniforms(shader);
    var values = {};
    if(types.u_color)
        values.u_color = [1,1,1,1];
    ["u_time", "u_frame_time"].forEach(function(name){
        if(types[name])
            values[name] = 0;
    });
    for(var i in shader.globals){
        var global = shader.globals[i];
        if(types[global.name])
            values[global.name] = EZShaderLib.getGlobalValue(global);
    }
    return values;
};

// Current value of one of the globals of a shader. The colors and the panels give the numbers as text.
EZShaderLib.getGlobalValue = function(global)
{
    var value = global.getValue();
    return Array.isArray(value) ? value.map(Number) : Number(value);
};

// From the sRGB colors that people choose to linear ones. The fourth number, alpha, does not change.
EZShaderLib.toLinear = function(color)
{
    return color.map(function(value, i){
        value = Number(value);
        return i > 2 ? value : value <= 0.04045 ? value / 12.92 : Math.pow((value + 0.055) / 1.055, 2.4);
    });
};

// Replaces the numbers that people choose, that are the ones written with three decimals or more: the rest are part of the code.
// `replace` gets each one and returns what to write in its place.
EZShaderLib.replaceValues = function(code, replace)
{
    return code.replace(/([(,=+\-*\/<>]\s*)(-?\d+\.\d{3,})(?![\w.])/g, function(text, before, number){
        return before + replace(Number(number));
    });
};

// The code is indexed by this hash and written in its order, so changing it changes the generated shaders
export function hashString(s)
{
    var hash = 0;
    for(var i = 0; i < s.length; i++){
        hash = ((hash << 5) - hash) + s.charCodeAt(i);
        hash |= 0; // Convert to 32bit integer
    }
    return hash;
}
