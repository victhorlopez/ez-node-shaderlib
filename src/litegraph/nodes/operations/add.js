import { LiteGraph } from '../../helpers.js';
import { LGraphOperation } from './operation.js';

function LGraphAddOp()
{
    this._ctor(LGraphAddOp.title);

    this.code_name = "add";

    LGraphOperation.call( this);
}
LGraphAddOp.prototype = Object.create(LGraphOperation);
LGraphAddOp.prototype.constructor = LGraphAddOp;

LGraphAddOp.title = "Add";
LGraphAddOp.desc = "A plus B";



LiteGraph.extendClass(LGraphAddOp,LGraphOperation);
LiteGraph.registerShaderNodeType("math/"+LGraphAddOp.title, LGraphAddOp);
