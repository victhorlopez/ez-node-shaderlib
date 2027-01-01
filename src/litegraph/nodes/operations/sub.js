import { LiteGraph } from '../../helpers.js';
import { setTitleSymbol } from '../../title_symbol.js';
import { LGraphOperation } from './operation.js';

function LGraphSubOp()
{
    this._ctor(LGraphSubOp.title);

    this.code_name = "sub";

    LGraphOperation.call( this);
}
LGraphSubOp.prototype = Object.create(LGraphOperation);
LGraphSubOp.prototype.constructor = LGraphSubOp;

LGraphSubOp.title = "Sub";
LGraphSubOp.desc = "A minus B";



LiteGraph.extendClass(LGraphSubOp,LGraphOperation);
setTitleSymbol(LGraphSubOp, [[-1, 0, 1, 0]]);
LiteGraph.registerShaderNodeType("math/"+LGraphSubOp.title, LGraphSubOp);
