import { LiteGraph } from '../../helpers.js';
import { LGraph1ParamNode } from '../1param_node.js';
import { LGraphOperation } from '../operations/operation.js';
import { ShaderNode } from '../../shader_node.js';

// The nodes that only call a function with the same name in every target

var any_type = {types_list: {float:1, vec3:1, vec4:1, vec2:1}, use_t:1};

function register(node, parent, title, desc)
{
    node.title = title;
    node.desc = desc;
    LiteGraph.extendClass(node, parent);
    LiteGraph.registerShaderNodeType("math/"+title, node);
}

// gives_float: the result is a number, also with vectors
function add1ParamNode(title, code_name, desc, gives_float)
{
    function LGraphFunction1()
    {
        this._ctor(title);
        this.code_name = code_name;
        this.output_types = gives_float ? {float:1} : null;
        this.out_extra_info = gives_float ? {} : any_type;
        this.intput_types = null;
        this.in_extra_info = any_type;
        LGraph1ParamNode.call(this);
    }
    register(LGraphFunction1, LGraph1ParamNode, title, desc);
}

function add2ParamNode(title, code_name, desc, labels, B, gives_float)
{
    function LGraphFunction2()
    {
        this._ctor(title);
        this.code_name = code_name;
        if(gives_float){
            this.output_types = {float:1};
            this.out_extra_info = {};
        }
        LGraphOperation.call(this);
        this.properties.B = B;
    }
    // glsl needs both to have the same type
    LGraphFunction2.prototype.convertInputs = ShaderNode.prototype.matchInputTypes;
    LGraphFunction2.prototype.onDrawBackground = function()
    {
        for(var i = 0; i < 2; ++i)
            this.inputs[i].label = labels[i] + (this.isInputConnected(i) ? "" : "="+this.properties[i ? "B" : "A"].toFixed(3));
    };
    register(LGraphFunction2, LGraphOperation, title, desc);
}

add1ParamNode("Floor", "floor", "Without its decimals, rounded down");
add1ParamNode("Ceil", "ceil", "Without its decimals, rounded up");
add1ParamNode("Sign", "sign", "-1 if it is negative, 1 if it is positive, and 0 if it is 0");
add1ParamNode("Sqrt", "sqrt", "Square root. Negative numbers do not have one");
add1ParamNode("Log", "log", "Natural logarithm: the exponent of 2.718 that gives the value. Only for numbers over 0");
add1ParamNode("Tan", "tan", "Tangent of an angle in radians");
add1ParamNode("FWidth", "fwidth", "How much it changes from one pixel to the next one. To make lines of the same width at any distance");
add1ParamNode("Length", "length", "Length of a vector", true);
add2ParamNode("Distance", "distance", "Distance between two points", ["A", "B"], 0, true);
add2ParamNode("Max", "max", "The bigger one", ["A", "B"], 0);
add2ParamNode("Min", "min", "The smaller one", ["A", "B"], 1);
add2ParamNode("Mod", "mod", "What is left of A after dividing it by B", ["A", "B"], 1);
add2ParamNode("Step", "step", "0 if the value is less than the edge, 1 if not", ["edge", "value"], 0);
