import { EZShaderLib, PTextureSample, PUVs } from '../../../core/index.js';
import { LiteGraph } from '../../helpers.js';
import { ShaderNode } from '../../shader_node.js';

export function LGraphTexture()
{
    this.addShaderOutput("Texture","Texture",{Texture:1});
    this.addShaderOutput("Color","vec4", {vec4:1});
    this.addShaderOutput("R","float", {float:1});
    this.addShaderOutput("G","float", {float:1});
    this.addShaderOutput("B","float", {float:1});
    this.addShaderOutput("A","float", {float:1});
    this.addShaderInput("UVs","vec2", {vec2:1});

    // properties for for dat gui
    this.properties =  this.properties || {};
    this.properties.name = "";
    this.properties.texture_url = "";
    this.properties.texture_type = "Color";
    this.properties.normal_map_type = "Tangent space";
    this.properties.color_space = "Auto";


    this.options =  this.options || {};
    this.options.is_global = {hidden:false};
    this.options.texture_url = {hidden:1};
    var that = this;
    this.options.texture_type = {multichoice:[ 'Color', 'Normal map'], reloadonchange:1,
                                 callback: "toggleNormalMap"};
    this.options.normal_map_type = {multichoice:[ 'Tangent space', 'Model space', 'Bump map' ], hidden:1};
    this.options.color_space = LGraphTexture.getColorSpaceOptions();


    //this.size = [LGraphTexture.image_preview_size, LGraphTexture.image_preview_size];
    this.size = [170,165];
    this.shader_piece = PTextureSample; // hardcoded for testing
    this.uvs_piece = PUVs;
}

LGraphTexture.title = "TextureSample";
LGraphTexture.desc = "Reads the color of an image";
LGraphTexture.widgets_info = {"name": { widget:"texture"} };

LGraphTexture.image_preview_size = 256;

// Where the images come from. The page replaces it, so the nodes do not depend on any renderer:
//   load(name, url, is_cube)       asks for an image, it does nothing if it is already loaded
//   loadFile(name, file, is_cube)  the same with a file dropped on a node
//   getImage(name)                 the image to draw in the node, or null while it is not ready
LiteGraph.shader_textures = {
    load: function(name, url, is_cube){},
    loadFile: function(name, file, is_cube){},
    getImage: function(name){ return null; }
};

// If the image is a color, and it has to be converted to linear, or it is data, like a mask or the roughness. Auto finds it
// in the connections. Only for the targets with linear colors: the raw shaders use every image as it is.
LGraphTexture.getColorSpaceOptions = function()
{
    return {multichoice:["Auto", "Color", "Data"], callback: "shareColorSpace"};
}

// an image is loaded only once, so all the nodes that use it have the same
LGraphTexture.prototype.shareColorSpace = function()
{
    var that = this;
    this.graph._nodes.forEach(function(node){
        if(node.getTextureUniform && node.getTextureUniform() == that.getTextureUniform())
            node.properties.color_space = that.properties.color_space;
    });
}

LGraphTexture.prototype.onConfigure = function()
{
    ShaderNode.prototype.onConfigure.call(this);
    this.toggleNormalMap(); // the options of older graphs do not say everything
}

LGraphTexture.prototype.toggleNormalMap = function () {
    this.options.color_space.hidden = this.properties.texture_type == "Normal map" ? 1 : 0; // it is always data
    if(this.properties.texture_type == "Normal map") {
        this.options.normal_map_type.hidden = 0;
    } else  {
        this.options.normal_map_type.hidden = 1;
    }
}


LGraphTexture.prototype.is_cube = false;
LGraphTexture.prototype.uv_input = 0; // the input that has the texture coordinates of the mesh if nothing is connected

LGraphTexture.prototype.onDropFile = function(file)
{
    this.properties.name = LiteGraph.removeExtension(file.name);
    this.properties.texture_url = ""; // the image is only in the page
    LiteGraph.shader_textures.loadFile(this.properties.name, file, this.is_cube);
    LiteGraph.dispatchEvent("contentChange", null, null);
}

LGraphTexture.prototype.getExtraMenuOptions = function(graphcanvas)
{
    var that = this;
    if(!this.properties.name || this.properties.texture_url) // only for the dropped images
        return;
    return [ {content:"Clear", callback:
        function() {
            that.properties.name = "";
            that.properties.texture_url = "";
            LiteGraph.dispatchEvent("contentChange", null, null);
        }
    }];
}

LGraphTexture.prototype.onExecute = function()
{
    if(this.properties.name)
        LiteGraph.shader_textures.load(this.properties.name, this.properties.texture_url, this.is_cube);
}

LGraphTexture.prototype.onDrawBackground = function(ctx)
{
    if( this.flags.collapsed || this.size[1] <= 20 )
        return;

    var image = this.properties.name && LiteGraph.shader_textures.getImage(this.properties.name);
    if(image)
        ctx.drawImage(image, this.size[1]* 0.05, this.size[1]* 0.15, this.size[0]* 0.75, this.size[1]* 0.75);
}

// name of the uniform with the texture
LGraphTexture.prototype.getTextureUniform = function()
{
    return "u_" + (this.properties.name || "default_name").replace(/\W/g, "_") + "_texture";
}

LGraphTexture.prototype.processInputCode = function(scope)
{

//    if(this.properties.texture_type == "Normal map") {
//        if (!this.properties.hasOwnProperty("normal_map_type"))
//            this.properties.normal_map_type = "Tangent space";
//    } else
//        delete this.properties.normal_map_type;



    var input_code = this.getInputCode(0) || this.onGetNullCode(0);
    var texture_type = 0;
    if(this.properties.texture_type == "Normal map"  ){
        if(this.properties.normal_map_type == "Tangent space")
            texture_type =  EZShaderLib.TANGENT_MAP;
        else if(this.properties.normal_map_type == "Model space")
            texture_type = EZShaderLib.NORMAL_MAP;
        else if(this.properties.normal_map_type == "Bump map")
            texture_type = EZShaderLib.BUMP_MAP;
    }
    else
        texture_type = EZShaderLib.COLOR_MAP;


    if(input_code){
        var texture_name = this.getTextureUniform();
        var color_output = this.codes[1] = this.shader_piece.getCode(
            {   out_var:this.getVarName("color"),
                input:input_code.getOutputVar(),
                texture_id:texture_name,
                texture_type:texture_type,
                scope:scope,
                order:this.order
            });

        color_output.merge(input_code);
        var r_chan = color_output.clone();
        r_chan.output_var = color_output.getOutputVar()+".r";
        this.codes[2] = r_chan;
        var g_chan = color_output.clone();
        g_chan.output_var = color_output.getOutputVar()+".g";
        this.codes[3] = g_chan;
        var b_chan = color_output.clone();
        b_chan.output_var = color_output.getOutputVar()+".b";
        this.codes[4] = b_chan;
        var a_chan = color_output.clone();
        a_chan.output_var = color_output.getOutputVar()+".a";
        this.codes[5] = a_chan;
//        this.codes[3]
//        this.codes[4]
//        this.codes[5]
    } else {
        this.codes[0] = EZShaderLib.EMPTY_CODE;
        this.codes[1] = EZShaderLib.EMPTY_CODE;
        this.codes[2] = EZShaderLib.EMPTY_CODE;
        this.codes[3] = EZShaderLib.EMPTY_CODE;
        this.codes[4] = EZShaderLib.EMPTY_CODE;
        this.codes[5] = EZShaderLib.EMPTY_CODE;
    }

}

LGraphTexture.prototype.onGetNullCode = function(slot)
{
    if(slot == 0) {
        var code = this.uvs_piece.getCode( {order:this.order-1});
        return code;
    }

}


LiteGraph.registerShaderNodeType("texture/"+LGraphTexture.title, LGraphTexture );
