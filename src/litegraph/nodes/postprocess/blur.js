import { registerEffectNode } from './effect_node.js';

registerEffectNode("postprocess/Blur", {
    desc: "The image out of focus, the same everywhere. Use Mix to blur only a part of it",
    effect: "blur",
    properties: {size:4},
    options: {size:{min:0, max:40, step:0.1}}
});
