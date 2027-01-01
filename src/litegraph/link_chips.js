import { LGraphCanvas, LiteGraph } from './litegraph.js';
import { ShaderGraphCanvas } from './shader_graph_canvas.js';

/**
 * The nodes like Time or TextureCoords are used everywhere, and their links cross all the others. With `show_link_chips` each of
 * these links is drawn as a small label next to the input. It is only how they are drawn: the links are still in the graph.
 * The ones of the selected nodes are drawn whole.
 */

// They have to fit between two columns of graph_layout.js
var labels = {
    "constants/Time": "Time",
    "constants/FrameTime": "Frame",
    "coordinates/TextureCoords": "UV",
    "coordinates/VertexPositionLocal": "Local pos",
    "coordinates/VertexPositionWS": "World pos",
    "coordinates/NormalLocal": "Local nrm",
    "coordinates/PixelNormalWS": "World nrm",
    "coordinates/CameraToPixelWS": "Camera"
};
var GAP = 7; // from the chip to the input
var HEIGHT = 14;
var PADDING = 3;

ShaderGraphCanvas.prototype.show_link_chips = false;

// The text instead of a link, or null if it is drawn whole
ShaderGraphCanvas.prototype.getLinkChip = function(link)
{
    if(!this.show_link_chips || !link || this.highlighted_links[link.id])
        return null;
    var origin = this.graph.getNodeById(link.origin_id);
    var target = this.graph.getNodeById(link.target_id);
    if(!origin || !target || target.flags.collapsed || !Object.prototype.hasOwnProperty.call(labels, origin.type)) // the inputs of a collapsed node are in the same place
        return null;
    var label = labels[origin.type];
    var u = origin.properties.UTiling, v = origin.properties.VTiling;
    if(origin.type == "coordinates/TextureCoords" && (u != 1 || v != 1))
        label += " " + Number(Number(u).toFixed(1)) + "\u00d7" + Number(Number(v).toFixed(1));
    return label;
};

ShaderGraphCanvas.prototype.renderLink = function(ctx, a, b, link)
{
    var label = this.getLinkChip(link);
    if(label === null)
        return LGraphCanvas.prototype.renderLink.apply(this, arguments);
    // without adding it to visible_links, so there is nothing to click in the middle of the link
    this.link_chips.push({link: link, label: label, x: b[0], y: b[1]});
};

// The chips go over the other links
ShaderGraphCanvas.prototype.drawConnections = function(ctx)
{
    this.link_chips = [];
    LGraphCanvas.prototype.drawConnections.apply(this, arguments);
    ctx.save();
    ctx.globalAlpha = this.editor_alpha;
    ctx.font = "10px Arial";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineWidth = 1;
    this.link_chips.forEach(function(chip){
        chip.width = ctx.measureText(chip.label).width + 2 * PADDING;
        var right = chip.x - GAP;
        ctx.strokeStyle = chip.link.color || LGraphCanvas.link_type_colors[chip.link.type] || this.default_link_color;
        ctx.beginPath();
        ctx.moveTo(right, chip.y);
        ctx.lineTo(chip.x, chip.y);
        ctx.stroke();
        ctx.fillStyle = LiteGraph.NODE_DEFAULT_BGCOLOR;
        ctx.fillRect(right - chip.width, chip.y - HEIGHT / 2, chip.width, HEIGHT);
        ctx.strokeRect(right - chip.width, chip.y - HEIGHT / 2, chip.width, HEIGHT);
        ctx.fillStyle = LiteGraph.NODE_TEXT_COLOR;
        ctx.fillText(chip.label, right - chip.width / 2, chip.y + 0.5);
    }, this);
    ctx.restore();
};

// The links of the selected nodes are seen, and upstream only draws the nodes again
["selectNodes", "deselectAllNodes"].forEach(function(name){
    ShaderGraphCanvas.prototype[name] = function()
    {
        LGraphCanvas.prototype[name].apply(this, arguments);
        this.setDirty(true, true);
    };
});
