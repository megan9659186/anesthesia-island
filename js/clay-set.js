/* 定格黏土偶:整座麻醉島現在的畫風(2026-12-29 起是預設;網址加 ?style=classic 可以看原本的畫風)。
   農場島的動物、石牆與材質在這裡,其他八座島的黏土佈景在 js/clay-isle.js。
   把島當成一座小小的攝影棚:動物的頭、身體、腳用「黏土塊融合」捏成真的 3D,
   只有真正的毛髮(羊毛、鬃毛、尾巴、頸毛)才蓬蓬的,沒有毛的地方都露出手捏黏土,
   圍牆是一塊塊石頭,樹是一簇簇小葉子。動物、石牆、樹都是原創造型。 */
function createClaySet(THREE){
  const V=(x,y,z)=>new THREE.Vector3(x,y,z);
  const noise=`
    float cHash(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
    float cNoise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
      return mix(mix(mix(cHash(i),cHash(i+vec3(1,0,0)),f.x),mix(cHash(i+vec3(0,1,0)),cHash(i+vec3(1,1,0)),f.x),f.y),
        mix(mix(cHash(i+vec3(0,0,1)),cHash(i+vec3(1,0,1)),f.x),mix(cHash(i+vec3(0,1,1)),cHash(i+vec3(1,1,1)),f.x),f.y),f.z);}
    // 手捏的凹凸:大起伏、細顆粒,加上隨機按下的指紋
    float cPress(vec3 p){
      vec3 cell=floor(p*2.2),mid=(cell+.5+.5*(vec3(cHash(cell),cHash(cell+7.),cHash(cell+13.))-.5))/2.2,r=p-mid;
      float ring=length(r*vec3(1.,1.4,1.))+.02*cNoise(p*6.);
      return sin(ring*150.)*(1.-smoothstep(.09,.19,ring))*step(.52,cHash(cell+3.));
    }
    // 拇指壓過的淺凹面:邊緣柔和、大小形狀都不規則
    float cThumb(vec3 p){
      p+=.55*(vec3(cNoise(p*1.3),cNoise(p*1.3+11.),cNoise(p*1.3+23.))-.5);
      vec3 cell=floor(p),r=p-cell-.5-.16*(vec3(cHash(cell+1.),cHash(cell+4.),cHash(cell+9.))-.5);
      float d=length(r*(1.+.5*vec3(cHash(cell+2.),cHash(cell+5.),cHash(cell+8.))));
      return -(1.-smoothstep(.0,.42,d))*(.35+.65*cHash(cell+6.));
    }
    vec3 cBump(vec3 pos,vec3 n,float h){
      vec3 a=dFdx(pos),b=dFdy(pos),u=cross(b,n),v=cross(n,a);float det=dot(a,u);
      vec3 g=sign(det)*(dFdx(h)*u+dFdy(h)*v);return normalize(abs(det)*n-g);
    }`;
  const boil={value:0};     // 定格動畫每拍幾張,黏土表面就會微微變動
  function clayMaterial(options={},depth=1,grip=2.6){     // grip 越大,指痕越小越密
    const m=new THREE.MeshStandardMaterial({roughness:.58,...options}),slabs=!!options.vertexColors,feel={value:new THREE.Vector2(depth,grip)};      // slabs:貼上去的黏土片,邊緣逐像素算才會俐落
    m.onBeforeCompile=s=>{
      s.uniforms.boil=boil;s.uniforms.clayGrip=feel;
      s.vertexShader="varying vec3 vClay;\n"+s.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\nvClay=position;"+(slabs?"vSlab=slab;vSlabHue=slabHue;":""));
      if(slabs)s.vertexShader="attribute float slab;attribute vec3 slabHue;varying float vSlab;varying vec3 vSlabHue;\n"+s.vertexShader;
      s.fragmentShader=`${slabs?"varying float vSlab;varying vec3 vSlabHue;":""}varying vec3 vClay;uniform float boil;uniform vec2 clayGrip;${noise}\n`+s.fragmentShader
        .replace("#include <normal_fragment_maps>",`#include <normal_fragment_maps>
          float claySize=length(fwidth(vClay)),clayFine=1.-smoothstep(.006,.03,claySize);
          vec3 clayAt=vClay+boil*.013;
          normal=cBump(-vViewPosition,normal,clayGrip.x*(${slabs?`.036*cNoise(clayAt*clayGrip.y)+.018*cNoise(clayAt*vec3(2.,2.8,2.)*clayGrip.y+3.)+.038*cThumb(clayAt*clayGrip.y)
            +.0028*cNoise(clayAt*vec3(11.,24.,14.)+2.*cNoise(clayAt*4.))*clayFine+.0005*cPress((vClay+boil*.004)*(clayGrip.y/2.2))*clayFine`
            :`.026*cNoise(clayAt*3.0)+.006*cNoise(clayAt*13.)*clayFine+.0008*cPress(vClay+boil*.02)*clayFine`}));`)      // 指痕只捏在動物身上,建築維持平整
        .replace("#include <color_fragment>","#include <color_fragment>\n"+(slabs?"float slabEdge=max(fwidth(vSlab),.002);diffuseColor.rgb=mix(vSlabHue,diffuseColor.rgb,smoothstep(-slabEdge,slabEdge,vSlab))*(1.-.30*exp(-pow(vSlab/(.012+slabEdge),2.)));":"")+"diffuseColor.rgb*=.93+.14*cNoise(vClay*2.6+4.);");
    };
    m.customProgramCacheKey=()=>"clay"+slabs;      // 深淺與大小用變數傳進去,所有黏土共用同一套繪圖程式,載入才不會慢
    return m;
  }

  /* ---------- 黏土塊融合:每一塊是兩端粗細可以不同的圓柱(a、b、ra、rb),k 是融合的圓滑程度 ----------
     w 讓左右變寬或變窄;paint 只上色(raise 讓它像一片貼上去的黏土,fur 讓那一塊長毛);cut 是壓一個凹洞;clip 只留 z 在兩個數字之間的部分。 */
  const hue=c=>new THREE.Color(c);
  function prepare(list){       // 每一塊都寫成一模一樣的欄位,瀏覽器算起來才快
    return list.map(p=>{
      const a=p.a,b=p.b||p.a,ra=p.r,rb=p.r2??p.r,w=p.w||1,ab=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],ax=ab[0]/w,len=ax*ax+ab[1]*ab[1]+ab[2]*ab[2]||1e-6;
      return {a,ab,ra,rb,w,k:p.k??.12,hue:hue(p.c??0xffffff),cut:!!p.cut,paint:!!p.paint,raise:p.raise||0,sharp:p.sharp||0,fur:p.fur,near:0,
        x0:a[0],y0:a[1],z0:a[2],ax,ay:ab[1],az:ab[2],len,dr:rb-ra,thin:Math.min(1,w),z1:p.clip?p.clip[0]:-Infinity,z2:p.clip?p.clip[1]:Infinity,above:p.above??-Infinity,
        steep:len>1e-5?1+Math.abs(rb-ra)/Math.sqrt(len):1};       // steep:走一步,距離最多變化幾步
    });
  }
  function reach(p,x,y,z){
    const px=(x-p.x0)/p.w,py=y-p.y0,pz=z-p.z0;
    const t=Math.max(0,Math.min(1,(px*p.ax+py*p.ay+pz*p.az)/p.len));
    const dx=px-p.ax*t,dy=py-p.ay*t,dz=pz-p.az*t;
    return Math.max((Math.sqrt(dx*dx+dy*dy+dz*dz)-(p.ra+p.dr*t))*p.thin,p.z1-z,z-p.z2,p.above-y);
  }
  const wobble=(p,x,y,z)=>.07*p.ra*(Math.sin(x*3.6/p.ra+y*5)+Math.sin(z*8+y*7));    // 斑塊的邊緣不要太圓
  function blend(solid,cuts,slabs,x,y,z){
    let d=1e3;
    for(let i=0;i<solid.length;i++){const p=solid[i],e=reach(p,x,y,z),h=Math.max(0,1-Math.abs(d-e)/p.k);d=Math.min(d,e)-h*h*p.k*.25;}
    for(let i=0;i<cuts.length;i++){const p=cuts[i],e=-reach(p,x,y,z),h=Math.max(0,1-Math.abs(d-e)/p.k);d=Math.max(d,e)+h*h*p.k*.25;}
    if(d<.2&&d>-.2)for(let i=0;i<slabs.length;i++){const p=slabs[i],e=reach(p,x,y,z);if(e<.03+.14*p.ra)d-=p.raise*(1-THREE.MathUtils.smoothstep(e+wobble(p,x,y,z),-.05,.03));}
    return d;
  }
  function shape(list){
    const all=prepare(list),solid=all.filter(p=>!p.paint&&!p.cut),cuts=all.filter(p=>p.cut),paints=all.filter(p=>p.paint),slabs=paints.filter(p=>p.raise);
    return {solid,cuts,paints,slabs,field:(x,y,z)=>blend(solid,cuts,slabs,x,y,z)};
  }
  // coat:{length 毛長, comb 毛順的方向, bare 不長毛的圓球[[x,y,z,r]]};每一塊可以用 fur 指定自己的毛長
  const store=window.clayStore;
  function sculpt(list,res=44,coat=null){       // 算過的造型存在瀏覽器裡(js/clay-store.js),第二次開啟直接拿出來
    const key=store&&store.key(list,res,coat);let a=store&&store.get(key);
    if(!a){a=carve(list,res,coat);if(store)store.put(key,a);}
    const g=new THREE.BufferGeometry(),set=(name,array,size)=>g.setAttribute(name,new THREE.BufferAttribute(array,size));
    set("position",a.P,3);set("normal",a.N,3);set("color",a.C,3);set("slab",a.L,1);set("slabHue",a.H,3);
    g.setIndex(new THREE.BufferAttribute(a.I,1));
    if(coat){
      const K=new Float32Array(a.P.length),c=V(...coat.comb).normalize();
      for(let i=0;i<K.length;i+=3){K[i]=c.x;K[i+1]=c.y;K[i+2]=c.z;}
      set("fur",a.F,1);set("comb",K,3);
    }
    return g;
  }
  function carve(list,res,coat){
    const {solid,cuts,paints,slabs}=shape(list);
    const lo=[1e3,1e3,1e3],hi=[-1e3,-1e3,-1e3];
    for(const p of solid)for(let i=0;i<3;i++)for(const [t,r] of [[0,p.ra],[1,p.rb]]){
      const v=p.a[i]+p.ab[i]*t,q=r*(i?1:p.w)+.06;lo[i]=Math.min(lo[i],v-q);hi[i]=Math.max(hi[i],v+q);
    }
    const cell=Math.max(hi[0]-lo[0],hi[1]-lo[1],hi[2]-lo[2])/res;
    const n=[0,1,2].map(i=>Math.ceil((hi[i]-lo[i])/cell)+3),[nx,ny,nz]=n,at=(x,y,z)=>x+nx*(y+ny*z);
    const grid=new Float32Array(nx*ny*nz),ids=new Int32Array(nx*ny*nz).fill(-1),P=[],home=[],index=[];
    const X=i=>lo[0]+(i-1)*cell,Y=i=>lo[1]+(i-1)*cell,Z=i=>lo[2]+(i-1)*cell;
    // 切成一小區一小區:整區都離表面很遠就不用算;靠近表面的區只留下碰得到的那幾塊黏土,形狀完全一樣但快很多
    const B=5,bx=Math.ceil(nx/B),by=Math.ceil(ny/B),bz=Math.ceil(nz/B),areas=new Array(bx*by*bz).fill(null);
    const steep=Math.max(...solid.map(p=>p.steep)),soft=2*Math.max(...solid.map(p=>p.k)),half=.8661*(B-1)*cell,wide=.8661*(B+5)*cell,clear=Math.max(.1,cell*3);
    for(let k=0;k<bz;k++)for(let j=0;j<by;j++)for(let i=0;i<bx;i++){
      const x=X(i*B+(B-1)/2),y=Y(j*B+(B-1)/2),z=Z(k*B+(B-1)/2),d=blend(solid,cuts,slabs,x,y,z);
      if(Math.abs(d)-steep*half>clear*steep){
        const x1=Math.min(nx,(i+1)*B),y1=Math.min(ny,(j+1)*B),z1=Math.min(nz,(k+1)*B);
        for(let w=k*B;w<z1;w++)for(let v=j*B;v<y1;v++)grid.fill(d,at(i*B,v,w),at(x1-1,v,w)+1);
        continue;
      }
      let most=1e3,least=1e3;for(const p of solid){p.near=reach(p,x,y,z);most=Math.min(most,p.near+p.steep*wide);least=Math.min(least,p.near-p.steep*wide);}
      areas[i+bx*(j+by*k)]={solid:solid.filter(p=>p.near-p.steep*wide<most+soft),cuts:cuts.filter(p=>p.k-(reach(p,x,y,z)-p.steep*wide)>least-soft),slabs:slabs.filter(p=>reach(p,x,y,z)-p.steep*wide<.03+.14*p.ra)};
    }
    const areaAt=(x,y,z)=>areas[Math.floor(x/B)+bx*(Math.floor(y/B)+by*Math.floor(z/B))];
    for(let z=0;z<nz;z++)for(let y=0;y<ny;y++)for(let x=0;x<nx;x+=B){
      const q=areaAt(x,y,z);if(!q)continue;
      for(let u=x;u<x+B&&u<nx;u++)grid[at(u,y,z)]=blend(q.solid,q.cuts,q.slabs,X(u),Y(y),Z(z));
    }
    const near=[0,1,nx,nx+1,nx*ny,nx*ny+1,nx*ny+nx,nx*ny+nx+1],f=new Float64Array(8);       // 一個小格的八個角(角的編號:x、y、z 各一個位元)
    const edges=[[0,1],[2,3],[4,5],[6,7],[0,2],[1,3],[4,6],[5,7],[0,4],[1,5],[2,6],[3,7]];
    for(let z=0;z<nz-1;z++)for(let y=0;y<ny-1;y++)for(let left=0;left<nx-1;left+=B){
      const q=areaAt(left,y,z);if(!q)continue;
      for(let x=left;x<left+B&&x<nx-1;x++){
        const o=at(x,y,z);let inside=0;for(let i=0;i<8;i++){f[i]=grid[o+near[i]];if(f[i]<0)inside++;}
        if(!inside||inside===8)continue;       // 八個角都在裡面或都在外面:沒有表面
        let sx=0,sy=0,sz=0,m=0;
        for(let e=0;e<12;e++){
          const i=edges[e][0],j=edges[e][1];if((f[i]<0)===(f[j]<0))continue;
          const t=f[i]/(f[i]-f[j]);m++;
          sx+=(i&1)+((j&1)-(i&1))*t;sy+=(i>>1&1)+((j>>1&1)-(i>>1&1))*t;sz+=(i>>2)+((j>>2)-(i>>2))*t;
        }
        ids[o]=P.length/3;P.push(X(x+sx/m),Y(y+sy/m),Z(z+sz/m));home.push(q);
      }
    }
    const quad=(a,b,c,d,flip)=>flip?index.push(a,c,b,a,d,c):index.push(a,b,c,a,c,d);
    for(let z=1;z<nz-1;z++)for(let y=1;y<ny-1;y++)for(let x=1;x<nx-1;x++){
      if(x%B===0&&!areaAt(x,y,z)){x+=B-1;continue;}
      const s=grid[at(x,y,z)]<0;
      if(s!==(grid[at(x+1,y,z)]<0))quad(ids[at(x,y-1,z-1)],ids[at(x,y,z-1)],ids[at(x,y,z)],ids[at(x,y-1,z)],!s);
      if(s!==(grid[at(x,y+1,z)]<0))quad(ids[at(x-1,y,z-1)],ids[at(x-1,y,z)],ids[at(x,y,z)],ids[at(x,y,z-1)],!s);
      if(s!==(grid[at(x,y,z+1)]<0))quad(ids[at(x-1,y-1,z)],ids[at(x,y-1,z)],ids[at(x,y,z)],ids[at(x-1,y,z)],!s);
    }
    const N=new Float32Array(P.length),C=new Float32Array(P.length),F=coat&&new Float32Array(P.length/3),L=new Float32Array(P.length/3).fill(9),H=new Float32Array(P.length),e=cell*.6,mix=new THREE.Color();
    for(let i=0;i<P.length;i+=3){
      const area=home[i/3],field=(x,y,z)=>blend(area.solid,area.cuts,area.slabs,x,y,z);let gx,gy,gz;
      for(let k=0;k<2;k++){
        const x=P[i],y=P[i+1],z=P[i+2];
        gx=field(x+e,y,z)-field(x-e,y,z);gy=field(x,y+e,z)-field(x,y-e,z);gz=field(x,y,z+e)-field(x,y,z-e);
        const l=Math.hypot(gx,gy,gz)||1;gx/=l;gy/=l;gz/=l;
        if(!k){const f=Math.max(-cell,Math.min(cell,field(x,y,z)));P[i]-=gx*f;P[i+1]-=gy*f;P[i+2]-=gz*f;}
      }
      N[i]=gx;N[i+1]=gy;N[i+2]=gz;
      const x=P[i],y=P[i+1],z=P[i+2];let r=0,g=0,b=0,sum=0,least=1e3;
      let crisp=34;for(const p of solid){p.near=reach(p,x,y,z);if(p.near<least){least=p.near;crisp=p.sharp||34;}}
      for(const p of solid){const w=Math.exp(-(p.near-least)*Math.max(crisp,p.sharp||34));r+=p.hue.r*w;g+=p.hue.g*w;b+=p.hue.b*w;sum+=w;}
      mix.setRGB(r/sum,g/sum,b/sum);
      for(const p of paints){
        const e=reach(p,x,y,z),bit=.1401*p.ra;       // bit:邊緣歪扭最多差這麼多,離太遠就不用細算
        if(p.raise){if(e-bit>=L[i/3])continue;const q=e+wobble(p,x,y,z);if(q<L[i/3]){L[i/3]=q;H[i]=p.hue.r;H[i+1]=p.hue.g;H[i+2]=p.hue.b;}continue;}
        if(e-bit<cell*.5)mix.lerp(p.hue,1-THREE.MathUtils.smoothstep(e+wobble(p,x,y,z),-cell*.5,cell*.5));
      }
      for(const p of cuts)mix.multiplyScalar(1-.45*(1-THREE.MathUtils.smoothstep(reach(p,x,y,z),0,.05)));
      C[i]=mix.r;C[i+1]=mix.g;C[i+2]=mix.b;
      if(coat){
        let len=0,all=0;
        for(const p of solid){const w=Math.exp(-(p.near-least)*Math.min(Math.max(crisp===34?18:crisp,p.sharp||18),160));len+=(p.fur??coat.length)*w;all+=w;}
        len/=all;
        for(const p of paints)if(p.fur!==undefined)len+=(p.fur-len)*(1-THREE.MathUtils.smoothstep(reach(p,x,y,z),-.10,.03));
        for(const p of cuts)len*=THREE.MathUtils.smoothstep(reach(p,x,y,z),0,.05);
        for(const [bx,by,bz,br] of coat.bare||[])len*=THREE.MathUtils.smoothstep(Math.hypot(x-bx,y-by,z-bz),br*.92,br*1.5);
        F[i/3]=len;
      }
    }
    const out={P:new Float32Array(P),N,C,L,H,I:P.length/3>65535?new Uint32Array(index):new Uint16Array(index)};if(coat)out.F=F;
    return out;
  }
  if(store)store.version([prepare,reach,wobble,blend,shape,carve,THREE.REVISION].join());      // 算法一改,存過的造型就作廢

  /* ---------- 毛髮 ----------
     絨毛:同一個外形往外長出很多層,每一層只留下一根根毛的橫切面,疊起來就是蓬蓬的毛;離鏡頭遠的動物少畫幾層。
     長毛(鬃毛、瀏海、尾巴):一根根真的細毛,從毛根往下垂,碰到身體會滑開。 */
  const wind={value:0};
  function furMaterial({density=52,lay=.7,curl=0,clump=5,fluff=.5}){
    const own={layers:{value:16},detail:{value:1}};
    const m=new THREE.MeshStandardMaterial({vertexColors:true,roughness:1});
    m.onBeforeCompile=s=>{
      Object.assign(s.uniforms,own,{wind});
      s.vertexShader="attribute float fur;attribute vec3 comb;uniform float layers,wind;varying float vShell,vFur;varying vec3 vRoot;\n"+s.vertexShader.replace("#include <begin_vertex>",`
        vShell=(float(gl_InstanceID)+1.)/layers;vFur=fur;vRoot=position;
        vec3 flat_=comb-normal*dot(comb,normal);
        flat_+=vec3(sin(wind*1.7+position.y*5.),0.,cos(wind*1.3+position.x*5.))*.10;
        vec3 transformed=position+normal*fur*vShell*(1.-${(lay*.26).toFixed(3)}*vShell)+flat_*fur*vShell*vShell*${(lay*.62).toFixed(3)};`);
      s.fragmentShader=`uniform float detail;varying float vShell,vFur;varying vec3 vRoot;${noise}\n`+s.fragmentShader
        .replace("#include <color_fragment>",`#include <color_fragment>
          if(vFur<.004)discard;
          float tuft=cNoise(vRoot*${clump.toFixed(2)}),tuft2=cNoise(vRoot*${(clump*2.7).toFixed(2)}+7.);
          vec3 at=vRoot*${(density*(curl?1.25:1.95)).toFixed(1)}*detail;
          ${curl?`at+=vec3(sin(vShell*6.+tuft*19.),cos(vShell*5.+tuft2*17.),sin(vShell*5.5+tuft*13.+2.))*${curl.toFixed(2)}*vShell;`:`at+=(vec3(tuft2,tuft,cNoise(vRoot*${(clump*3.1).toFixed(2)}+19.))-.5)*vec3(9.,6.,9.)*vShell*vShell*detail+(vec3(cNoise(vRoot*41.),cNoise(vRoot*43.+5.),cNoise(vRoot*37.+11.))-.5)*2.6*vShell;`}
          vec3 id=floor(at),in_=fract(at)-.5;
          float seed=cHash(id),tall=mix(.42,1.,seed)*mix(1.,.45+.75*tuft,${fluff.toFixed(2)})*mix(1.,.6+.6*tuft2,${(fluff*.7).toFixed(2)});
          vec2 off=(vec2(cHash(id+3.),cHash(id+5.))-.5)*.34;
          float thick=.70*pow(max(0.,1.-vShell/max(tall,.01)),.62);
          if(length(in_-vec3(off,off.x))>thick)discard;
          diffuseColor.rgb*=mix(.60,1.14,smoothstep(0.,.9,vShell/max(tall,.01)))*(.90+.20*cHash(id+9.))*(.90+.2*tuft);`)
        .replace("#include <opaque_fragment>",`
          float furRim=pow(1.-abs(dot(normalize(vViewPosition),normalize(vNormal))),2.5);
          outgoingLight+=diffuseColor.rgb*furRim*vShell*.34;     // 逆光時毛邊會透亮
          #include <opaque_fragment>`);
    };
    m.customProgramCacheKey=()=>["fur",density,lay,curl,clump,fluff].join();
    m.userData.own=own;
    return m;
  }
  function furMesh(base,material,make){
    const g=new THREE.InstancedBufferGeometry();
    for(const k of ["position","normal","color","fur","comb","skinIndex","skinWeight"])if(base.attributes[k])g.setAttribute(k,base.attributes[k]);
    g.setIndex(base.index);g.instanceCount=16;
    const m=make?make(g,material):new THREE.Mesh(g,material);m.raycast=()=>{};m.userData.fur=true;return m;
  }
  const lockMaterial=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.72});
  lockMaterial.onBeforeCompile=s=>{
    s.uniforms.wind=wind;
    s.vertexShader="attribute float tip;attribute vec3 root;uniform float wind;\n"+s.vertexShader.replace("#include <begin_vertex>",`#include <begin_vertex>
      mat3 turned=mat3(modelMatrix);
      #ifdef USE_SKINNING
      turned=turned*mat3(bindMatrixInverse)*mat3(skinWeight.x*boneMatX+skinWeight.y*boneMatY)*mat3(bindMatrix);
      #endif
      vec3 down=normalize(transpose(turned)*vec3(0.,-1.,0.)),hang=position-root,turnBy=cross(vec3(0.,-1.,0.),down);
      float cosBy=-down.y,sinBy=length(turnBy);
      if(sinBy>.02){vec3 k=turnBy/sinBy;transformed=root+mix(hang,hang*cosBy+cross(k,hang)*sinBy+k*dot(k,hang)*(1.-cosBy),smoothstep(0.,.35,tip));}
      transformed+=vec3(sin(wind*1.9+position.y*4.+position.z*3.),0.,cos(wind*1.6+position.y*5.))*tip*tip*.030;`);
  };
  lockMaterial.customProgramCacheKey=()=>"locks";
  // roots:[{p 毛根,d 一開始的方向,len,c 顏色,w 粗細}];avoid 是要滑開的身體外形;fall 往下垂的程度
  function hairLocks(roots,avoid,fall=.55,wave=.25){
    const P=[],N=[],C=[],T=[],R=[],I=[],seg=8,field=avoid&&shape(avoid).field,q=V(0,0,0),d=V(0,0,0),u=V(0,0,0),v=V(0,0,0),col=new THREE.Color();
    for(let i=roots.length-1;i>0;i--){const j=Math.floor(chance()*(i+1));[roots[i],roots[j]]=[roots[j],roots[i]];}    // 打散順序,遠看只畫前面一部分也很平均
    roots.forEach((r,n)=>{
      q.set(...r.p);d.set(...r.d).normalize();const step=r.len/seg,first=P.length/3,shade=.86+.34*((n*.618)%1),phase=n*2.4;
      for(let k=0;k<=seg;k++){
        const t=k/seg,w=(r.w||.014)*(k===seg?.12:Math.pow(1-t*.72,1)*(k?1:.8));
        u.set(d.y,-d.x,.31).cross(d).normalize();v.crossVectors(d,u).normalize();
        for(let i=0;i<3;i++){
          const a=i*2.094,x=Math.cos(a),y=Math.sin(a);
          const nx=u.x*x+v.x*y,ny=u.y*x+v.y*y,nz=u.z*x+v.z*y;
          P.push(q.x+nx*w,q.y+ny*w,q.z+nz*w);N.push(nx*.55,ny*.55+.55,nz*.55);T.push(t);R.push(...r.p);
          col.set(r.c).multiplyScalar(shade*(.80+.32*t));C.push(col.r,col.g,col.b);
          if(k<seg){const a0=first+k*3+i,b0=first+k*3+(i+1)%3;I.push(a0,b0,a0+3,b0,b0+3,a0+3);}
        }
        d.y-=fall*.22;d.x+=Math.sin(phase+k*1.3)*wave*.16;d.z+=Math.cos(phase*1.7+k*1.1)*wave*.16;d.normalize();
        q.addScaledVector(d,step);
        if(field)for(let z=0;z<3;z++){
          const f=field(q.x,q.y,q.z)-.035;if(f>=0)break;
          const e=.02,gx=field(q.x+e,q.y,q.z)-field(q.x-e,q.y,q.z),gy=field(q.x,q.y+e,q.z)-field(q.x,q.y-e,q.z),gz=field(q.x,q.y,q.z+e)-field(q.x,q.y,q.z-e),l=Math.hypot(gx,gy,gz)||1;
          q.x-=gx/l*f;q.y-=gy/l*f;q.z-=gz/l*f;
        }
      }
    });
    const g=new THREE.BufferGeometry();
    g.setAttribute("position",new THREE.Float32BufferAttribute(P,3));g.setAttribute("normal",new THREE.Float32BufferAttribute(N,3));
    g.setAttribute("color",new THREE.Float32BufferAttribute(C,3));g.setAttribute("tip",new THREE.Float32BufferAttribute(T,1));g.setAttribute("root",new THREE.Float32BufferAttribute(R,3));g.setIndex(I);g.computeBoundingSphere();g.boundingSphere.radius+=.6;
    return g;
  }
  const chance=(seed=>()=>((seed=seed*16807%2147483647)/2147483647))(4711),around=n=>(chance()-.5)*2*n;

  /* ---------- 每種動物怎麼捏(面朝 +z,腳踩 y=0) ----------
     沒寫 fur 的黏土塊就是光溜溜的手捏黏土;只有寫了 fur(毛長)的地方才會長出蓬蓬的毛。 */
  const both=f=>[f(1),f(-1)];
  function equine({coat,mane,nose=coat,hoof=0x3d2c22,sock,blaze,patches=[],ear=1,size=1,saddle=false,upright=false}){
    const leg=(front)=>[
      {a:[0,.02,0],b:[0,-.62,front?.02:-.05],r:front?.25:.30,r2:.165,c:coat},
      {a:[0,-.62,front?.02:-.05],b:[0,-1.16,0],r:.165,r2:.16,c:coat},{a:[0,-1.10,-.01],r:.185,c:coat,k:.08},
      ...(sock?[{a:[0,-1.12,0],r:.30,c:sock,paint:true,raise:.02}]:[]),
      {a:[0,-1.27,.04],r:.19,c:hoof,k:.04,sharp:320}];
    return {
      size,nod:1.30,tuck:-.52,
      body:[{a:[0,1.80,-.78],r:.66,c:coat},{a:[0,1.70,.02],r:.60,c:coat,k:.35},{a:[0,1.80,.74],r:.60,c:coat,k:.35},...patches,
        ...(saddle?[{a:[0,1.72,-.02],r:.68,c:0x4f7f78,clip:[-.50,.44],above:1.62,k:.02,sharp:200}]:[])],
      neck:{p:[0,2.02,.88],fused:.42,list:[{a:[0,-.10,-.10],b:[0,.62,.44],r:.54,r2:.33,w:.88,c:coat},
        {a:[0,.02,-.60],b:[0,.86,.06],r:.10,r2:.12,w:.9,c:mane,k:.05,sharp:60,fur:upright?.26:.17}]},
      head:{p:[0,.78,.50],list:[{a:[0,.05,-.02],b:[0,-.22,.66],r:.355,r2:.245,c:coat},{a:[0,-.24,.70],r:.275,c:nose,k:.12,sharp:200},{a:[0,.35,-.09],r:.15,w:1.1,c:mane,k:.05,sharp:160,fur:.24},
        ...(blaze?[{a:[0,.34,.22],b:[0,.02,.98],r:.10,c:blaze,paint:true,raise:.018}]:[]),
        ...both(s=>({a:[s*.115,-.17,.95],r:.055,cut:true,k:.05})),
        ...both(s=>({a:[s*.18,.30,-.10],b:[s*.23,.30+.34*ear,-.13],r:.105,r2:.045,c:coat,k:.05}))]},
      mouth:[.20,-.36,.017],eyes:{x:.185,y:.25,z:.245,r:.150},lid:coat,
      legs:{x:.33,y:1.46,z:[.74,-.80],front:leg(true),back:leg(false)},
      tail:{p:[0,2.10,-1.34],list:[{a:[0,.02,.06],b:[0,-.30,-.18],r:.11,r2:.12,c:mane,fur:.20}]},
      saddle,fur:{density:46,lay:.62,clump:5.2,fluff:.62},
      locks:()=>{
        const m=[],f=[],t=[];
        // 鬃毛:沿著脖子上緣長出來,大部分往右邊垂;驢子的是短短直立的
        for(let i=0;i<(upright?460:900);i++){
          const k=i/(upright?460:900),side=chance()<.72?1:-1,y=-.02+k*.92,z=-.62+k*.70;
          m.push(upright?{p:[around(.05),y,z+.02],d:[around(.35),.75,-.75+around(.3)],len:.26+chance()*.12,c:mane,w:.013}
            :{p:[around(.05),y,z+.03],d:[side*(.75+chance()*.5),.42,-.30+around(.35)],len:.62+chance()*.36,c:mane,w:.0135});
        }
        for(let i=0;i<(upright?90:200);i++)f.push({p:[around(.10),.46+around(.03),-.07+around(.08)],d:[around(1.),.75,.30+around(.5)],len:.20+chance()*.14,c:mane,w:.012});
        for(let i=0;i<(upright?300:900);i++){
          const k=chance(),low=upright;
          t.push({p:[around(.07),.03-.30*k,.02-.19*k+around(.05)],d:[around(.45),low?-.6:.10,-.9],len:(low?.50:1.05)+chance()*(low?.25:.42),c:mane,w:.014});
        }
        return {neck:[m,upright?.10:1.05,.30],head:[f,.8,.4],tail:[t,.75,.22]};
      }
    };
  }
  const recipes={
    horse:()=>equine({coat:0x9a4f28,mane:0x3f2216,nose:0x7a3d22,blaze:0xf3e4cc,sock:0xf0e2cc,saddle:true,size:.94}),
    pinto:()=>equine({coat:0xf1e7d6,mane:0x2c2624,nose:0xd9b7a4,saddle:true,size:.90,patches:[
      {a:[.45,2.0,-.6],r:.62,c:0x2f2826,paint:true,raise:.03},{a:[-.5,1.7,.25],r:.55,c:0x2f2826,paint:true,raise:.03},{a:[.4,1.6,.95],r:.42,c:0x2f2826,paint:true,raise:.03},{a:[-.4,2.0,-1.1],r:.42,c:0x2f2826,paint:true,raise:.03}]}),
    grey:()=>equine({coat:0xb9bfc4,mane:0xf2efe8,nose:0x8c8d93,sock:0xe8e6e0,saddle:true,size:.92}),
    donkey:()=>({...equine({coat:0x9b8877,mane:0x4a3a30,nose:0xefe3d0,ear:2.1,size:.76,upright:true}),lid:0x8a7868}),
    cow:()=>{
      const cream=0xf5ecdc,black=0x35302f,pink=0xe9a79b;
      const leg=[{a:[0,0,0],b:[0,-.80,0],r:.25,r2:.17,c:cream},{a:[0,-.86,.03],r:.185,c:0x5b4638,k:.04,sharp:320}];
      return {nod:1.15,tuck:-.10,size:.90,
        body:[{a:[0,1.52,-.72],r:.72,c:cream,w:1.05},{a:[0,1.44,.05],r:.74,c:cream,k:.4,w:1.05},{a:[0,1.56,.72],r:.64,c:cream,k:.4},{a:[0,.86,-.55],r:.26,c:pink,k:.08,sharp:240},
          {a:[.55,1.85,-.65],r:.55,c:black,paint:true,raise:.03},{a:[-.6,1.55,.1],r:.52,c:black,paint:true,raise:.03},{a:[.55,1.25,.55],r:.40,c:black,paint:true,raise:.03},{a:[-.35,2.1,.85],r:.42,c:black,paint:true,raise:.03},{a:[-.5,1.7,-1.2],r:.34,c:black,paint:true,raise:.03}],
        neck:{p:[0,1.72,1.0],fused:.42,list:[{a:[0,-.08,-.1],b:[0,.34,.42],r:.48,r2:.36,c:cream},{a:[.3,.3,-.05],r:.34,c:black,paint:true,raise:.03}]},
        head:{p:[0,.44,.50],list:[{a:[0,.10,0],b:[0,-.12,.50],r:.37,r2:.29,c:cream},{a:[-.13,-.20,.62],b:[.13,-.20,.62],r:.25,c:pink,k:.07,sharp:240},
          {a:[.30,.16,.10],r:.27,c:black,paint:true,raise:.03},...both(s=>({a:[s*.15,-.12,.86],r:.05,cut:true,k:.04})),
          ...both(s=>({a:[s*.34,.22,-.08],b:[s*.66,.14,-.12],r:.10,r2:.13,c:s>0?black:cream,k:.05})),
          ...both(s=>({a:[s*.20,.40,-.06],b:[s*.30,.62,-.02],r:.085,r2:.04,c:0xe2cfa6,k:.03,sharp:320})),{a:[0,.42,.02],r:.17,w:1.15,c:cream,k:.05,sharp:160,fur:.21}]},
        mouth:[.23,-.25,.017],eyes:{x:.175,y:.26,z:.28,r:.135},lid:cream,
        legs:{x:.38,y:1.05,z:[.72,-.78],front:leg,back:leg},
        tail:{p:[0,1.95,-1.36],list:[{a:[0,0,0],b:[0,-.80,-.16],r:.07,r2:.05,c:cream},{a:[0,-.86,-.17],r:.10,c:black,k:.04,sharp:320,fur:.19}]},
        fur:{density:44,lay:.45,clump:5.5,fluff:.70},
        locks:()=>({tail:[Array.from({length:420},()=>({p:[around(.03),-.70-chance()*.16,-.15+around(.03)],d:[around(.8),-.4,around(.8)],len:.30+chance()*.22,c:black,w:.012})),.6,.3]})};
    },
    sheep:()=>{
      const face=0xc9a184,wool=0xf3e7cf;
      const leg=[{a:[0,0,0],b:[0,-.52,0],r:.105,r2:.10,c:face},{a:[0,-.58,.03],r:.125,c:0x5a463a,k:.04,sharp:320},{a:[0,.04,0],r:.15,c:wool,fur:.15,k:.05,sharp:160}];
      return {nod:.98,tuck:-.05,size:1.06,fur:{body:.23,tail:.13,density:36,lay:.18,curl:1.5,clump:6.2,fluff:.78},
        body:[{a:[0,.98,-.34],r:.47,c:wool,w:1.06},{a:[0,.98,.30],r:.45,c:wool,k:.3,w:1.06}],
        neck:{p:[0,1.18,.58],list:[{a:[0,-.08,-.12],b:[0,.12,.14],r:.27,r2:.20,c:wool,fur:.20}]},
        head:{p:[0,.20,.20],list:[{a:[0,.10,0],b:[0,-.13,.34],r:.255,r2:.205,c:face},
          ...both(s=>({a:[s*.075,-.10,.53],r:.030,cut:true,k:.03})),
          ...both(s=>({a:[s*.21,.14,-.06],b:[s*.47,.02,-.08],r:.07,r2:.085,c:face,k:.05})),{a:[0,.30,-.10],r:.19,c:wool,w:1.15,fur:.19,k:.05,sharp:160}]},
        mouth:[.105,-.21,.012],eyes:{x:.115,y:.225,z:.155,r:.098},lid:face,
        legs:{x:.24,y:.70,z:[.36,-.40],front:leg,back:leg},
        tail:{p:[0,1.10,-.88],list:[{a:[0,0,0],b:[0,-.10,-.10],r:.12,r2:.10,c:wool}]}};
    },
    rabbit:(color=0xffffff)=>{
      const fur=hue(color).lerp(hue(0xf2dfc6),color===0xffffff?.35:.12).getHex(),fluff=hue(fur).lerp(hue(0xffffff),color===0xffffff?.85:.22).getHex(),inner=0xe9a9a0;      // fluff:毛的根部會比較暗,顏色先調亮一點
      const leg=front=>front?[{a:[0,0,0],b:[0,-.22,.05],r:.075,r2:.065,c:fur}]:[{a:[0,.04,-.02],r:.15,c:fur},{a:[0,-.18,-.02],b:[0,-.18,.16],r:.075,r2:.07,c:fur,k:.08}];
      return {nod:.42,tuck:0,size:1.12,
        body:[{a:[0,.36,-.16],r:.29,c:fluff},{a:[0,.38,.12],r:.215,c:fluff,k:.2},{a:[0,.10,-.20],b:[0,.20,.24],r:.23,r2:.20,w:1.35,c:hue(fur).lerp(hue(0xfff4e4),.5).getHex(),paint:true}],
        neck:{p:[0,.52,.22],list:[{a:[0,-.05,-.03],b:[0,.05,.05],r:.15,r2:.14,c:fluff,fur:.11},{a:[0,-.10,.07],r:.12,c:fluff,fur:.13}]},
        head:{p:[0,.13,.09],list:[{a:[0,.04,0],b:[0,-.02,.15],r:.195,r2:.145,c:fur},...both(s=>({a:[s*.055,-.06,.22],r:.08,c:0xfff4e4,k:.05,sharp:50})),{a:[0,.0,.295],r:.035,c:inner,k:.02,sharp:200},
          ...both(s=>({a:[s*.085,.18,-.05],b:[s*.13,.56,-.09],r:.062,r2:.055,c:fur,k:.04})),...both(s=>({a:[s*.09,.26,.01],b:[s*.132,.53,-.03],r:.036,c:inner,paint:true,raise:.006}))]},
        eyes:{x:.10,y:.115,z:.115,r:.072},lid:fur,
        legs:{x:.13,y:.26,z:[.20,-.20],front:leg(true),back:leg(false)},
        tail:{p:[0,.40,-.50],list:[{a:[0,0,0],r:.10,c:0xfffaf0}]},
        fur:{body:.16,tail:.16,density:50,lay:.18,curl:1.5,clump:8.5,fluff:.78}};      // 身體和尾巴像綿羊一樣蓬鬆,頭、耳朵、腳是手捏黏土
    },
    collie:()=>{
      const black=0x37322f,white=0xf6eee0,tan=0xb9723f;
      const leg=front=>[{a:[0,0,0],b:[0,-.52,0],r:.125,r2:.085,c:black},{a:[0,-.50,.0],r:.16,c:white,paint:true,raise:.012},{a:[0,-.565,.05],r:.095,c:white,k:.05},...(front?[]:[{a:[0,-.10,-.08],r:.10,c:black,fur:.15,k:.05,sharp:50}])];
      return {nod:1,tuck:.1,size:1.08,
        body:[{a:[0,.84,-.42],r:.29,c:black},{a:[0,.86,.02],r:.28,c:black,k:.25},{a:[0,.90,.36],r:.31,c:black,k:.25},{a:[0,.78,.52],r:.19,c:white,k:.12,fur:.21,sharp:40},{a:[0,.80,.62],r:.34,c:white,paint:true}],
        neck:{p:[0,1.06,.50],list:[{a:[0,-.10,-.08],b:[0,.20,.10],r:.27,r2:.20,c:white},{a:[0,.12,-.14],r:.21,c:black,paint:true}]},
        head:{p:[0,.30,.14],list:[{a:[0,.06,0],r:.255,c:black},{a:[0,-.02,.12],b:[0,-.05,.42],r:.17,r2:.115,c:white,k:.10,sharp:40},{a:[0,.22,.18],b:[0,.05,.32],r:.075,c:white,paint:true,raise:.012},
          ...both(s=>({a:[s*.17,.0,.20],r:.085,c:tan,paint:true,raise:.012})),{a:[0,.02,.55],r:.07,c:0x24201f,k:.02,sharp:200},
          ...both(s=>({a:[s*.17,.24,-.04],b:[s*.25,.42,-.04],r:.095,r2:.05,c:black,k:.05})),...both(s=>({a:[s*.25,.43,-.03],b:[s*.29,.36,.08],r:.05,r2:.03,c:black,k:.04}))]},
        mouth:[.075,-.10,.010],eyes:{x:.108,y:.155,z:.165,r:.088},lid:black,
        legs:{x:.17,y:.64,z:[.36,-.48],front:leg(true),back:leg(false)},
        tail:{p:[0,.96,-.68],list:[{a:[0,0,0],b:[0,.10,-.30],r:.08,r2:.13,c:black},{a:[0,.10,-.30],b:[0,.34,-.46],r:.13,r2:.06,c:white}]},
        fur:{neck:.19,tail:.20,density:66,lay:.80,clump:5.5,fluff:.62}};
    }
  };

  const white=new THREE.MeshStandardMaterial({color:0xfffdf6,roughness:.16,emissive:0xfff3e0,emissiveIntensity:.16}),pupilMat=new THREE.MeshStandardMaterial({color:0x14100f,roughness:.12});
  const ball=new THREE.SphereGeometry(1,26,18),lidShape=new THREE.SphereGeometry(1.09,22,12,0,Math.PI*2,0,Math.PI*.5);
  // 乒乓球眼睛:白球上黏一顆黑瞳孔,眼皮是一片可以轉下來的半球
  function eyeball(r,lidColor){
    const g=new THREE.Group(),w=new THREE.Mesh(ball,white),aim=new THREE.Group(),p=new THREE.Mesh(ball,pupilMat);
    p.scale.set(.46,.46,.20);p.position.z=.90;aim.add(p);g.add(w,aim);
    let lid=null;
    if(lidColor!=null){lid=new THREE.Mesh(lidShape,new THREE.MeshStandardMaterial({color:lidColor,roughness:.6,side:THREE.DoubleSide}));g.add(lid);}
    g.scale.setScalar(r);g.userData={aim,lid};return g;
  }
  const parts=new Map();
  function part(key,list,res){if(!parts.has(key))parts.set(key,sculpt(list,res));return parts.get(key);}
  const skins=[2.2,3,5].map((grip,i)=>clayMaterial({vertexColors:true,roughness:.62},[1.35,1.3,.85][i],grip)),skin=skins[1];     // 大動物、中型、小動物:指頭一樣大,所以越小的動物指痕越明顯
  const lips=new THREE.MeshStandardMaterial({color:0x4a2720,roughness:.6});
  const tick=()=>Math.floor(performance.now()/83);    // 一秒 12 張,定格動畫的節奏

  // 脖子和身體捏成同一塊:p 是脖子的關節、to 是頭的位置;越靠近頭的地方越跟著脖子彎,看不到接縫
  function bendable(g,p,to){
    const at=g.attributes.root||g.attributes.position,l=Math.hypot(...to),n=at.count,I=new Uint16Array(n*4),W=new Float32Array(n*4);
    for(let i=0;i<n;i++){
      const t=((at.getX(i)-p[0])*to[0]+(at.getY(i)-p[1])*to[1]+(at.getZ(i)-p[2])*to[2])/l/l,w=THREE.MathUtils.smoothstep(t,-.05,.80);
      I[i*4+1]=1;W[i*4]=1-w;W[i*4+1]=w;
    }
    g.setAttribute("skinIndex",new THREE.BufferAttribute(I,4));g.setAttribute("skinWeight",new THREE.BufferAttribute(W,4));return g;
  }
  const shift=(list,[x,y,z])=>list.map(q=>({...q,a:[q.a[0]+x,q.a[1]+y,q.a[2]+z],...(q.b&&{b:[q.b[0]+x,q.b[1]+y,q.b[2]+z]})}));

  // 換掉一隻動物的外形:走路、吃草、眨眼仍由原本的程式決定,這裡只負責把姿勢擺到黏土偶上
  function puppet(a,kind,color){
    const r=recipes[kind](color),id=kind+(color||""),g=a.g,rig=new THREE.Group();
    g.clear();g.add(rig);rig.scale.setScalar(r.size);
    const flesh=skins[r.legs.y>.9?0:kind==="rabbit"?2:1],coat=furMaterial(r.fur),hair=[],locks=[],combs={body:[0,-.45,-1],neck:[0,-1,-.45],head:[0,.25,-1],front:[0,-1,-.15],back:[0,-1,-.25],tail:[0,-.8,-.6]};
    const skull=r.head.list[0],bare=both(s=>[s*r.eyes.x,r.eyes.y,r.eyes.z,r.eyes.r]);
    const fused=r.neck.fused,core=fused?new THREE.Bone():new THREE.Group(),neck=fused?new THREE.Bone():new THREE.Group(),bent=[];
    const soft=(geometry,material)=>{const m=new THREE.SkinnedMesh(geometry,material);geometry.computeBoundingSphere();m.boundingSphere=geometry.boundingSphere.clone();m.boundingSphere.radius+=1;bent.push(m);return m;};
    const add=(name,list,res,parent,bends=false)=>{
      const geometry=part(id+name,list,res);if(bends&&!geometry.attributes.skinIndex)bendable(geometry,r.neck.p,r.head.p);
      const m=bends?soft(geometry,flesh):new THREE.Mesh(geometry,flesh);parent.add(m);
      const length=r.fur[name]||0;if(!length&&!list.some(p=>p.fur))return m;      // 整塊都是黏土,不用畫毛
      const spec={length,comb:combs[name],bare:name==="head"?bare:name==="neck"&&!r.locks?[[r.head.p[0],r.head.p[1]+skull.a[1],r.head.p[2]+skull.a[2],skull.r]]:null},key=id+name+"fur";
      if(!parts.has(key))parts.set(key,sculpt(list,Math.round(res*(name==="body"?.62:.75)),spec));
      if(bends)bendable(parts.get(key),r.neck.p,r.head.p);
      const f=furMesh(parts.get(key),coat,bends&&soft);parent.add(f);hair.push(f);return m;
    };
    rig.add(core);
    const joined=fused&&shift(r.neck.list,r.neck.p),torso=fused?[...r.body,...joined.filter(p=>!p.fur).map(p=>p.paint?p:{...p,k:fused})]:r.body;
    add("body",torso,54,core,!!fused);
    const head=new THREE.Group(),tail=new THREE.Group();
    neck.position.set(...r.neck.p);head.position.set(...r.head.p);tail.position.set(...r.tail.p);
    core.add(neck,tail);neck.add(head);
    if(!fused)add("neck",r.neck.list,30,neck);else if(joined.some(p=>p.fur))add("neck",joined.filter(p=>p.fur),30,core,true);
    add("head",r.head.list,52,head);add("tail",r.tail.list,20,tail);
    if(r.locks){
      if(!parts.has(id+"locks")){const L=r.locks(),out={};for(const k in L){
        const mane=fused&&k==="neck";if(mane)for(const q of L[k][0])q.p=q.p.map((v,i)=>v+r.neck.p[i]);
        out[k]=hairLocks(L[k][0],k==="tail"?null:mane?torso:r[k].list,L[k][1],L[k][2]);if(mane)bendable(out[k],r.neck.p,r.head.p);
      }parts.set(id+"locks",out);}
      const L=parts.get(id+"locks");for(const k in L){const mane=fused&&k==="neck",m=mane?soft(L[k],lockMaterial):new THREE.Mesh(L[k],lockMaterial);m.raycast=()=>{};m.userData.lock=true;locks.push(m);(mane?core:{neck,head,tail}[k]).add(m);}
    }
    const eyes=both(s=>{const e=eyeball(r.eyes.r,r.lid);e.position.set(s*r.eyes.x,r.eyes.y,r.eyes.z);e.rotation.set(-.08,s*.20,0);head.add(e);return e;});
    if(r.mouth){                                          // 一條貼著臉的微笑
      const [w,y,t]=r.mouth,{field}=shape(r.head.list),line=[];
      for(let i=-6;i<=6;i++){const x=w*i/6,v=y+w*.42*(i/6)**2;let z=1.6;while(z>0&&field(x,v,z)>0)z-=.004;line.push(V(x,v,z-t*.25));}
      const m=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(line),30,t,7),lips);m.userData.plain=true;head.add(m);
    }
    const legs=[0,1,2,3].map(i=>{
      const front=i<2,l=new THREE.Group();l.position.set((i%2?1:-1)*r.legs.x,r.legs.y,r.legs.z[front?0:1]);
      add(front?"front":"back",front?r.legs.front:r.legs.back,30,l);core.add(l);l.userData.y=r.legs.y;return l;
    });
    if(r.saddle){
      const leather=clayMaterial({color:0x6b3b22,roughness:.42},.6),strap=clayMaterial({color:0x4a2a1b,roughness:.4},.3),brass=new THREE.MeshStandardMaterial({color:0xd9a441,metalness:.7,roughness:.3});
      core.add(new THREE.Mesh(part("saddle",[{a:[0,2.24,-.26],b:[0,2.24,.24],r:.21,w:1.9,c:0xffffff},{a:[-.16,2.47,-.40],b:[.16,2.47,-.40],r:.085,c:0xffffff,k:.16},{a:[0,2.46,.32],b:[0,2.60,.38],r:.07,c:0xffffff,k:.12},
        ...both(s=>({a:[s*.55,2.05,.0],b:[s*.64,1.62,.04],r:.10,w:.7,c:0xffffff,k:.12}))],36),leather));
      const ring=(rad,y,z,tilt,sx=1)=>{const t=new THREE.Mesh(new THREE.TorusGeometry(rad,.028,8,36),strap);t.position.set(0,y,z);t.rotation.x=tilt;t.scale.x=sx;head.add(t);};
      ring(.318,-.15,.50,-.38);ring(.382,.05,.02,-.30,1.0);
      for(const s of [1,-1]){
        const c=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(s*.355,.02,.06),V(s*.342,-.08,.30),V(s*.297,-.16,.50)]),12,.024,6),strap),b=new THREE.Mesh(new THREE.TorusGeometry(.05,.017,8,18),brass);
        b.position.set(s*.310,-.16,.50);b.rotation.y=Math.PI/2;head.add(c,b);
      }
    }
    rig.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});
    for(const e of eyes)e.traverse(o=>{o.receiveShadow=o.castShadow=false;o.userData.plain=true;});    // 眼睛太小,影子會有鋸齒
    for(const f of [...hair,...locks])f.castShadow=false;for(const f of hair)f.receiveShadow=false;
    // 立體的身體有前後長度:量出鼻尖到屁股,整隻往後移到正中間,避障的半徑也照真正的身長
    rig.updateMatrixWorld(true);
    if(bent.length){const skeleton=new THREE.Skeleton([core,neck]);for(const m of bent)m.bind(skeleton);}
    const span=new THREE.Box3(),inverse=g.matrixWorld.clone().invert(),piece=new THREE.Box3();
    rig.traverse(o=>{if(!o.isMesh||o.userData.fur||tail===o.parent||!o.geometry.attributes.position)return;o.geometry.computeBoundingBox();piece.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld).applyMatrix4(inverse);span.union(piece);});
    const middle=(span.min.z+span.max.z)/2;rig.position.z=-middle;a.reach=(span.max.z-span.min.z)/2;
    let last=-1,glance=0,lookX=0,lookY=0;const eyelid=a.look[0];
    if(r.saddle)a.saddle={y:2.44*r.size,z:-.02-middle};
    a.redraw=camera=>{
      const now=tick();if(now===last)return;last=now;
      const far=camera.position.distanceTo(g.position),layers=far<9?26:far<16?17:far<30?10:far<48?6:4;     // 遠的少畫幾層、毛粗一點,才不會閃也比較省
      coat.userData.own.layers.value=layers;coat.userData.own.detail.value=far<13?1:far<26?.62:.40;for(const f of hair){f.geometry.instanceCount=layers;f.visible=far<48||f.parent===core||f.parent===neck;}
      const part=far<16?1:far<30?.6:.3;for(const m of locks)m.geometry.setDrawRange(0,Math.floor(m.geometry.index.count/144*part)*144);
      core.position.y=a.bob/r.size;
      const nod=a.hd.rotation.x;
      neck.rotation.x=nod*r.nod;head.rotation.x=nod>.3?(nod-.3)*r.tuck:0;head.rotation.z=Math.sin(now*.05+a.ph)*.05;
      const chew=1+a.jaw.rotation.x*.9;head.scale.set(2-chew,chew,1);
      tail.rotation.set(-a.tl.rotation.x*.9,0,a.tl.rotation.z*(kind==="collie"?1.5:.9));
      legs.forEach((l,i)=>{const s=a.legs[i];l.rotation.x=s.rotation.x*(kind==="rabbit"?1.5:1.05);l.position.y=l.userData.y+(a.hop?0:(s.userData.lift||0)*.13);});
      if(--glance<0){glance=9+Math.random()*26;lookX=(Math.random()-.5)*.75;lookY=(Math.random()-.5)*.42;}
      const open=eyelid.scale.y;
      eyes.forEach((e,i)=>{e.userData.aim.rotation.set(lookY,lookX+(i?.10:-.10),0);e.userData.lid.rotation.x=open>.6?-.82:open>.3?.1:.95;});
    };
    a.saddlePose=(camera,position,quaternion)=>{
      if(!r.saddle)return false;
      quaternion.copy(g.quaternion);
      position.set(0,2.46*r.size+a.bob,-.02-middle).applyQuaternion(quaternion).add(g.position);
      return true;
    };
    a.patPoint=v=>{head.updateWorldMatrix(true,false);return head.localToWorld(v.set(0,r.eyes.y+r.eyes.r*.75,r.eyes.z-.02));};      // 小麻拍頭的位置:兩眼之間上方
    if(kind==="cow"||kind==="donkey"){      // 牛和驢子臉長:拍鼻樑,小麻才不用把臉貼上去
      const [,ay,az]=skull.a,[,by,bz]=skull.b,l=Math.hypot(by-ay,bz-az),rad=(skull.r+skull.r2)/2;
      a.patPoint=v=>{head.updateWorldMatrix(true,false);return head.localToWorld(v.set(0,ay+(by-ay)*.55+(bz-az)/l*rad,az+(bz-az)*.55-(by-ay)/l*rad));};
    }
    if(kind==="rabbit")a.backPoint=v=>{core.updateWorldMatrix(true,false);return core.localToWorld(v.set(0,.73,-.20));};      // 小麻拍背的位置
    a.solid=true;
    return a;
  }
  // 雞:胖胖的水滴身體,啄地時整隻往前傾
  function hen(color){
    const g=new THREE.Group(),tip=new THREE.Group(),c=hue(color).lerp(hue(0xf3e2c4),.18).getHex();tip.position.y=.30;g.add(tip);
    const plume=[{a:[0,.05,-.02],r:.225,c},{a:[0,.14,-.26],b:[0,.30,-.36],r:.10,r2:.05,c,fur:.10},{a:[0,.18,.12],b:[0,.38,.17],r:.13,r2:.115,c,k:.12},
      {a:[0,.36,.27],b:[0,.34,.36],r:.045,r2:.015,c:0xe59a35,k:.01,sharp:200},{a:[0,.49,.20],r:.05,c:0xd0432f,k:.02,sharp:200},{a:[0,.51,.12],r:.045,c:0xd0432f,k:.02,sharp:200},{a:[0,.26,.30],r:.04,c:0xd0432f,k:.02,sharp:200},
      ...both(s=>({a:[s*.20,.08,.02],b:[s*.19,.06,-.16],r:.09,r2:.05,c,k:.04}))];
    tip.add(new THREE.Mesh(part("hen"+color,plume,48),skins[2]));
    const coat=furMaterial({density:44,lay:.95,clump:9,fluff:.55});coat.userData.own.layers.value=9;coat.userData.own.detail.value=.8;
    if(!parts.has("henfur"+color))parts.set("henfur"+color,sculpt(plume,24,{length:0,comb:[0,.6,-1]}));
    const down=furMesh(parts.get("henfur"+color),coat);down.geometry.instanceCount=9;tip.add(down);
    for(const e of both(s=>{const e=eyeball(.05,null);e.position.set(s*.075,.41,.245);e.rotation.y=s*.35;return e;}))tip.add(e);
    const foot=new THREE.MeshStandardMaterial({color:0xe59a35,roughness:.6});
    g.userData.feet=[1,-1].map(s=>{const p=new THREE.Group(),l=new THREE.Mesh(new THREE.CapsuleGeometry(.022,.16,4,8),foot),f=new THREE.Mesh(ball,foot);p.position.set(s*.08,.20,0);l.position.y=-.10;f.scale.set(.055,.02,.08);f.position.set(0,-.18,.03);p.add(l,f);g.add(p);return p;});      // 兩隻腳分開,走路時前後擺
    g.traverse(o=>{if(o.isMesh)o.castShadow=o.receiveShadow=!o.userData.fur;});
    g.userData.paint=(look=1,peck=0)=>{tip.rotation.x=Math.round(peck*6)/6*1.25;g.rotation.y=look*1.1;};
    g.userData.backPoint=v=>{tip.updateWorldMatrix(true,false);return tip.localToWorld(v.set(0,.28,-.06));};
    g.userData.patPoint=v=>{tip.updateWorldMatrix(true,false);return tip.localToWorld(v.set(0,.52,.12));};
    g.userData.dispose=()=>{};
    return g;
  }

  /* ---------- 佈景 ---------- */
  let seed=20251;const rand=()=>((seed=seed*16807%2147483647)/2147483647);
  // 樹:捏出來的樹幹,加上一簇簇小葉子和果子
  function tree(height=4.3,fruit=0xd9432f){
    const g=new THREE.Group(),k=height/4.3;g.scale.setScalar(k);
    g.add(new THREE.Mesh(part("trunk",[{a:[0,.05,0],b:[.05,1.25,0],r:.30,r2:.19,c:0xa67c58},{a:[.05,1.2,0],b:[-.38,2.1,.12],r:.17,r2:.10,c:0xa67c58},{a:[.05,1.2,0],b:[.46,2.0,-.1],r:.16,r2:.10,c:0xa67c58},
      ...[0,1.3,2.6,3.9,5.2].map(a=>({a:[Math.cos(a)*.1,.12,Math.sin(a)*.1],b:[Math.cos(a)*.42,.0,Math.sin(a)*.42],r:.13,r2:.07,c:0x936a4a}))],36),skin));
    const puffs=[[0,2.75,0,1.0],[-.72,2.42,.25,.72],[.74,2.45,-.15,.74],[.15,2.35,.72,.68],[-.1,2.45,-.75,.68],[-.35,3.35,.1,.66],[.42,3.25,.2,.62]];
    const count=620,leaf=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,0),new THREE.MeshStandardMaterial({roughness:.85}),count),o=new THREE.Object3D(),c=new THREE.Color();
    for(let i=0;i<count;i++){
      const p=puffs[i%puffs.length],y=1-2*rand(),a=rand()*6.283,s=Math.sqrt(1-y*y),r=p[3]*(.90+rand()*.16);
      o.position.set(p[0]+Math.cos(a)*s*r,p[1]+y*r*.86,p[2]+Math.sin(a)*s*r);
      o.rotation.set(rand()*3,rand()*6,rand()*3);const w=.10+rand()*.075;o.scale.set(w*1.45,w*.62,w);o.updateMatrix();leaf.setMatrixAt(i,o.matrix);
      leaf.setColorAt(i,c.setHSL(.275+rand()*.055,.42+rand()*.14,.36+rand()*.11+Math.max(0,o.position.y-2.4)*.055));
    }
    g.add(leaf);
    const inside=new THREE.MeshStandardMaterial({color:0x4f8f50,roughness:1});
    const cores=new THREE.InstancedMesh(ball,inside,puffs.length);o.rotation.set(0,0,0);puffs.forEach((p,i)=>{o.position.set(p[0],p[1],p[2]);o.scale.set(p[3]*.93,p[3]*.80,p[3]*.93);o.updateMatrix();cores.setMatrixAt(i,o.matrix);});g.add(cores);
    const apple=clayMaterial({color:fruit,roughness:.32},.4);
    const fruits=new THREE.InstancedMesh(ball,apple,13);o.scale.setScalar(.115);for(let i=0;i<13;i++){const p=puffs[(i*3)%puffs.length],a=i*2.4;o.position.set(p[0]+Math.cos(a)*p[3]*1.0,p[1]-.10+Math.sin(i*1.7)*p[3]*.45,p[2]+Math.sin(a)*p[3]*1.0);o.updateMatrix();fruits.setMatrixAt(i,o.matrix);}g.add(fruits);
    g.traverse(m=>{if(m.isMesh){m.castShadow=m.receiveShadow=true;}});
    leaf.raycast=()=>{};
    return g;
  }
  // 椰子樹:一圈圈環紋、微微彎的樹幹,九片羽狀大葉子(一條條小葉都是壓扁的黏土)和幾顆椰子。height 是樹冠的高度
  let leafletG=null;
  function leaflet(){if(leafletG)return leafletG;leafletG=new THREE.SphereGeometry(1,7,6);const p=leafletG.attributes.position;      // 小葉:根部圓、尖端收細,從原點往 +x 長
    for(let i=0;i<p.count;i++){const u=(p.getX(i)+1)/2,w=1-.72*u*u;p.setXYZ(i,u,p.getY(i)*w,p.getZ(i)*w);}leafletG.computeVertexNormals();return leafletG;}
  function palm(height=5.4,k=0){
    const g=new THREE.Group(),lean=.42+(k%3)*.14,at=t=>V(lean*t*t,height*t,0);
    { const N=46,M=14,pos=[],col=[],idx=[],c=new THREE.Color();      // 樹幹:每一節上緣寬、下緣窄
      for(let i=0;i<=N;i++){const t=i/N,p=at(t),ring=(t*height*3.1)%1,r=(.20+.10*(1-t)+.16*Math.exp(-t*9))*(.90+.17*ring);
        for(let j=0;j<=M;j++){const a=j/M*6.2832;pos.push(p.x+Math.cos(a)*r,p.y,Math.sin(a)*r);c.setHSL(.078,.30,.44+.13*ring+.03*Math.sin(a*3+i));col.push(c.r,c.g,c.b);}}
      for(let i=0;i<N;i++)for(let j=0;j<M;j++){const a=i*(M+1)+j,b=a+M+1;idx.push(a,b,a+1,b,b+1,a+1);}
      const geo=new THREE.BufferGeometry();geo.setAttribute("position",new THREE.Float32BufferAttribute(pos,3));geo.setAttribute("color",new THREE.Float32BufferAttribute(col,3));geo.setIndex(idx);geo.computeVertexNormals();
      g.add(new THREE.Mesh(geo,skin)); }
    leaflet();
    const top=at(1),F=9,L=13,green=new THREE.MeshStandardMaterial({roughness:.72}),stalk=new THREE.MeshStandardMaterial({color:0x8fb257,roughness:.75});
    const leaves=new THREE.InstancedMesh(leafletG,green,F*L*2),o=new THREE.Object3D(),c=new THREE.Color(),X=V(1,0,0),q=new THREE.Quaternion(),spin=new THREE.Quaternion();let n=0;
    for(let f=0;f<F;f++){
      const a=f/F*6.2832+k*.9+(rand()-.5)*.25,len=2.15+rand()*.35,up=f%3===0?1.15:.72,dx=Math.cos(a),dz=Math.sin(a);
      const P=t=>V(top.x+dx*len*t*(1-.10*t),top.y+.04+len*(up*t-(.72+up*.62)*t*t),top.z+dz*len*t*(1-.10*t));      // 先往上、再彎下來
      g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([0,.25,.5,.75,1].map(P)),10,.042,5,false),stalk));
      for(let i=0;i<L;i++){const t=.14+.86*i/(L-1),p=P(t),dir=P(Math.min(1,t+.03)).sub(P(t-.03)).normalize(),size=.80*Math.sin(Math.PI*Math.min(.93,.20+.74*t))+.10;
        for(const s of [-1,1]){const d=V(-dz*s,-.34,dx*s).multiplyScalar(1-.55*t).addScaledVector(dir,.45+.75*t).normalize();
          q.setFromUnitVectors(X,d);spin.setFromAxisAngle(X,s*.35);o.position.copy(p);o.quaternion.copy(q).multiply(spin);o.scale.set(size,.030,.085);o.updateMatrix();leaves.setMatrixAt(n,o.matrix);
          leaves.setColorAt(n++,c.setHSL(.285+rand()*.035,.44+rand()*.10,.37+.10*t+rand()*.05));}}
    }
    leaves.raycast=()=>{};g.add(leaves);
    const nuts=new THREE.InstancedMesh(ball,clayMaterial({roughness:.55},.6),4);o.rotation.set(0,0,0);o.scale.set(.19,.21,.19);
    for(let i=0;i<4;i++){const a=i*1.65+k;o.position.set(top.x+Math.cos(a)*.27,top.y-.20-(i%2)*.08,Math.sin(a)*.27);o.updateMatrix();nuts.setMatrixAt(i,o.matrix);nuts.setColorAt(i,c.set(i%3?0x8a5a36:0x9aa84a));}g.add(nuts);
    g.traverse(m=>{if(m.isMesh){m.castShadow=m.receiveShadow=true;}});
    return g;
  }
  // 雞蛋花:矮胖分叉的樹幹、圓圓的樹形,每個枝頭一圈厚葉子,中間開白花黃心
  let petalG=null,paddleG=null;
  function frangipani(height=3.6,k=0){
    const g=new THREE.Group();g.scale.setScalar(height/3.6);
    const tips=[],limbs=[{a:[0,.02,0],b:[.04,1.15,0],r:.27,r2:.20,c:0xa89583}];
    for(const a of [0,1.26,2.51,3.77,5.03])limbs.push({a:[Math.cos(a)*.08,.10,Math.sin(a)*.08],b:[Math.cos(a)*.36,0,Math.sin(a)*.36],r:.12,r2:.07,c:0x97846f});
    for(let i=0;i<4;i++){const a=i*1.571+.3,m=[Math.cos(a)*.62,1.85+(i%2)*.16,Math.sin(a)*.62];limbs.push({a:[.04,1.08,0],b:m,r:.17,r2:.125,c:0xa89583});
      for(const s of [-1,1]){const b=a+s*.52,r=1.16+(i+s&1)*.10,t=[Math.cos(b)*r,2.30+((i*2+s+5)%3)*.15,Math.sin(b)*r];limbs.push({a:m,b:t,r:.12,r2:.095,c:0xb3a18d});tips.push(t);}}
    for(const [x,y,z] of [[.16,3.22,.08],[-.50,2.98,-.36],[.34,2.98,-.50],[-.26,2.94,.58]]){limbs.push({a:[.04,1.10,0],b:[x,y,z],r:.15,r2:.095,c:0xa89583});tips.push([x,y,z]);}
    g.add(new THREE.Mesh(part("frangipani",limbs,40),skin));
    if(!paddleG){paddleG=new THREE.SphereGeometry(1,12,9);const p=paddleG.attributes.position;      // 厚厚的槳形葉:中段最寬,尖端圓
      for(let i=0;i<p.count;i++){const u=(p.getX(i)+1)/2,w=.30+.85*Math.sin(Math.PI*Math.pow(u,1.25)*.9);p.setXYZ(i,u,p.getY(i)*w-u*u*1.1,p.getZ(i)*w);}paddleG.computeVertexNormals();}
    if(!petalG){petalG=new THREE.SphereGeometry(1,9,7);const p=petalG.attributes.position,col=[],c=new THREE.Color(),y0=new THREE.Color(0xffc52e),w0=new THREE.Color(0xfffaf0);      // 花瓣:從花心往 +x 長,根部黃、外面白
      for(let i=0;i<p.count;i++){const u=(p.getX(i)+1)/2,w=.45+.75*Math.sin(Math.PI*Math.min(1,u*.86));p.setXYZ(i,u,p.getY(i)*w+u*u*1.4,p.getZ(i)*w);c.copy(y0).lerp(w0,Math.min(1,Math.max(0,(u-.36)/.22)));col.push(c.r,c.g,c.b);}
      petalG.setAttribute("color",new THREE.Float32BufferAttribute(col,3));petalG.computeVertexNormals();}
    const LV=12,FL=5,leaves=new THREE.InstancedMesh(paddleG,new THREE.MeshStandardMaterial({roughness:.6}),tips.length*LV),petals=new THREE.InstancedMesh(petalG,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.55}),tips.length*FL*5);
    const o=new THREE.Object3D(),c=new THREE.Color();let n=0,m=0;o.rotation.order="YZX";
    const face=V(0,1,0),UP=V(0,1,0),tilt=new THREE.Quaternion(),turn=new THREE.Quaternion();
    tips.forEach(([x,y,z],t)=>{
      for(let i=0;i<LV;i++){const a=i*2.4+t,up=.22+.75*i/LV;o.position.set(x,y+.02,z);o.rotation.set(0,a,up);const L=.74-.16*i/LV+rand()*.08;o.scale.set(L,.055,.19);o.updateMatrix();leaves.setMatrixAt(n,o.matrix);leaves.setColorAt(n++,c.setHSL(.315+rand()*.03,.42+rand()*.08,.34+.10*i/LV+rand()*.04));}
      for(let f=0;f<FL;f++){const b=f*1.571+t*1.3,d=f?.30:0,fx=x+Math.cos(b)*d,fy=y+.46+(f?-.10:.08),fz=z+Math.sin(b)*d;
        // 花朝外傾,從旁邊也看得到黃色的花心
        face.set(Math.cos(b)*(f?.95:.1)+x*.35,1,Math.sin(b)*(f?.95:.1)+z*.35).normalize();tilt.setFromUnitVectors(UP,face);
        for(let i=0;i<5;i++){o.position.set(fx,fy,fz);o.quaternion.copy(tilt).multiply(turn.setFromAxisAngle(UP,i*1.2566+f));o.scale.set(.25,.034,.10);o.updateMatrix();petals.setMatrixAt(m++,o.matrix);}}
    });
    leaves.raycast=petals.raycast=()=>{};g.add(leaves,petals);
    g.traverse(q=>{if(q.isMesh){q.castShadow=q.receiveShadow=true;}});
    petals.receiveShadow=false;leaves.castShadow=true;
    return g;
  }
  // 旅人蕉:葉子排成一把大扇子。扇面朝 +z;葉片邊緣有幾道被風吹開的裂口
  let bladeG=null;
  function travellers(height=5.2,k=0){
    const g=new THREE.Group(),H=2.5;g.scale.setScalar(height/5.2);
    { const N=26,M=14,pos=[],col=[],idx=[],c=new THREE.Color();
      for(let i=0;i<=N;i++){const t=i/N,ring=(t*6)%1,r=(.25+.13*Math.exp(-t*8)-.03*t)*(.92+.13*ring);
        for(let j=0;j<=M;j++){const a=j/M*6.2832;pos.push(Math.cos(a)*r,H*.92*t,Math.sin(a)*r);c.setHSL(.088,.24,.46+.12*ring);col.push(c.r,c.g,c.b);}}
      for(let i=0;i<N;i++)for(let j=0;j<M;j++){const a=i*(M+1)+j,b=a+M+1;idx.push(a,b,a+1,b,b+1,a+1);}
      const geo=new THREE.BufferGeometry();geo.setAttribute("position",new THREE.Float32BufferAttribute(pos,3));geo.setAttribute("color",new THREE.Float32BufferAttribute(col,3));geo.setIndex(idx);geo.computeVertexNormals();g.add(new THREE.Mesh(geo,skin)); }
    if(!bladeG){const N=44,M=6,pos=[],idx=[];      // 上下兩面做成有厚度的一片,從原點往 +y 長
      for(const s of [1,-1])for(let i=0;i<=N;i++){const u=i/N,w=Math.pow(Math.sin(Math.PI*Math.min(1,.05+.95*Math.pow(u,.82))),.62),cut=[.27,.44,.60,.76].some((q,n)=>Math.abs(u-q-(n%2)*.02)<.012)?.45:1;
        for(let j=0;j<=M;j++){const v=j/M*2-1,e=1-Math.pow(Math.abs(v),4);pos.push(v*w*(Math.abs(v)>.5?Math.max(cut,.5/Math.abs(v)):1),u,s*.11*e*Math.sqrt(w)+.34*v*v*w+.5*u*u);}}
      const W=M+1,K=(N+1)*W;for(let i=0;i<N;i++)for(let j=0;j<M;j++){const a=i*W+j,b=a+W;idx.push(a,a+1,b,b,a+1,b+1,K+a,K+b,K+a+1,K+b,K+b+1,K+a+1);}
      bladeG=new THREE.BufferGeometry();bladeG.setAttribute("position",new THREE.Float32BufferAttribute(pos,3));bladeG.setIndex(idx);bladeG.computeVertexNormals();}
    const F=13,blades=new THREE.InstancedMesh(bladeG,new THREE.MeshStandardMaterial({roughness:.62,side:THREE.DoubleSide}),F),stems=new THREE.InstancedMesh(new THREE.CylinderGeometry(.55,1,1,7).translate(0,.5,0),new THREE.MeshStandardMaterial({roughness:.7}),F*2),o=new THREE.Object3D(),c=new THREE.Color();
    for(let f=0;f<F;f++){const e=f/(F-1)*2-1,a=e*1.06+(rand()-.5)*.03,L=1.28-.14*e*e+rand()*.08,s=f%2?1:-1,x0=Math.sin(a)*.10,y0=H*.84-.16*Math.abs(e),z0=s*.035;
      o.rotation.set(0,0,-a);
      o.position.set(x0,y0,z0);o.scale.set(.085,L,.07);o.updateMatrix();stems.setMatrixAt(f*2,o.matrix);stems.setColorAt(f*2,c.setHSL(.20,.40,.56));
      const px=x0+Math.sin(a)*L,py=y0+Math.cos(a)*L,B=1.42-.22*e*e+rand()*.1;
      o.position.set(px-Math.sin(a)*.05,py-Math.cos(a)*.05,z0);o.scale.set(.27,B,.20);o.updateMatrix();blades.setMatrixAt(f,o.matrix);blades.setColorAt(f,c.setHSL(.30+rand()*.035,.44+rand()*.08,.37+rand()*.07));
      o.scale.set(.036,B*.5,.036);o.updateMatrix();stems.setMatrixAt(f*2+1,o.matrix);stems.setColorAt(f*2+1,c.setHSL(.20,.45,.62));}
    blades.raycast=stems.raycast=()=>{};g.add(stems,blades);
    g.traverse(q=>{if(q.isMesh){q.castShadow=q.receiveShadow=true;}});
    return g;
  }
  // 乾砌石牆:三層不規則的石頭,頂上一排直立的石片。gap 是橋頭留的缺口
  function stoneWall(radius,center,gap){
    const geo=new THREE.IcosahedronGeometry(1,2),p=geo.attributes.position,v=V(0,0,0);
    for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i);const m=Math.max(Math.abs(v.x),Math.abs(v.y),Math.abs(v.z));v.multiplyScalar(.58+.42/m*.86);p.setXYZ(i,v.x,v.y,v.z);}
    geo.computeVertexNormals();
    const spots=[],span=Math.PI*2-2*gap;
    for(let row=0;row<4;row++){
      let a=center+gap+rand()*.01;const end=center+gap+span;
      while(a<end){
        const top=row===3,w=top?.13+rand()*.05:.24+rand()*.20,h=top?.19+rand()*.06:.145;
        a+=w/radius;if(a>end)break;
        spots.push([a,row,w,h]);a+=w/radius*.94;
      }
    }
    const mesh=new THREE.InstancedMesh(geo,clayMaterial({roughness:.95},1.6),spots.length),o=new THREE.Object3D(),c=new THREE.Color();
    spots.forEach(([a,row,w,h],i)=>{
      const top=row===3;
      o.position.set(Math.sin(a)*radius+(rand()-.5)*.05,top?.93:.13+row*.265,Math.cos(a)*radius+(rand()-.5)*.05);
      o.rotation.set((rand()-.5)*.14,a+(rand()-.5)*.14,top?(rand()-.5)*.4:(rand()-.5)*.13);
      o.scale.set(w,h,(top?.17:.25)+rand()*.05);o.updateMatrix();mesh.setMatrixAt(i,o.matrix);
      const t=rand();mesh.setColorAt(i,c.setHSL(.095+t*.03,.10+rand()*.10,.43+rand()*.20));
    });
    // 牆心:石頭縫隙後面是深色的土,不會看到海
    const core=new THREE.Mesh(new THREE.CylinderGeometry(radius,radius,.86,160,1,true,center+gap,span),new THREE.MeshStandardMaterial({color:0x4d453b,roughness:1,side:THREE.DoubleSide}));
    core.position.y=.43;mesh.add(core);
    mesh.castShadow=mesh.receiveShadow=true;return mesh;
  }
  // 草叢:牆腳與草地上一撮撮的植絨草。ok(x,z) 決定哪裡可以長
  function tufts(radius,ok,most=7500){
    const g=new THREE.BufferGeometry(),P=[],N=[];
    for(let i=0;i<7;i++){const a=i*2.4,x=Math.cos(a)*.07,z=Math.sin(a)*.07,b=a+1.57,w=.026,h=.13+.06*((i*5)%3);
      P.push(x+Math.cos(b)*w,0,z+Math.sin(b)*w,x-Math.cos(b)*w,0,z-Math.sin(b)*w,x*2.6,h,z*2.6);for(let k=0;k<3;k++)N.push(0,1,0);}
    g.setAttribute("position",new THREE.Float32BufferAttribute(P,3));g.setAttribute("normal",new THREE.Float32BufferAttribute(N,3));
    g.setIndex(Array.from({length:7},(_,i)=>[i*3,i*3+1,i*3+2,i*3+1,i*3,i*3+2]).flat());    // 兩面都畫,而且都朝上受光,才不會一半是黑的
    const list=[];
    for(let i=0;i<most*2.15&&list.length<most;i++){
      const edge=i%3===0,a=rand()*6.283,r=edge?radius-1.35-rand()*rand()*1.6:Math.sqrt(rand())*(radius-1.6),x=Math.sin(a)*r,z=Math.cos(a)*r;
      if(ok(x,z))list.push([x,z,edge?1.25:.62+rand()*.4]);
    }
    const mesh=new THREE.InstancedMesh(g,new THREE.MeshStandardMaterial({roughness:1}),list.length),o=new THREE.Object3D(),c=new THREE.Color();
    list.forEach(([x,z,s],i)=>{o.position.set(x,.03,z);o.rotation.y=rand()*6;o.scale.set(s*1.2,s,s*1.2);o.updateMatrix();mesh.setMatrixAt(i,o.matrix);mesh.setColorAt(i,c.setHSL(.275+rand()*.045,.42+rand()*.12,.38+rand()*.13));});
    mesh.receiveShadow=true;mesh.raycast=()=>{};return mesh;
  }
  // 石砌牆面的貼圖(馬廄):灰褐色的石頭、深色的縫
  function masonry(c,w,h){
    c.fillStyle="#5d544a";c.fillRect(0,0,w,h);
    for(let y=0,row=0;y<h;row++){
      const rh=25+rand()*11;
      for(let x=-rand()*40;x<w;){
        const rw=34+rand()*46,l=50+rand()*24,s=6+rand()*9;
        c.fillStyle=`hsl(${32+rand()*12} ${s}% ${l*.86}%)`;c.beginPath();c.roundRect(x+2,y+2,rw-4,rh-4,8);c.fill();
        c.fillStyle=`hsl(${36+rand()*8} ${s}% ${l}%)`;c.beginPath();c.roundRect(x+4,y+3,rw-9,rh-10,7);c.fill();
        for(let k=0;k<7;k++){c.fillStyle=k%2?"rgba(255,250,235,.16)":"rgba(50,42,34,.14)";c.beginPath();c.ellipse(x+6+rand()*(rw-12),y+5+rand()*(rh-10),2+rand()*5,1+rand()*3,rand()*3,0,7);c.fill();}
        x+=rw;
      }
      y+=rh;
    }
  }
  // 廣場:一塊塊壓平的黏土石板,圍成一圈一圈
  function cobbles(c,w,h){
    c.fillStyle="#bfa987";c.fillRect(0,0,w,h);c.translate(w/2,h/2);const R=w/2;
    for(let ring=0;ring<7;ring++){
      const r0=ring*R/7,r1=(ring+1)*R/7,n=ring?Math.round(ring*6.2):1;
      for(let i=0;i<n;i++){
        const a=(i+ring*.37)/n*6.2832,s=3.1416/n-.022*7/(ring+1)*.62;
        const path=k=>{c.beginPath();if(ring){c.arc(0,0,r1-3-k,a-s,a+s);c.arc(0,0,r0+3+k,a+s,a-s,true);}else c.arc(0,0,r1-3-k,0,7);c.closePath();};
        const l=73+rand()*10,t=32+rand()*8;c.lineJoin="round";
        c.fillStyle=c.strokeStyle=`hsl(${t} 30% ${l*.82}%)`;c.lineWidth=5;path(4);c.fill();c.stroke();c.fillStyle=c.strokeStyle=`hsl(${t} 34% ${l}%)`;c.lineWidth=4;path(7);c.fill();c.stroke();
      }
    }
  }
  // 讓佈景裡原本的東西也像上了漆的模型:有貼圖的加上凹凸,顏色收成自然一點
  function dress(root,keep=false,skip=null,depth=.7){
    const seen=new Set();
    (function walk(o){
      if(skip&&skip.has(o))return;for(const c of o.children)walk(c);
      if(!o.isMesh||!o.material)return;
      for(const m of [].concat(o.material)){
        if(seen.has(m)||!m.isMeshStandardMaterial||m.vertexColors||m.customProgramCacheKey().startsWith("clay")||m.customProgramCacheKey().startsWith("wool"))continue;
        seen.add(m);
        if(m.map){if(!m.bumpMap){m.bumpMap=m.map;m.bumpScale=2.2;}m.roughness=Math.max(m.roughness,.75);}
        else if(m.metalness<.3&&!m.transparent){
          if(!keep){const hsl={};m.color.getHSL(hsl);m.color.setHSL(hsl.h,hsl.s*.80,hsl.l*.94);}
          const worn=clayMaterial({},depth);m.onBeforeCompile=worn.onBeforeCompile;m.customProgramCacheKey=worn.customProgramCacheKey;
        }
        m.needsUpdate=true;
      }
    })(root);
  }
  function step(){wind.value=tick()/12%1000;boil.value=Math.floor(performance.now()/250)%3;}
  return {puppet,hen,tree,palm,frangipani,travellers,stoneWall,tufts,masonry,cobbles,dress,eyeball,step,noise,part,skins,clayMaterial};
}
