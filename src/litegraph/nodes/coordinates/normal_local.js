import { PNormalLocal } from '../../../core/index.js';
import { LiteGraph } from '../../helpers.js';

function LGraphNormalLocal()
{
    this.addShaderOutput("normal","vec3", {vec3:1});

    this.shader_piece = PNormalLocal;
}

LGraphNormalLocal.title = "NormalLocal";
LGraphNormalLocal.desc = "The normal in the space of the object. In a sphere it is the direction from the center, and the vertex offset does not change it";

LGraphNormalLocal.prototype.processInputCode = function()
{
    this.codes[0] = this.shader_piece.getCode({order:this.order});
}

LiteGraph.registerShaderNodeType("coordinates/"+LGraphNormalLocal.title, LGraphNormalLocal);
