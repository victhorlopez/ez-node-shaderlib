import { LiteGraph } from '../../helpers.js';
import { LGraphOperation } from './operation.js';
import { ShaderNode } from '../../shader_node.js';

function LGraphPow()
{
    this._ctor(LGraphPow.title);
    this.code_name = "pow";
    LGraphOperation.call( this);
    this.inputs[0].label = "Value";
    this.inputs[1].label = "Exp";
}


LGraphPow.title = "Pow";
LGraphPow.desc = "A raised to the power of B";


LGraphPow.prototype.onDrawBackground = function(ctx)
{
    this.inputs[0].label = "Value";
    this.inputs[1].label = "Exp";
    if(!this.isInputConnected(0))
        this.inputs[0].label += "="+this.properties["A"].toFixed(3);
    if(!this.isInputConnected(1))
        this.inputs[1].label += "="+this.properties["B"].toFixed(3);
}

//LGraphMulOp.prototype = Object.create(LGraphOperation); // we inherit from Entity
//LGraphMulOp.prototype.constructor = LGraphMulOp;
// glsl needs both to have the same type
LGraphPow.prototype.convertInputs = ShaderNode.prototype.matchInputTypes;

LiteGraph.extendClass(LGraphPow,LGraphOperation);
LiteGraph.registerShaderNodeType("math/"+LGraphPow.title, LGraphPow);
