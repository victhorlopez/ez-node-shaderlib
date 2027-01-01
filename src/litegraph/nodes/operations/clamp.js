import { PConstant } from '../../../core/index.js';
import { LiteGraph } from '../../helpers.js';
import { LGraph3ParamNode } from '../3param_node.js';

function LGraphClamp()
{
    this._ctor(LGraphClamp.title);

    this.code_name = "clamp";
    this.output_types = null;
    this.out_extra_info = {types_list: {float:1, vec3:1, vec4:1, vec2:1},   use_t:1};
    this.intput_typesA = null;
    this.in_extra_infoA = {types_list: {float:1, vec3:1, vec4:1, vec2:1},   use_t:1}
    this.intput_typesB = null;
    this.in_extra_infoB = {types_list: {float:1, vec3:1, vec4:1, vec2:1},   use_t:1};
    this.intput_typesC = null;
    this.in_extra_infoC = {types_list: {float:1, vec3:1, vec4:1, vec2:1},   use_t:1};


    this.properties = { min:0.0,
        max:1.5};

    this.number_piece = new PConstant("float");
    LGraph3ParamNode.call( this);
}

LGraphClamp.prototype = Object.create(LGraph3ParamNode); // we inherit from Entity
LGraphClamp.prototype.constructor = LGraphClamp;

LGraphClamp.title = "Clamp";
LGraphClamp.desc = "Keeps the value between a minimum and a maximum";



LGraphClamp.prototype.onGetNullCode = function(slot, scope)
{
    if(slot == 1){
        var code = this.number_piece.getCode({
            out_var:this.getInputVarName(slot),
            a:this.properties["min"].toFixed(3),
            scope:scope,
            order:this.order-1
        });
        return code;
    }
    else if(slot == 2){
        var code = this.number_piece.getCode({
            out_var:this.getInputVarName(slot),
            a:this.properties["max"].toFixed(3),
            scope:scope,
            order:this.order-1
        });
        return code;
    }

    // x is not connected
    return this.number_piece.getCode({
        out_var:this.getInputVarName(slot),
        a:"0.000",
        scope:scope,
        order:this.order-1
    });

}

LGraphClamp.prototype.onDrawBackground = function(ctx)
{
    //show the current value
    this.inputs[0].label = "x";

    this.inputs[1].label = "min";
    if(!this.isInputConnected(1))
        this.inputs[1].label += "="+this.properties["min"].toFixed(3);
    this.inputs[2].label = "max";
    if(!this.isInputConnected(2))
        this.inputs[2].label += "="+this.properties["max"].toFixed(3);

}

LGraphClamp.prototype.convertInputs = function(vars)
{
    // glsl accepts float limits with any value, otherwise the three need to have the same type
    if(this.getConnectedType(1) == "float" && this.getConnectedType(2) == "float")
        return vars;
    return this.matchInputTypes(vars);
}

LiteGraph.extendClass(LGraphClamp,LGraph3ParamNode);
LiteGraph.registerShaderNodeType("math/"+LGraphClamp.title, LGraphClamp);
