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
