import { LGraphNode } from '../../litegraph.js';
import { CodePiece, EZShaderLib, ShaderConstructor } from '../../../core/index.js';
import { LiteGraph } from '../../helpers.js';
import { ShaderNode } from '../../shader_node.js';

/**
 * Created by vik on 21/01/2015.
 */


export function LGraphShader()
{
    this.uninstantiable = true;
    // based_on: whose work the graph comes from, an address or any text. It does not change the shader
    // author and license: who made the graph, and how others can use it. They do not change the shader either
    // instances: how many copies of the mesh are drawn, see InstanceID
    this.properties = { based_on:"", author:"", license:"None", instances:1 };
    this.options = { license:{multichoice:LGraphShader.licenses}, instances:{step:1} };
    this.clonable = false;
    this.addShaderInput("albedo","vec3", {vec3:1, vec4:1});
    this.addShaderInput("normal","vec3", {vec3:1, vec4:1}); // tangent space normal, if written
    this.addShaderInput("emission","vec3", {vec3:1, vec4:1});
    this.addShaderInput("specular","float", {float:1}); // specular power in 0..1 range
    this.addShaderInput("gloss","float", {float:1});
    this.addShaderInput("alpha","float", {float:1});
    this.addShaderInput("alpha clip","float", {float:1});
    this.addShaderInput("refraction","float", {float:1});
    this.addShaderInput("vertex offset","float", LGraphShader.offset_types);
    this.addMaterialInputs();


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

    this.size = [Math.max(125, this.size[0]), Math.max(250, this.size[1])];
    this.shader_piece = ShaderConstructor;
}

LGraphShader.title = "Output";
LGraphShader.desc = "The material: what is connected here is what is seen";
LGraphShader.skip_list = true; // every graph has one already


// A float moves the vertices along their normal, and a vec3 in any direction, in the space of the object
LGraphShader.offset_types = {float:1, vec3:1};
LGraphShader.MAX_INSTANCES = 10000;

// With the names of https://spdx.org/licenses. Without one, others can't use the graph without asking
LGraphShader.licenses = ["None", "CC-BY-4.0", "CC0-1.0", "MIT"];

// Only for the materials of three.js, and `material`, that has the value of all the inputs that are not connected. New ones have to be added at the end: the links of the graphs are saved by position.
LGraphShader.material_inputs = [["metalness","float"], ["roughness","float"], ["ao","float"], ["clearcoat","float"],
    ["clearcoat roughness","float"], ["sheen","vec3"], ["sheen roughness","float"], ["iridescence","float"],
    ["transmission","float"], ["thickness","float"], ["material","Material"],
    ["subsurface color","vec3"], ["subsurface distortion","float"], ["subsurface ambient","float"],
    ["subsurface attenuation","float"], ["subsurface power","float"], ["subsurface scale","float"],
    ["anisotropy","float"], ["anisotropy angle","float"]];

LGraphShader.prototype.addMaterialInputs = function()
{
    for(var i = this.inputs.length - 9; i < LGraphShader.material_inputs.length; ++i){
        var input = LGraphShader.material_inputs[i];
        this.addShaderInput(input[0], input[1], {vec3:{vec3:1, vec4:1}, float:{float:1}, Material:{Material:1}}[input[1]]);
    }
}

// graphs saved before do not have all the inputs
LGraphShader.prototype.onConfigure = function()
{
    ShaderNode.prototype.onConfigure.call(this);
    var width = this.size[0], height = this.size[1];
    this.addMaterialInputs();
    this.inputs[8].types = LGraphShader.offset_types; // it only accepted a float
    var size = this.computeSize();
    this.size = [Math.max(width, size[0]), Math.max(height, size[1])];
}

// if the material of the graph does something with an input
LGraphShader.prototype.isInputUsed = function(slot)
{
    if(this.inputs[slot].name == "material")
        return true;
    var target = this.graph && this.graph.shader_target;
    if(!target || !target.materials)
        return slot < 9;
    return target.getMaterial(this.graph.material).inputs.indexOf(this.inputs[slot].name) != -1;
}

// The others are hidden, but they are still there: links are saved by position. If they have a link they are only dimmed.
LGraphShader.prototype.isInputVisible = function(slot)
{
    return this.inputs[slot].link != null || this.isInputUsed(slot);
}

LGraphShader.prototype.getConnectionPos = function(is_input, slot, out)
{
    if(!is_input || this.flags.collapsed || !this.inputs[slot])
        return LGraphNode.prototype.getConnectionPos.call(this, is_input, slot, out);
    var row = 0;
    for(var i = 0; i < slot; ++i)
        if(this.isInputVisible(i))
            row++;
    out = LGraphNode.prototype.getConnectionPos.call(this, true, row, out);
    if(!this.isInputVisible(slot))
        out[0] = out[1] = -1e7; // where it can't be seen or clicked
    return out;
}

// The kind of material is seen in the node. It is not part of the title that is saved.
LGraphShader.prototype.getTitle = function()
{
    var title = LGraphNode.prototype.getTitle.call(this);
    var target = this.graph && this.graph.shader_target;
    return target && target.materials ? title + " \u00b7 " + target.getMaterial(this.graph.material).label : title;
}

// called before drawing, the material can change at any time
LGraphShader.prototype.updateInputs = function()
{
    var that = this;
    var target = this.graph && this.graph.shader_target;
    var labels = target && target.materials && target.getMaterial(this.graph.material).labels || {};
    this.inputs.forEach(function(input){
        if(labels[input.name])
            input.label = labels[input.name];
        else
            delete input.label;
    });
    var rows = this.inputs.filter(function(input, i){ return that.isInputVisible(i); }).length;
    this.size[1] = (rows + 0.5) * LiteGraph.NODE_SLOT_HEIGHT;
}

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
    if(this.inputs[slot].name == "vertex offset" && type == "vec3"){
        code = code.clone();
        code.is_vector = true;
        return code;
    }
    var is_vector = this.inputs[slot].type == "vec3";
    var converted = is_vector && type == "vec4" ? name : EZShaderLib.convertType(name, type, is_vector ? "vec3" : "float"); // the targets take the xyz
    if(converted == name)
        return code;
    code = code.clone();
    code.output_var = converted;
    return code;
}

/**
 * What the graph gives when it is used as a material
 * @method getChannels
 * @return {Object} {type, actual} of each connected input, by name. actual is the type of what is connected
 */
LGraphShader.prototype.getChannels = function()
{
    var channels = {};
    for(var i = 0; i < this.inputs.length; ++i){
        var name = this.inputs[i].name;
        var origin = this.getInputNode(i);
        if(!origin)
            continue;
        if(name == "material"){
            channels = Object.assign(origin.getChannels ? origin.getChannels() : {}, channels);
            continue;
        }
        var actual = this.getConnectedType(i);
        channels[name] = {type: name == "vertex offset" && actual == "vec3" ? "vec3" : this.inputs[i].type, actual: actual};
    }
    return channels;
}

/**
 * Writes the shader of the graph
 * @method generateShader
 * @param {Object} target one of EZShaderLib.targets
 * @return {Object} vertex_code, fragment_code, globals, instances and samplers: [{uniform, name, cube}]. For the node materials of
 *                  three.js, material_code and imports instead of the first two, and samplers also have `color`
 */
LGraphShader.prototype.generateShader = function(target)
{
    this.graph.checkKind();
    var expanded = this.graph.expandMaterials(target);
    if(expanded)
        return expanded.findNodesByType("core/Output")[0].generateShader(target);

    var that = this;
    this.graph.updateVarNames();
    var shader = EZShaderLib.withTarget(target, function(){ return that.assembleShader(); });
    shader.instances = Math.min(LGraphShader.MAX_INSTANCES, Math.max(1, Math.round(this.properties.instances) || 1));
    return shader;
}

LGraphShader.prototype.assembleMaterial = function() {
    var target = EZShaderLib.target;
    var names = target.getMaterial(this.graph.material).inputs;
    var codes = {};
    for(var i = 0; i < this.inputs.length; ++i){
        var name = this.inputs[i].name;
        if(names.indexOf(name) == -1)
            continue;
        var code = this.getFullCode(i, name == "vertex offset" ? CodePiece.VERTEX : CodePiece.FRAGMENT, name == "normal" ? 1000 : 0);
        if(name == "normal" && code.getOutputVar())
            code.fragment.setBody("normal = normalize("+code.getOutputVar()+".xyz);\n", -5);
        codes[name] = code;
    }
    var shader = target.createShader(this.graph.material, codes);
    shader.globals = this.graph.globals;
    shader.samplers = this.getSamplers(shader.uniforms);

    // images are colors if they are used whole as one, the rest are numbers and can't be converted
    var that = this;
    var colors = {};
    this.inputs.forEach(function(input, slot){
        if(input.type == "vec3" && input.name != "normal" && codes[input.name])
            that.findColorTextures(that, slot, colors, {});
    });
    shader.samplers.forEach(function(sampler){ sampler.color = that.isColorTexture(sampler.uniform, !!colors[sampler.uniform]); });
    return shader;
}

// What the nodes of an image say in color_space, or `automatic`
LGraphShader.prototype.isColorTexture = function(uniform, automatic) {
    var chosen = {};
    this.graph._nodes.forEach(function(node){
        if(node.getTextureUniform && node.getTextureUniform() == uniform && node.properties.texture_type != "Normal map")
            chosen[node.properties.color_space] = true;
    });
    return chosen.Color ? true : chosen.Data ? false : automatic;
}

// Adds to `colors` the uniforms of the images whose color arrives to an input. What is connected to the coordinates of a
// texture does not count: it moves the image, it is not a color.
LGraphShader.prototype.findColorTextures = function(node, slot, colors, visited) {
    var link = this.graph.links[node.inputs[slot].link];
    var origin = link && this.graph.getNodeById(link.origin_id);
    if(!origin)
        return;
    if(origin.getTextureUniform){
        if(link.origin_slot == 1 && origin.properties.texture_type != "Normal map")
            colors[origin.getTextureUniform()] = true;
        return;
    }
    if(origin.getChannelInput){ // the function of a material, only what gives this channel
        this.findColorTextures(origin, origin.getChannelInput(link.origin_slot), colors, visited);
        return;
    }
    if(visited[origin.id])
        return;
    visited[origin.id] = true;
    for(var i = 0; origin.inputs && i < origin.inputs.length; ++i)
        this.findColorTextures(origin, i, colors, visited);
}

// the textures that are really used, `uniforms` has the ones that are declared in the code
LGraphShader.prototype.getSamplers = function(uniforms, samplers) {
    samplers = samplers || {};
    this.graph._nodes.forEach(function(node){
        if(!node.getTextureUniform)
            return;
        var uniform = node.getTextureUniform();
        if(uniforms[uniform])
            samplers[uniform] = {uniform: uniform, name: node.properties.name, cube: node.is_cube};
    });
    return Object.keys(samplers).map(function(uniform){ return samplers[uniform]; });
}

LGraphShader.prototype.assembleShader = function() {

    if(EZShaderLib.target.materials)
        return this.assembleMaterial();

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

    shader.samplers = this.getSamplers(EZShaderLib.getUniforms(shader),
        {u_cube_default_texture: {uniform: "u_cube_default_texture", name: "cube_default", cube: true}});
    return shader;
}

LiteGraph.registerShaderNodeType("core/"+ LGraphShader.title ,LGraphShader);
