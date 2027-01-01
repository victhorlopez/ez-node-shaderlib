import { EZShaderLib, PReflected, PTextureSampleCube } from '../../../core/index.js';
import { LiteGraph } from '../../helpers.js';
import { LGraphTexture } from './texturesample.js';

export function LGraphCubemap()
{
    this.addShaderOutput("Cubemap","Cubemap");
    this.addShaderOutput("Color","vec4", {vec4:1});
    this.addShaderInput("vec3","vec3", {vec3:1});
    this.properties =  this.properties || {};
    this.properties.name = "";

    this.properties =  this.properties || {};
    this.properties.name = "";
    this.properties.texture_url = "";
    this.options =  this.options || {};
    this.options.is_global = {hidden:false};
    this.properties.color_space = "Auto";
    this.properties.sharp = false;
    this.options = {    texture_url:{hidden:1}, color_space:LGraphTexture.getColorSpaceOptions()};



    this.size = [LGraphTexture.image_preview_size, LGraphTexture.image_preview_size];

    this.shader_piece = PTextureSampleCube; // hardcoded for testing
    this.vector_piece = new PReflected();
    this.size = [170,165];
}

LGraphCubemap.title = "TextureSampleCube";
LGraphCubemap.desc = "Reads the color of a cubemap in a direction";

LGraphCubemap.prototype.is_cube = true;
LGraphCubemap.prototype.onDropFile = LGraphTexture.prototype.onDropFile;
LGraphCubemap.prototype.onExecute = LGraphTexture.prototype.onExecute;
LGraphCubemap.prototype.shareColorSpace = LGraphTexture.prototype.shareColorSpace;
LGraphCubemap.prototype.getTextureUniform = LGraphTexture.prototype.getTextureUniform;

LGraphCubemap.prototype.processInputCode = function(scope)
{
    var input_code = this.getInputCode(0) || this.onGetNullCode(0); // get input in link 0
    if(input_code){
        var texture_name = this.getTextureUniform();
        var color_code = this.codes[1] = this.shader_piece.getCode(
            {   out_var:this.getVarName("color"),
                input:input_code.getOutputVar(),
                texture_id:texture_name,
                scope:scope,
                is_sharp:!!this.properties.sharp,
                order:this.order
            });
        color_code.merge(input_code);

    } else {
        this.codes[0] = EZShaderLib.EMPTY_CODE;
        this.codes[1] = EZShaderLib.EMPTY_CODE;
    }

}

LGraphCubemap.prototype.onGetNullCode = function(slot)
{
    if(slot == 0){
        var code = this.vector_piece.getCode({order:this.order-1});
        return code;
    }
}

LiteGraph.registerShaderNodeType("texture/"+LGraphCubemap.title, LGraphCubemap );
