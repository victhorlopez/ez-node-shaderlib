import { CodePiece } from '../../code_piece.js';
import { ShaderCode } from '../../shader_code.js';
import { EZShaderLib } from '../../shaderlib.js';

/**
 * Pieces of the nodes that calculate a pattern. `method` is the method of the target that writes it, and `helper` the
 * function that it calls, if any, or a list of them if it needs others.
 */
export function PProcedural(id, method, helper, includes)
{
    this.id = id;
    this.getBodyCode = function(args){ return EZShaderLib.target[method].apply(EZShaderLib.target, args); };
    this.getHelperCode = function(){ return [].concat(helper || []).map(function(name){ return EZShaderLib.target.helper(name); }); };
    this.getIncludes = function(){ return includes || {}; };
}

// args are the ones of the method of the target, after the name
PProcedural.prototype.getCode = function (params) {
    var order = params.hasOwnProperty("order") ? params.order : Number.MAX_VALUE;
    var is_vertex = params.scope == CodePiece.VERTEX;
    var vertex = new CodePiece(order);
    var fragment = new CodePiece(order);
    var code = is_vertex ? vertex : fragment;
    code.setBody(this.getBodyCode([params.out_var].concat(params.args, is_vertex)));
    code.setIncludesFromMap(this.getIncludes());
    this.getHelperCode().forEach(function(helper){
        if(helper)
            code.addHeaderLine(helper);
    });
    return new ShaderCode(vertex, fragment, params.out_var);
}

/**
 * Adds to the fragment code of `code` a copy of it for the next pixel, in the direction of `derivative` (dFdx or dFdy).
 * The difference between both is exact in each pixel, dFdx of the result is the same for every 2x2 pixels.
 * @return {String} the variable of the copy, or null if the value does not depend on the position
 */
PProcedural.addNextPixel = function (code, derivative) {
    var target = EZShaderLib.target;
    var piece = code.fragment;
    var next = getNextPixel(piece, derivative, false);
    var result = next.rename(code.getOutputVar());
    if(result == code.getOutputVar())
        return null;
    next.add(piece);
    return result;
}

// The lines of a piece that are different in the next pixel. rename() has to be used before add(), it finds what has to be declared.
// Inside of the function of a material the texture coordinates that it gets are already the ones of the next pixel.
function getNextPixel(piece, derivative, is_function)
{
    var target = EZShaderLib.target;
    var suffix = derivative == "dFdx" ? "_nx" : "_ny";
    var positions = {v_coord:"vec2", v_pos:"vec3", v_local_pos:"vec3", screen_pos:"vec2"};
    if(!is_function)
        positions[CodePiece.UVS] = "vec2";
    var renamed = Object.create(null);
    var used = {};
    var rename = function(text){
        return text.replace(/(^|[^.\w])([A-Za-z_]\w*)/g, function(match, before, name){
            if(positions.hasOwnProperty(name))
                used[name] = true;
            else if(!renamed[name])
                return match;
            return before + name + suffix;
        });
    };
    var items = piece.getItems();
    var same = [], copies = [];
    items.forEach(function(item){
        if(item.call && item.call.volume){ // going through it again for each pixel around is too slow
            same.push(item);
            return;
        }
        if(item.call){
            var call = copyCall(item.call, derivative, suffix, rename);
            if(call.is_different){
                for(var channel in item.call.outputs)
                    renamed[item.call.outputs[channel].variable] = true;
                copies.push({call: call, order: item.order});
            } else {
                same.push({call: call, order: item.order});
            }
            return;
        }
        if(rename(item.str) == item.str){ // the same in every pixel
            same.push(item);
            return;
        }
        item.str.replace(target.declaration, function(match, name){ renamed[name] = true; });
        copies.push({str: rename(item.str), order: item.order});
    });
    var first = items.length ? items[0].order - 1 : piece.order - 1;
    return {
        rename: rename,
        isDifferent: function(){ return copies.length > 0 || Object.keys(used).length > 0; },
        same: same,
        add: function(result){
            Object.keys(used).forEach(function(name){
                result.setBody(target.declare(positions[name], name + suffix, target.operation("+", name, derivative + "(" + name + ")")), first);
            });
            copies.forEach(function(copy){ addItem(result, copy); });
        }
    };
}

function addItem(piece, item)
{
    if(item.call)
        piece.addCall(item.call, item.order);
    else
        piece.setBody(item.str, item.order);
}

// The function of a material for the next pixel is another one, without the lines that it does not need
function copyCall(call, derivative, suffix, rename)
{
    var next = getNextPixel(call.body, derivative, true);
    var values = {};
    for(var channel in call.outputs)
        values[channel] = next.rename(call.outputs[channel].value);
    var uvs = call.uvs && rename(call.uvs);
    var copy = {name: call.name + suffix, is_normal: call.is_normal, uvs: uvs, outputs: {}, body: new CodePiece()};
    copy.is_different = uvs != call.uvs || next.isDifferent();
    for(var channel in call.outputs){
        var output = call.outputs[channel];
        copy.outputs[channel] = {type: output.type, value: values[channel], variable: output.variable + (copy.is_different ? suffix : "")};
    }
    next.same.forEach(function(item){ addItem(copy.body, item); });
    next.add(copy.body);
    return copy;
}
