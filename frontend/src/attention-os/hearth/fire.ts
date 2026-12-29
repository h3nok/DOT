/**
 * The fire itself: one fragment shader on one strip of canvas. It is deterministic (the same seed always
 * burns the same way, L1) and modelled on how a real fire behaves: hot gas speeds up as it rises, so its
 * shapes draw out with height; it folds into thin bright sheets; it tears into tongues and shreds; and it
 * is thinnest, and reddest, where it is coolest. On paper the cool gas is denser, or it would turn to mauve.
 */
const VERTEX = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";

const FRAGMENT = `precision highp float;
uniform vec2 size; uniform float time, heat, seed, paper;
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}
const mat2 turn=mat2(.8,.6,-.6,.8);
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*noise(p);p=turn*p*2.02+9.7;a*=.46;}return s*1.06;}
// Thin bright sheets: where the noise folds.
float sheets(vec2 p){float a=.55,s=0.;for(int i=0;i<4;i++){float n=1.-abs(2.*noise(p)-1.);s+=a*n*n;p=turn*p*2.1+4.3;a*=.5;}return s;}
void main(){
  vec2 at=gl_FragCoord.xy/size.y;
  float y=at.y,x=at.x+seed*13.;
  // Hot gas speeds up as it rises, so its shapes draw out with height: the way up is measured in travel time.
  float rise=sqrt(y+.012)*2.;
  // No faster than this: the flicker of the reds stays inside WCAG 2.3.1's flash limits (ADR-0069).
  float t=time*1.6;
  vec2 p=vec2(x*4.8,rise*1.9-t);
  vec2 sway=vec2(fbm(p*.7+vec2(0.,-t*.12)),fbm(p*.7+vec2(5.2,1.3)))-.47;
  p+=sway*vec2(2.6*smoothstep(0.,.7,y)+.4,.7);
  float along=abs(gl_FragCoord.x/size.x-.5);
  float stand=smoothstep(.3,.7,fbm(vec2(x*.9,time*.17)));
  float lane=x*4.6+sway.x*1.5*smoothstep(0.,.5,y);
  float tongue=pow(noise(vec2(lane,time*.63)),1.6)*.75+pow(noise(vec2(lane*2.3+4.,time*.95)),2.)*.45;
  float tall=heat*(.13+.2*stand+(.25+.85*stand)*tongue)*(1.-.62*smoothstep(.16,.5,along));
  float up=y/max(tall,.02);
  float body=fbm(p);
  float fold=sheets(p*vec2(1.15,.62)+sway*1.3);
  // Fuel is solid at the bed and torn into sheets, then shreds, above it.
  float root=1.-smoothstep(0.,.3,up);
  float fire=body*1.2+fold*.55*smoothstep(0.,.45,up)-.1-up*.8+root*.16;
  float edge=smoothstep(.0,.07,fire);
  float hot=clamp(fire*1.15*(.55+.75*fold),0.,1.);
  hot=clamp(hot+root*(fold-.35)*.5,0.,1.);
  vec3 c=mix(mix(vec3(.78,.12,.015),vec3(.9,.25,.02),paper),mix(vec3(1.,.36,.03),vec3(1.,.42,.04),paper),smoothstep(.02,.22,hot));
  c=mix(c,vec3(1.,.62,.12),smoothstep(.2,.46,hot));
  c=mix(c,vec3(1.,.86,.42),smoothstep(.44,.72,hot));
  c=mix(c,vec3(1.,.97,.82),smoothstep(.72,1.,hot));
  // Gas is thin where it is cool, so the page shows through its edges.
  float a=edge*mix(mix(.58,.84,paper),1.,smoothstep(.05,.4,hot))*smoothstep(0.,.1,heat);
  // The light it throws just around itself.
  float halo=smoothstep(-.42,.03,fire);halo*=halo*mix(.26,.2,paper)*heat;
  c=mix(vec3(1.,.42,.06),c,a/max(a+halo*(1.-a),.001));
  a+=halo*(1.-a);
  a*=1.-smoothstep(.78,1.,y);
  // Sparks ride the same draught as short bright streaks.
  vec2 g=vec2((at.x+sway.x*.22)*9.,rise*3.-time*1.25);
  vec2 cell=floor(g);
  vec2 q=(fract(g)-vec2(.2+.6*hash(cell+7.7),.2+.6*hash(cell+3.1)))*vec2(1.,.42);
  float spark=step(.86,hash(cell+seed+1.7))*smoothstep(.045,.012,length(q))*heat*(1.-smoothstep(.55,1.,y))*(1.-smoothstep(.3,.5,along));
  c=mix(c,vec3(1.,.55,.12),spark*(1.-a));
  a=max(a,spark*.95);
  gl_FragColor=vec4(c*a,a);
}`;

export interface Fire {
  draw(seconds: number, heat: number): void;
  end(): void;
}

/** No graphics chip behind the canvas: the processor would draw every pixel of every frame. */
export function drawnByProcessor(gl: WebGLRenderingContext): boolean {
  const named = gl.getExtension("WEBGL_debug_renderer_info");
  return /swiftshader|llvmpipe|softpipe|software|basic render/i.test(String(gl.getParameter(named ? named.UNMASKED_RENDERER_WEBGL : gl.RENDERER)));
}

/**
 * Light a canvas, over paper or over the dark. Returns null where WebGL is unavailable, and where the
 * browser would have to draw it on the processor: there the fire would slow the reader's whole machine,
 * and make the way into a chapter wait. The embers alone then remain.
 */
export function lightFire(canvas: HTMLCanvasElement, { seed, paper }: { seed: number; paper: boolean }): Fire | null {
  const gl = canvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: "low-power", failIfMajorPerformanceCaveat: true });
  if (!gl) return null;
  // Read here, used here: the answer never leaves the page (L9).
  if (drawnByProcessor(gl)) { gl.getExtension("WEBGL_lose_context")?.loseContext(); return null; }
  const program = gl.createProgram();
  for (const [kind, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const shader = gl.createShader(kind);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const corner = gl.getAttribLocation(program, "p");
  gl.enableVertexAttribArray(corner);
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
  const uniform = (name: string) => gl.getUniformLocation(program, name);
  gl.uniform1f(uniform("paper"), paper ? 1 : 0);
  gl.uniform1f(uniform("seed"), seed);
  const [size, time, heated] = [uniform("size"), uniform("time"), uniform("heat")];
  return {
    draw(seconds, heat) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(size, canvas.width, canvas.height);
      gl.uniform1f(time, seconds);
      gl.uniform1f(heated, heat);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    end() { gl.getExtension("WEBGL_lose_context")?.loseContext(); },
  };
}

/** How hot the bed is at a moment of its one burn: it catches fast, holds, and dies down slowly to nothing. */
export function heatAt(elapsed: number, seconds: number): number {
  const ease = (from: number, to: number) => {
    const t = Math.min(1, Math.max(0, (elapsed - from) / (to - from)));
    return t * t * (3 - 2 * t);
  };
  return ease(0, seconds * .18) * (1 - ease(seconds * .42, seconds));
}
