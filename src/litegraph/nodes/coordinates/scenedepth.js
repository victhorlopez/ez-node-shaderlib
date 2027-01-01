import { PProcedural } from '../../../core/index.js';
import { LiteGraph } from '../../helpers.js';

function LGraphSceneDepth()
{
    this.addShaderOutput("distance","float", {float:1});
    this.properties = { mode:"Behind surface" };
    this.options = { mode:{multichoice:Object.keys(LGraphSceneDepth.modes)} };
    this.shader_piece = new PProcedural("scene_depth", "sceneDepth");
}

// What the targets call them
LGraphSceneDepth.modes = {"Behind surface": "surface", "From camera": "camera", "Camera 0-1": "linear"};

LGraphSceneDepth.title = "SceneDepth";
LGraphSceneDepth.desc = "Depth of what is seen behind the surface. Behind surface: the distance between both, like the depth of water. From camera: the distance to the camera, straight ahead. Camera 0-1: the same, from the nearest to the farthest that the camera sees. Only in node materials: the others can't read the scene, so it is always far";

LGraphSceneDepth.prototype.processInputCode = function(scope)
{
    this.codes[0] = this.shader_piece.getCode({out_var:this.getVarName("scene_depth"), args:[LGraphSceneDepth.modes[this.properties.mode] || "surface"], scope:scope, order:this.order});
}

LiteGraph.registerShaderNodeType("coordinates/"+LGraphSceneDepth.title, LGraphSceneDepth);
