import { LiteGraph } from './litegraph.js';
import { ShaderGraph } from './shader_graph.js';

/**
 * Places the nodes by themselves, in columns that end in Output. The nodes of a group stay in it: first each group is placed
 * inside, and then it is as if it was only one node.
 */

var COLUMN_GAP = 60;
var ROW_GAP = 30;
var GROUP_MARGIN = 20;

function getTitleHeight(group)
{
    return Math.round((group.font_size || LiteGraph.DEFAULT_GROUP_FONT_SIZE || 24) * 1.4);
}

function isInside(box, group)
{
    var x = box.x + box.width / 2, y = box.y + box.height / 2;
    var bounding = group._bounding;
    return x >= bounding[0] && y >= bounding[1] && x <= bounding[0] + bounding[2] && y <= bounding[1] + bounding[3];
}

function getArea(box)
{
    return box.width * box.height;
}

// {x, y, width, height} with the title
function getNodeBox(node)
{
    var bounding = node.getBounding(new Float32Array(4));
    return {x: bounding[0], y: bounding[1], width: bounding[2], height: bounding[3], node: node, children: []};
}

// The smallest group that has something inside. The image of a node does not count: the groups could be made without it
function findParent(box, groups)
{
    var own = box.node ? Object.assign({}, box, {height: box.height - (box.node.preview_height || 0)}) : box;
    return groups.filter(function(group){ return group !== box && getArea(group) > getArea(own) && isInside(own, group.group); })
        .sort(function(a, b){ return getArea(a) - getArea(b); })[0] || null;
}

function move(box, x, y)
{
    box.x += x;
    box.y += y;
    if(box.node){
        box.node.pos[0] += x;
        box.node.pos[1] += y;
    }
    box.children.forEach(function(child){ move(child, x, y); });
}

// How many columns there are from each box to the end of the links. The links that make a loop are ignored
function getDepths(boxes, targets)
{
    var depths = new Map();
    var open = new Set();
    function visit(box)
    {
        if(depths.has(box))
            return depths.get(box);
        open.add(box);
        var depth = 0;
        targets.get(box).forEach(function(target){
            if(!open.has(target.box))
                depth = Math.max(depth, visit(target.box) + 1);
        });
        open.delete(box);
        depths.set(box, depth);
        return depth;
    }
    boxes.forEach(visit);
    return depths;
}

// Places the boxes of a group, or the ones that are not in any, from `left` and `top`. Returns their size
function place(boxes, links, left, top)
{
    var targets = new Map(boxes.map(function(box){ return [box, []]; }));
    links.forEach(function(link){
        // the ones of the same group are inside of one of the boxes
        var from = link.from.find(function(box){ return targets.has(box); });
        var to = link.to.find(function(box){ return targets.has(box); });
        if(from && to && from !== to)
            targets.get(from).push({box: to, offset: link.y - to.y});
    });
    var depths = getDepths(boxes, targets);
    var columns = [];
    boxes.forEach(function(box){
        var depth = depths.get(box);
        (columns[depth] = columns[depth] || []).push(box);
    });

    var right = 0;
    columns.forEach(function(column, depth){
        var wanted = new Map(column.map(function(box){
            var ends = targets.get(box).filter(function(target){ return depths.get(target.box) < depth; });
            var sum = ends.reduce(function(sum, target){ return sum + target.box.y + target.offset; }, 0);
            return [box, ends.length ? sum / ends.length - Math.min(box.height / 2, 40) : depth ? 0 : box.y];
        }));
        column.sort(function(a, b){ return wanted.get(a) - wanted.get(b) || a.y - b.y; });
        var width = column.reduce(function(width, box){ return Math.max(width, box.width); }, 0);
        var bottom = -Infinity, moved = 0;
        var tops = column.map(function(box){
            var y = Math.max(wanted.get(box), bottom);
            moved += y - wanted.get(box);
            bottom = y + box.height + ROW_GAP;
            return y;
        });
        // what was pushed down is shared with the ones above
        column.forEach(function(box, i){ move(box, right - width - box.x, tops[i] - moved / column.length - box.y); });
        right -= width + COLUMN_GAP;
    });

    var box = getUnion(boxes);
    boxes.forEach(function(child){ move(child, Math.round(left - box.x), Math.round(top - box.y)); });
    return [box.width, box.height];
}

function getUnion(boxes)
{
    var x = Infinity, y = Infinity, right = -Infinity, bottom = -Infinity;
    boxes.forEach(function(box){
        x = Math.min(x, box.x);
        y = Math.min(y, box.y);
        right = Math.max(right, box.x + box.width);
        bottom = Math.max(bottom, box.y + box.height);
    });
    return {x: x, y: y, width: right - x, height: bottom - y};
}

/**
 * Places all the nodes again, from where the graph starts now
 * @method arrange
 */
ShaderGraph.prototype.arrange = function()
{
    if(!this._nodes.length)
        return;
    this.beforeChange();
    this._nodes.forEach(function(node){ // as when they are drawn
        if(node.updateInputs)
            node.updateInputs();
        if(node.updatePreviewSize)
            node.updatePreviewSize();
    });
    var groups = this._groups.map(function(group){
        var b = group._bounding;
        return {x: b[0], y: b[1], width: b[2], height: b[3], group: group, children: []};
    });
    var boxes = this._nodes.map(getNodeBox);
    var all = boxes.concat(groups);
    var start = getUnion(all);
    var roots = [];
    all.forEach(function(box){
        box.parent = findParent(box, groups);
        (box.parent ? box.parent.children : roots).push(box);
    });

    // a node, and the groups where it is
    var chains = {};
    boxes.forEach(function(box){
        var chain = chains[box.node.id] = [];
        for(var b = box; b; b = b.parent)
            chain.push(b);
    });
    var links = [];
    for(var id in this.links){
        var link = this.links[id];
        var target = link && this.getNodeById(link.target_id);
        if(target && chains[link.origin_id])
            links.push({from: chains[link.origin_id], to: chains[target.id], target: target, slot: link.target_slot});
    }
    function updateLinks()
    {
        links.forEach(function(link){ link.y = link.target.getConnectionPos(true, link.slot)[1]; });
    }

    (function placeChildren(children){
        children.forEach(function(box){
            if(!box.group || !box.children.length)
                return;
            placeChildren(box.children);
            updateLinks();
            var title = getTitleHeight(box.group);
            var size = place(box.children, links, box.x + GROUP_MARGIN, box.y + title);
            box.width = size[0] + 2 * GROUP_MARGIN;
            box.height = size[1] + title + GROUP_MARGIN;
        });
    })(roots);
    updateLinks();
    place(roots, links, Math.round(start.x), Math.round(start.y));
    groups.forEach(function(box){ box.group._bounding.set([box.x, box.y, box.width, box.height]); });

    this.afterChange();
    this.setDirtyCanvas(true, true);
};

// Where everything is, or only some nodes: [x, y, width, height]. null if there is nothing
ShaderGraph.prototype.getArea = function(nodes)
{
    var boxes = (nodes || this._nodes).map(getNodeBox);
    if(!nodes)
        this._groups.forEach(function(group){
            var b = group._bounding;
            boxes.push({x: b[0], y: b[1], width: b[2], height: b[3]});
        });
    if(!boxes.length)
        return null;
    var box = getUnion(boxes);
    return [box.x, box.y, box.width, box.height];
};
