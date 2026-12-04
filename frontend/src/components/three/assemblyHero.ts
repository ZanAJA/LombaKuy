import { Group, Mesh, MeshStandardMaterial, MeshPhysicalMaterial, CylinderGeometry, TorusGeometry, Vector3, Shape, ExtrudeGeometry, Color, Float32BufferAttribute, CatmullRomCurve3, TubeGeometry, DataTexture, RGBAFormat, RepeatWrapping } from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// Original Kompekan assembly rig. All components are procedural, with no external assets.
export function assemblyHero() {
 const root = new Group();
 root.name = "robotic-assembly";
 // Fine directional machining variation, deterministic and independent of assets.
 const grain=new Uint8Array(128*128*4);
 for(let y=0;y<128;y++)for(let x=0;x<128;x++){
  const p=(y*128+x)*4;const v=220+Math.round(18*Math.sin(y*2.37)+8*Math.sin(x*.17+y*8.1));
  grain[p]=grain[p+1]=grain[p+2]=v;grain[p+3]=255;
 }
 const machining=new DataTexture(grain,128,128,RGBAFormat);
 machining.wrapS=machining.wrapT=RepeatWrapping;machining.repeat.set(2,6);machining.needsUpdate=true;
 const white = new MeshPhysicalMaterial({color:0xf7f5ef,metalness:.14,roughness:.4,clearcoat:.18,clearcoatRoughness:.36});
 const panel = new MeshPhysicalMaterial({color:0x9bbec9,metalness:.42,roughness:.34,clearcoat:.2});
 const dark = new MeshStandardMaterial({color:0x1d2440,metalness:.65,roughness:.29});
 const alloy = new MeshStandardMaterial({color:0x9bbec9,metalness:.92,roughness:.3,roughnessMap:machining});
 const steel = new MeshPhysicalMaterial({color:0x1d2440,metalness:1,roughness:.38,roughnessMap:machining,clearcoat:.15});
 const jacket = new MeshStandardMaterial({color:0x9bbec9,metalness:.08,roughness:.48});
 const rubber = new MeshStandardMaterial({color:0x1d2440,roughness:.7});
 type Mat = MeshStandardMaterial;
 const box = (g:Group,w:number,h:number,d:number,x:number,y:number,z:number,m:Mat,r=.06) => {
  const o=new Mesh(new RoundedBoxGeometry(w,h,d,6,Math.min(r,w/3,h/3,d/3)),m);o.position.set(x,y,z);g.add(o);return o;
 };
 const disk = (g:Group,r:number,h:number,x:number,y:number,z:number,m:Mat) => {
  const o=new Mesh(new CylinderGeometry(r,r,h,64),m);o.rotation.x=Math.PI/2;o.position.set(x,y,z);g.add(o);return o;
 };
 const wire=(g:Group,points:number[][],radius:number,material:Mat)=>{
  const curve=new CatmullRomCurve3(points.map(p=>new Vector3(...p as [number,number,number])));
  const mesh=new Mesh(new TubeGeometry(curve,40,radius,10,false),material);g.add(mesh);return mesh;
 };
 const bolt=(g:Group,x:number,y:number,z:number,size=.035)=>{
  disk(g,size*1.35,.012,x,y,z,rubber);
  disk(g,size,.025,x,y,z+.014,alloy);
  const socket=new Mesh(new CylinderGeometry(size*.48,size*.48,.004,6),dark);
  socket.rotation.x=Math.PI/2;socket.position.set(x,y,z+.029);g.add(socket);
 };
 // Batch static subassemblies by finish, retaining each articulated transform.
 const batch=(g:Group)=>{
  const buckets=new Map<Mat,Mesh[]>();
  for(const child of [...g.children])if(child instanceof Mesh && !Array.isArray(child.material)){
   const material=child.material as Mat;
   buckets.set(material,[...(buckets.get(material)??[]),child]);
  }
  for(const [material,meshes] of buckets){
   const parts=meshes.map(mesh=>{mesh.updateMatrix();return (mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone()).applyMatrix4(mesh.matrix);});
   const geometry=mergeGeometries(parts);
   parts.forEach(p=>p.dispose());
   if(!geometry)continue;
   meshes.forEach(mesh=>{g.remove(mesh);mesh.geometry.dispose();});
   g.add(new Mesh(geometry,material));
  }
 };
 // The complete satin-silver pedestal exits through the bottom of the viewport.


 const liftMaterial=new MeshPhysicalMaterial({color:0xf7f5ef,metalness:.38,roughness:.48,clearcoat:.12,envMapIntensity:.55});
 const rimMaterial=liftMaterial.clone();rimMaterial.roughness=.4;
 const lift=new Group();lift.name="logo-lift";root.add(lift);
 const barrel=new Mesh(new CylinderGeometry(1.82,1.82,1,96),liftMaterial);
 barrel.position.y=-.77;lift.add(barrel);
 const cap=new Mesh(new CylinderGeometry(1.8,1.82,.045,96),rimMaterial);
 cap.position.y=.06;lift.add(cap);
 for(const y of [.055]) {
  const rim=new Mesh(new TorusGeometry(1.8,.023,12,96),rimMaterial);
  rim.rotation.x=Math.PI/2;rim.position.y=y;lift.add(rim);
 }
 // A fine vertical join makes rotation legible on the circular brushed shell.
 const seam=liftMaterial.clone();seam.color.set(0x9bbec9);seam.roughness=.42;
 const shellSeam=box(lift,.008,1,.006,0,0,1.822,seam,.002);
 const logoMaterial = new MeshPhysicalMaterial({color:0xffffff,vertexColors:true,metalness:.6,roughness:.24,clearcoat:.8});
 const contours = [
  [[7,24],[29,8],[29,72],[46,72],[60,88],[7,88]],
  [[35,47],[70,12],[88,12],[88,33],[80,25],[57,48],[49,56],[43,60],[35,67]],
  [[57,48],[93,88],[68,88],[43,60],[49,56]],
 ];
 const anchors=[[22,14],[76,12],[88,84]];
 const scale=.034;
 const anchorPositions=anchors.map(([x,y])=>new Vector3((x-50)*scale,(48-y)*scale-.02,0));
 const pieces=contours.map((points,index)=>{
  const g=new Group();g.name=`lk-piece-${index}`;root.add(g);
  const area=points.reduce((sum,p,k)=>{const q=points[(k+1)%points.length];return sum+p[0]*q[1]-q[0]*p[1];},0);
  const insetPoints=points.map((p,k)=>{
   const prev=points[(k+points.length-1)%points.length],next=points[(k+1)%points.length];
   const inward=(a:number[],b:number[])=>{const dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy);return [-dy/len*Math.sign(area),dx/len*Math.sign(area)];};
   const n1=inward(prev,p),n2=inward(p,next),factor=.55/(1+n1[0]*n2[0]+n1[1]*n2[1]);
   return [p[0]+(n1[0]+n2[0])*factor,p[1]+(n1[1]+n2[1])*factor];
  });
  const shape=new Shape();insetPoints.forEach(([x,y],j)=>{const px=(x-anchors[index][0])*scale,py=(anchors[index][1]-y)*scale;if(j===0)shape.moveTo(px,py);else shape.lineTo(px,py);});shape.closePath();
  const geo=new ExtrudeGeometry(shape,{depth:.36,bevelEnabled:true,bevelThickness:.014,bevelSize:.008,bevelSegments:5,steps:1});geo.translate(0,0,-.18);
  const pos=geo.getAttribute("position");const colors:number[]=[];
  const stops=[new Color(0x1d2440),new Color(0x1d2440),new Color(0x9bbec9),new Color(0xf7f5ef)];
  for(let j=0;j<pos.count;j++){const h=Math.max(0,Math.min(.999,(pos.getY(j)+anchorPositions[index].y+1.6)/3.1))*3;const c=stops[Math.floor(h)].clone().lerp(stops[Math.floor(h)+1],h%1);colors.push(c.r,c.g,c.b);}
  geo.setAttribute("color",new Float32BufferAttribute(colors,3));g.add(new Mesh(geo,logoMaterial));return g;
 });
 // Two-link servo arms, driven from an analytic elbow position and a tracked tool tip.
 function arm(index:number) {
  const g=new Group();g.name=`assembly-arm-${index+1}`;root.add(g);
  // A continuous structural spine runs from the shoulder beyond the viewport.
  // It travels with the rig, so entry/withdrawal never exposes a floating cut end.
  const mount=new Group();mount.name=`edge-mount-${index+1}`;g.add(mount);
  const spine=new Group();mount.add(spine);
  // Quiet monocoque support: a single shell and one fine edge reveal.
  box(spine,.76,1,.7,0,.5,-.1,white,.12);
  box(spine,.012,1,.012,.3,.5,.255,panel,.003);
  box(mount,1.03,.72,.85,0,.08,-.04,white,.18);
  const links=[new Group(),new Group()];
  links.forEach((link,j)=>{
   g.add(link);
   const width=j===0?1.08:.92;
   // Two clean cast shells separated by a hairline assembly seam.
   box(link,width,1.18,.86,0,.8,0,white,.16);
   // Narrow metallic necks between stepped, chamfered casing ends.
   box(link,width*.72,.16,.6,0,.2,0,alloy,.035);
   box(link,width*.72,.16,.6,0,1.4,0,alloy,.035);
   box(link,width*.92,.18,.8,0,.31,0,white,.065);
   box(link,width*.92,.18,.8,0,1.29,0,white,.065);
   box(link,.012,.82,.014,width*.32,.8,.434,panel,.003);
   box(link,width*.7,.008,.008,0,.37,.435,panel,.002);
   if(j===0){
    // A single flush ribbon harness, bent neatly into a rounded cable gland.
    for(let n=0;n<6;n++) {
     const x=-.25+n*.059;
     wire(link,[[x,1.3,.43],[x,1.02,.49],[x,.64,.495],[x+.035,.48,.5],[x+.09,.45,.435]],.024,jacket);
    }
    box(link,.46,.16,.04,-.03,.45,.442,panel,.04);
    box(link,.4,.11,.045,-.03,.46,.465,white,.035);
    for(const x of [-.21,.15])bolt(link,x,.45,.488,.016);
   }else{
    // One understated service panel; restrained perforations are visible close up.
    box(link,.34,.5,.012,-.12,.7,.435,panel,.025);
    for(let row=0;row<9;row++)for(let col=0;col<5;col++)
     box(link,.009,.018,.004,-.24+col*.058,.5+row*.047,.444,steel,.003);
    bolt(link,.27,1.12,.435,.018);
   }
   // Narrow inset cover and a machined rim, confined to the side of the shell.
   const service=new Group();service.position.set(width/2,.81,0);service.rotation.y=Math.PI/2;
   box(service,.4,.58,.014,0,0,0,steel,.035);
   box(service,.365,.545,.018,0,0,.009,white,.03);
   for(const y of [-.21,.21])bolt(service,0,y,.021,.017);
   batch(service);link.add(service);
   batch(link);
  });
  const joints=[new Group(),new Group(),new Group()];
  joints.forEach((joint,k)=>{
   g.add(joint);
   const radius=k===0?.53:k===1?.47:.37;
   // Recessed bearing between broad white cheeks; no exposed bolt-ring motif.
   disk(joint,radius*.76,.58,0,0,0,steel);
   for(const side of [-1,1]) {
    box(joint,radius*1.95,radius*1.9,.19,0,0,side*.35,white,.16);
    // Flush machined end cap and a fine perimeter seal.
    disk(joint,radius*.42,.012,0,0,side*.45,panel);
    disk(joint,radius*.36,.014,0,0,side*.458,white);
   }
   batch(joint);
  });
  const bridge=new Mesh(new CylinderGeometry(.15,.15,1,48),steel);g.add(bridge);
  const tool=new Group();tool.name=`gripper-${index}`;g.add(tool);
  // Reference-inspired transverse actuator: dark inset rail, metal slider,
  // stepped rounded cover and broad solid jaws. Detail stays in the recesses.
  box(tool,.84,.35,.64,0,.015,0,white,.1);
  box(tool,.68,.2,.045,0,.025,.321,rubber,.035);
  box(tool,.58,.115,.065,0,.025,.346,alloy,.02);
  box(tool,.41,.25,.095,0,.025,.39,white,.06);
  box(tool,.35,.008,.006,0,.01,.441,panel,.002);
  for(const side of [-1,1])box(tool,.13,.36,.7,side*.37,.015,.015,white,.055);
  box(tool,.6,.045,.58,0,-.14,0,alloy,.014);
  const wrist=disk(tool,.18,.24,0,.25,0,alloy);wrist.rotation.x=0;
  const collar=disk(tool,.245,.065,0,.14,0,white);collar.rotation.x=0;
  const seal=disk(tool,.19,.016,0,.335,0,steel);seal.rotation.x=0;
  const wristSeam=disk(tool,.182,.012,0,.285,0,panel);wristSeam.rotation.x=0;
  // Two real guide shafts run along the jaw travel direction.
  for(const x of [-.19,.19])disk(tool,.032,1.04,x,-.09,0,alloy);
  const fingers=[-1,1].map(side=>{
   const f=new Group();tool.add(f);
   box(f,.34,.15,.2,0,-.065,0,steel,.025);
   box(f,.32,.1,.205,0,-.1,0,white,.025);
   box(f,.29,.78,.14,0,-.4,0,white,.065);
   box(f,.21,.16,.065,0,-.65,-side*.075,rubber,.018);
   // A quiet perforated inset on one jaw, a plain brushed guide on the other.
   box(f,.21,.36,.012,0,-.4,side*.078,panel,.02);
   if(side===1)for(let row=0;row<7;row++)for(let col=0;col<3;col++)
    box(f,.008,.015,.004,-.06+col*.06,-.27-row*.04,.086,steel,.002);
   return f;
  });
  tool.scale.set(index===2?.72:1,1,1.15);
  mount.scale.set(1.25,1,1.3);
  fingers.forEach(batch);batch(tool);batch(mount);batch(spine);
  return {g,mount,spine,links,joints,bridge,tool,fingers};
 }
 const arms=[arm(0),arm(1),arm(2)];
 const smooth=(a:number,b:number,t:number)=>{const v=Math.max(0,Math.min(1,(t-a)/(b-a)));return v*v*v*(v*(v*6-15)+10);};
 const axis=new Vector3(0,1,0);
 const starts=[.5,4.1,7.7];
 const carriers=[new Vector3(-2.8,.6,.1),new Vector3(.9,2.55,.1),new Vector3(2.8,.05,.1)];
 const basePoints=[new Vector3(-3.25,-.55,.1),new Vector3(.25,3.25,.1),new Vector3(3.25,-.55,.1)];
 function animate(seconds:number) {
  const t=seconds%19;
  const lowering=smooth(15.5,17.2,t);
  const rising=smooth(17.45,18.75,t);
  const descent=Number(root.userData.descentDistance ?? 16);
  const liftDrop= t<17.45 ? lowering*descent : (1-rising)*descent;
  const turn=2*Math.PI*(t<17.45?lowering:1+rising);
  // Keep the column rooted beyond the frame, including at narrow aspect ratios.
  const columnHeight=descent+8;
  barrel.scale.y=columnHeight;barrel.position.y=.04-columnHeight/2;
  shellSeam.scale.y=columnHeight;shellSeam.position.y=barrel.position.y;
  lift.position.y=-1.49-liftDrop;
  lift.rotation.y=turn;
  root.position.y=0;
  root.updateWorldMatrix(true,false);

  arms.forEach((a,i)=>{
   const start=starts[i];const arrival=smooth(start,start+1.25,t);
   const insert=smooth(start+1.25,start+3.15,t);
   const open=smooth(start+3.25,start+3.5,t);
   const release=smooth(start+3.55,start+3.95,t);
   const retreat=smooth(start+4.05,start+5.45,t);

   const piece=pieces[i];piece.visible=true;
   const carried=carriers[i].clone();
   // Translate the complete rig beyond the camera bounds. Keep it rendered:
   // viewport clipping, never an opacity/visibility switch, controls the entrance.
   const travel=Number(root.userData.exitDistance ?? 36);
   const off=new Vector3(i===0?-travel:i===2?travel:0,i===1?travel:0,0);
   piece.position.copy(carried).lerp(anchorPositions[i],insert);
   if(i===0) {
    // Carry horizontally with clearance, then seat vertically without tilting.
    piece.position.x=carried.x+(anchorPositions[i].x-carried.x)*smooth(0,.62,insert);
    piece.position.y=anchorPositions[i].y+.45*(1-smooth(.62,1,insert));
   }
   if(i!==0){
    piece.position.copy(carried).lerp(anchorPositions[i],smooth(0,.65,insert));
    piece.position.z=.85*(1-smooth(.65,1,insert));
   }
   const gripPoint=piece.position.clone();
   piece.position.addScaledVector(off,1-arrival);
   piece.position.applyAxisAngle(axis,turn);
   piece.position.y-=lowering*descent;
   piece.rotation.y=turn;

   piece.rotation.z=0;
   a.g.visible=true;
   a.g.position.copy(off).multiplyScalar(1-arrival+retreat);
   const base=basePoints[i].clone();base.z=1.65;
   a.mount.position.copy(base);
   a.mount.rotation.z=i===0?Math.PI/2:i===2?-Math.PI/2:0;
   // Overscan covers wide screens and the full permitted interactive rotation.
   a.spine.scale.y=travel*2;
   const toolTarget=gripPoint.clone().add(new Vector3(0,.7+release*.4,0));
   const tip=toolTarget.clone();tip.z=1.65;
   // Release vertically first, then withdraw clear of the placed piece.


   // Fixed lengths: solve the elbow on the reach circle instead of stretching links.
   const delta=tip.clone().sub(base);const dist=Math.min(3.29,Math.max(.08,delta.length()));
   const dir=delta.normalize();tip.copy(base).addScaledVector(dir,dist);
   const normal=new Vector3(-dir.y,dir.x,0).normalize();if(i===2)normal.negate();
   const mid=base.clone().addScaledVector(dir,dist/2).addScaledVector(normal,Math.sqrt(1.65*1.65-dist*dist/4));
   const pts=[base,mid,tip];
   a.joints.forEach((j,k)=>j.position.copy(pts[k]));
   a.links.forEach((link,k)=>{const d=pts[k+1].clone().sub(pts[k]);link.position.copy(pts[k]);link.quaternion.setFromUnitVectors(axis,d.normalize());});
   // A solid wrist extension connects the separate arm and gripping planes.
   const bridgeDelta=toolTarget.clone().sub(tip);
   a.bridge.position.copy(tip).lerp(toolTarget,.5);
   a.bridge.quaternion.setFromUnitVectors(axis,bridgeDelta.clone().normalize());
   a.bridge.scale.y=bridgeDelta.length();
   a.tool.position.copy(toolTarget);a.tool.rotation.z=0;
   a.fingers.forEach((f,j)=>{f.position.z=(j===0?-1:1)*(.282+open*.26);});
  });
  root.userData.phase=t<13.2?"assembling":t<15.5?"display":t<17.2?"lowering":t<17.45?"hidden":"reset";
 }
 root.userData.animate=animate;animate(13.8);return root;
}









