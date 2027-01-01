import { PDepth } from '../../../core/index.js';
import { LiteGraph } from '../../helpers.js';

function LGraphDepth()
{
    this.addShaderOutput("float","float", {float:1});

    this.shader_piece = PDepth; // hardcoded for testing
}

LGraphDepth.title = "Depth";
LGraphDepth.desc = "Distance from the camera to the surface";

LGraphDepth.prototype.onExecute = function()
{
    //this.processNodePath();
}

//LGraphDepth.prototype.processNodePath = function()
//{
//    var input = {};
//    this.insertIntoPath(input);
//    this.node_path[0] = input;
//}

LGraphDepth.prototype.processInputCode = function()
{
    this.codes[0] = this.shader_piece.getCode({order:this.order}); // I need to check texture id
}

LiteGraph.registerShaderNodeType("coordinates/"+LGraphDepth.title, LGraphDepth);
