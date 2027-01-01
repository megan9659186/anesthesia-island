/* 畫風:stopmotion(定格黏土偶,立體的部分在 js/clay-set.js、js/clay-isle.js)是整座麻醉島的預設畫風。
   其他是試做,網址加 ?style=papercut(剪紙)、clay(黏土)、felt(羊毛氈)、crayon(蠟筆童書)、pixel(像素)才會用到,只針對好麻吉農場島調整;?style=classic 是原本的畫風。
   做法:① 立體材質的明暗(剪紙、蠟筆、像素改成一階一階平塗);② 最後合成時依深度畫出各種材質的邊緣、影子與紋理;
         ③ 草地、果樹、海浪、天空用同一套構圖,換成各材質的畫法(layer)。 */
const STYLE_KINDS=["papercut","clay","felt","crayon","pixel","stopmotion"];
function createStyleKit(THREE,kind){
  // ① 平塗:只留幾階明暗,像用深淺不同的色紙拼出立體面
  if(!["clay","felt","stopmotion"].includes(kind))for(const type of ["physical","lambert","phong"]){
    const lib=THREE.ShaderLib[type];
    lib.fragmentShader=lib.fragmentShader.replace("#include <opaque_fragment>",`
      vec3 paperBase=max(diffuseColor.rgb,vec3(.012));
      vec3 paperGlow=totalEmissiveRadiance;
      float paperLit=dot(outgoingLight-paperGlow,vec3(.3333))/dot(paperBase,vec3(.3333));
      float paperStep=paperLit*5.2, paperSoft=clamp(fwidth(paperStep),.01,.5);
      float paperTone=(floor(paperStep)+smoothstep(1.-paperSoft,1.,fract(paperStep))+.55)/5.2;
      outgoingLight=paperBase*clamp(paperTone,.10,1.05)+paperGlow;
      #include <opaque_fragment>
    `);
  }

  const noise=`
    float cutHash(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
    float cutNoise(vec3 p){
      vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
      return mix(mix(mix(cutHash(i),cutHash(i+vec3(1,0,0)),f.x),mix(cutHash(i+vec3(0,1,0)),cutHash(i+vec3(1,1,0)),f.x),f.y),
        mix(mix(cutHash(i+vec3(0,0,1)),cutHash(i+vec3(1,0,1)),f.x),mix(cutHash(i+vec3(0,1,1)),cutHash(i+vec3(1,1,1)),f.x),f.y),f.z);
    }`;

  // ② 合成
  const common=`
    uniform sampler2D painting,depthMap;
    uniform vec2 pixel;
    uniform vec4 projection;
    uniform mat4 unproject;
    varying vec2 point;
    ${noise}
    float zAt(vec2 p){return texture2D(depthMap,p).r;}
    float away(float d){float z=2.*d-1.;return (projection.y-z*projection.w)/(projection.x-z*projection.z);}
    vec3 place(vec2 p,float d){vec4 w=unproject*vec4(vec3(p,d)*2.-1.,1.);return w.xyz/w.w;}
    // 紙纖維:密度跟著鏡頭遠近換,但黏在物體上,不會隨畫面滑動
    float fibre(vec3 w,float size){
      float octave=log2(1./max(size,.0004)/2.6),low=floor(octave),t=smoothstep(.2,.8,octave-low);
      float a=exp2(low),b=a*2.;
      float grain=mix(cutNoise(w*a),cutNoise(w*b),t);
      float thread=mix(cutNoise(w.yzx*vec3(a*.22,a,a)*.8),cutNoise(w.yzx*vec3(b*.22,b,b)*.8),t);
      return grain*.6+thread*.4;
    }
    vec2 grad0;float z0,d0,slope,size,edge,rimShow,facing,shade;vec3 w,color;
    // 量出這個像素的位置、是不是一片東西的邊緣、有沒有落在別人的影子裡
    void measure(vec2 at,float throwLen){
      z0=zAt(at);d0=away(z0);
      slope=(away(min(1.,z0+.0001))-away(max(0.,z0-.0001)))/(min(1.,z0+.0001)-max(0.,z0-.0001));
      w=place(at,z0);
      size=length(place(at+vec2(pixel.x,0.),z0)-w);    // 一個像素在這裡有多大
      color=texture2D(painting,at).rgb;
      color=pow(max(color,vec3(.0001)),vec3(.47));

      // 切邊:旁邊的東西比較遠,表示自己是上面那張紙的邊
      float rim=clamp(.055/size,1.,6.);rimShow=smoothstep(.10,.75,.05/size);
      edge=0.;vec2 side=vec2(0.);
      for(int ring=1;ring<=2;ring++)for(int i=0;i<4;i++){
        float a=float(i)*.7854;vec2 q=vec2(cos(a),sin(a)),o=max(vec2(1.),floor(abs(q)*rim*float(ring)*.5+.5))*sign(q)*step(.01,abs(q))*pixel;
        float f=(zAt(at+o)-z0)*slope,b=(zAt(at-o)-z0)*slope;
        float gap=smoothstep(.10,.24,f+b)*(1.-.62*smoothstep(.08,.2,min(f,b)));   // 兩邊都空的是細枝、小花,白邊淡一點
        edge=max(edge,gap*(ring==1?1.:.72));side+=q*gap*sign(f-b);
      }
      facing=dot(normalize(side+vec2(.0001)),normalize(vec2(-.6,.8)));

      // 影子:左上方有比較近的紙,就在這一層落下影子
      vec2 grad=vec2(0.);
      {vec2 o=pixel*2.;
        float r=zAt(at+vec2(o.x,0.))-z0,l=z0-zAt(at-vec2(o.x,0.));
        float t=zAt(at+vec2(0.,o.y))-z0,b=z0-zAt(at-vec2(0.,o.y));
        grad=vec2(abs(r)<abs(l)?r:l,abs(t)<abs(b)?t:b)*.5;grad0=grad;}
      float reach=clamp(throwLen/size,3.,30.),total=0.;shade=0.;
      vec2 sun=normalize(vec2(-.6,.8)),across=vec2(sun.y,-sun.x);
      for(int i=1;i<=6;i++)for(int j=-1;j<=1;j++){
        float k=float(i)/6.;
        vec2 o=floor((sun*k+across*float(j)*.22*k)*reach+.5);
        float gap=(z0+dot(grad,o)-zAt(at+o*pixel))*slope;
        float weight=1.15-k;
        shade+=smoothstep(.10+size*.8,.30+size*2.,gap)*(1.-.45*smoothstep(4.,16.,gap))*weight;total+=weight;
      }
      shade=smoothstep(0.,.72,shade/total);

    }
`;
  const mains={};
  mains.papercut=`
    void main(){
      measure(point,.42);
      float g=fibre(w,size);
      float lit=fibre(w+vec3(-.6,.8,.35)*size*1.7,size);
      float tooth=(g-.5)*.085+(g-lit)*.20;
      float mottled=cutNoise(w*.55)-.5;
      if(z0>.99999){tooth=(cutNoise(vec3(point/pixel*.42,1.))-.5)*.05;mottled=0.;}
      float lum=dot(color,vec3(.29,.55,.16));
      color=mix(vec3(lum),color,1.06);
      color=mix(color,vec3(.985,.955,.90),.075);                 // 色紙都帶一點米白
      color*=1.+tooth+mottled*.035;
      color=mix(color,color*vec3(.50,.47,.56),shade*.74*(1.-edge*.6));
      vec3 core=mix(color,vec3(.995,.975,.935),.80);              // 紙芯
      color=mix(color,mix(color*.80,core,smoothstep(-.55,.25,facing)),edge*rimShow);
      gl_FragColor=vec4(color,1.);
    }`;
  // 黏土:邊緣圓鼓鼓、有指紋和捏過的凹凸、柔柔的反光
  mains.clay=`
    void main(){
      measure(point,.62);
      vec2 sun=normalize(vec2(-.6,.8)),bend=vec2(0.);float hollow=0.;
      float swell=clamp(.15/size,1.5,20.);
      for(int ring=1;ring<=2;ring++)for(int i=0;i<6;i++){
        float a=float(i)*1.0472+float(ring)*.52;vec2 q=vec2(cos(a),sin(a));
        vec2 o=floor(q*swell*float(ring)*.5+.5);
        float gap=(zAt(point+o*pixel)-z0-dot(grad0,o))*slope;
        bend+=q*smoothstep(.06,.35,gap);hollow+=smoothstep(.06,.4,-gap)*(1.-smoothstep(2.,6.,-gap));
      }
      bend/=4.6;hollow/=12.;
      // 捏過的大起伏(柔和),靠近時才看得到細小的凹凸
      vec3 toward=vec3(-.6,.8,.35)*.22;
      float knead=cutNoise(w*.95)-cutNoise((w+toward)*.95);
      float grit=(cutNoise(w*7.)-cutNoise((w+toward*.14)*7.))*(1.-smoothstep(.012,.035,size));
      // 指紋:每隔一小塊隨機按一枚
      vec3 cell=floor(w*1.15),mid=(cell+.5+.5*(vec3(cutHash(cell),cutHash(cell+7.),cutHash(cell+13.))-.5))/1.15;
      vec3 r=w-mid;float ring=length(r*vec3(1.,1.35,1.))+.03*cutNoise(w*4.);
      float print=sin(ring*105.)*(1.-smoothstep(.16,.34,ring))*step(.45,cutHash(cell+3.))*(1.-smoothstep(.008,.022,size));
      float light=dot(bend,sun);
      float lum=dot(color,vec3(.29,.55,.16));
      color=mix(vec3(lum),color,1.10);color=mix(color,vec3(1.,.96,.91),.12);
      if(z0<.99999){
        color*=1.+light*.42+knead*.24+grit*.10+print*.05;
        color=mix(color,color*vec3(.52,.44,.52),clamp(shade*.62+hollow*1.1,0.,.75));
        color+=vec3(1.,.97,.92)*smoothstep(.34,.80,light)*.17;
      }
      gl_FragColor=vec4(color,1.);
    }`;
  // 羊毛氈:毛毛的邊、纖維、沿著邊緣的縫線
  mains.felt=`
    float band(float r){
      float hit=0.;
      for(int i=0;i<8;i++){float a=float(i)*.7854;vec2 o=floor(vec2(cos(a),sin(a))*r+.5);
        hit=max(hit,smoothstep(.12,.26,(zAt(point+o*pixel)-z0-dot(grad0,o))*slope));}
      return hit;
    }
    void main(){
      float z=zAt(point);vec3 v=place(point,z);float s=length(place(point+vec2(pixel.x,0.),z)-v);
      float fuzz=clamp(.045/s,.8,7.),f=clamp(1./(s*3.2),2.,60.);
      vec2 stray=(vec2(cutNoise(v*f),cutNoise(v.zxy*f+9.))-.5)+.6*(vec2(cutNoise(v*f*2.3),cutNoise(v.yzx*f*2.3))-.5);
      vec2 at=point+stray*fuzz*2.*pixel;
      measure(at,.40);
      vec3 crisp=pow(max(texture2D(painting,point+stray*fuzz*.5*pixel).rgb,vec3(.0001)),vec3(.47));
      color=mix(crisp,color,step(.25,abs(z0-z)*slope));   // 圖案和招牌的字少位移一點,看得清楚
      float wool=fibre(w,size),lit=fibre(w+vec3(-.6,.8,.35)*size*2.4,size);
      float hair=cutNoise(vec3(w.x*f*.16+w.y*f*.7,w.y*f*.16-w.z*f*.6,w.z*f*.2+w.x*f*.5));
      float lum=dot(color,vec3(.29,.55,.16));
      color=mix(vec3(lum),color,.94);color=mix(color,vec3(.96,.92,.87),.10);
      if(z0<.99999){
        color*=1.+(wool-.5)*.27+(wool-lit)*.36+(hair-.5)*.12+(cutNoise(w*1.4)-.5)*.08;
        color+=vec3(.10)*smoothstep(.70,.86,hair);
        color=mix(color,color*vec3(.48,.44,.52),shade*.66);
        color*=1.-edge*.12;
        z0=z;w=v;
        float inner=clamp(.105/s,2.,16.),seam=band(inner*1.38)*(1.-band(inner));
        float dash=smoothstep(-.10,.12,sin((v.x+v.z*.8+v.y*1.25)*21.));
        color=mix(color,vec3(.99,.96,.88),seam*dash*smoothstep(1.4,3.2,.05/s)*.88);
      }else color*=1.+(cutNoise(vec3(point/pixel*vec2(.11,.5),2.))-.5)*.09;
      gl_FragColor=vec4(color,1.);
    }`;
  // 蠟筆童書:畫紙的顆粒、一筆一筆的塗色、手抖的線
  mains.crayon=`
    void main(){
      float z=zAt(point);vec3 v=place(point,z);
      vec2 screen=point/pixel;float dpr=max(1.,1./pixel.y/760.);
      vec2 shake=vec2(cutNoise(vec3(screen/dpr*.035,3.)),cutNoise(vec3(screen/dpr*.035,8.)))-.5;
      measure(point+shake*4.*dpr*pixel,.30);
      float octave=exp2(floor(log2(1./max(size,.0004)/4.2/dpr)+.5));
      vec3 u=w*octave;
      float dir=dot(color,vec3(1.7,.6,2.3));float sway=.55+.5*sin(floor(dir*3.)*2.1);
      vec2 line=vec2(u.x+u.y*.35+u.z*.55,u.y*.95-u.z*.75+u.x*.2);
      line=mat2(cos(sway),sin(sway),-sin(sway),cos(sway))*line;
      if(z0>.99999)line=vec2(screen.x*.10+screen.y*.06,screen.y*.22-screen.x*.10)/dpr;
      float wax=cutNoise(vec3(line.x*.10,line.y*1.25,1.))*.6+cutNoise(vec3(line.x*.22,line.y*2.6,5.))*.4;
      float tooth=cutNoise(vec3(screen/dpr*.62,1.))*.6+cutNoise(vec3(screen/dpr*1.3,4.))*.4;
      float press=smoothstep(.17,.47,wax*.62+tooth*.50-.03+shade*.10);
      vec3 sheet=vec3(.995,.975,.93)*(1.-.045*(1.-tooth));
      float lum=dot(color,vec3(.29,.55,.16));
      vec3 stick=mix(vec3(lum),color,1.22);stick=mix(stick,vec3(1.),.06);
      stick*=1.-.13*smoothstep(.45,.75,wax);
      stick*=1.-.30*shade;
      color=mix(sheet,stick,mix(.30,1.,press));
      float ink=edge;
      vec2 k=pixel*1.3*dpr;vec2 at=point+shake*4.*dpr*pixel;
      float tint=length(texture2D(painting,at+vec2(k.x,0.)).rgb-texture2D(painting,at-vec2(k.x,0.)).rgb)+length(texture2D(painting,at+vec2(0.,k.y)).rgb-texture2D(painting,at-vec2(0.,k.y)).rgb);
      ink=max(ink,smoothstep(.22,.6,tint)*.55);
      ink*=smoothstep(.12,.46,tooth*.75+wax*.35);
      color=mix(color,stick*.28+vec3(.09,.05,.05),ink*.86);
      gl_FragColor=vec4(color,1.);
    }`;
  // 像素:復古掌機的大格子、有限的顏色、深色描邊
  mains.pixel=`
    void main(){
      vec2 screen=1./pixel;float block=max(2.,floor(screen.y/250.+.5));
      vec2 tile=floor(point*screen/block),mid=(tile*block+block*.5)*pixel;
      measure(mid,.40);
      vec3 mean=vec3(0.);
      for(int x=0;x<3;x++)for(int y=0;y<3;y++)mean+=texture2D(painting,mid+(vec2(float(x),float(y))-1.)*block*.3*pixel).rgb;
      color=pow(max(mean/9.,vec3(.0001)),vec3(.47));
      float o=0.;
      for(int i=0;i<4;i++){vec2 q=i==0?vec2(1,0):i==1?vec2(-1,0):i==2?vec2(0,1):vec2(0,-1);
        o=max(o,step(.34+size*block*1.6,(zAt(mid+q*block*pixel)-z0-dot(grad0,q*block))*slope));}
      float lum=dot(color,vec3(.29,.55,.16));
      color=mix(vec3(lum),color,1.30);color=(color-.5)*1.08+.51;
      color=mix(color,color*vec3(.50,.52,.72),step(.42,shade)*.62);
      vec2 m=mod(tile,4.);
      float bayer=mod(m.x*2.+m.y*3.+floor(m.y*.5)*m.x,4.)/4.-.375;
      color=floor(color*8.+.5+bayer*.42)/8.;
      color=mix(color,color*vec3(.24,.22,.36),o*.88);
      gl_FragColor=vec4(clamp(color,0.,1.),1.);
    }`;
  // 定格黏土偶:立體感和影子都是真的燈光,這裡只負責「攝影機」——遠景柔化、接觸陰影、清新的底片
  mains.stopmotion=`
    uniform float focusDepth;
    // 島上的東西不論遠近都要清楚,只有很遠的海面、山和天空柔一點點(以前近的東西也會虛化,鏡頭拉近時小麻會糊掉)
    float blurOf(float d){return smoothstep(focusDepth+60.,focusDepth+230.,d);}
    void main(){
      float z0=zAt(point),d0=away(z0),c0=z0>.99999?1.:blurOf(d0);
      vec3 w=place(point,z0);float size=length(place(point+vec2(pixel.x,0.),z0)-w);
      float slope=(away(min(1.,z0+.0001))-away(max(0.,z0-.0001)))/(min(1.,z0+.0001)-max(0.,z0-.0001));
      float reach=.0028/pixel.y;
      vec3 sum=texture2D(painting,point).rgb;float total=1.;
      float turn=cutHash(vec3(point/pixel,1.))*6.283;
      if(c0>0.)for(int i=1;i<=12;i++){                     // c0=0(島上的東西)算出來一定和原色一樣,直接略過,省一半的貼圖讀取
        float r=sqrt(float(i)/12.),a=float(i)*2.39996+turn;
        vec2 at=point+vec2(cos(a),sin(a))*r*reach*pixel;
        float z=zAt(at),d=away(z),c=z>.99999?1.:blurOf(d);
        float spread=d>d0?min(c,c0):c;                     // 清楚的主角不會暈到模糊的背景上
        float k=smoothstep(r-.12,r+.02,spread);
        sum+=texture2D(painting,at).rgb*k;total+=k;
      }
      vec3 color=sum/total;
      // 接觸陰影:牆腳、腳底、毛和身體交界的地方暗一點
      if(z0<.99999){
        vec2 gx=vec2(zAt(point+vec2(pixel.x*2.,0.))-z0,z0-zAt(point-vec2(pixel.x*2.,0.)))*.5;
        vec2 gy=vec2(zAt(point+vec2(0.,pixel.y*2.))-z0,z0-zAt(point-vec2(0.,pixel.y*2.)))*.5;
        vec2 g=vec2(abs(gx.x)<abs(gx.y)?gx.x:gx.y,abs(gy.x)<abs(gy.y)?gy.x:gy.y);
        float hollow=0.,span=clamp(.30/size,3.,46.);
        for(int i=0;i<12;i++){
          float a=float(i)*2.39996+turn;vec2 o=floor(vec2(cos(a),sin(a))*span*sqrt((float(i)+.5)/12.)+.5);
          float gap=-(zAt(point+o*pixel)-z0-dot(g,o))*slope;
          hollow+=smoothstep(.03+size*.8,.22,gap)*(1.-smoothstep(.5,1.4,gap));
        }
        color*=mix(vec3(1.),vec3(.50,.47,.52),min(1.,hollow/12.*1.5)*(1.-c0*.7));
      }
      // 清新的顏色:亮部收得柔、暗部乾淨不偏黃
      color=max(color,0.)*.92;
      color=(color*(2.51*color+.03))/(color*(2.43*color+.59)+.14);
      color=pow(max(color,vec3(.0001)),vec3(1./2.2));
      float lum=dot(color,vec3(.29,.55,.16));
      color=mix(vec3(lum),color,1.10);
      color+=vec3(.006,.012,.018)*(1.-lum);
      vec2 v=point-.5;color*=1.-dot(v,v)*.16;
      color+=(cutHash(vec3(floor(point/pixel/1.5),3.))-.5)*.010;
      gl_FragColor=vec4(color,1.);
    }`;
  const fragment=common+mains[kind];

  // ③ 海:沿著島岸一圈圈的色紙浪,外海是一條條長浪
  const sea=`
    uniform float uT,uNight; uniform vec3 uSky; varying vec3 vW; varying float vR;
    #include <fog_pars_vertex>
    #include <fog_pars_fragment>
    vec3 sheet(float n){
      n=clamp(n,0.,5.);
      vec3 c=mix(vec3(.80,.90,.84),vec3(.53,.79,.77),clamp(n,0.,1.));
      c=mix(c,vec3(.30,.65,.70),clamp(n-1.,0.,1.));c=mix(c,vec3(.22,.56,.66),clamp(n-2.,0.,1.));
      c=mix(c,vec3(.18,.48,.61),clamp(n-3.,0.,1.));return mix(c,vec3(.15,.42,.56),clamp(n-4.,0.,1.));
    }
    void main(){
      vec2 q=vW.xz;float d=vR-30.;
      float wob=.75*sin(q.x*.42+sin(q.y*.17)*1.6+uT*.22)+.75*sin(q.y*.47+sin(q.x*.19)*1.5-uT*.19)+.35*sin((q.x-q.y)*.93+uT*.3);
      float level=5.,near=99.,lip=99.;
      float stops[5];stops[0]=1.6;stops[1]=4.4;stops[2]=8.2;stops[3]=13.;stops[4]=19.;
      for(int i=4;i>=0;i--){
        float past=d-stops[i]-wob*(.55+float(i)*.22);
        if(past<0.){level=float(i);lip=-past;}else near=min(near,past);
      }
      vec3 c=sheet(level);
      float thin=1.;
      if(level>4.5){                                              // 外海的長浪
        float row=q.y*.115+q.x*.035+.34*abs(sin(q.x*.13+floor(q.y*.115+q.x*.035)*1.7+uT*.12));
        float f=fract(row);
        thin=1.-smoothstep(.02,.085,fwidth(q.y*.115+q.x*.035));    // 很遠的浪擠在一起時,線條淡掉
        c*=mix(1.,mix(.92,1.10,mod(floor(row),2.)),thin);
        c=mix(vec3(.30,.57,.67),c,.35+.65*thin);
        lip=min(lip,(1.-f)*8.);near=min(near,f*8.);
      }
      float soft=clamp(fwidth(d)*1.2,.03,.6);
      ${{papercut:"c*=1.-.30*exp(-near*1.5)*thin;",felt:"c*=1.-.26*exp(-near*2.)*thin;",crayon:"c=mix(c,vec3(.95,.98,.95),.16);",pixel:"",
        clay:"c*=1.-.34*exp(-near*2.2)*thin;c*=1.+.34*exp(-pow((lip-.55)*1.7,2.))*thin-.10*smoothstep(1.,3.,lip);"}[kind]}
      ${{papercut:"c=mix(c,vec3(.93,.96,.90),(1.-smoothstep(.13,.13+soft,lip))*.62*thin);",clay:"c+=vec3(.16)*exp(-pow((lip-.42)*5.,2.))*thin;",
        felt:"c=mix(c,vec3(.95,.96,.90),smoothstep(.30,.36,lip)*(1.-smoothstep(.42,.48,lip))*smoothstep(-.1,.1,sin((q.x+q.y)*5.))*.8*thin);",
        crayon:"c=mix(c,vec3(.12,.34,.52),(1.-smoothstep(.10,.10+soft,lip))*.75*thin);",pixel:"c=mix(c,vec3(.95,1.,.96),(1.-smoothstep(.34,.36+soft,lip))*.85*thin);"}[kind]}
      c=mix(c,uSky,.05);c*=1.-uNight*.68;
      gl_FragColor=vec4(c*c,1.);
      #include <fog_fragment>
    }`.replace("#include <fog_pars_vertex>","");

  // 天空:由淺到深的幾張紙,地平線上疊兩排遠山
  const sky=`
    uniform vec3 top,bot; uniform float flash,panoramaMix; varying vec3 vP;
    float hill(float a,float k,float s){return .5+.27*sin(a*k+s)+.15*sin(a*k*2.3+s*2.1)+.08*sin(a*k*5.1+s);}
    void main(){
      vec3 p=normalize(vP);float a=atan(p.x,p.z),y=p.y;
      float wave=.013*sin(a*9.)+.008*sin(a*23.+1.);
      float s=clamp((y+wave)/.105,0.,6.),n=floor(s),f=fract(s);
      vec3 c=mix(bot,top,clamp((n+.4)/6.,0.,1.));
      c*=1.-${kind==="papercut"||kind==="felt"?".075":kind==="clay"?".11":"0."}*exp(-f*7.)*step(.5,n);
      float day=clamp(dot(bot,vec3(.3333)),.05,1.);
      float far=.018+.060*hill(a,7.,1.3),nearH=.004+.040*hill(a,11.,4.2);
      c*=1.-.13*exp(-max(0.,y-far)*70.)*step(far,y);
      if(y<far)c=vec3(.42,.62,.63)*day*(1.-.22*exp(-max(0.,y-nearH)*80.));
      if(y<nearH)c=vec3(.28,.50,.46)*day;
      gl_FragColor=vec4(c+flash,1.);
    }`;

  // 攝影棚的海:半透明樹脂的水面,岸邊一圈棉花泡沫
  const resin=`
    uniform float uT,uNight,uFlow,uCold,uIce; uniform vec3 uSky; varying vec3 vW; varying float vR;
    #include <fog_pars_fragment>
    ${noise}
    // 岸邊的薄冰:一片片不規則的冰,越往外越小、間隔越大。回傳 x:離冰片邊緣多遠,y:這一片的亂數
    vec2 iceCell(vec2 p){vec2 i=floor(p),f=fract(p);float a=9.,b=9.,id=0.;
      for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(float(x),float(y)),k=i+g,o=fract(sin(vec2(dot(k,vec2(127.1,311.7)),dot(k,vec2(269.5,183.3))))*43758.5453);
        float l=length(g+.12+.76*o-f);if(l<a){b=a;a=l;id=o.x;}else if(l<b)b=l;}
      return vec2(b-a,id);}
    float swell(vec2 q,float t){
      return .50*cutNoise(vec3(q*.34+vec2(t*.10,-t*.07),t*.12))+.27*cutNoise(vec3(q*.85-vec2(t*.13,t*.05),t*.2+5.))+.10*cutNoise(vec3(q*2.1+t*.1,t*.3+9.));
    }
    void main(){
      vec2 q=vW.xz;float d=vR-30.,t=floor(uFlow*12.)/12.,span=length(fwidth(q)),e=max(.12,span);
      float fine=1.-smoothstep(.25,1.6,span),h=swell(q,t);
      vec3 n=normalize(vec3((h-swell(q+vec2(e,0.),t))/e*1.5*fine,1.,(h-swell(q+vec2(0.,e),t))/e*1.5*fine));
      vec3 eye=normalize(cameraPosition-vW),sun=normalize(vec3(-.52,.62,.46));
      vec3 c=mix(vec3(.60,.82,.79),vec3(.28,.67,.71),smoothstep(0.,4.5,d));c=mix(c,vec3(.13,.48,.61),smoothstep(4.,17.,d));c=mix(c,vec3(.10,.39,.55),smoothstep(16.,60.,d));
      vec3 w=mix(vec3(.60,.70,.74),vec3(.37,.50,.58),smoothstep(0.,4.5,d));w=mix(w,vec3(.23,.36,.46),smoothstep(4.,17.,d));w=mix(w,vec3(.17,.29,.40),smoothstep(16.,60.,d));
      c=mix(c,w,uCold);      // 下雪天:灰藍色的海,明暗起伏比較大
      c*=.80+.42*h+.35*(dot(n,sun)-.60)+uCold*.85*(h-.43);
      float rim=pow(1.-max(0.,dot(n,eye)),4.);
      c=mix(c,mix(uSky,vec3(.75,.88,.92),.35),rim*.62);
      c+=vec3(1.,.95,.82)*pow(max(0.,dot(n,normalize(eye+sun))),90.)*.75*fine*(1.-.7*uCold);
      float wob=.6*sin(q.x*.42+sin(q.y*.17)*1.6+t*.22)+.6*sin(q.y*.47+sin(q.x*.19)*1.5-t*.19);
      float fluff=cutNoise(vec3(q*1.9,t*.15))*.6+cutNoise(vec3(q*5.2,2.))*.4;
      float foam=smoothstep(.30,.62,fluff+.75*exp(-pow((d-1.1-wob*.35)*1.1,2.))-.45)+.65*smoothstep(.36,.62,fluff+.62*exp(-pow((d-4.6-wob*.8)*1.3,2.))-.42);
      foam+=uCold*.8*smoothstep(.50,.60,h)*smoothstep(.44,.62,fluff)*smoothstep(4.,9.,d);      // 外海的白浪頭
      c=mix(c,vec3(.97,.99,1.)*(.80+.3*fluff),clamp(foam,0.,1.)*.92);
      if(uIce>.01&&d<9.){
        vec2 ip=q+.16*vec2(sin(t*.55+q.y*.35),cos(t*.47+q.x*.35)),warp=.5*vec2(cutNoise(vec3(ip*.9,3.)),cutNoise(vec3(ip*.9,8.)));vec2 cell=iceCell(ip*.34+warp*.8);
        float reach=(1.2+5.0*uIce)*(.75+.5*cell.y),gap=mix(.05,.62,smoothstep(.15,1.,d/reach))+.5*(1.-uIce)*(.3+cell.y),soft=.03+span*.5;
        float ice=smoothstep(gap,gap+soft,cell.x)*(1.-smoothstep(reach*.9,reach,d)),dust=cutNoise(vec3(q*1.4,4.))*.6+cutNoise(vec3(q*4.3,7.))*.4;
        vec3 plate=mix(vec3(.66,.79,.86),vec3(.93,.965,.99),smoothstep(.34,.62,dust+.18*uIce+.12*(cell.y-.5)))*(.90+.16*cell.y);
        plate=mix(vec3(.97,.99,1.),plate,smoothstep(0.,.10,cell.x-gap-soft));      // 冰片邊緣亮亮的一圈
        c*=1.-.25*smoothstep(gap-.14,gap,cell.x)*(1.-ice)*step(d,reach);      // 冰片旁邊的水深一點
        c=mix(c,plate,ice*.93);
      }
      c*=(1.-uNight*.70)*mix(vec3(1.),vec3(.92,1.08,1.50),uNight*uCold);
      gl_FragColor=vec4(pow(max(c,0.),vec3(2.1)),1.);
      #include <fog_fragment>
    }`;
  // 攝影棚的背景:手繪的藍天、棉花雲和一塊塊田地的山丘
  const backdrop=`
    uniform vec3 top,bot; uniform float flash,panoramaMix,snowy,drift; varying vec3 vP;
    ${noise}
    float puff(vec3 p){return .5*cutNoise(p)+.28*cutNoise(p*2.1+3.)+.14*cutNoise(p*4.3+7.)+.08*cutNoise(p*9.+1.);}
    float hill(float a,float k,float s){return .5+.27*sin(a*k+s)+.15*sin(a*k*2.+s*2.1)+.05*sin(a*k*5.+s);}
    void main(){
      vec3 p=normalize(vP);float a=atan(p.x,p.z),y=p.y,day=clamp(dot(bot,vec3(.3333)),.05,1.);
      vec3 c=mix(mix(vec3(.74,.89,.96),bot,.10),mix(vec3(.16,.52,.88),top,.10),smoothstep(-.02,.34,y))*mix(.25,1.,smoothstep(.2,.75,day));
      vec3 q=vec3(p.x,p.y*2.6,p.z)*3.4;float cloud=smoothstep(.53,.66,puff(q)+.05*smoothstep(.05,.2,y)),lit=puff(q+vec3(-.10,.20,.08));
      c=mix(c,vec3(1.,.985,.95)*(.80+.55*(puff(q)-lit)+.16)*day*1.02,cloud*smoothstep(.02,.10,y)*.92);
float gloom=1.-smoothstep(.2,.75,day),haze=exp(-max(0.,y)*15.);
      if(snowy>.01){      // 下雪的天空:一層層低低的厚雪雲,雲底灰藍、縫隙透出微亮,越靠近地平線雪霧越濃
        float up=max(.06,y+.13);vec2 s=p.xz/up*.62+vec2(drift*.010,drift*.004);vec2 fold=vec2(cutNoise(vec3(s*.7,1.)),cutNoise(vec3(s*.7,6.)));
        float big=puff(vec3(s*.8+fold*1.3,drift*.006)),bulge=puff(vec3(s*1.7+fold*.9+.3,drift*.010+3.)),under=puff(vec3(s*.8+fold*1.3+vec2(.16,.10),drift*.006));
        float body=smoothstep(.37,.57,big*.62+bulge*.38),edge=clamp((big-under)*3.6,-.5,.5);
        vec3 w=mix(vec3(.93,.945,.96),vec3(.555,.62,.69),body);w+=edge*.34;w=mix(w,vec3(.60,.69,.78),.25*smoothstep(.35,.95,y));
        float veil=smoothstep(.52,.80,cutNoise(vec3(a*9.+y*3.5-drift*.05,y*2.2+drift*.03,4.)))*smoothstep(.0,.06,y)*(1.-smoothstep(.16,.36,y));      // 遠處正在下的雪幕
        w=mix(w,vec3(.93,.95,.97),max(haze*.80,veil*.24));
        w*=mix(day,day*.95,gloom)*mix(vec3(1.),vec3(.74,.88,1.28),gloom);
        c=mix(c,w,snowy);
      }
      float far=.028+.055*hill(a,5.,1.3),nearH=.004+.045*hill(a,8.,4.2);
      if(y<far){float plot=cutNoise(vec3(floor(a*34.+sin(y*90.)),floor(y*75.+a*4.),2.));c=mix(vec3(.60,.78,.70),vec3(.70,.83,.68),plot)*day*(.86+2.4*max(0.,y));c=mix(c,mix(vec3(.72,.79,.86),vec3(.86,.90,.94),smoothstep(-.035,.0,y-far)*.75+.25*plot)*day*mix(vec3(1.),vec3(.74,.88,1.28),gloom),snowy);}
      if(y<nearH){float plot=cutNoise(vec3(floor(a*22.+y*40.),floor(y*60.-a*5.),6.));c=mix(vec3(.46,.70,.47),vec3(.62,.78,.52),plot)*day*(.82+3.*max(0.,y));c*=.92+.16*cutNoise(vec3(a*160.,y*420.,1.));float pine=smoothstep(.50,.64,cutNoise(vec3(a*130.,y*130.,2.)))*smoothstep(.40,.60,cutNoise(vec3(a*13.,y*9.,5.)));c=mix(c,mix(vec3(.94,.965,.99),vec3(.56,.66,.70),pine*.75)*day*(.95+.07*plot)*mix(vec3(1.),vec3(.74,.88,1.28),gloom),snowy);}      // 近山蓋滿雪,一片片松林露出深色
      gl_FragColor=vec4(pow(c+flash,vec3(1.9)),1.);
    }`;

  // canvas 上疊一片材料:影子的單位是畫布像素,所以要乘上 scale
  const cast={papercut:[.42,.34,.10,.17],clay:[.40,.55,.12,.20],felt:[.40,.24,.07,.12],stopmotion:[.40,.55,.12,.20]}[kind];
  function layer(c,color,path,scale,lift=1){
    c.save();
    if(cast){c.shadowColor=`rgba(38,44,22,${cast[0]})`;c.shadowBlur=cast[1]*scale*lift;c.shadowOffsetX=cast[2]*scale*lift;c.shadowOffsetY=cast[3]*scale*lift;}
    c.fillStyle=color;c.beginPath();path(c);c.fill();
    c.restore();
    const line=(style,width,dx=0,dy=0,dash)=>{c.save();c.translate(dx,dy);c.lineWidth=width;c.strokeStyle=style;if(dash)c.setLineDash(dash);c.beginPath();path(c);c.stroke();c.restore();};
    c.save();c.beginPath();path(c);c.clip();
    if(kind==="papercut")line("rgba(255,250,226,.55)",.075*Math.min(1.3,lift+.2));
    if(kind==="clay"||kind==="stopmotion"){
      const t=.24*Math.min(1.2,lift);
      for(let i=1;i<=5;i++){line("rgba(40,30,30,.055)",t*i*.9,-t*.35,-t*.45);line("rgba(255,255,240,.085)",t*i*.62,t*.25,t*.30);}
    }
    if(kind==="felt"&&lift>.45){line("rgba(20,40,10,.16)",.10);}
    if(kind==="crayon")line("rgba(48,34,24,.62)",.13*Math.min(1,lift+.35));
    if(kind==="pixel")line("rgba(24,44,40,.75)",.16*Math.min(1,lift+.3));
    c.restore();
    if(kind==="felt"&&lift>.75){c.save();c.beginPath();path(c);c.clip();line("rgba(255,250,230,.8)",.07,.16,.20,[.34,.24]);c.restore();}
  }
  function blob(x,y,r,seed,lumps=9,depth=.09){
    return c=>{
      for(let i=0;i<=72;i++){
        const a=i/72*Math.PI*2, k=r*(1+depth*Math.sin(a*lumps+seed)+depth*.8*Math.sin(a*(lumps>>1)+seed*2.3));
        c[i?"lineTo":"moveTo"](x+Math.cos(a)*k,y+Math.sin(a)*k);
      }
      c.closePath();
    };
  }
  const leaf=(x,y,l,w,a)=>c=>{
    const cx=Math.cos(a),sy=Math.sin(a),at=(u,v)=>[x+u*cx-v*sy,y+u*sy+v*cx];
    c.moveTo(...at(-l,0));c.quadraticCurveTo(...at(0,-w),...at(l,0));c.quadraticCurveTo(...at(0,w),...at(-l,0));c.closePath();
  };
  const petals=(x,y,r,n,a)=>c=>{
    for(let i=0;i<=n*8;i++){const t=i/(n*8)*Math.PI*2,k=r*(.62+.38*Math.abs(Math.cos(t*n/2)));c[i?"lineTo":"moveTo"](x+Math.cos(t+a)*k,y+Math.sin(t+a)*k);}
    c.closePath();
  };

  // 農場的草地:深淺不同的綠色紙層層疊,步道是牛皮紙
  function lawn(c,radius,scale,lanes){
    let seed=911;const rand=()=>((seed=seed*16807%2147483647)/2147483647);
    c.fillStyle="#5f9a46";c.fillRect(-radius,-radius,radius*2,radius*2);
    layer(c,"#79b04e",blob(0,0,radius*.945,1,26,.016),scale,1.2);
    layer(c,"#8fc25a",blob(0,0,radius*.865,4,19,.026),scale,1.2);
    for(let i=0;i<13;i++){
      const a=i*2.39996,r=radius*(.30+.42*Math.sqrt((i+.5)/13));
      layer(c,["#9dcc62","#84b850","#a9d36c","#7aae4c"][i%4],blob(Math.cos(a)*r,Math.sin(a)*r,3.1+rand()*2.6,rand()*6,7+i%4,.085),scale,.9);
    }
    for(const {angle,start,end,width} of lanes){
      c.save();c.rotate(angle);
      layer(c,"#c99a68",p=>p.rect(start,-width/2-.16,end-start,width+.32),scale,.9);
      for(let x=start+.25,i=0;x<end-1;x+=1.16,i++)
        layer(c,["#f1d9b4","#e9cba0","#f5e2c4"][i%3],p=>p.roundRect(x,-width/2+.12+rand()*.1,1.0,width-.3,.16),scale,.42);
      c.restore();
    }
    const clear=(x,z)=>lanes.every(l=>{const u=x*Math.cos(l.angle)+z*Math.sin(l.angle),v=-x*Math.sin(l.angle)+z*Math.cos(l.angle);return u<l.start-1||Math.abs(v)>l.width/2+.8;});
    for(let i=0;i<190;i++){
      const a=rand()*Math.PI*2,r=radius*Math.sqrt(rand())*.95,x=Math.cos(a)*r,z=Math.sin(a)*r;
      if(!clear(x,z))continue;
      if(i%4){
        const tone=["#4d8a3e","#639f43","#b7dd78"][i%3],turn=-Math.PI/2+rand()*.4-.2;
        for(const t of [-.55,0,.55])layer(c,tone,leaf(x+t*.34,z,.34,.17,turn+t),scale,.34);
      }else{
        layer(c,["#fff6df","#f6b8c4","#ffd45e","#f0866a"][(i>>2)%4],petals(x,z,.36,5,rand()*6),scale,.42);
        layer(c,(i>>2)%4===2?"#e8893c":"#f7c948",petals(x,z,.11,8,0),scale,.2);
      }
    }
  }
  // 牧場前的草皮
  function meadow(c,w,h){
    c.fillStyle="#a4d068";c.fillRect(0,0,w,h);
    let seed=77;const rand=()=>((seed=seed*16807%2147483647)/2147483647);
    for(let i=0;i<16;i++){c.fillStyle=i%2?"#94c45b":"#b4da78";c.beginPath();c.ellipse(24+rand()*(w-48),24+rand()*(h-48),8+rand()*13,5+rand()*7,rand()*3,0,7);c.fill();}
  }
  // 果樹:三層樹冠加上圓圓的紅果子
  function tree(c,w,h){
    const s=w/9;c.scale(s,s);
    layer(c,"#a86b3c",p=>{p.moveTo(3.55,8.5);p.quadraticCurveTo(4.25,7.2,4.1,5.0);p.lineTo(4.9,5.0);p.quadraticCurveTo(4.75,7.2,5.45,8.5);p.closePath();},s,.5);
    layer(c,"#3f7d3d",blob(4.5,3.55,3.25,.4,11,.055),s,.9);
    layer(c,"#5c9c45",blob(4.3,3.2,2.62,2.2,10,.06),s,1);
    layer(c,"#82bb52",blob(4.05,2.8,1.92,4.1,9,.065),s,1);
    layer(c,"#a9d56b",blob(3.75,2.4,1.12,1.1,8,.075),s,1);
    for(const [x,y,a] of [[6.6,2.3,.6],[2.2,4.9,2.5],[6.2,5.0,1.0],[5.4,1.2,-.4]])layer(c,"#79b34d",leaf(x,y,.42,.26,a),s,.5);
    for(const [x,y] of [[2.3,3.4],[3.5,4.7],[5.3,3.9],[6.7,3.5],[5.0,2.1],[3.5,1.8],[5.4,5.5]]){
      layer(c,"#e4553f",p=>p.arc(x,y,.33,0,7),s,.6);layer(c,"#ffe3b0",p=>p.arc(x-.1,y-.11,.075,0,7),s,.08);
    }
  }
  // 植絨草皮與踩實的泥土路
  function turf(c,radius,scale,lanes,hub=0){
    let seed=911;const rand=()=>((seed=seed*16807%2147483647)/2147483647);
    c.fillStyle="#78ba68";c.fillRect(-radius,-radius,radius*2,radius*2);
    const dab=(x,z,rx,ry,col,a=0)=>{c.fillStyle=col;c.beginPath();c.ellipse(x,z,rx,ry,a,0,7);c.fill();};
    for(let i=0;i<520;i++){
      const a=rand()*6.283,r=radius*Math.sqrt(rand()),x=Math.cos(a)*r,z=Math.sin(a)*r,s=1+rand()*2.6,g=c.createRadialGradient(x,z,0,x,z,s);
      g.addColorStop(0,["#62a95c","#99d082","#84c695","#6db262"][i%4]+"55");g.addColorStop(1,"#78ba6800");dab(x,z,s,s,g);
    }
    c.lineWidth=.028;
    for(let i=0,most=Math.min(70000,radius*radius*90);i<most;i++){
      const a=rand()*6.283,r=radius*Math.sqrt(rand()),x=Math.cos(a)*r,z=Math.sin(a)*r,t=rand()*6.283;
      c.strokeStyle=["#5aa45888","#bbe8a699","#d8f4c266","#6db46499"][i%4];c.beginPath();c.moveTo(x,z);c.lineTo(x+Math.cos(t)*.13,z+Math.sin(t)*.13);c.stroke();
    }
    if(hub)for(let pass=0;pass<3;pass++){      // 小路匯集的中央廣場
      c.fillStyle=["#b89d76","#d4be98","#e3d1af"][pass];c.beginPath();
      for(let i=0;i<=120;i++){const a=i/120*6.2832,r=hub+.10-pass*.16+(rand()-.5)*.16;c.lineTo(Math.cos(a)*r,Math.sin(a)*r);}
      c.fill();
    }
    for(const {angle,start,end,width} of lanes){
      c.save();c.rotate(angle);
      for(let pass=0;pass<3;pass++){
        c.fillStyle=["#b89d76","#d4be98","#e3d1af"][pass];c.beginPath();const half=width/2+.10-pass*.16;
        for(let i=0;i<=80;i++){const x=start+(end-start)*i/80;c.lineTo(x,-half+(rand()-.5)*.16);}
        for(let i=80;i>=0;i--){const x=start+(end-start)*i/80;c.lineTo(x,half+(rand()-.5)*.16);}
        c.fill();
      }
      for(const y of [-.55,.55])for(let x=start;x<end;x+=.3)dab(x,y+(rand()-.5)*.1,.35,.17+rand()*.06,"#c2a4783a");
      for(let i=0;i<1500;i++)dab(start+rand()*(end-start),(rand()-.5)*width*.96,.02+rand()*.06,.02+rand()*.04,["#fff6e2","#c9ae86","#faecd2","#dcc49e"][i%4],rand()*3);
      c.restore();
    }
  }
  // 沙灘島:底是透明的(露出原本的細沙),只加很淡的大片深淺;不畫道路,引導靠圓形石塊
  function beach(c,radius){
    let seed=911;const rand=()=>((seed=seed*16807%2147483647)/2147483647);
    c.clearRect(-radius,-radius,radius*2,radius*2);
    for(let i=0;i<44;i++){
      const s=3+rand()*3.5,a=rand()*6.283,r=Math.max(0,radius-s)*Math.sqrt(rand()),x=Math.cos(a)*r,z=Math.sin(a)*r,g=c.createRadialGradient(x,z,0,x,z,s),k=i%2?"214,182,134":"255,248,230";
      g.addColorStop(0,`rgba(${k},.10)`);g.addColorStop(1,`rgba(${k},0)`);c.fillStyle=g;c.beginPath();c.arc(x,z,s,0,7);c.fill();
    }
  }
  function flock(c,w,h){
    c.fillStyle="#7cbe6c";c.fillRect(0,0,w,h);let seed=77;const rand=()=>((seed=seed*16807%2147483647)/2147483647);
    for(let i=0;i<7000;i++){const x=rand()*w,y=rand()*h,t=rand()*6.283;c.strokeStyle=["#5ea85b88","#bdeaa899","#daf5c455","#70b76799"][i%4];c.beginPath();c.moveTo(x,y);c.lineTo(x+Math.cos(t)*5,y+Math.sin(t)*5);c.stroke();}
  }
  if(kind==="stopmotion")return {all:true,fragment,sea:resin,sky:backdrop,lawn:turf,beach,meadow:flock,tree,farm:8};
  return {fragment,sea,sky,lawn,meadow,tree,farm:8};
}
