import { EZShaderLib } from '../../../core/index.js';
import { LiteGraph } from '../../helpers.js';

//UVS
function LGraphReflect()
{
    this.addShaderOutput("reflect vector","vec3", {vec3:1});
    this.addShaderInput("normal","vec3", {vec3:1});
    this.addShaderInput("vector","vec3", {vec3:1});

    this.shader_piece = EZShaderLib.CodeLib["reflect"]; // hardcoded for testing
}

LGraphReflect.title = "Reflect";
LGraphReflect.desc = "Reflects a vector on a surface with a normal";


LGraphReflect.prototype.onExecute = function()
{
    //this.processInputCode();
}


LGraphReflect.prototype.processInputCode = function(scope)
{

    var code_normal = this.getInputCode(0); // normal
    var code_incident = this.getInputCode(1); // inident vector

    // (output, incident, normal)
    if(code_incident && code_normal){
        var output_code = this.codes[0] = this.shader_piece.getCode(
            { out_var: this.getVarName("reflect"),
                a: code_incident.getOutputVar(),
                b: code_normal.getOutputVar(),
                scope: scope,
                out_type: "vec3",
                order: this.order
            });

        output_code.merge(code_normal);
        output_code.merge(code_incident);
    } else {
        this.codes[0] = EZShaderLib.EMPTY_CODE;
    }

}

LiteGraph.registerShaderNodeType("math/"+LGraphReflect.title, LGraphReflect);
