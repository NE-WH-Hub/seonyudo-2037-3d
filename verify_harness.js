// ---- smoke-test harness: minimal THREE + DOM stubs, then eval the game script ----
var __log = [];
function log(){ __log.push(Array.prototype.join.call(arguments,' ')); }

function V3(x,y,z){ this.x=x||0; this.y=y||0; this.z=z||0; }
V3.prototype.set=function(x,y,z){ this.x=x; this.y=y; this.z=z; return this; };
V3.prototype.copy=function(v){ this.x=v.x; this.y=v.y; this.z=v.z; return this; };
V3.prototype.clone=function(){ return new V3(this.x,this.y,this.z); };
V3.prototype.addVectors=function(a,b){ this.x=a.x+b.x; this.y=a.y+b.y; this.z=a.z+b.z; return this; };
V3.prototype.subVectors=function(a,b){ this.x=a.x-b.x; this.y=a.y-b.y; this.z=a.z-b.z; return this; };
V3.prototype.sub=function(v){ this.x-=v.x; this.y-=v.y; this.z-=v.z; return this; };
V3.prototype.add=function(v){ this.x+=v.x; this.y+=v.y; this.z+=v.z; return this; };
V3.prototype.multiplyScalar=function(s){ this.x*=s; this.y*=s; this.z*=s; return this; };
V3.prototype.setScalar=function(s){ this.x=s; this.y=s; this.z=s; return this; };
V3.prototype.length=function(){ return Math.sqrt(this.x*this.x+this.y*this.y+this.z*this.z); };
V3.prototype.distanceTo=function(v){ return Math.sqrt((this.x-v.x)*(this.x-v.x)+(this.y-v.y)*(this.y-v.y)+(this.z-v.z)*(this.z-v.z)); };
V3.prototype.normalize=function(){ var l=this.length()||1; this.x/=l; this.y/=l; this.z/=l; return this; };
V3.prototype.lerp=function(v,t){ this.x+=(v.x-this.x)*t; this.y+=(v.y-this.y)*t; this.z+=(v.z-this.z)*t; return this; };
V3.prototype.applyMatrix4=function(){ return this; };
V3.prototype.setFromMatrixPosition=function(){ return this; };
V3.prototype.crossVectors=function(a,b){ this.x=a.y*b.z-a.z*b.y; this.y=a.z*b.x-a.x*b.z; this.z=a.x*b.y-a.y*b.x; return this; };
V3.prototype.applyQuaternion=function(){ return this; };
V3.prototype.applyAxisAngle=function(){ return this; };
V3.prototype.setFromMatrixColumn=function(){ return this; };

function Matrix4(){ this.elements=[1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]; }
Matrix4.prototype.compose=function(){ return this; };
Matrix4.prototype.makeBasis=function(){ return this; };
Matrix4.prototype.identity=function(){ return this; };
Matrix4.prototype.makeRotationY=function(){ return this; };
Matrix4.prototype.invert=function(){ return this; };
Matrix4.prototype.copy=function(){ return this; };

function Eul(){ this.x=0; this.y=0; this.z=0; }
Eul.prototype.set=function(x,y,z){ this.x=x; this.y=y; this.z=z; return this; };

function Quat(){ this.x=0; this.y=0; this.z=0; this.w=1; }
Quat.prototype.setFromUnitVectors=function(a,b){ this.w = (a.x*b.x+a.y*b.y+a.z*b.z); return this; };
Quat.prototype.copy=function(q){ this.x=q.x; this.y=q.y; this.z=q.z; this.w=q.w; return this; };
Quat.prototype.setFromAxisAngle=function(){ return this; };
Quat.prototype.set=function(x,y,z,w){ this.x=x; this.y=y; this.z=z; this.w=w; return this; };
Quat.prototype.setFromRotationMatrix=function(){ return this; };
Quat.prototype.setFromEuler=function(){ return this; };
Quat.prototype.premultiply=function(){ return this; };
Quat.prototype.multiply=function(){ return this; };
Quat.prototype.slerp=function(){ return this; }; 

function Obj3D(){
  this.position=new V3(); this.rotation=new Eul(); this.quaternion=new Quat(); this.scale=new V3(1,1,1);
  this.children=[]; this.userData={}; this.visible=true; this.castShadow=false; this.receiveShadow=false; this.matrixWorldNeedsUpdate=false;
}
Obj3D.prototype.add=function(){ for(var i=0;i<arguments.length;i++){ if(arguments[i]) this.children.push(arguments[i]); } return this; };
Obj3D.prototype.remove=function(){ return this; };
Obj3D.prototype.lookAt=function(x,y,z){ return this; };
Obj3D.prototype.translateX=function(){ return this; };
Obj3D.prototype.translateY=function(){ return this; };
Obj3D.prototype.translateZ=function(){ return this; };
Obj3D.prototype.clone=function(){ var o=new Obj3D(); o.position=this.position.clone(); o.rotation=new Eul(); o.quaternion=new Quat(); o.scale=this.scale.clone(); o.children=this.children.slice(); o.userData=this.userData; return o; };
Obj3D.prototype.traverse=function(fn){ fn(this); for(var i=0;i<this.children.length;i++){ if(this.children[i].traverse) this.children[i].traverse(fn); } };
Obj3D.prototype.updateMatrixWorld=function(){};
Obj3D.prototype.getWorldPosition=function(v){ return v; };
Obj3D.prototype.getWorldQuaternion=function(q){ return q; };
Obj3D.prototype.rotateZ=function(){ return this; };

function Mesh(geo,mat){ Obj3D.call(this); this.geometry=geo; this.material=mat; this.isMesh=true; }
Mesh.prototype=Object.create(Obj3D.prototype); Mesh.prototype.constructor=Mesh;
Mesh.prototype.clone=function(){ var m=new Mesh(this.geometry,this.material); m.position=this.position.clone(); m.scale=this.scale.clone(); return m; };

function Group(){ Obj3D.call(this); this.isGroup=true; }
Group.prototype=Object.create(Obj3D.prototype); Group.prototype.constructor=Group;

function InstancedMesh(geo,mat,count){ Mesh.call(this,geo,mat); this.isInstancedMesh=true; this.count=count||0; this.instanceMatrix={ array:new Float32Array(Math.max(1,count||0)*16), needsUpdate:false }; this.instanceColor=null; this.boundingSphere=null; }
InstancedMesh.prototype=Object.create(Mesh.prototype); InstancedMesh.prototype.constructor=InstancedMesh;
InstancedMesh.prototype.setMatrixAt=function(){ return this; };
InstancedMesh.prototype.setColorAt=function(){ return this; };
InstancedMesh.prototype.getMatrixAt=function(){ return this; };
InstancedMesh.prototype.computeBoundingSphere=function(){ return this; };
InstancedMesh.prototype.computeBoundingBox=function(){ return this; };
InstancedMesh.prototype.dispose=function(){};

function Geo(){ this.attributes={}; this.type='Geometry'; }
Geo.prototype.rotateX=function(){ return this; }; Geo.prototype.rotateY=function(){ return this; }; Geo.prototype.rotateZ=function(){ return this; };
Geo.prototype.scale=function(){ return this; }; Geo.prototype.translate=function(){ return this; }; Geo.prototype.center=function(){ return this; };
Geo.prototype.setAttribute=function(k,v){ this.attributes[k]=v; return this; };
Geo.prototype.setIndex=function(){ return this; };
Geo.prototype.computeVertexNormals=function(){ return this; };
Geo.prototype.clone=function(){ return new Geo(); };
Geo.prototype.dispose=function(){};
Geo.prototype.computeBoundingSphere=function(){ return this; };
Geo.prototype.computeBoundingBox=function(){ return this; };
function BoxGeometry(w,h,d){ Geo.call(this); this.type='BoxGeometry'; this.parameters={width:w||0,height:h||0,depth:d||0}; } BoxGeometry.prototype=Object.create(Geo.prototype);
function CylinderGeometry(rt,rb,h,rs,hs,open){ Geo.call(this); this.type='CylinderGeometry'; this.parameters={radiusTop:rt===undefined?1:rt,radiusBottom:rb===undefined?1:rb,height:h===undefined?1:h,radialSegments:rs||8,heightSegments:hs||1,openEnded:!!open}; } CylinderGeometry.prototype=Object.create(Geo.prototype);
function ConeGeometry(r,h,rs,hs,open){ Geo.call(this); this.type='ConeGeometry'; this.parameters={radius:r===undefined?1:r,height:h===undefined?1:h,radialSegments:rs||8,heightSegments:hs||1,openEnded:!!open}; } ConeGeometry.prototype=Object.create(Geo.prototype);
function SphereGeometry(r,ws,hs){ Geo.call(this); this.type='SphereGeometry'; this.parameters={radius:r===undefined?1:r,widthSegments:ws||8,heightSegments:hs||6}; } SphereGeometry.prototype=Object.create(Geo.prototype);
function DodecahedronGeometry(r,d){ Geo.call(this); this.type='DodecahedronGeometry'; this.parameters={radius:r===undefined?1:r,detail:d||0}; } DodecahedronGeometry.prototype=Object.create(Geo.prototype);
function TorusGeometry(r,t,rs,ts){ Geo.call(this); this.type='TorusGeometry'; this.parameters={radius:r||1,tube:t||0.4,radialSegments:rs||8,tubularSegments:ts||6}; } TorusGeometry.prototype=Object.create(Geo.prototype);
function PlaneGeometry(w,h){ Geo.call(this); this.type='PlaneGeometry'; this.parameters={width:w||1,height:h||1}; } PlaneGeometry.prototype=Object.create(Geo.prototype);
function TubeGeometry(){ Geo.call(this); this.type='TubeGeometry'; } TubeGeometry.prototype=Object.create(Geo.prototype);
function ExtrudeGeometry(){ Geo.call(this); this.type='ExtrudeGeometry'; } ExtrudeGeometry.prototype=Object.create(Geo.prototype);
function CircleGeometry(r,seg){ Geo.call(this); this.type='CircleGeometry'; this.parameters={radius:r===undefined?1:r,segments:seg||8}; } CircleGeometry.prototype=Object.create(Geo.prototype);
function RingGeometry(ri,ro,ts){ Geo.call(this); this.type='RingGeometry'; this.parameters={innerRadius:ri||0.5,outerRadius:ro||1,thetaSegments:ts||8}; } RingGeometry.prototype=Object.create(Geo.prototype);
function BufferGeometry(){ Geo.call(this); this.type='BufferGeometry'; } BufferGeometry.prototype=Object.create(Geo.prototype);
function BufferAttribute(arr,itemSize){ this.array=arr; this.itemSize=itemSize; this.count=(arr&&arr.length)?arr.length/itemSize:0; this.needsUpdate=false; }
function Points(geo,mat){ Obj3D.call(this); this.geometry=geo; this.material=mat; this.isPoints=true; }
Points.prototype=Object.create(Obj3D.prototype);
function Shape(){ this.pts=[]; }
Shape.prototype.moveTo=function(x,y){ this.pts.push([x,y]); return this; };
Shape.prototype.lineTo=function(x,y){ this.pts.push([x,y]); return this; };
Shape.prototype.bezierCurveTo=function(){ return this; };
Shape.prototype.closePath=function(){ return this; };

function Mat(o){ o=o||{}; for(var k in o) this[k]=o[k]; this.color=new Col(o.color!==undefined?o.color:0xffffff); this.map=(o&&o.map)||null; this.opacity=(o&&o.opacity!==undefined)?o.opacity:1; this.transparent=!!(o&&o.transparent); this.side=(o&&o.side)||0; this.needsUpdate=false; }
Mat.prototype.dispose=function(){};

function Tex(){ this.wrapS=0; this.wrapT=0; this.repeat={set:function(){}}; this.anisotropy=1; this.needsUpdate=true; this.image={}; }
Tex.prototype.clone=function(){ return new Tex(); };
Tex.prototype.dispose=function(){};

function Curve3(){}
function Col(hex){ this.hex=hex||0; this.r=1; this.g=1; this.b=1; }
Col.prototype.setHex=function(h){ this.hex=h; return this; };
Col.prototype.set=function(h){ this.hex=h; return this; };
Col.prototype.getHex=function(){ return this.hex; };

var THREE = {
  Vector2:function(){ this.x=0; this.y=0; this.set=function(x,y){ this.x=x; this.y=y; return this; }; },
  Vector3:V3, Euler:Eul, Quaternion:Quat, Object3D:Obj3D, Group:Group, Mesh:Mesh, Points:Points,
  BoxGeometry:BoxGeometry, CylinderGeometry:CylinderGeometry, ConeGeometry:ConeGeometry, SphereGeometry:SphereGeometry,
  DodecahedronGeometry:DodecahedronGeometry, TorusGeometry:TorusGeometry, PlaneGeometry:PlaneGeometry, TubeGeometry:TubeGeometry,
  Float32BufferAttribute:BufferAttribute, ExtrudeGeometry:ExtrudeGeometry, CircleGeometry:CircleGeometry, RingGeometry:RingGeometry, BufferGeometry:BufferGeometry, BufferAttribute:BufferAttribute,
  Shape:Shape, MeshStandardMaterial:Mat, MeshBasicMaterial:Mat, MeshPhongMaterial:Mat, MeshLambertMaterial:Mat, PointsMaterial:Mat,
  InstancedMesh:InstancedMesh, Matrix4:Matrix4, FogExp2:function(c,d){ this.color=new Col(c); this.density=d; this.near=0; this.far=0; },
  CanvasTexture:function(c){ Tex.call(this); this.image=c; }, Texture:Tex,
  Color:Col, Fog:function(c,n,f){ this.color=new Col(c); this.near=n; this.far=f; },
  Scene:function(){ Obj3D.call(this); this.background=null; this.fog=null; }, PerspectiveCamera:function(f,a,n,fa){ Obj3D.call(this); this.fov=f; this.aspect=a; this.near=n; this.far=fa; this.updateProjectionMatrix=function(){}; },
  WebGLRenderer:function(){ this.domElement={ style:{}, addEventListener:function(){} }; this.shadowMap={ enabled:false, type:0 }; this.setPixelRatio=function(){}; this.setSize=function(){}; this.render=function(){}; this.dispose=function(){}; this.info={ render:{ calls:0, triangles:0 }, memory:{ geometries:0, textures:0 } }; },
  HemisphereLight:function(){ Obj3D.call(this); this.color=new Col(0); this.groundColor=new Col(0); this.intensity=1; }, DirectionalLight:function(){ Obj3D.call(this); this.shadow={ mapSize:new V3(), camera:{ left:0,right:0,top:0,bottom:0,near:0,far:0 } }; this.color=new Col(0); this.groundColor=new Col(0); this.intensity=1; this.target=new Obj3D(); },
  PointLight:function(){ Obj3D.call(this); this.color=new Col(0); this.intensity=1; }, AmbientLight:function(){ Obj3D.call(this); this.color=new Col(0); this.intensity=1; },
  QuadraticBezierCurve3:Curve3, CatmullRomCurve3:Curve3, CubicBezierCurve3:Curve3, LineCurve3:Curve3,
  RepeatWrapping:1000, ClampToEdgeWrapping:1001, DoubleSide:2, FrontSide:0, BackSide:1, PCFSoftShadowMap:2, PCFShadowMap:1, BasicShadowMap:0,
  sRGBEncoding:3001, LinearEncoding:3000, MathUtils:{ clamp:function(v,a,b){ return Math.max(a,Math.min(b,v)); }, lerp:function(a,b,t){ return a+(b-a)*t; }, degToRad:function(d){ return d*Math.PI/180; } }
};
THREE.Scene.prototype = Object.create(Obj3D.prototype);
THREE.PerspectiveCamera.prototype = Object.create(Obj3D.prototype);
THREE.HemisphereLight.prototype = Object.create(Obj3D.prototype);
THREE.DirectionalLight.prototype = Object.create(Obj3D.prototype);
THREE.PointLight.prototype = Object.create(Obj3D.prototype);
THREE.AmbientLight.prototype = Object.create(Obj3D.prototype);
THREE.CanvasTexture.prototype = Object.create(Tex.prototype);
THREE.CanvasTexture.prototype.constructor = THREE.CanvasTexture;

// ---- DOM stubs ----
function makeCtx(){
  return new Proxy({}, {
    get:function(t,k){ if(k in t) return t[k]; if(k==='canvas') return { width:512, height:512 }; return function(){ return { addColorStop:function(){} }; }; },
    set:function(t,k,v){ t[k]=v; return true; }
  });
}
function El(id){
  this.id=id; this.style={}; this.textContent=''; this.innerHTML=''; this.dataset={dir:'up'}; this.children=[];
  this.classList={ add:function(){}, remove:function(){}, toggle:function(){}, contains:function(){ return false; } };
  this.getContext=function(){ return makeCtx(); };
  this.addEventListener=function(){};
  this.appendChild=function(){};
  this.getBoundingClientRect=function(){ return {left:0,top:0,width:120,height:120}; };
  this.querySelector=function(){ return new El('q'); };
  this.querySelectorAll=function(){ return [new El('dp1'), new El('dp2'), new El('dp3'), new El('dp4')]; };
  this.requestPointerLock=function(){};
  this.focus=function(){};
  this.click=function(){};
}
var __els = {};
var document = {
  getElementById:function(id){ if(!__els[id]) __els[id]=new El(id); return __els[id]; },
  querySelector:function(s){ return new El(s); },
  querySelectorAll:function(s){ return [new El('a'), new El('b')]; },
  createElement:function(tag){ var e=new El(tag); e.tagName=tag; return e; },
  addEventListener:function(){}, body:new El('body'), hidden:false
};
var window = { addEventListener:function(){}, innerWidth:1080, innerHeight:720, devicePixelRatio:1, location:{href:'https://example.test/'} };
var localStorage = { getItem:function(){ return null; }, setItem:function(){} };
var performance = { now:function(){ return 0; } };
var __raf = [];
var requestAnimationFrame = function(fn){ __raf.push(fn); };
var navigator = { userAgent:'smoke' };
var alert = function(){};
var console = { log:function(m){ log.apply(null, arguments); }, error:function(){ log.apply(null, arguments); }, warn:function(){} };
