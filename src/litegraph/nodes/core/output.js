/**
 * Created by vik on 21/01/2015.
 */


function LGraphShader()
{
    this.uninstantiable = true;
    this.clonable = false;
    this.addShaderInput("albedo","vec3", {vec3:1, vec4:1});
    this.addShaderInput("normal","vec3", {vec3:1, vec4:1}); // tangent space normal, if written
    this.addShaderInput("emission","vec3", {vec3:1, vec4:1});
    this.addShaderInput("specular","float", {float:1}); // specular power in 0..1 range
    this.addShaderInput("gloss","float", {float:1});
    this.addShaderInput("alpha","float", {float:1});
    this.addShaderInput("alpha clip","float", {float:1});
    this.addShaderInput("refraction","float", {float:1});
    this.addShaderInput("vertex offset","float", {float:1});


    //inputs: ["base color","metallic", "specular", "roughness", "emissive color", "opacity", "opacitiy mask", "normal", "world position offset", "world displacement", "tesselation multiplier", "subsurface color", "ambient occlusion", "refraction"],
//    this.properties = { color:"#ffffff",
//                        gloss:4.0,
//                        displacement_factor:1.0,
//                        light_dir_x: 1.0,
//                        light_dir_y: 1.0,
//                        light_dir_z: 1.0
//    };

//    this.options = {
//        gloss:{step:0.01},
//        displacement_factor:{step:0.01},
//        light_dir_x:{min:-1, max:1, step:0.01},
//        light_dir_y:{min:-1, max:1, step:0.01},
//        light_dir_z:{min:-1, max:1, step:0.01}
//    };

    this.size = [125,250];
    this.shader_piece = ShaderConstructor;
}

LGraphShader.title = "Output";
LGraphShader.desc = "Output Main Node";
LGraphShader.skip_list = true; // every graph has one already


LGraphShader.prototype.setValue = function(v)
{

};

LGraphShader.prototype.onExecute = function()
{
    this.graph.shader_output = this.generateShader(this.graph.shader_target || EZShaderLib.targets.webgl);
}

LGraphShader.prototype.onDrawBackground = function(ctx)
{
    //show the current value
    //this.outputs[0].label = this.properties["value"].toFixed(3);
}

LGraphShader.prototype.onWidget = function(e,widget)
{

}

LGraphShader.prototype.sortPathByOrder = function (map)
{
    var tupleArray = [];
    for (var key in map) tupleArray.push([key, map[key]]);
    tupleArray.sort(function (a, b) { return a[1].order - b[1].order });
    return tupleArray;
}

LGraphShader.prototype.getFullCode = function(slot, scope, modifier) {
    CodePiece.ORDER_MODIFIER = modifier;
    var path = this.getInputNodePath(slot);
    var sorted_map = this.sortPathByOrder(path);
    for(var i = 0; i < sorted_map.length; ++i){
        var node = sorted_map[i][1];
        if (node != this)
            node.processInputCode(scope);
    }
    var code = this.getInputCode(slot) || EZShaderLib.EMPTY_CODE; // 0 it's the color
    return this.convertCode(slot, code);
}

// a node can be connected here before its own type is known, so the type may not be the one of the input
LGraphShader.prototype.convertCode = function(slot, code) {
    var name = code.getOutputVar();
    if(!name)
        return code;
    var type = this.getConnectedType(slot);
    var is_vector = this.inputs[slot].type == "vec3";
    var converted = name;
    if(is_vector && type == "float")
        converted = "vec3("+name+")";
    else if(is_vector && type == "vec2")
        converted = "vec3("+name+", 0.0)";
    else if(!is_vector && type != "float")
        converted = name+".x";
    if(converted == name)
        return code;
    code = code.clone();
    code.output_var = converted;
    return code;
}

/**
 * Writes the shader of the graph
 * @method generateShader
 * @param {Object} target one of EZShaderLib.targets
 * @return {Object} vertex_code, fragment_code, globals and samplers: [{uniform, name, cube}]
 */
LGraphShader.prototype.generateShader = function(target)
{
    var that = this;
    return EZShaderLib.withTarget(target, function(){ return that.assembleShader(); });
}

LGraphShader.prototype.assembleShader = function() {

    var color_code = this.getFullCode(0, CodePiece.FRAGMENT, 0);
    var normal_code = this.getFullCode(1, CodePiece.FRAGMENT, 1000);
    if(normal_code.getOutputVar()) normal_code.fragment.setBody("normal = normalize("+normal_code.getOutputVar()+".xyz);\n", -5);
    var emission_code = this.getFullCode(2, CodePiece.FRAGMENT,0);
    var specular_code = this.getFullCode(3, CodePiece.FRAGMENT,0);
    var gloss_code = this.getFullCode(4, CodePiece.FRAGMENT,0);
    var alpha_code = this.getFullCode(5, CodePiece.FRAGMENT,0);
    var alphaclip_code = this.getFullCode(6, CodePiece.FRAGMENT,0);
    var refraction_code = this.getFullCode(7, CodePiece.FRAGMENT,0);
    var world_offset_code = this.getFullCode(8, CodePiece.VERTEX,0);



    var shader = this.shader_piece.createShader(this.graph.scene_properties ,color_code,normal_code,emission_code,specular_code,gloss_code,alpha_code,alphaclip_code,refraction_code, world_offset_code);

    shader.globals = this.graph.globals;

    // the textures that are really used
    var uniforms = EZShaderLib.getUniforms(shader);
    var samplers = {u_cube_default_texture: {uniform: "u_cube_default_texture", name: "cube_default", cube: true}};
    this.graph._nodes.forEach(function(node){
        if(!node.getTextureUniform)
            return;
        var uniform = node.getTextureUniform();
        if(uniforms[uniform])
            samplers[uniform] = {uniform: uniform, name: node.properties.name, cube: node.is_cube};
    });
    shader.samplers = Object.keys(samplers).map(function(uniform){ return samplers[uniform]; });
    return shader;
}

LiteGraph.registerShaderNodeType("core/"+ LGraphShader.title ,LGraphShader);