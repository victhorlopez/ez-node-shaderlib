import { PInstanceID } from '../../../core/index.js';
import { LiteGraph } from '../../helpers.js';

function LGraphInstanceID()
{
    this.addShaderOutput("id","float", {float:1});

    this.shader_piece = PInstanceID;
}

LGraphInstanceID.title = "InstanceID";
LGraphInstanceID.desc = "Number of the copy of the mesh, from 0. The property `instances` of Output says how many are drawn";

LGraphInstanceID.prototype.processInputCode = function()
{
    this.codes[0] = this.shader_piece.getCode({order:this.order});
}

LiteGraph.registerShaderNodeType("constants/"+LGraphInstanceID.title, LGraphInstanceID);
