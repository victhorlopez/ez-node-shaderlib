import { PScreenPosition } from '../../../core/index.js';
import { LiteGraph } from '../../helpers.js';

function LGraphScreenPosition()
{
    this.addShaderOutput("position","vec2", {vec2:1});
    this.shader_piece = PScreenPosition;
}

LGraphScreenPosition.title = "ScreenPosition";
LGraphScreenPosition.desc = "Where the surface is seen in the image: 0, 0 is the bottom left corner and 1, 1 the top right one. For patterns that do not follow the mesh";

LGraphScreenPosition.prototype.processInputCode = function()
{
    this.codes[0] = this.shader_piece.getCode({order:this.order});
}

LiteGraph.registerShaderNodeType("coordinates/"+LGraphScreenPosition.title, LGraphScreenPosition);
