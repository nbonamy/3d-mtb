// The same valley panorama, canopy, trail and bike surfaces as light.js.
// The engine supplies the shadow atlas, relief and shared texture bindings.
export const skyWGSL = /* wgsl */ `
fn atmosphere(d: vec3f, air: vec3f) -> vec3f {
  let x = atan2(d.x, -d.z);
  let y = asin(clamp(d.y, -1.0, 1.0));
  let uv = vec2f(.518 + sin(x * 1.03) * .474, .442 + .94 * y);
  var c = textureSample(panorama, panoramaSampler, uv).rgb;
  c = mix(c, vec3f(.41, .54, .61), .38 * (1.0 - smoothstep(.0, .48, uv.y)));
  c = mix(vec3f(.20, .29, .32), c, smoothstep(.01, .17, uv.y));
  c = mix(c, vec3f(.12, .34, .64), smoothstep(.92, 1.08, uv.y));
  let sp = max(.0, dot(u.solar, d));
  return c + vec3f(1, .72, .38) * (.14 * pow(sp, 8.0) + .71 * pow(sp, 57.0) + 1.6 * pow(sp, 530.0));
}
`

export const wgsl = /* wgsl */ `
fn lightUV(p: vec3f) -> vec2f {
  return vec2f((512.0 + 10.0 * (p.x + .147 * p.z - .733 * p.y)) / 1024.0,
               (128.0 + 5.5 * (-p.z - 1.818 * p.y)) / 8192.0);
}

fn shadeSurface(id: u32, p: vec3f, n: vec3f, eye: vec3f, tint: vec3f, coord: vec2f) -> vec4f {
  if (id == 22u) { return vec4f(tint, 1); }
  var uv = coord;
  let dist = length(u.cameraPosition - p);
  let st = lightUV(p);
  var daylight = sunVisibility(p, n);
  var facing = max(0.0, dot(n, u.sun));
  let scatter = pow(max(0.0, dot(-eye, u.sun)), 6.0);
  var a = tint;
  var skyLight = .63 + .37 * n.y;
  if (id == 18u) {
    let stem = textureSample(uMeadow, uMeadowSampler, uv);
    if (stem.a < .21) { discard; }
    a *= stem.rgb * stem.rgb * mix(.17, 1.14, 1.0 - uv.y);
    facing = .61 + scatter * .62;
    skyLight = 1.0;
  } else if (id == 10u) {
    let leaf = textureSample(cutoutMap, cutoutMapSampler, uv);
    uv.y = 1.0 - uv.y;
    if (uv.y < .5 && uv.x > .25 && uv.x < .5 && uv.y > .31 && abs(uv.x - .375) > .024) { discard; }
    if (leaf.a < .52 || (uv.y > .5 && leaf.b > .16)) { discard; }
    if (uv.y < .5) {
      let needle = textureSample(uBark, uBarkSampler, uv * vec2f(12, 17)).g;
      if (leaf.a < .48 + needle * .59) { discard; }
      a *= .69 + needle;
    }
    a *= leaf.rgb * 1.09 * leaf.a;
    if (uv.y > .5) {
      let blade = textureSample(uBark, uBarkSampler, uv * vec2f(4, .5)).g;
      if (leaf.a < .62 + .49 * blade) { discard; }
      a *= .52 + blade;
    }
    a *= mix(.32, 1.0, smoothstep(.0, .65, 1.0 - fract(uv.y * 2.0)));
    facing = .75 + .52 * scatter;
    skyLight = 1.0;
    daylight = .13 + .87 * daylight;
  } else if (id == 11u) {
    let q = p.xz;
    var dirt = textureSample(uGrain, uGrainSampler, q * .32).rgb;
    let dust = textureSample(uGrain, uGrainSampler, q * .091 + vec2f(.24, .76)).rgb;
    let moss = textureSample(uGrass, uGrassSampler, q * .72).rgb;
    let mottling = textureSample(uStone, uStoneSampler, q * .033).g - .45;
    let border = uv.x + (moss.g - .42) * .94 + mottling;
    let worn = 1.0 - smoothstep(.16, 1.33, abs(uv.y - .18) + mottling * .43);
    let rut = abs(uv.y - .44 + .137 * sin(q.y * .69) + .065 * sin(q.y * 1.7) + mottling * .11);
    let line = 1.0 - smoothstep(.03, .16, rut);
    dirt = mix(dirt, dust, .19 + .27 * worn);
    let path = dirt * dirt * (.47 + worn * .79 + mottling * .72 - .22 * line);
    let height = mix(dirt.r * .036 - line * .017, moss.g * .044, smoothstep(-.44, .32, border));
    let axis = relief(p, n, height);
    facing = max(.0, dot(axis, u.sun));
    skyLight *= .73 + .27 * max(.0, axis.y);
    let grass = moss * moss * vec3f(.7, 1, .69);
    a = mix(path, grass, smoothstep(-.4, .32, border));
    a *= 1.0 - .28 * smoothstep(.2, 2.0, border);
    if (tint.r < .999) {
      var rock = textureSample(uStone, uStoneSampler, vec2f(p.x, p.y + p.z) * .46).rgb;
      rock *= .37 + textureSample(uStone, uStoneSampler, vec2f(p.x, p.y + p.z) * .084).rgb;
      a = mix(a, rock * rock * vec3f(.69, .62, .56), 1.0 - smoothstep(.0, .97, tint.r + mottling));
    }
    let nearBike = (q - u.cameraPosition.xz) * vec2f(1.7, .76);
    a *= .52 + .48 * smoothstep(.25, 1.35, length(nearBike));
  } else if (id == 12u) {
    let g = textureSample(uBark, uBarkSampler, uv * vec2f(1, .47)).rgb;
    a *= g * g * 7.0;
    facing = max(.0, dot(u.sun, relief(p, n, g.r * .033)));
  } else if (id == 13u) {
    let ink = textureSample(uPrint, uPrintSampler, uv).rgb;
    a *= ink * ink;
    daylight = .6 + .4 * daylight;
    facing = .72;
  } else if (id == 14u) {
    let w = n * n;
    let rock = textureSample(uStone, uStoneSampler, p.xz * .58).rgb * w.y +
               textureSample(uStone, uStoneSampler, p.xy * .58).rgb * w.z +
               textureSample(uStone, uStoneSampler, p.yz * .58).rgb * w.x;
    a *= rock * rock * 3.1;
    facing = max(.0, dot(u.sun, relief(p, n, rock.r * .018)));
  } else if (id == 21u) {
    let foam = textureSample(uStone, uStoneSampler, p.xz * vec2f(.042, .25)).r;
    let waves = textureSample(uGrain, uGrainSampler, p.xz * vec2f(.21, 1.3)).r;
    a = mix(vec3f(.005, .057, .086), vec3f(.35, .68, .74), smoothstep(.94, 1.36, foam + waves * .78));
    facing = .35;
  } else if (id == 15u || id == 19u || id == 20u) {
    let q = select(uv, p.xz, id == 15u);
    let joint = smoothstep(.015, .05, abs(fract(q.y * 4.0) - .5));
    if (id == 15u && abs(p.x) > 2.0) {
      a = textureSample(uGrass, uGrassSampler, p.xz * .32).rgb;
      a *= a;
    } else {
      let plank = floor(q.y * 4.0 + .5);
      let v = fract(q.y * 4.0 + .5);
      let grain = textureSample(uBark, uBarkSampler, vec2f(q.y * 2.0 + .042 * sin(3.0 * q.x), q.x * .102)).r;
      let nail = length(vec2f(fract(q.x + .5) - .5, (v - .5) * .25));
      a *= mix(vec3f(.69, .78, .85), vec3f(1, .89, .71), hash(vec2f(plank, 1)));
      if (id == 20u) {
        let arrow = fract((q.y + abs(q.x - 3.1) * 1.5) * .25) * 4.0;
        if (q.x > 3.9 || q.x < 1.15) { a = vec3f(1, .139, .004); }
        if (q.x > 2.6 && q.x < 3.6 && (arrow < .36 || abs(arrow - 1.0) < .18)) {
          a = mix(a, vec3f(1, .94, .76), smoothstep(.15, .43, grain));
        }
      }
      if (id == 19u) {
        let arrow = -q.y - abs(q.x) * .71;
        if (abs(q.x) > 1.49) { a = vec3f(1, .139, .004); }
        if (abs(q.x) < .83 && arrow > .65 && arrow < 4.0 && (arrow - .65) % 1.42 < .29) {
          a = mix(a, vec3f(1, .94, .76), smoothstep(.15, .43, grain));
        }
      }
      a *= (.53 + .93 * grain) * (.16 + .84 * joint) * (.17 + .83 * smoothstep(.011, .016, nail));
      facing = max(.0, dot(relief(p, n, .003 * grain + .003 * joint), u.sun));
    }
  }
  if (id == 8u) { facing = .71; }
  if (id == 13u) {
    let fold = sin(uv.y * 112.0 + 2.0 * sin(uv.x * 21.0)) * .5 + sin(uv.y * 256.0 - uv.x * 3.0) * .25;
    a *= .79 + .16 * fold + .12 * textureSample(uStone, uStoneSampler, uv * vec2f(.52, 1.8)).r;
  }
  let warm = vec3f(1.56, 1.25, .78);
  var rgb = a * (vec3f(.195, .265, .368) * skyLight + warm * facing * daylight) * 1.32;
  if (id == 16u || id == 17u) {
    let rim = pow(1.0 - saturate(dot(n, eye)), 4.0);
    let h = normalize(eye + u.sun);
    if (id == 16u) {
      let r = reflect(-eye, n);
      var chrome = mix(vec3f(.19, .109, .056), vec3f(.036, .052, .044), smoothstep(-.47, .05, r.y));
      chrome = mix(chrome, vec3f(.54, .67, .91), smoothstep(.24, .51, r.y));
      let coat = .055 + max(a.r, max(a.g, a.b)) * .31;
      rgb += chrome * (coat + rim * .27) * mix(vec3f(1), normalize(a + .001), .53) * (.56 + .44 * daylight);
      rgb += warm * pow(max(0.0, dot(h, n)), 95.0) * (.055 + .81 * daylight);
    } else {
      let fabric = textureSample(uBark, uBarkSampler, uv * vec2f(.65, .39)).r;
      let weave = textureSample(uGrain, uGrainSampler, uv * vec2f(.36, .49)).g;
      rgb *= .42 + fabric * .87 + weave * .57;
      rgb += vec3f(.41, .5, .61) * (.10 * rim + .008 * max(n.y, 0.0));
      rgb += warm * pow(max(0.0, dot(h, n)), 9.0) * daylight * .018;
    }
    return vec4f(rgb, 1);
  }
  let fog = 1.0 - exp(-dist * .011);
  rgb = mix(rgb, vec3f(.235, .377, .49), fog * fog);
  let start = lightUV(u.cameraPosition);
  let ray = (st - start) * min(1.0, 24.0 / dist);
  var beams = 0.0;
  for (var j = 0; j < 12; j++) {
    beams += textureSampleLevel(uShade, uShadeSampler, start + ray * ((f32(j) + .5) / 12.0), 0).r;
  }
  let light = beams / 12.0;
  let glow = (.024 + .31 * scatter) * light + .006 * scatter;
  rgb += vec3f(1, .81, .49) * (glow / (1.0 + 10.0 * glow)) * smoothstep(.0, 22.0, dist);
  return vec4f(rgb, 1);
}
`
