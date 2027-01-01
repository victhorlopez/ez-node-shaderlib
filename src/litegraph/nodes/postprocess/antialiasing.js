import { registerEffectNode } from './effect_node.js';

registerEffectNode("postprocess/Antialiasing", {
    desc: "Makes the edges smooth. FXAA is faster, and SMAA keeps the details better",
    effect: "antialiasing",
    moment: "Antialiasing",
    properties: {mode:"FXAA"},
    options: {mode:{multichoice:["FXAA", "SMAA"]}}
});
