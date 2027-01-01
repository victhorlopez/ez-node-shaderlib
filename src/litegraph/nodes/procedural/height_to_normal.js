import { CodePiece, PProcedural } from '../../../core/index.js';
import { LiteGraph } from '../../helpers.js';

function LGraphHeightToNormal()
{
    this.addShaderOutput("normal","vec3", {vec3:1});
    this.addShaderInput("height","float", {float:1});
    this.properties = { Strength:0.1 };
    this.options = { Strength:{step:0.01} };
    this.shader_piece = new PProcedural("height_to_normal", "heightToNormal", null, {v_pos:1, v_normal:1});
}

LGraphHeightToNormal.title = "HeightToNormal";
LGraphHeightToNormal.desc = "Normal of a surface with a height, for the normal of Output. Strength is how tall it is";

LGraphHeightToNormal.prototype.processInputCode = function(scope)
{
    this.codes = []; // without a height there is nothing to change
    var height = this.getInputCode(0);
    if(!height)
        return;
    var next = ["dFdx", "dFdy"].map(function(derivative){
        if(scope == CodePiece.VERTEX)
            return null;
        return PProcedural.addNextPixel(height, derivative);
    });
    var code = this.codes[0] = this.shader_piece.getCode({
        out_var:this.getVarName("bump"),
        args:[height.getOutputVar(), next[0], next[1], Number(this.properties.Strength).toFixed(4)],
        scope:scope,
        order:this.order
    });
    code.merge(height);
}

LiteGraph.registerShaderNodeType("procedural/"+LGraphHeightToNormal.title, LGraphHeightToNormal);
