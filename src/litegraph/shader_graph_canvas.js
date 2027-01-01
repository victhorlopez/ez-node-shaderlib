import { LGraphCanvas, LiteGraph } from './litegraph.js';
import { ShaderNode } from './shader_node.js';

/**
 * The canvas for a ShaderGraph
 */
export function ShaderGraphCanvas(canvas, graph, options)
{
    LGraphCanvas.call(this, canvas, graph, options);
}

// LGraph.attachCanvas only takes a canvas with the constructor LGraphCanvas, so it is not replaced
ShaderGraphCanvas.prototype = Object.create(LGraphCanvas.prototype);

// a graph just opened is shown from its origin
ShaderGraphCanvas.prototype.clear = function()
{
    LGraphCanvas.prototype.clear.call(this);
    this.ds.reset();
    this.title_text_font = "bold 14px Arial";
};

// The size is in css pixels. Upstream draws the background for the pixel ratio of the screen,
// but leaves to the page to do the same with the canvas.
ShaderGraphCanvas.prototype.resize = function(width, height)
{
    if(!width && !height){
        var parent = this.canvas.parentNode;
        width = parent.offsetWidth;
        height = parent.offsetHeight;
    }
    var ratio = window.devicePixelRatio;
    var canvas_width = Math.floor(width * ratio);
    var canvas_height = Math.floor(height * ratio);
    if(this.canvas.width == canvas_width && this.canvas.height == canvas_height && this.pixel_ratio == ratio)
        return;

    this.pixel_ratio = ratio;
    this.canvas.style.width = width + "px";
    this.canvas.style.height = height + "px";
    this.canvas.width = this.bgcanvas.width = canvas_width;
    this.canvas.height = this.bgcanvas.height = canvas_height;
    this.ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    this.setDirty(true, true);
};

// if an input of a node accepts an output
function accepts(node, slot, origin_node, output)
{
    if(node.is_shader_node)
        return node.acceptsConnection(origin_node, output, slot);
    return LiteGraph.isValidConnection(output.type, node.inputs[slot].type);
}

// While a link is dragged the slots that do not accept it are drawn dimmed. Only the type is
// given to isValidConnection, so the ones that are not compatible are drawn with a type that is never valid.
ShaderGraphCanvas.prototype.draw = function()
{
    // before, because the ones that are out of the view are not drawn, and that depends on their size
    if(this.graph)
        this.graph._nodes.forEach(function(node){
            if(node.updateInputs)
                node.updateInputs();
            if(node.updatePreviewSize)
                node.updatePreviewSize();
        });
    return LGraphCanvas.prototype.draw.apply(this, arguments);
};

ShaderGraphCanvas.prototype.drawNode = function(node, ctx)
{
    this.drawNodeSlots(node, ctx);
    if(node.drawPreview)
        node.drawPreview(ctx, this);
    this.drawTypeLabel(node, ctx); // node_types.js
    if(!node.isInputUsed || node.flags.collapsed)
        return;
    ctx.save();
    ctx.globalAlpha = 0.65 * this.editor_alpha;
    ctx.fillStyle = node.bgcolor || LiteGraph.NODE_DEFAULT_BGCOLOR;
    for(var i = 0; i < node.inputs.length; ++i)
        if(node.isInputVisible(i) && !node.isInputUsed(i))
            ctx.fillRect(1, node.getConnectionPos(true, i)[1] - node.pos[1] - LiteGraph.NODE_SLOT_HEIGHT * 0.5, node.size[0] - 2, LiteGraph.NODE_SLOT_HEIGHT);
    ctx.restore();
};

ShaderGraphCanvas.prototype.drawNodeSlots = function(node, ctx)
{
    var other = this.connecting_node;
    if(!other || (!this.connecting_output && !this.connecting_input))
        return LGraphCanvas.prototype.drawNode.call(this, node, ctx);

    var that = this;
    var key = this.connecting_output ? "inputs" : "outputs";
    var slots = node[key];
    if(slots)
        node[key] = slots.map(function(slot, i){
            var accepted = node != other && (that.connecting_output
                ? accepts(node, i, other, that.connecting_output)
                : accepts(other, that.connecting_slot, node, slot));
            return accepted ? slot : Object.assign({}, slot, {type: ShaderNode.INCOMPATIBLE});
        });
    try {
        return ShaderNode.withGlslTypes(function(){ return LGraphCanvas.prototype.drawNode.call(that, node, ctx); });
    } finally {
        node[key] = slots;
    }
};

// for the same reason, do not highlight a slot that is not going to accept the link
ShaderGraphCanvas.prototype.processMouseMove = function(e)
{
    var that = this;
    var result = ShaderNode.withGlslTypes(function(){ return LGraphCanvas.prototype.processMouseMove.call(that, e); });
    this.checkHighlightedSlot(e);
    return result;
};

ShaderGraphCanvas.prototype.checkHighlightedSlot = function(e)
{
    var node = this.connecting_node && this.node_over;
    if(!node)
        return;
    if(this.connecting_output && this._highlight_input){
        var slot = this.isOverNodeInput(node, e.canvasX, e.canvasY);
        if(slot != -1 && !accepts(node, slot, this.connecting_node, this.connecting_output))
            this._highlight_input = this._highlight_input_slot = null;
    } else if(this.connecting_input && this._highlight_output){
        var slot = this.isOverNodeOutput(node, e.canvasX, e.canvasY);
        if(slot != -1 && !accepts(this.connecting_node, this.connecting_slot, node, node.outputs[slot]))
            this._highlight_output = null;
    }
};

// Nodes can be dragged from outside of the canvas, giving their type as text, and graphs as json files
ShaderGraphCanvas.prototype.processDrop = function(e)
{
    var that = this;
    LGraphCanvas.active_canvas = this;
    this.canvas.focus();

    var type = e.dataTransfer.getData("text");
    if(LiteGraph.registered_node_types[type]){
        e.preventDefault();
        this.adjustMouseEvent(e);
        var node = LiteGraph.createNode(type);
        node.pos = [e.canvasX, e.canvasY];
        this.graph.add(node);
        this.processNodeSelected(node); // to see its properties
        return false;
    }

    var file = e.dataTransfer.files[0];
    if(file && this.onDropFile && LGraphCanvas.getFileExtension(file.name) == "json"){
        e.preventDefault();
        var reader = new FileReader();
        reader.onload = function(){
            that.onDropFile(reader.result, file.name, file);
        };
        reader.readAsText(file);
        return false;
    }
    return LGraphCanvas.prototype.processDrop.call(this, e);
};

// the order is updated only once, when all of them are removed
ShaderGraphCanvas.prototype.deleteSelectedNodes = function()
{
    var that = this;
    this.graph.removing = true;
    try {
        ShaderNode.withGlslTypes(function(){ LGraphCanvas.prototype.deleteSelectedNodes.call(that); });
    } finally {
        this.graph.removing = false;
    }
    this.graph.updateExecutionOrder();
};

// The clones keep the inputs connected, to the other clones if their origin is also cloned
ShaderGraphCanvas.onMenuNodeClone = function(value, options, e, menu, node)
{
    var canvas = LGraphCanvas.active_canvas;
    var graph = node.graph;
    var selected = Object.keys(canvas.selected_nodes).length ? canvas.selected_nodes : [node];
    var clones = {};

    graph.beforeChange();
    for(var i in selected){
        var original = selected[i];
        var cloned = original.clonable === false ? null : original.clone();
        if(!cloned)
            continue;
        cloned.pos = [original.pos[0] + 15, original.pos[1] + 15];
        graph.add(cloned);
        clones[original.id] = cloned;
    }
    for(var id in clones){
        var inputs = graph.getNodeById(id).inputs || [];
        for(var j = 0; j < inputs.length; ++j){
            var link = graph.links[inputs[j].link];
            if(link)
                (clones[link.origin_id] || graph.getNodeById(link.origin_id)).connect(link.origin_slot, clones[id], j);
        }
    }
    if(Object.keys(clones).length)
        canvas.selectNodes(clones);
    graph.afterChange();
};

// Upstream only changes the title, and here the code has it too
ShaderGraphCanvas.onMenuNodeTitle = function(value, options, e, menu, node)
{
    LGraphCanvas.active_canvas.prompt("Title", node.title, function(title){ node.setTitle(title); }, e);
};

// The menu of the point in the middle of a link, with one more option than upstream
ShaderGraphCanvas.prototype.showLinkMenu = function(link, e)
{
    var that = this;
    var pos = [e.canvasX, e.canvasY];
    var original = LiteGraph.ContextMenu;
    LiteGraph.ContextMenu = function(values, options){
        var callback = options.callback;
        options.callback = function(value){
            if(value == "Add Reroute")
                that.addReroute(link, pos);
            else
                return callback.apply(this, arguments);
        };
        return new original(["Add Reroute"].concat(values), options);
    };
    try {
        return LGraphCanvas.prototype.showLinkMenu.call(this, link, e);
    } finally {
        LiteGraph.ContextMenu = original;
    }
};

/**
 * Puts a Reroute node in the middle of a link
 * @method addReroute
 * @param {LLink} link
 * @param {Array} pos the center of the new node
 */
ShaderGraphCanvas.prototype.addReroute = function(link, pos)
{
    var graph = this.graph;
    var origin = graph.getNodeById(link.origin_id), target = graph.getNodeById(link.target_id);
    if(!origin || !target || target.inputs[link.target_slot].link != link.id) // older files have links that were removed
        return null;
    var origin_slot = link.origin_slot, target_slot = link.target_slot;
    graph.beforeChange();
    var node = LiteGraph.createNode("tools/Reroute");
    node.pos = [Math.round(pos[0] - node.size[0] / 2), Math.round(pos[1] - node.size[1] / 2)];
    graph.removing = true; // the shader is not written until both links are there
    try {
        graph.add(node);
        origin.connect(origin_slot, node, 0);
        node.updateTypes();
        node.connect(0, target, target_slot);
    } finally {
        graph.removing = false;
    }
    graph.updateExecutionOrder();
    graph.afterChange();
    return node;
};

//*********************************************************************************
// What is seen
//*********************************************************************************

// Moves and scales the view to see an area of the graph, [x, y, width, height], with a margin. It is never bigger than max_scale
ShaderGraphCanvas.prototype.showArea = function(area, max_scale)
{
    var width = this.canvas.clientWidth, height = this.canvas.clientHeight;
    if(!area || !width || !height)
        return;
    var margin = 40;
    var scale = Math.min((width - 2 * margin) / area[2], (height - 2 * margin) / area[3], max_scale || 1);
    this.ds.scale = Math.max(scale, this.ds.min_scale);
    this.ds.offset[0] = width / 2 / this.ds.scale - area[0] - area[2] / 2;
    this.ds.offset[1] = height / 2 / this.ds.scale - area[1] - area[3] / 2;
    this.setDirty(true, true);
};

// The selected nodes, or everything without them
ShaderGraphCanvas.prototype.zoomToFit = function()
{
    var that = this;
    var selected = Object.keys(this.selected_nodes || {}).map(function(id){ return that.selected_nodes[id]; });
    this.showArea(this.graph.getArea(selected.length ? selected : null));
};

// Goes to a node, without changing the scale if it can be read
ShaderGraphCanvas.prototype.centerOnNode = function(node)
{
    var scale = Math.min(Math.max(this.ds.scale, 0.7), 1.5);
    this.showArea(this.graph.getArea([node]), scale);
};

// The properties are edited in the panel of the page, that also updates the shader
ShaderGraphCanvas.prototype.onShowNodePanel = function(node)
{

};

ShaderGraphCanvas.prototype.getNodeMenuOptions = function(node)
{
    var hidden = {Properties:1, Mode:1};
    var options = LGraphCanvas.prototype.getNodeMenuOptions.call(this, node);
    options.forEach(function(option){
        if(option && option.callback === LGraphCanvas.onMenuNodeClone)
            option.callback = ShaderGraphCanvas.onMenuNodeClone;
        else if(option && option.content == "Title" && node.is_shader_node)
            option.callback = ShaderGraphCanvas.onMenuNodeTitle;
    });
    if(node.hasPreview && node.hasPreview() && this.graph.show_previews)
        options.unshift({content: node.flags.hide_preview ? "Show preview" : "Hide preview", callback: function(){ node.togglePreview(); }}, null);
    return options.filter(function(option, i, options){
        // nor the separator after them
        return !(option ? hidden[option.content] : options[i-1] && hidden[options[i-1].content]);
    });
};
