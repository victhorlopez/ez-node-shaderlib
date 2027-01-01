import { LiteGraph } from '../../helpers.js';
import { LGraph1ParamNode } from '../1param_node.js';

function LGraphExp()
{
    this._ctor(LGraphExp.title);

    this.code_name = "exp2";
    this.output_types = null;
    this.out_extra_info = {types_list: {float:1, vec3:1, vec4:1, vec2:1},   use_t:1};
    this.intput_types = null;
    this.in_extra_info = {types_list: {float:1, vec3:1, vec4:1, vec2:1},   use_t:1};
    LGraph1ParamNode.call( this);
}

LGraphExp.prototype = Object.create(LGraph1ParamNode); // we inherit from Entity

LGraphExp.prototype.constructor = LGraphExp;

LGraphExp.title = "Exp2";
LGraphExp.desc = "2 raised to the value";


LiteGraph.extendClass(LGraphExp,LGraph1ParamNode);
LiteGraph.registerShaderNodeType("math/"+LGraphExp.title, LGraphExp);
