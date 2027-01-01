require(CodePiece);
declare(PProcedural);

/**
 * Pieces of the nodes that calculate a pattern. `method` is the method of the target that writes it, and `helper` the
 * function that it calls, if any.
 */
function PProcedural(id, method, helper, includes)
{
    this.id = id;
    this.getBodyCode = function(args){ return EZShaderLib.target[method].apply(EZShaderLib.target, args); };
    this.getHelperCode = function(){ return helper ? EZShaderLib.target.helper(helper) : ""; };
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
    var helper = this.getHelperCode();
    if(helper)
        code.addHeaderLine(helper);
    return new ShaderCode(vertex, fragment, params.out_var);
}

/**
 * Adds to the fragment code of `code` a copy of it for the next pixel, in the direction of `derivative` (dFdx or dFdy).
 * The difference between both is exact in each pixel, dFdx of the result is the same for every 2x2 pixels.
 * @return {String} the variable of the copy, or null if the value does not depend on the position
 */
PProcedural.addNextPixel = function (code, derivative) {
    var target = EZShaderLib.target;
    var suffix = derivative == "dFdx" ? "_nx" : "_ny";
    var renamed = Object.create(null);
    var used = {};
    var piece = code.fragment;
    var body = piece.getBody();
    var rename = function(text){
        return text.replace(/(^|[^.\w])([A-Za-z_]\w*)/g, function(match, before, name){
            if(name == "v_coord" || name == "v_pos" || name == "v_local_pos")
                used[name] = true;
            else if(!renamed[name])
                return match;
            return before + name + suffix;
        });
    };
    var items = Object.keys(body).map(function(id){ return body[id]; }).sort(function(a, b){ return a.order - b.order; });
    var copies = [];
    items.forEach(function(item){
        if(rename(item.str) == item.str) // the same in every pixel
            return;
        item.str.replace(target.declaration, function(match, name){ renamed[name] = true; });
        copies.push({str: rename(item.str), order: item.order});
    });
    var result = rename(code.getOutputVar());
    if(result == code.getOutputVar())
        return null;
    var first = items.length ? items[0].order - 1 : piece.order - 1;
    Object.keys(used).forEach(function(name){
        piece.setBody(target.declare(name == "v_coord" ? "vec2" : "vec3", name + suffix, target.operation("+", name, derivative + "(" + name + ")")), first);
    });
    copies.forEach(function(copy){ piece.setBody(copy.str, copy.order); });
    return result;
}
