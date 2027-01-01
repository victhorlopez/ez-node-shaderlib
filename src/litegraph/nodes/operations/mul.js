import { LiteGraph } from '../../helpers.js';
import { LGraphOperation } from './operation.js';

function LGraphMulOp()
{
    this._ctor(LGraphMulOp.title);
    this.code_name = "mul";
    LGraphOperation.call( this);
}


LGraphMulOp.title = "Mul";
LGraphMulOp.desc = "A multiplied by B";


//LGraphMulOp.prototype = Object.create(LGraphOperation); // we inherit from Entity
//LGraphMulOp.prototype.constructor = LGraphMulOp;
LiteGraph.extendClass(LGraphMulOp,LGraphOperation);
LiteGraph.registerShaderNodeType("math/"+LGraphMulOp.title, LGraphMulOp);
