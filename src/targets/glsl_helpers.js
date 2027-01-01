import { EZShaderLib } from '../core/shaderlib.js';
import { getGemFacets } from './gem.js';

// Functions that some nodes call, for every dialect of GLSL. The ones of three_nodes.js do the same, so the patterns do not
// change with the target: a change here has to be done there too.
var GEM = getGemFacets();

function getFoldedNoise(name, value, result)
{
    return "float " + name + "(vec3 p, float octaves) {\n" +
        "      float sum = 0.0;\n" +
        "      float total = 0.0;\n" +
        "      float amplitude = 1.0;\n" +
        "      for (int i = 0; i < 6; i++) {\n" +
        "            if (float(i) >= octaves) break;\n" +
        "            sum += amplitude * " + value + ";\n" +
        "            total += amplitude;\n" +
        "            amplitude *= 0.5;\n" +
        "            p = p * 2.0 + 17.3;\n" +
        "      }\n" +
        "      return " + result + ";\n" +
        "}\n";
}

EZShaderLib.glsl_helpers = {

    // Sum of `octaves` of gradient noise, in 0..1
    fractalNoise: "vec3 noiseGradient(vec3 p) {\n" +
        "      p = fract(p * vec3(0.1031, 0.1030, 0.0973));\n" +
        "      p += dot(p, p.yxz + 33.33);\n" +
        "      return fract((p.xxy + p.yxx) * p.zyx) * 2.0 - 1.0;\n" +
        "}\n" +
        "float gradientNoise(vec3 p) {\n" +
        "      vec3 i = floor(p);\n" +
        "      vec3 f = fract(p);\n" +
        "      vec3 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);\n" +
        ["0.0", "1.0"].map(function(z){
            return "      float n" + z.charAt(0) + " = mix(" + ["0.0", "1.0"].map(function(y){
                return "mix(" + ["0.0", "1.0"].map(function(x){
                    var corner = "vec3(" + [x, y, z].join(", ") + ")";
                    return "dot(noiseGradient(i + " + corner + "), f - " + corner + ")";
                }).join(", ") + ", u.x)";
            }).join(",\n            ") + ", u.y);\n";
        }).join("") +
        "      return mix(n0, n1, u.z);\n" +
        "}\n" +
        "float fractalNoise(vec3 p, float octaves) {\n" +
        "      float sum = 0.0;\n" +
        "      float total = 0.0;\n" +
        "      float amplitude = 1.0;\n" +
        "      for (int i = 0; i < 6; i++) {\n" +
        "            if (float(i) >= octaves) break;\n" +
        "            sum += amplitude * gradientNoise(p);\n" +
        "            total += amplitude;\n" +
        "            amplitude *= 0.5;\n" +
        "            p = p * 2.0 + 17.3;\n" +
        "      }\n" +
        "      return clamp(0.5 + 0.9 * sum / total, 0.0, 1.0);\n" +
        "}\n",

    // The same with the noise folded where it is 0: bright ridges, like the ones of mountains. They need fractalNoise before
    ridgedNoise: getFoldedNoise("ridgedNoise", "pow(1.0 - min(abs(gradientNoise(p)) * 2.5, 1.0), 2.0)", "sum / total"),

    // and the opposite: round clouds with dark creases
    turbulentNoise: getFoldedNoise("turbulentNoise", "abs(gradientNoise(p))", "clamp(2.2 * sum / total, 0.0, 1.0)"),

    // x: distance to the nearest point, y: distance to the edge of the cell, z: random number of the cell
    voronoi: "vec3 voronoiHash(vec2 cell) {\n" +
        "      vec3 p = fract(cell.xyx * vec3(0.1031, 0.1030, 0.0973));\n" +
        "      p += dot(p, p.yzx + 33.33);\n" +
        "      return fract((p.xxy + p.yzz) * p.zyx);\n" +
        "}\n" +
        "vec2 voronoiPoint(vec2 cell, float time, float jitter) {\n" +
        "      return 0.5 + 0.5 * jitter * sin(time + 6.2831853 * voronoiHash(cell).xy);\n" +
        "}\n" +
        "vec3 voronoi(vec2 p, float time, float jitter) {\n" +
        "      vec2 cell = floor(p);\n" +
        "      vec2 f = fract(p);\n" +
        "      vec2 nearest = vec2(8.0);\n" +
        "      vec2 nearest_cell = vec2(0.0);\n" +
        "      for (int y = -1; y <= 1; y++)\n" +
        "      for (int x = -1; x <= 1; x++) {\n" +
        "            vec2 g = vec2(float(x), float(y));\n" +
        "            vec2 r = g + voronoiPoint(cell + g, time, jitter) - f;\n" +
        "            if (dot(r, r) < dot(nearest, nearest)) {\n" +
        "                  nearest = r;\n" +
        "                  nearest_cell = g;\n" +
        "            }\n" +
        "      }\n" +
        "      // https://iquilezles.org/articles/voronoilines/\n" +
        "      float edge = 8.0;\n" +
        "      for (int y = -2; y <= 2; y++)\n" +
        "      for (int x = -2; x <= 2; x++) {\n" +
        "            vec2 g = nearest_cell + vec2(float(x), float(y));\n" +
        "            vec2 r = g + voronoiPoint(cell + g, time, jitter) - f;\n" +
        "            vec2 side = r - nearest;\n" +
        "            if (dot(side, side) > 0.00001)\n" +
        "                  edge = min(edge, dot(0.5 * (nearest + r), normalize(side)));\n" +
        "      }\n" +
        "      return vec3(length(nearest), edge, voronoiHash(cell + nearest_cell).z);\n" +
        "}\n",

    // The same with a solid pattern. The distance to the edge is only approximate: the exact one needs 125 cells more
    voronoi3: "vec3 voronoi3Hash(vec3 cell) {\n" +
        "      vec3 p = fract(cell * vec3(0.1031, 0.1030, 0.0973));\n" +
        "      p += dot(p, p.yxz + 33.33);\n" +
        "      return fract((p.xxy + p.yxx) * p.zyx);\n" +
        "}\n" +
        "vec3 voronoi3(vec3 p, float time, float jitter) {\n" +
        "      vec3 cell = floor(p);\n" +
        "      vec3 f = fract(p);\n" +
        "      float nearest = 8.0;\n" +
        "      float second = 8.0;\n" +
        "      vec3 nearest_cell = vec3(0.0);\n" +
        "      for (int z = -1; z <= 1; z++)\n" +
        "      for (int y = -1; y <= 1; y++)\n" +
        "      for (int x = -1; x <= 1; x++) {\n" +
        "            vec3 g = vec3(float(x), float(y), float(z));\n" +
        "            vec3 hash = voronoi3Hash(cell + g);\n" +
        "            float d = length(g + 0.5 + 0.5 * jitter * sin(time + 6.2831853 * hash) - f);\n" +
        "            if (d < nearest) {\n" +
        "                  second = nearest;\n" +
        "                  nearest = d;\n" +
        "                  nearest_cell = g;\n" +
        "            } else {\n" +
        "                  second = min(second, d);\n" +
        "            }\n" +
        "      }\n" +
        "      // not inside of the loop: with Direct3D, that WebGL uses in Windows, the sum is 0 there\n" +
        "      float number = fract(dot(voronoi3Hash(cell + nearest_cell), vec3(1.0)));\n" +
        "      return vec3(nearest, 0.5 * (second - nearest), number);\n" +
        "}\n",

    // Sum of waves that are sharper at the top, each one smaller than the one before and in another direction. Each one also moves the
    // place where the next ones are read, by `pull`, so the small ones gather around the large ones. dp_dx and dp_dy are how much that
    // place changes with p: with them the slope is exact.
    // With `variation` each wave also changes its size and its rhythm from place to place, along `side` and across it, a direction
    // of its own. So they do not meet again in the same way, and no pattern is seen from far.
    // x: height in 0..1, yz: how much it changes with p, w: 1 in the crests
    waves: "vec4 waves(vec2 p, float time, float count, float direction, float spread, float sharpness, float pull, float detail, float variation) {\n" +
        "      vec2 dp_dx = vec2(1.0, 0.0);\n" +
        "      vec2 dp_dy = vec2(0.0, 1.0);\n" +
        "      vec4 sum = vec4(0.0);\n" +
        "      float total = 0.0;\n" +
        "      float frequency = 1.0;\n" +
        "      float weight = 1.0;\n" +
        "      for (int i = 0; i < 32; i++) {\n" +
        "            if (float(i) >= count) break;\n" +
        "            float angle = direction + spread * (fract(float(i) * 0.618034 + 0.5) * 2.0 - 1.0);\n" +
        "            vec2 dir = vec2(cos(angle), sin(angle));\n" +
        "            vec2 side = vec2(cos(float(i) * 2.4), sin(float(i) * 2.4));\n" +
        "            vec2 across = vec2(-side.y, side.x) * 0.23 * frequency;\n" +
        "            side *= 0.17 * frequency;\n" +
        "            vec2 place = vec2(dot(side, p), dot(across, p)) + float(i) * vec2(5.3, 3.7);\n" +
        "            vec2 ps = sin(place);\n" +
        "            vec2 pc = cos(place);\n" +
        "            vec2 drift_x = vec2(dot(side, dp_dx), dot(across, dp_dx));\n" +
        "            vec2 drift_y = vec2(dot(side, dp_dy), dot(across, dp_dy));\n" +
        "            float size = 1.0 + 0.7 * variation * ps.x * ps.y;\n" +
        "            float phase = dot(dir, p) * frequency - time * sqrt(frequency) + float(i) * 2.4 + 2.0 * variation * (pc.x + pc.y);\n" +
        "            float s = sin(phase);\n" +
        "            float c = cos(phase);\n" +
        "            float shape = weight * size * exp(sharpness * (s - 1.0));\n" +
        "            float bend = shape * (sharpness * c * c - s);\n" +
        "            vec2 slope = frequency * vec2(dot(dir, dp_dx), dot(dir, dp_dy)) - 2.0 * variation * vec2(dot(ps, drift_x), dot(ps, drift_y));\n" +
        "            vec2 growth = shape / size * 0.7 * variation * vec2(dot(pc * ps.yx, drift_x), dot(pc * ps.yx, drift_y));\n" +
        "            sum += vec4(shape, sharpness * c * shape * slope + growth, -bend);\n" +
        "            p -= dir * pull * c * shape;\n" +
        "            dp_dx -= dir * pull * (bend * slope.x + c * growth.x);\n" +
        "            dp_dy -= dir * pull * (bend * slope.y + c * growth.y);\n" +
        "            total += weight;\n" +
        "            frequency *= 1.18;\n" +
        "            weight *= detail;\n" +
        "      }\n" +
        "      sum /= total;\n" +
        "      return vec4(sum.xyz, clamp(sum.w, 0.0, 1.0));\n" +
        "}\n",

    // Follows the light inside of a brilliant cut, until it leaves: gives its direction there. The sides are the ones of the mesh gem
    traceGem: "void lookGem(vec3 facet, float distance, vec3 place, vec3 inside, inout float near, inout vec3 side) {\n" +
        "      float speed = dot(facet, inside);\n" +
        "      float far = (distance - dot(facet, place)) / max(speed, 0.00001);\n" +
        "      if (speed > 0.00001 && far < near) {\n" +
        "            near = far;\n" +
        "            side = facet;\n" +
        "      }\n" +
        "}\n" +
        "vec2 turnGem(vec2 a, float x, float y) { return vec2(a.x * x - a.y * y, a.x * y + a.y * x); }\n" +
        "vec3 traceGem(vec3 start, vec3 ray, vec3 normal, float index, float bounces) {\n" +
        "      vec3 place = start;\n" +
        "      vec3 inside = refract(ray, normal, 1.0 / index);\n" +
        "      vec3 result = vec3(0.0);\n" +
        "      for (int j = 0; j < 12; j++) {\n" +
        "            if (float(j) >= bounces) break;\n" +
        "            float near = 10.0;\n" +
        "            vec3 side = vec3(0.0, 1.0, 0.0);\n" +
        "            lookGem(vec3(0.0, 1.0, 0.0), " + GEM.table + ", place, inside, near, side);\n" +
        "            vec2 around = vec2(1.0, 0.0);\n" +
        "            vec2 flat_side;\n" +
        "            for (int i = 0; i < 8; i++) {\n" +
        GEM.facets.map(function(facet){
            return "                  flat_side = turnGem(around, " + facet[0] + ", " + facet[1] + ") * " + facet[2] + ";\n" +
                "                  lookGem(vec3(flat_side.x, " + facet[3] + ", flat_side.y), " + facet[4] + ", place, inside, near, side);\n";
        }).join("") +
        "                  around = turnGem(around, " + GEM.turn.join(", ") + ");\n" +
        "            }\n" +
        "            place += inside * near;\n" +
        "            result = refract(inside, -side, index);\n" +
        "            if (dot(result, result) > 0.0) break;\n" +
        "            inside = reflect(inside, side);\n" +
        "            result = inside;\n" + 
        "      }\n" +
        "      return result;\n" +
        "}\n"
};
