var scene_color_piece = new PProcedural("scene_color", "sceneColor", null, {v_coord:1});

// The code of a node that reads the scene where its first input says, or in the same place without it
function getSceneCode(node, piece, name, args, scope)
{
    var uvs = node.getInputCode(0);
    var code = piece.getCode({out_var:node.getVarName(name), args:[uvs ? uvs.getOutputVar() : "v_coord"].concat(args), scope:scope, order:node.order});
    if(uvs)
        code.merge(uvs);
    return code;
}

function LGraphSceneColor()
{
    this.addShaderOutput("color","vec4", {vec4:1});
    this.addShaderInput("UVs","vec2", {vec2:1});
}

LGraphSceneColor.title = "SceneColor";
LGraphSceneColor.desc = "The image before this effect: the scene, or what the effect before this one gives";

LGraphSceneColor.prototype.processInputCode = function(scope)
{
    this.codes[0] = getSceneCode(this, scene_color_piece, "scene_color", [], scope);
}

LiteGraph.registerShaderNodeType("postprocess/"+LGraphSceneColor.title, LGraphSceneColor);
