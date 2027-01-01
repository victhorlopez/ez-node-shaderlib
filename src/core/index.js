// Everything that assembles the code of the shaders. It works without litegraph and without a page.
// The pieces and the targets add themselves to EZShaderLib, so the ones that nobody names are also imported here.
export { EZShaderLib } from './shaderlib.js';
export { CodePiece } from './code_piece.js';
export { ShaderCode } from './shader_code.js';
import './material_call.js';
export { ShaderConstructor } from './shader_constructor.js';
import './pieces/1param_func.js';
import './pieces/2param_func.js';
import './pieces/3param_func.js';
export { PConstant } from './pieces/constant_piece.js';
export { PCameraToPixelWS } from './pieces/coordinates/camera_to_pixel_ws_piece.js';
export { PDepth } from './pieces/coordinates/depth_piece.js';
export { PNormalLocal } from './pieces/coordinates/normal_local_piece.js';
export { PPixelNormalWS } from './pieces/coordinates/pixel_normal_ws_piece.js';
export { PReflected } from './pieces/coordinates/reflected_vector_piece.js';
export { PScreenPosition } from './pieces/coordinates/screen_position_piece.js';
export { PUVs } from './pieces/coordinates/uvs_piece.js';
export { PVecToVec } from './pieces/coordinates/vec_to_vec_piece.js';
export { PVertexPosLocal } from './pieces/coordinates/vertex_pos_local_piece.js';
export { PVertexPosWS } from './pieces/coordinates/vertex_pos_ws_piece.js';
export { PFrameTime } from './pieces/frame_time_piece.js';
export { PIf } from './pieces/if_piece.js';
export { PInstanceID } from './pieces/instance_id_piece.js';
import './pieces/operation.js';
export { PFresnel } from './pieces/operations/fresnel_piece.js';
export { PPanner } from './pieces/operations/panner_piece.js';
export { PProcedural } from './pieces/procedural/procedural_piece.js';
export { PFormula } from './pieces/formula_piece.js';
export { PTextureSampleCube } from './pieces/textures/texture_sample_cube_piece.js';
export { PTextureSample } from './pieces/textures/texture_sample_piece.js';
export { PTime } from './pieces/time_piece.js';
import '../targets/glsl_helpers.js';
import '../targets/glsl.js';
import '../targets/webgl.js';
import '../targets/three.js';
import '../targets/three_nodes.js';

import { EZShaderLib } from './shaderlib.js';
import { CodePiece } from './code_piece.js';
import { ShaderCode } from './shader_code.js';
import { ShaderConstructor } from './shader_constructor.js';

Object.assign(EZShaderLib, { CodePiece, ShaderCode, ShaderConstructor });
