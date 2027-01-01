// The code of a node that reads the scene where its first input says, or in the same place without it
export function getSceneCode(node, piece, name, args, scope)
{
    var uvs = node.getInputCode(0);
    var code = piece.getCode({out_var:node.getVarName(name), args:[uvs ? uvs.getOutputVar() : "v_coord"].concat(args), scope:scope, order:node.order});
    if(uvs)
        code.merge(uvs);
    return code;
}
