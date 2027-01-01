import { LiteGraph } from '../../helpers.js';
import { LGraphOperation } from './operation.js';
import { ShaderNode } from '../../shader_node.js';

function LGraphDot()
{
    this._ctor(LGraphDot.title);
    this.code_name = "dot";
    this.output_types = {float:1};
    this.out_extra_info = {};
    LGraphOperation.call( this);


}


LGraphDot.title = "Dot";
LGraphDot.desc = "Dot product: how much two vectors look the same way";


// glsl needs both to have the same type
LGraphDot.prototype.convertInputs = ShaderNode.prototype.matchInputTypes;

LiteGraph.extendClass(LGraphDot,LGraphOperation);
LiteGraph.registerShaderNodeType("math/"+LGraphDot.title, LGraphDot);
