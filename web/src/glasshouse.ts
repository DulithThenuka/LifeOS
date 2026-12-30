import { worldAt, type Season, type Sky } from "./gardenWorld";

// Paint once per change of light, season or garden tier. Movement is composited separately.
export function paintHouse(canvas: HTMLCanvasElement, branches: HTMLCanvasElement, sky: Sky, season: Season, xp: number) {
  let c = canvas.getContext("2d");
  if (!c) return;
  let seed = 405;
  const r = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  const night = sky === "Night", rain = sky === "Rain", day = sky === "Day";
  const snow = season === "Winter", world = worldAt(xp);
  const foliage = {
    Spring: ["#ffe4c1","#ff9f9c","#cb6281","#8a4874"],
    Summer: ["#e9ef9c","#a0cc74","#549976","#287270"],
    Autumn: ["#ffda86","#ff9452","#c04d3b","#823054"],
    Winter: ["#fff9ed","#c5e5ec","#809fc9","#516991"],
  }[season];
  type Paint = string | CanvasGradient;
  function gradient(a:number,b:number,...colors:string[]){
    const g=c!.createLinearGradient(0,a,0,b);
    colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));
    return g;
  }
  function dot(x:number,y:number,w:number,h:number,color:Paint,turn=0){
    c!.beginPath(); c!.ellipse(x,y,w,h,turn,0,Math.PI*2); c!.fillStyle=color;c!.fill();
  }
  function line(x:number,y:number,X:number,Y:number,color:Paint,width=1){
    c!.beginPath();c!.moveTo(x,y);c!.lineTo(X,Y);c!.strokeStyle=color;c!.lineWidth=width;c!.stroke();
  }
  function halo(x:number,y:number,size:number,color:string){
    const glow=c!.createRadialGradient(x,y,0,x,y,size);
    glow.addColorStop(0,color+"df");glow.addColorStop(1,color+"00");
    dot(x,y,size,size,glow);
  }
  function bed(x:number,y:number,w:number,h:number,colors:string[],n:number){
    for(let j=0;j<n;j++){
      const a=r()*6.28,d=Math.sqrt(r()),u=Math.cos(a)*d,v=Math.sin(a)*d;
      const s=(.03+r()*.095)*w;
      dot(x+w*u,y+h*v,s,s*.67,colors[Math.min(colors.length-1,Math.floor((.36+v*.33+r()*.29)*colors.length))],r()-.5);
    }
  }
  c.setTransform(canvas.width/1600,0,0,canvas.height/900,0,0);
  c.fillStyle=gradient(0,490,...(night?["#121033","#3c4584","#a789bd"]:rain?["#364d6b","#829cab","#edd9c6"]:day?["#50a0cb","#a9e6eb","#fff5ca"]:["#786aab","#ee9ca2","#ffde9c","#ffefc6"]));
  c.fillRect(0,0,1600,900);
  for(let i=0;i<115;i++){
    const x=r()*1600,y=r()*380;
    if(night)dot(x,y,1.4,1.4,"#fff9dabb");
    else dot(x,y,24+r()*145,r()*9,"#fff6de1c");
  }
  if(!rain){
    halo(748,278,night?145:310,night?"#d9edff":"#ffe598");
    dot(748,278,49*1600*canvas.clientHeight/(900*Math.max(1,canvas.clientWidth)),49,night?"#ebfbff":"#fffbd7");
  }
  for(let j=0;j<3;j++){
    const color=(night?["#655882","#3a476e","#19334b"]:["#bd8899","#807a92","#456778"])[j];
    for(let x=0;x<1600;x+=2){
      const y=315+j*52+49*Math.sin(x*.006-3+j*.7)+12*Math.cos(x*.023+j)+5*r();
      c.fillStyle=color;c.fillRect(x,y,2,560-y);
      if(j>0)line(x,y,x,y-r()*r()*36,color,2);
    }
  }
  c.fillStyle=gradient(452,740,night?"#9084af":"#ffdab2",day?"#4ba9b2":"#37717b","#142f44");c.fillRect(0,452,1600,448);
  for(let i=0;i<450;i++){
    const x=r()*1600,y=455+r()*210;
    dot(x,y,3+r()*40,.3+r(),Math.abs(x-748)<r()*(y-360)?"#fff5ccab":"#edf6ff30");
  }
  function tree(x:number,y:number,k:number){
    c!.save();c!.translate(x,y);c!.scale(k,k);
    for(let i=0;i<10;i++){
      const X=r()*260-130,Y=-140-r()*92;
      line(0,0,X*.26,-106,"#312d46",14);
      line(X*.26,-106,X,Y,"#312d46",6);
      bed(X,Y,65,45,foliage,160);
    }
    c!.restore();
  }
  if(world.orchard)for(let j=0;j<4;j++)tree(405+j*55,469,.33+j*.04);
  for(const side of [0,1]){
    const x=side?1320:136;
    dot(x,533,side?490:407,69,"#25525a");
    for(let i=0;i<32;i++){
      const X=x+r()*490-245;
      dot(X,466-r()*45,12+r()*22,69+r()*100,i%2?"#24545b":"#366860");
    }
  }
  // Brass-framed conservatory with a glazed central dome.
  const iron="#26374b", gold="#ffdf99";
  c.save();c.translate(1080,502);
  c.fillStyle=gradient(-230,0,night?"#8cb3d7":"#fff4bb","#73a8a8","#eac27e");
  c.beginPath();c.moveTo(-192,0);c.lineTo(-192,-89);c.lineTo(-99,-142);
  c.arc(0,-142,99,Math.PI,2*Math.PI);c.lineTo(192,-89);c.lineTo(192,0);c.closePath();
  c.fill();c.strokeStyle=iron;c.lineWidth=5;c.stroke();
  for(let i=-8;i<=8;i++){
    const x=i*23,top=Math.abs(i)<5?-142:-140+(Math.abs(i)-4)*12;
    if(i%2===0)dot(x+10,-30,12,25+r()*32,"#2e625cb5");
    line(x,top,x,0,iron,3);
    line(x+3,top,x+3,0,gold);
  }
  for(let i=1;i<=4;i++){
    c.beginPath();c.ellipse(0,-142,i*24.75,99,0,Math.PI,2*Math.PI);c.lineWidth=3;c.stroke();
  }
  for(const y of [-143,-90,-30,0])line(y===-143?-104:-192,y,y===-143?104:192,y,iron,6);
  line(0,-242,0,-272,iron,4);dot(0,-270,6,6,gold);
  c.fillStyle=iron;c.fillRect(-27,-67,54,67);dot(0,-66,27,27,iron);
  for(const x of [-15,15]){
    line(x,-66,x,0,gold,2);halo(x,-37,56,"#ffaf49");dot(x,-41,3,8,"#fff9b1");
  }
  c.restore();
  for(let j=0;j<8;j++)dot(1080-j*12,505+j*7,203+j*6,7,j%2?"#ad9578":"#675a61");
  for(const x of [369,1374])tree(x,516,.92);
  if(world.lilies)for(let i=0;i<38;i++){
    const x=440+r()*460,y=555+r()*60;
    dot(x,y,23,5,"#27625c");
    for(let j=-2;j<=2;j++)dot(x+j*3,y-6,3,8,j%2?"#ff98b4":"#fff1cf",j*.6);
  }
  const lawn=gradient(528,900,snow?"#b7cedc":"#548c68","#184951","#071829");
  for(let x=0;x<1600;x++){
    const y=630-95*Math.pow(Math.abs(x-800)/800,2)+8*Math.sin(x/57);
    line(x,y-r()*13,x,900,lawn,2);
  }
  for(let i=0;i<3900;i++){
    const x=r()*1600,y=555+340*r(),edge=Math.abs(x-800)/800;
    if(y<642-edge*edge*90)continue;
    line(x,y,x+10*r()-5,y-r()*29,i%2?"#9ee48545":"#419d9850",2);
    if(edge>.7||r()<.045)dot(x,y-15,1+3*r(),3,foliage[i%4],r());
  }
  c.fillStyle=night?"#10154075":rain?"#25385259":"#2514320d";
  c.fillRect(0,0,1600,900);
  for(const x of [885,1275,...(world.lanterns?[180,333,478,1122,1267,1420]:[])]){
    const y=x===885||x===1275?489:620;
    line(x,y,x,y-51,iron,4);halo(x,y-44,58,"#ffac45");
    dot(x,y-44,7,11,"#fff5bb");line(x-10,y-55,x+10,y-55,iron,4);
  }

  c=branches.getContext("2d");
  if (!c) return;
  c.setTransform(branches.width/1600,0,0,branches.height/900,0,0);
  c.clearRect(0,0,1600,900);
  c.save();
  for(const x of [5,1595]){
    tree(x,660,2.67);
    for(let j=0;j<32;j++){
      const X=x+(x? -1:1)*r()*444,Y=r()*108;
      bed(X,Y,94,65,foliage,135);
      for(let k=0;k<12;k++)dot(X+r()*7,Y+k*10,5,7,foliage[k%4]);
    }
  }

  c.globalCompositeOperation="source-atop";
  c.fillStyle=night?"#10154075":rain?"#25385259":"#2514320d";
  c.fillRect(0,0,1600,900);
  c.restore();
}
