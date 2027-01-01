import { PProcedural } from '../../../core/index.js';
import { LiteGraph } from '../../helpers.js';

function LGraphFrontFacing()
{
    this.addShaderOutput("front","float", {float:1});
    this.shader_piece = new PProcedural("front_facing", "frontFacing");
}

LGraphFrontFacing.title = "FrontFacing";
LGraphFrontFacing.desc = "1 in the front of the surface and 0 in its back. To give each side a different color, when both are drawn";

LGraphFrontFacing.prototype.processInputCode = function(scope)
{
    this.codes[0] = this.shader_piece.getCode({out_var:this.getVarName("front"), args:[], scope:scope, order:this.order});
}

LiteGraph.registerShaderNodeType("coordinates/"+LGraphFrontFacing.title, LGraphFrontFacing);
