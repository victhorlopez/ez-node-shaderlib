import { registerEffectNode } from './effect_node.js';

registerEffectNode("postprocess/DepthOfField", {
    desc: "Blurs what is nearer or farther than a distance, like a camera",
    effect: "focus",
    moment: "DepthOfField",
    properties: {distance:2, range:1, blur:3},
    options: {distance:{min:0, max:1000, step:0.01}, range:{min:0.01, max:1000, step:0.01}, blur:{min:0, max:10, step:0.01}}
});
