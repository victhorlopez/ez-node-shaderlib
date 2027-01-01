import { PVertexPosLocal } from '../../../core/index.js';
import { LiteGraph } from '../../helpers.js';

function LGraphVertexPosLocal()
{
    this.addShaderOutput("vec3","vec3", {vec3:1});

    this.shader_piece = PVertexPosLocal;
}

LGraphVertexPosLocal.title = "VertexPositionLocal";
LGraphVertexPosLocal.desc = "Vertex position in the space of the object";

LGraphVertexPosLocal.prototype.onExecute = function()
{

}

LGraphVertexPosLocal.prototype.processInputCode = function()
{
    this.codes[0] = this.shader_piece.getCode({order:this.order});
}

LiteGraph.registerShaderNodeType("coordinates/"+LGraphVertexPosLocal.title, LGraphVertexPosLocal);
