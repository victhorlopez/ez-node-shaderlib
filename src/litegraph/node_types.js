import { LiteGraph } from './litegraph.js';
import { ShaderGraphCanvas } from './shader_graph_canvas.js';

/**
 * A node with its own title does not say what it does, so its type is written over it. It is outside of the node, that
 * keeps its size. It is at the right because the title of a group is often at the left, over its first node. Add, Sub, Mul and Div also have their symbol in the title, see title_symbol.js
 */

var GAP = 8; // over the title. The border of a selected node is at 6
var MIN_SCALE = 0.6; // it can't be read with less

// The name of the type, or null if the title already says it
ShaderGraphCanvas.prototype.getTypeLabel = function(node)
{
    var type = node.constructor.title;
    var mode = node.constructor.title_mode;
    if(!node.is_shader_node || !type || mode == LiteGraph.NO_TITLE || mode == LiteGraph.TRANSPARENT_TITLE)
        return null;
    // not getTitle, that in Output also has the type of material
    return String(node.title || "").trim().toLowerCase() == type.toLowerCase() ? null : type;
};

ShaderGraphCanvas.prototype.drawTypeLabel = function(node, ctx)
{
    var label = this.ds.scale >= MIN_SCALE ? this.getTypeLabel(node) : null;
    if(label === null)
        return;
    ctx.save();
    ctx.globalAlpha = this.editor_alpha;
    ctx.shadowColor = "transparent";
    ctx.font = "11px Arial";
    ctx.textAlign = "right";
    ctx.textBaseline = "alphabetic";
    ctx.lineJoin = "round";
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#222"; // to read it over a link, or the title of a group
    ctx.fillStyle = "#BBB";
    var x = (node.flags.collapsed && node._collapsed_width || node.size[0]) - 4;
    var y = -LiteGraph.NODE_TITLE_HEIGHT - GAP;
    ctx.strokeText(label, x, y);
    ctx.fillText(label, x, y);
    ctx.restore();
};
