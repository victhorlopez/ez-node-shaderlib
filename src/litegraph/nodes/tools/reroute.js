import { LGraphNode } from '../../litegraph.js';
import { LiteGraph } from '../../helpers.js';

/**
 * A point of a link, to take it around other nodes or to divide it near where it is used. It accepts any type, also materials.
 * It is not in the shader: what it is connected to is used instead, see ShaderGraph.bypassReroutes.
 */
function LGraphReroute()
{
    this.addShaderInput("", "", {});
    this.addShaderOutput("", "", {});
    this.size = this.computeSize();
}

LGraphReroute.title = "Reroute";
LGraphReroute.desc = "A point of a link, to keep the graph tidy. It gives the same that it gets, and it is not in the shader";
LGraphReroute.title_mode = LiteGraph.NO_TITLE;
LGraphReroute.resizable = false;
LGraphReroute.collapsable = false;

LGraphReroute.prototype.computeSize = function()
{
    return [46, LiteGraph.NODE_SLOT_HEIGHT + 1];
};

LGraphReroute.prototype.getConnectionPos = function(is_input, slot, out)
{
    out = LGraphNode.prototype.getConnectionPos.call(this, is_input, slot, out);
    out[1] = this.pos[1] + this.size[1] * 0.5;
    return out;
};

// Where the value comes from, through other reroutes: {node, slot}. null if there is nothing
LGraphReroute.prototype.getOrigin = function()
{
    var node = this;
    var visited = {};
    while(node && node.is_reroute){
        var link = !visited[node.id] && node.graph && node.graph.links[node.inputs[0].link];
        if(!link)
            return null;
        visited[node.id] = true;
        node = node.graph.getNodeById(link.origin_id);
        if(node && !node.is_reroute)
            return node.outputs && node.outputs[link.origin_slot] ? {node: node, slot: link.origin_slot} : null;
    }
    return null;
};

LGraphReroute.prototype.is_reroute = true;

// The types are the ones of the origin
LGraphReroute.prototype.updateTypes = function()
{
    var origin = this.getOrigin();
    var output = origin && origin.node.outputs[origin.slot];
    var types = output && origin.node.is_shader_node ? origin.node.getTypesFromOutputSlot(output) : null;
    this.outputs[0].type = this.inputs[0].type = output ? output.type : "";
    this.outputs[0].types = Object.assign({}, types);
};

LGraphReroute.prototype.compareNodeTypes = function(origin_node, output, slot)
{
    return !!origin_node.is_shader_node;
};

// It can be connected to anything that the next nodes accept
LGraphReroute.prototype.acceptsConnection = function(origin_node, output, slot)
{
    var source = origin_node.is_reroute ? origin_node.getOrigin() : {node: origin_node, slot: origin_node.outputs.indexOf(output)};
    if(!origin_node.is_shader_node)
        return false;
    if(!source || !this.graph) // there is no value yet
        return true;
    var visited = {};
    return (function accept(reroute){
        if(visited[reroute.id])
            return true;
        visited[reroute.id] = true;
        return (reroute.outputs[0].links || []).every(function(id){
            var link = reroute.graph.links[id];
            var target = link && reroute.graph.getNodeById(link.target_id);
            if(!target || !target.is_shader_node)
                return true;
            return target.is_reroute ? accept(target) : target.acceptsConnection(source.node, source.node.outputs[source.slot], link.target_slot);
        });
    })(this);
};

LGraphReroute.prototype.getChannels = function()
{
    var origin = this.getOrigin();
    return origin && origin.node.getChannels ? origin.node.getChannels() : {};
};

LGraphReroute.prototype.onDrawForeground = function(ctx)
{
    ctx.strokeStyle = LiteGraph.LINK_COLOR;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(12, this.size[1] / 2);
    ctx.lineTo(this.size[0] - 12, this.size[1] / 2);
    ctx.stroke();
};

LiteGraph.registerShaderNodeType("tools/"+LGraphReroute.title, LGraphReroute);
