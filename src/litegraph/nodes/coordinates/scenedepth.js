function LGraphSceneDepth()
{
    this.addShaderOutput("distance","float", {float:1});
    this.shader_piece = new PProcedural("scene_depth", "sceneDepth");
}

LGraphSceneDepth.title = "SceneDepth";
LGraphSceneDepth.desc = "Distance from the surface to what is seen behind it, like the depth of water. Only in node materials: the others can't read the scene, so it is always far";

LGraphSceneDepth.prototype.processInputCode = function(scope)
{
    this.codes[0] = this.shader_piece.getCode({out_var:this.getVarName("scene_depth"), args:[], scope:scope, order:this.order});
}

LiteGraph.registerShaderNodeType("coordinates/"+LGraphSceneDepth.title, LGraphSceneDepth);
