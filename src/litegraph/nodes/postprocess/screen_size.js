import { PProcedural } from '../../../core/index.js';
import { LiteGraph } from '../../helpers.js';

var screen_size_piece = new PProcedural("screen_size", "screenSize");

function LGraphScreenSize()
{
    this.addShaderOutput("size","vec2", {vec2:1});
    this.addShaderOutput("pixel","vec2", {vec2:1});
    this.addShaderOutput("aspect","float", {float:1});
}

LGraphScreenSize.title = "ScreenSize";
LGraphScreenSize.desc = "The size of the image in pixels, the size of one pixel in texture coordinates, and how many times wider than high it is";

LGraphScreenSize.prototype.processInputCode = function(scope)
{
    var name = this.getVarName("screen_size");
    var code = screen_size_piece.getCode({out_var:name, args:[], scope:scope, order:this.order});
    this.codes = [name, name + "_x", name + "_y"].map(function(output){
        var result = code.clone();
        result.output_var = output;
        return result;
    });
}

LiteGraph.registerShaderNodeType("postprocess/"+LGraphScreenSize.title, LGraphScreenSize);
