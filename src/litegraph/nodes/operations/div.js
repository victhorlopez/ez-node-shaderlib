import { LiteGraph } from '../../helpers.js';
import { setTitleSymbol } from '../../title_symbol.js';
import { LGraphOperation } from './operation.js';

function LGraphDivOp()
{
    this._ctor(LGraphDivOp.title);
    this.code_name = "div";
    LGraphOperation.call( this);
}


LGraphDivOp.title = "Div";
LGraphDivOp.desc = "A divided by B";


//LGraphMulDiv.prototype = Object.create(LGraphOperation); // we inherit from Entity
//LGraphMulDiv.prototype.constructor = LGraphMulDiv;
LiteGraph.extendClass(LGraphDivOp,LGraphOperation);
setTitleSymbol(LGraphDivOp, [[-1, 0, 1, 0]], [[0, -0.9], [0, 0.9]]);
LiteGraph.registerShaderNodeType("math/"+LGraphDivOp.title, LGraphDivOp);
