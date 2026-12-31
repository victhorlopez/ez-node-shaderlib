// The node materials of three.js (MeshStandardNodeMaterial...), written in TSL, that is javascript. The graph only gives the
// inputs of the material, and three.js does the lighting: so it works with the lights, shadows, fog and environment of any scene.
//
// The pieces write the same variables as in GLSL, one per line: "const mul_3 = mul(color_1, float_2);". Only functions are
// used, because javascript has no operators for vectors.
(function(){

// Inputs of the Output node that each material uses
var LIT = ["albedo", "normal", "emission", "alpha", "alpha clip", "vertex offset", "ao"];
var STANDARD = LIT.concat("metalness", "roughness");
var MATERIALS = {
    standard: {label: "Standard", type: "MeshStandardNodeMaterial", inputs: STANDARD},
    physical: {label: "Physical", type: "MeshPhysicalNodeMaterial", inputs: STANDARD.concat("specular", "refraction", "clearcoat",
        "clearcoat roughness", "sheen", "sheen roughness", "iridescence", "transmission", "thickness")},
    phong: {label: "Phong", type: "MeshPhongNodeMaterial", inputs: LIT.concat("specular", "gloss")},
    lambert: {label: "Lambert", type: "MeshLambertNodeMaterial", inputs: LIT},
    toon: {label: "Toon", type: "MeshToonNodeMaterial", inputs: LIT},
    basic: {label: "Basic", type: "MeshBasicNodeMaterial", inputs: ["albedo", "alpha", "alpha clip", "vertex offset"]}
};

// Only the physically based materials call it albedo
["phong", "lambert", "toon", "basic"].forEach(function(id){ MATERIALS[id].labels = {albedo: "color"}; });

// Property of the material for each input, the ones that are not here need more than that
var PROPERTIES = {
    "albedo": "colorNode",
    "emission": "emissiveNode",
    "alpha": "opacityNode",
    "ao": "aoNode",
    "metalness": "metalnessNode",
    "roughness": "roughnessNode",
    "refraction": "iorNode",
    "clearcoat": "clearcoatNode",
    "clearcoat roughness": "clearcoatRoughnessNode",
    "sheen": "sheenNode",
    "sheen roughness": "sheenRoughnessNode",
    "iridescence": "iridescenceNode",
    "transmission": "transmissionNode",
    "thickness": "thicknessNode"
};

// What a graph can call. Anything else is an error, see checkCode.
var FUNCTIONS = ["float", "vec2", "vec3", "vec4", "texture", "cubeTexture", "add", "sub", "mul", "div", "length", "exp", "exp2",
    "sin", "normalize", "cos", "tan", "asin", "acos", "atan", "abs", "sign", "floor", "ceil", "fract", "distance", "dot", "cross",
    "reflect", "mod", "min", "max", "step", "pow", "refract", "mix", "smoothstep", "clamp", "negate", "select", "greaterThan", "lessThan"];

// The variables that pieces expect to find, with the ones that they need. They are only written if they are used.
var FRAGMENT_VARIABLES = [
    ["u_time", [], ["const u_time = time;"]],
    ["u_frame_time", [], ["const u_frame_time = deltaTime;"]],
    ["v_coord", [], ["const v_coord = uv();"]],
    ["v_pos", [], ["const v_pos = positionWorld;"]],
    ["view_dir", ["v_pos"], ["const view_dir = normalize(sub(v_pos, cameraPosition));"]],
    ["depth", [], ["const depth = div(mul(cameraFar, sub(negate(positionView.z), cameraNear)), sub(cameraFar, cameraNear));"]],
    ["normal", [], ["let normal = negateOnBackSide(normalWorldGeometry);"]],
    ["TBN", ["normal", "v_pos", "v_coord"], [
        "// from tangent to world space, http://www.thetenthplanet.de/archives/1180",
        "const dp1 = cross(normal, dFdx(v_pos));",
        "const dp2 = cross(dFdy(v_pos), normal);",
        "const duv1 = dFdx(v_coord);",
        "const duv2 = dFdy(v_coord);",
        "const tangent = add(mul(dp2, duv1.x), mul(dp1, duv2.x));",
        "const bitangent = add(mul(dp2, duv1.y), mul(dp1, duv2.y));",
        "const invmax = inverseSqrt(max(dot(tangent, tangent), dot(bitangent, bitangent)));",
        "const TBN = mat3(mul(tangent, invmax), mul(bitangent, invmax), normal);"
    ]]
];
var VERTEX_VARIABLES = [
    ["u_time", [], ["const u_time = time;"]],
    ["u_frame_time", [], ["const u_frame_time = deltaTime;"]],
    ["v_coord", [], ["const v_coord = uv();"]],
    ["v_pos", [], ["const v_pos = mul(modelWorldMatrix, vec4(positionLocal, 1.0)).xyz;"]],
    ["view_dir", ["v_pos"], ["const view_dir = normalize(sub(v_pos, cameraPosition));"]],
    ["depth", ["v_pos"], ["const depth = v_pos.z;"]],
    ["normal", [], ["const normal = transformDirection(normalLocal, modelWorldMatrix);"]],
    ["pixel_normal_ws", ["normal"], ["const pixel_normal_ws = normal;"]],
    ["reflected_vector", ["normal", "view_dir"], ["const reflected_vector = reflect(view_dir, normal);"]]
];

var IMPORTS = FUNCTIONS.concat("mat3", "uniform", "uv", "time", "deltaTime", "positionWorld", "positionView", "positionLocal",
    "normalLocal", "normalWorldGeometry", "negateOnBackSide", "cameraPosition", "cameraNear", "cameraFar", "cameraViewMatrix",
    "modelWorldMatrix", "transformDirection", "dFdx", "dFdy", "inverseSqrt", "greaterThanEqual");

function getWords(code)
{
    var words = {};
    (code.replace(/\/\/.*$/gm, "").match(/(^|[^.\w])[A-Za-z_]\w*/gm) || []).forEach(function(word){
        words[word.replace(/^[^A-Za-z_]+/, "")] = true;
    });
    return words;
}

/**
 * Graphs are files that people share, and here their code is javascript that runs in the page. So a line can only be a new
 * variable made with the functions above, numbers and the variables that already exist: there is no way to reach anything else.
 */
function checkCode(lines, known)
{
    var names = Object.create(null);
    FUNCTIONS.concat(known).forEach(function(name){ names[name] = true; });
    lines.forEach(function(line){
        var parts = /^(?:const ([A-Za-z_]\w*)|normal) = (.+?)(?:\.toVar\(\))?;$/.exec(line);
        if(!parts)
            throw new Error("Not a valid line: " + line);
        checkExpression(parts[2], names, line);
        if(parts[1])
            names[parts[1]] = true;
    });
    return names;
}

function checkExpression(code, names, line)
{
    var rest = code.replace(/\s*(?:(\d+(?:\.\d*)?)(?![\w.])|([A-Za-z_]\w*)|\.[xyzwrgba]{1,4}(?!\w)|[(),-])\s*/g, function(text, number, name){
        if(name && !names[name])
            throw new Error(name + " does not exist, in: " + (line || code));
        return "";
    });
    if(rest)
        throw new Error("Not a valid value: " + (line || code));
}

function getLines(piece)
{
    var body = piece.getBody();
    return Object.keys(body).map(function(id){ return body[id]; })
        .sort(function(a, b){ return a.order - b.order; })
        .reduce(function(lines, item){ return lines.concat(item.str.split("\n")); }, [])
        .map(function(line){ return line.trim().replace(/,(?=\S)/g, ", "); }).filter(Boolean);
}

// The variables that `lines` or `values` need, and then the lines
function writeStage(variables, lines, values)
{
    var used = getWords(lines.concat(values).join("\n"));
    variables.slice().reverse().forEach(function(variable){
        if(used[variable[0]])
            variable[1].forEach(function(name){ used[name] = true; });
    });
    var before = variables.filter(function(variable){ return used[variable[0]]; });
    return {
        names: before.map(function(variable){ return variable[0]; }),
        code: before.reduce(function(code, variable){ return code.concat(variable[2]); }, []).concat(lines)
    };
}

function getConstantValue(type, value)
{
    var numbers = value.replace(/^vec\d\((.*)\)$/, "$1").split(",").map(Number);
    if(numbers.some(isNaN))
        throw new Error("Not a valid value: " + value);
    return type == "float" ? String(numbers[0]) : "new THREE.Vector" + numbers.length + "(" + numbers.join(", ") + ")";
}

EZShaderLib.targets["three-nodes"] = {
    label: "three.js",
    has_branches: false,
    cubes_in_vertex: true,
    materials: MATERIALS,
    default_material: "phong", // the most similar to the lighting of the other targets, for the graphs that do not say it

    getMaterial: function(id)
    {
        return Object.prototype.hasOwnProperty.call(MATERIALS, id) ? MATERIALS[id] : MATERIALS[this.default_material];
    },

    declare: function(type, name, value)
    {
        if(/^-?[\d.]+$/.test(value))
            value = "float(" + value + ")";
        // WebGPU calculates what only has constants while it compiles, and something like 1 / 0 is an error there.
        // With a variable it is the same as in GLSL.
        if(/^\w+\([-\d., ]*\)$/.test(value))
            value += ".toVar()";
        return "const " + name + " = " + value + ";\n";
    },
    operation: function(op, a, b) { return {"+": "add", "-": "sub", "*": "mul", "/": "div"}[op] + "(" + a + "," + b + ")"; },
    uniform: function(type, name, value) { return "uniform " + type + " " + name + " = " + value + ";\n"; },
    // the functions have the same names, but the ones of WebGPU do not accept a float when it makes little sense
    call: function(name, args, in_type)
    {
        if(in_type == "float")
            name = {dot: "mul", normalize: "sign"}[name] || name;
        return name + "(" + args.join(",") + ")";
    },
    readTexture: function(name, id, uv, texture_type)
    {
        var value = this.sample2D(id, uv);
        if(texture_type == EZShaderLib.NORMAL_MAP)
            value = "sub(mul(" + value + ",2.0),1.0)";
        else if(texture_type == EZShaderLib.TANGENT_MAP)
            value = "vec4(mul(TBN,sub(mul(" + value + ".xyz,2.0),1.0)),1.0)";
        return this.declare("vec4", name, value);
    },
    branch: function(type, name, a, b, codes, results)
    {
        return this.declare(type, name, "select(greaterThan(" + a + "," + b + ")," + results[0] +
            ",select(lessThan(" + a + "," + b + ")," + results[1] + "," + results[2] + "))");
    },
    fresnel: function(name, normal, exp)
    {
        return this.declare("float", name, "pow(sub(1.0,clamp(dot(" + normal + ",negate(view_dir)),0.0,1.0))," + exp + ")");
    },
    panner: function(type, name, uv, dx, dy, time)
    {
        return this.declare(type, name, "add(" + uv + ",mul(vec2(" + dx + "," + dy + ")," + time + "))");
    },
    reflectedVector: function() { return this.declare("vec3", "reflected_vector", "reflect(view_dir,normal)"); },
    sample2D: function(id, uv) { return "texture(" + id + ", " + uv + ")"; },
    sampleCube: function(id, dir) { return "cubeTexture(" + id + ", " + dir + ")"; },

    // Colors are chosen in sRGB, and three.js calculates the light with linear ones
    color: function(rgba)
    {
        return "vec4(" + EZShaderLib.toLinear(rgba).map(function(value){ return value.toFixed(5); }).join(",") + ")";
    },

    /**
     * Writes a function body that makes the material
     * @param {String} material_id one of `materials`
     * @param {Object} codes ShaderCode of the connected inputs, by name of the input
     * @return {Object} material_code, imports (names of three/tsl that it uses) and uniforms (glsl type of the textures, by name)
     */
    createShader: function(material_id, codes)
    {
        var material = this.getMaterial(material_id);
        var fragment = new CodePiece();
        var vertex = new CodePiece();
        var vars = {};
        material.inputs.forEach(function(name){
            if(!codes[name] || !codes[name].getOutputVar())
                return;
            vars[name] = codes[name].getOutputVar();
            if(name == "vertex offset")
                vertex.merge(codes[name].vertex);
            else
                fragment.merge(codes[name].fragment);
        });

        // uniforms
        var samplers = {}, uniforms = [], declared = [];
        [fragment, vertex].forEach(function(piece){
            var header = piece.getHeader();
            Object.keys(header).forEach(function(id){
                var parts = /^uniform (\w+) ([A-Za-z_]\w*)(?: = (.*))?;\s*$/.exec(header[id]);
                if(!parts)
                    throw new Error("Not a valid uniform: " + header[id]);
                var type = parts[1], name = parts[2];
                if(samplers[name] || declared.indexOf(name) != -1)
                    return;
                if(/^sampler/.test(type)){
                    samplers[name] = type;
                } else {
                    declared.push(name);
                    uniforms.push([name, getConstantValue(type, parts[3])]);
                }
            });
        });
        if(vars["alpha clip"])
            uniforms.push(["u_alpha_threshold", "0.5"]);
        var known = Object.keys(samplers).concat(declared);

        // values
        var assigned = [];
        var values = {};
        for(var name in vars)
            if(name != "vertex offset")
                values[name] = name == "albedo" || name == "emission" || name == "sheen" ? vars[name] + ".xyz" : vars[name];
        Object.keys(PROPERTIES).forEach(function(name){
            if(values[name])
                assigned.push("material." + PROPERTIES[name] + " = " + values[name] + ";");
        });
        if(vars.normal)
            assigned.push("material.normalNode = transformDirection(normal, cameraViewMatrix); // three.js wants it in view space");
        if(vars.specular)
            assigned.push(material === MATERIALS.phong ? "material.specularNode = vec3(" + vars.specular + ");"
                : "material.specularIntensityNode = " + vars.specular + ";");
        if(vars.gloss)
            assigned.push("material.shininessNode = " + vars.gloss + ";");
        if(vars["alpha clip"])
            assigned.push("material.maskNode = greaterThanEqual(" + vars["alpha clip"] + ", u_alpha_threshold);");
        if(vars.refraction){ // it is seen as glass unless the graph says something else
            if(!vars.transmission) assigned.push("material.transmission = 1;");
            if(!vars.thickness) assigned.push("material.thickness = 1;");
            if(!vars.roughness) assigned.push("material.roughness = 0;");
        }

        var lines = getLines(fragment);
        var stage = writeStage(FRAGMENT_VARIABLES, lines, Object.keys(values).map(function(name){ return values[name]; })
            .concat(vars.normal ? "normal" : []));
        var names = checkCode(lines, known.concat(stage.names));
        for(var name in values)
            checkExpression(values[name], names);

        var code = ["const material = new THREE." + material.type + "();"];
        Object.keys(samplers).forEach(function(name){
            code.push("const " + name + " = textures." + name + " || new THREE." + (samplers[name] == "samplerCube" ? "CubeTexture" : "Texture") + "();");
        });
        uniforms.forEach(function(uniform){ code.push("const " + uniform[0] + " = uniform(" + uniform[1] + ");"); });
        code = code.concat(stage.code, assigned);

        if(vars["vertex offset"]){
            var vertex_lines = getLines(vertex);
            var vertex_stage = writeStage(VERTEX_VARIABLES, vertex_lines, [vars["vertex offset"]]);
            checkExpression(vars["vertex offset"], checkCode(vertex_lines, known.concat(vertex_stage.names)));
            code = code.concat("{ // vertex shader", vertex_stage.code.concat("material.positionNode = add(positionLocal, mul(normalLocal, " +
                vars["vertex offset"] + "));").map(function(line){ return "    " + line; }), "}");
        }
        if(uniforms.length)
            code.push("material.uniforms = { " + uniforms.map(function(uniform){ return uniform[0]; }).join(", ") + " };");

        var material_code = code.join("\n");
        var words = getWords(material_code);
        return {
            material_code: material_code,
            imports: IMPORTS.filter(function(name){ return words[name]; }),
            uniforms: samplers
        };
    },

    /**
     * Runs the code of a shader
     * @param {Object} THREE the module three/webgpu
     * @param {Object} TSL the module three/tsl
     * @param {Object} textures by name of the uniform
     */
    createMaterial: function(shader, THREE, TSL, textures)
    {
        var create = Function.apply(null, ["THREE", "textures"].concat(shader.imports, shader.material_code + "\nreturn material;"));
        return create.apply(null, [THREE, textures].concat(shader.imports.map(function(name){ return TSL[name]; })));
    },

    // Properties of the material for the rendering flags of the editor. The strings are names of constants of THREE.
    getMaterialSettings: function(flags)
    {
        flags = flags || {};
        var mode = flags.blending ? flags.blending_mode : null;
        var factors = {
            substractive: ["ZeroFactor", "OneMinusSrcColorFactor"],
            multiplicative: ["ZeroFactor", "SrcColorFactor"],
            screen: ["OneFactor", "OneMinusSrcColorFactor"]
        }[mode] || ["SrcAlphaFactor", "OneMinusSrcAlphaFactor"];
        var is_custom = factors[0] != "SrcAlphaFactor";
        return {
            side: flags.two_sided ? "DoubleSide" : flags.flip_normals ? "BackSide" : "FrontSide",
            depthTest: flags.depth_test !== false,
            depthWrite: flags.depth_write !== false,
            transparent: !!flags.blending,
            blending: mode == "additive" ? "AdditiveBlending" : is_custom ? "CustomBlending" : "NormalBlending",
            blendSrc: factors[0],
            blendDst: factors[1],
            // the alpha of the canvas is not changed, or the page would be seen through the material
            blendSrcAlpha: is_custom ? "ZeroFactor" : null,
            blendDstAlpha: is_custom ? "OneFactor" : null
        };
    },

    exportFile: function(shader, flags)
    {
        var defaults = this.getMaterialSettings({});
        var settings = this.getMaterialSettings(flags);
        var code = shader.material_code.split("\n");
        Object.keys(settings).forEach(function(name){
            var value = settings[name];
            if(value !== defaults[name])
                code.push("material." + name + " = " + (typeof value == "string" ? "THREE." + value : value) + ";");
        });
        if(shader.globals && shader.globals.alpha_threshold && /\bu_alpha_threshold\b/.test(shader.material_code))
            code.push("material.uniforms.u_alpha_threshold.value = " + EZShaderLib.getGlobalValue(shader.globals.alpha_threshold) + ";");

        var textures = {};
        shader.samplers.forEach(function(sampler){
            textures[sampler.uniform] = {name: sampler.name, cube: !!sampler.cube, colorSpace: sampler.color ? "srgb" : ""};
        });
        var has_textures = shader.samplers.length > 0;
        var uses_transmission = /\.transmission(Node)? = /.test(shader.material_code);
        return {
            name: "material.three.js",
            content: "// Made with ez-shader-editor. A material of three.js (r188 or later) that works with the lights of your scene.\n" +
                "//\n" +
                "//   import { createMaterial" + (has_textures ? ", loadTextures" : "") + " } from './material.three.js';\n" +
                (has_textures ?
                "//   const urls = { " + shader.samplers.map(function(sampler){
                    return sampler.uniform + ": " + (sampler.cube ? "[px, nx, py, ny, pz, nz]" : "'...'"); }).join(", ") + " };\n" +
                "//   const material = createMaterial(await loadTextures(urls));\n" :
                "//   const material = createMaterial();\n") +
                "//   scene.add(new THREE.Mesh(geometry, material));\n" +
                "//\n" +
                "// It needs WebGPURenderer, that also works in browsers with only WebGL 2. With WebGLRenderer, add this first:\n" +
                "//   import { WebGLNodesHandler } from 'three/addons/tsl/WebGLNodesHandler.js';\n" +
                "//   renderer.setNodesHandler(new WebGLNodesHandler());\n" +
                (uses_transmission ? "// but the transmission of this material is not supported there.\n" : "") +
                "import * as THREE from 'three/webgpu';\n" +
                (shader.imports.length ? "import { " + shader.imports.join(", ") + " } from 'three/tsl';\n" : "") + "\n" +
                (has_textures ?
                exportTextures(null, textures) +
                "// Loads the images with the settings that the material needs. If you load them in another way, set colorSpace too.\n" +
                "export async function loadTextures(urls) {\n" +
                "    const result = {};\n" +
                "    await Promise.all(Object.entries(textures).map(async ([uniform, { cube, colorSpace }]) => {\n" +
                "        if (!urls[uniform]) return;\n" +
                "        const texture = await new (cube ? THREE.CubeTextureLoader : THREE.TextureLoader)().loadAsync(urls[uniform]);\n" +
                "        texture.colorSpace = colorSpace;\n" +
                "        if (!cube) texture.wrapS = texture.wrapT = THREE.RepeatWrapping;\n" +
                "        result[uniform] = texture;\n" +
                "    }));\n" +
                "    return result;\n" +
                "}\n\n" : "") +
                (/^material\.uniforms = /m.test(shader.material_code) ?
                "// The values that can be changed later are in material.uniforms, like material.uniforms.name.value = 1\n" : "") +
                "export function createMaterial(" + (has_textures ? "textures = {}" : "") + ") {\n" +
                code.concat("return material;").map(function(line){ return "    " + line + "\n"; }).join("") +
                "}\n"
        };
    }
};

})();
