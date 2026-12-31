export const skyVertex = `
varying vec3 v;
void main(){
 v=position;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`;
export const skyFragment = `
varying vec3 v;
uniform vec3 zenith,horizon,sun,glow;
uniform float night,rain,clock;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){
 vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
void main(){
 vec3 d=normalize(v);
 float a=distance(d,sun);
 vec3 col=mix(horizon,zenith,smoothstep(-.04,.37,d.y));
 vec2 cloud=d.xy*vec2(7.,35.)+vec2(clock*.027,0.);
 float n=noise(cloud)*.6+noise(cloud*2.4)*.28+noise(cloud*5.)*.12;
 col=mix(col,horizon,.42*smoothstep(.48,.79,n));
 col+=glow*(.52*exp(-a*6.)+1.45*exp(-a*28.)+2.*(1.-smoothstep(.034,.036,a)))*(1.-rain);
 vec2 stars=d.xy*190.;
 col+=night*step(.993,hash(floor(stars)))*(1.-smoothstep(.05,.25,length(fract(stars)-.5)));
 gl_FragColor=vec4(col,1.);
 #include <colorspace_fragment>
}`;
export const lakeVertex = `
varying vec4 reflection;
varying vec3 world;
uniform mat4 mirror;
void main(){
 vec4 p=modelMatrix*vec4(position,1.);
 world=p.xyz;
 reflection=mirror*p;
 gl_Position=projectionMatrix*viewMatrix*p;
}`;
export const lakeFragment = `
varying vec4 reflection;
varying vec3 world;
uniform sampler2D pool;
uniform float time,rain,night;
uniform vec3 glow,sun;
void main(){
 vec2 uv=reflection.xy/reflection.w*.5+.5;
 vec2 p=world.xz;
 float ripple=sin(p.y*18.+sin(p.x*3.+time)+time*1.3)+.54*sin(p.y*38.-p.x*4.-time*1.6)+.32*sin(p.y*77.+p.x*9.+time*2.);
 vec2 cell=p*2.;
 float phase=fract(time*.9+fract(dot(floor(cell),vec2(.413,.732))));
 float ring=length(fract(cell)-.5)-phase*.49;
 float drop=(1.-smoothstep(.0,.037,abs(ring)))*(1.-phase)*rain;
 uv+=vec2(.002,.006)*(ripple+drop*2.);
 vec3 col=texture2D(pool,clamp(uv,.002,.998)).rgb;
 vec3 ray=normalize(world-cameraPosition);
 float spark=pow(max(dot(reflect(ray,normalize(vec3(.04*sin(p.x*5.+p.y*14.+time),1.,ripple*.048))),sun),0.),360.);
 col=mix(col,vec3(.018,.12,.135)*(1.-.7*night),.27)+spark*glow*1.75*(1.-rain)+drop*.17;
 gl_FragColor=vec4(col,1.);
 #include <colorspace_fragment>
}`;
