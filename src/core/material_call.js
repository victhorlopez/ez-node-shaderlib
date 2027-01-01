import { CodePiece } from './code_piece.js';
import { ShaderCode } from './shader_code.js';
import { EZShaderLib } from './shaderlib.js';

/**
 * The code of a material that is inside another graph goes in its own function. In the body of a CodePiece, the line that calls
 * it is an item with `call`, that is not text until writeCalls:
 *
 *   name        of the material, different for each node that uses one
 *   is_normal   Output changes `normal` after its input is calculated, so what comes before that is another function, unless
 *               the rest does not read it
 *   uvs         variable for the parameter `uvs`, null if the function does not read it
 *   outputs     {channel: {type, value, variable}}, value is the one inside, and variable the one outside
 *   body        CodePiece with the lines of the function
 *   volume      only for a Volume, {shape, steps, strength, shadow_steps, direction, bright, dark}: the function gives the density and the
 *               color of any position, and the line goes through the mesh with it. The last three are values. See target.volumeFunction
 *
 * Each input of Output asks for some channels, and merging their codes puts them together in only one call.
 */
CodePiece.UVS = "uvs";

CodePiece.prototype.getItems = function()
{
    var body = this.getBody();
    return Object.keys(body).map(function(id){ return body[id]; }).sort(function(a, b){ return a.order - b.order; });
};

function getCallId(call)
{
    return "call:" + call.name + (call.is_normal ? ":normal" : "");
}

CodePiece.prototype.addCall = function(call, order)
{
    var id = getCallId(call);
    var item = this.body_hash[id];
    if(!item) // not the same objects, other codes can have them
        item = this.body_hash[id] = {str: "", order: order, call: {name: call.name, is_normal: call.is_normal, uvs: null, outputs: {}, body: new CodePiece(), volume: call.volume}};
    item.order = Math.min(item.order, order);
    item.call.uvs = item.call.uvs || call.uvs;
    Object.assign(item.call.outputs, call.outputs);
    item.call.body.merge(call.body);
};

CodePiece.prototype.hasCalls = function()
{
    return this.getItems().some(function(item){ return !!item.call; });
};

// if the lines, or the ones of its functions, read a variable
CodePiece.prototype.usesVariable = function(name)
{
    var word = new RegExp("\\b" + name + "\\b");
    return this.getItems().some(function(item){
        var call = item.call;
        if(!call)
            return word.test(item.str);
        if(call.uvs && word.test(call.uvs))
            return true;
        return name != CodePiece.UVS && (call.body.usesVariable(name) // each function has its own uvs
            || Object.keys(call.outputs).some(function(channel){ return word.test(call.outputs[channel].value); }));
    });
};

/**
 * Writes the text of the calls
 * @param {Boolean} is_vertex
 * @return {Array} what target.materialFunction returns for each function, in the order that they have to be declared
 */
CodePiece.prototype.writeCalls = function(is_vertex, functions)
{
    functions = functions || [];
    var body = this.body_hash;
    this.getItems().forEach(function(item){
        var normal_id = item.call && !item.call.is_normal && getCallId(item.call) + ":normal";
        var before = normal_id && body[normal_id];
        if(!before)
            return;
        var call = item.call, outputs = before.call.outputs;
        for(var channel in outputs) // they are already calculated
            delete call.outputs[channel];
        var reads_normal = call.body.usesVariable("normal")
            || Object.keys(call.outputs).some(function(channel){ return /\bnormal\b/.test(call.outputs[channel].value); });
        if(Object.keys(call.outputs).length && (reads_normal || call.uvs && !before.call.uvs)) // two functions
            return;
        if(Object.keys(call.outputs).length){
            Object.assign(outputs, call.outputs);
            before.call.body.merge(call.body);
        }
        before.call.is_whole = true;
        delete body[getCallId(call)];
    });
    this.getItems().forEach(function(item){
        var call = item.call;
        if(!call)
            return;
        if(call.volume){
            if(call.body.hasCalls()) // they read the position of the surface, and not the one of each step
                throw new Error("The density of a Volume can not use a Material or another Volume");
            var volume = EZShaderLib.target.volumeFunction(call);
            functions.push(volume);
            item.str = volume.call;
            return;
        }
        call.body.writeCalls(is_vertex, functions);
        var title = "material_" + call.name + (call.is_normal && !call.is_whole ? "_normal" : "");
        var name = title;
        for(var i = 2; functions.some(function(other){ return other.name == name; }); ++i) // one that is inside of two functions
            name = title + "_n" + i;
        var result = EZShaderLib.target.materialFunction({
            name: name,
            uvs: call.uvs,
            outputs: Object.keys(call.outputs).map(function(channel){
                return Object.assign({name: channel.replace(/ /g, "_")}, call.outputs[channel]);
            }),
            body: call.body,
            is_vertex: is_vertex
        });
        functions.push(result);
        item.str = result.call;
    });
    return functions;
};

/**
 * The code of some channel of a material, calculated in its function
 * @param {Object} params name, channel, type, code (the one inside), value (the variable of `code`, in the type of the channel),
 *                 uvs (the code of the texture coordinates, or null), scope and order
 */
ShaderCode.createCall = function(params)
{
    var is_vertex = params.scope == CodePiece.VERTEX;
    var result = new ShaderCode(new CodePiece(params.order), new CodePiece(params.order), params.channel.replace(/ /g, "_") + "_of_" + params.name);
    ["vertex", "fragment"].forEach(function(stage){
        result[stage].setHeaderFromHashMap(params.code[stage].getHeader());
        result[stage].setIncludesFromHashMap(params.code[stage].includes);
    });
    var piece = is_vertex ? result.vertex : result.fragment;
    var inside = is_vertex ? params.code.vertex : params.code.fragment;
    var uvs = null;
    if(inside.usesVariable(CodePiece.UVS) || params.value == CodePiece.UVS){
        uvs = params.uvs ? params.uvs.getOutputVar() : "v_coord";
        if(params.uvs)
            result.merge(params.uvs);
        else
            piece.setIncludesFromMap({v_coord: 1});
    }
    var outputs = {};
    outputs[params.channel] = {type: params.type, value: params.value, variable: result.output_var};
    piece.addCall({name: params.name, is_normal: CodePiece.ORDER_MODIFIER != 0, uvs: uvs, outputs: outputs, body: inside}, piece.order);
    return result;
};

/**
 * The code of a volume, a vec4: its color, and how much of it is seen in front of what is behind it, from 0 to 1
 * @param {Object} params name, density and color (the codes that are calculated in each step, color can be null), color_value (its variable,
 *                 a vec3), volume, out_var, scope and order
 */
ShaderCode.createVolume = function(params)
{
    var is_vertex = params.scope == CodePiece.VERTEX;
    var result = new ShaderCode(new CodePiece(params.order), new CodePiece(params.order), params.out_var);
    var piece = is_vertex ? result.vertex : result.fragment;
    if(is_vertex){ // there is no ray in the vertices
        piece.setBody(EZShaderLib.target.declare("vec4", params.out_var, "vec4(0.0,0.0,0.0,0.0)"));
        return result;
    }
    var inside = new CodePiece(params.order);
    inside.merge(params.density.fragment);
    if(params.color)
        inside.merge(params.color.fragment);
    piece.setHeaderFromHashMap(inside.getHeader());
    piece.setIncludesFromHashMap(inside.includes);
    piece.setIncludesFromMap({v_local_pos: 1});
    piece.addCall({
        name: params.name,
        uvs: null,
        outputs: {
            density: {type: "float", value: params.density.getOutputVar(), variable: params.out_var},
            color: {type: "vec3", value: params.color_value, variable: params.out_var}
        },
        body: inside,
        volume: params.volume
    }, params.order);
    return result;
};
