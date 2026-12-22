/* 在手機上找出照片裡每個字的文字和位置。模型：PP-OCRv6 tiny（PaddleOCR，Apache 2.0），執行：ONNX Runtime Web（MIT）。照片不會因此離開手機。 */
const readText=(()=>{
  let ready=null;const at=f=>new URL('ocr/'+f,document.baseURI).href;
  const script=f=>new Promise((y,n)=>{const e=document.createElement('script');e.src=at(f);e.onload=y;e.onerror=()=>n(new Error(f));document.head.append(e)});
  const model=async f=>{const r=await fetch(at(f));if(!r.ok)throw new Error(f);const j=await r.json();return{...j,onnx:Uint8Array.from(atob(j.onnx),c=>c.charCodeAt(0))}};
  const load=()=>ready??=(async()=>{await script('ort.wasm.min.js');ort.env.wasm.numThreads=1;ort.env.logLevel='error';ort.env.wasm.wasmPaths={mjs:at('ort-wasm-simd-threaded.mjs'),wasm:at('ort-wasm-simd-threaded.wasm')};
    const [d,r]=await Promise.all([model('det.json'),model('rec.json')]),o={executionProviders:['wasm']};return{det:await ort.InferenceSession.create(d.onnx,o),rec:await ort.InferenceSession.create(r.onnx,o),dict:['',...r.dict,' ']}})().catch(e=>{ready=null;throw e});
  const cv=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d',{willReadFrequently:true});x.imageSmoothingQuality='high';return[c,x]};
  async function lines(m,src){ // 找出每一行字的斜矩形
    const H=src.height,W=src.width,k=1280/Math.max(H,W),h=Math.max(32,Math.round(H*k/32)*32),w=Math.max(32,Math.round(W*k/32)*32),[,x]=cv(w,h);x.drawImage(src,0,0,w,h);
    const a=x.getImageData(0,0,w,h).data,n=w*h,f=new Float32Array(3*n),mean=[.485,.456,.406],sd=[.229,.224,.225];for(let i=0;i<n;i++)for(let c=0;c<3;c++)f[c*n+i]=(a[i*4+2-c]/255-mean[c])/sd[c];
    const r=await m.det.run({[m.det.inputNames[0]]:new ort.Tensor('float32',f,[1,3,h,w])}),p=r[m.det.outputNames[0]].data,seen=new Uint8Array(n),st=new Int32Array(n),out=[];
    for(let s=0;s<n;s++){if(seen[s]||p[s]<=.3)continue;let q=0,e=0;st[e++]=s;seen[s]=1;let sum=0,sx=0,sy=0,xx=0,yy=0,xy=0;
      while(q<e){const i=st[q++],X=i%w,Y=(i/w)|0;sum+=p[i];sx+=X+.5;sy+=Y+.5;for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const u=X+dx,v=Y+dy;if(u<0||v<0||u>=w||v>=h)continue;const j=v*w+u;if(!seen[j]&&p[j]>.3){seen[j]=1;st[e++]=j}}}
      if(e<12||sum/e<.5)continue;const cx=sx/e,cy=sy/e;let l=1e9,t=1e9,R=0,b=0;for(let i=0;i<e;i++){const X=st[i]%w,Y=(st[i]/w)|0,dx=X+.5-cx,dy=Y+.5-cy;xx+=dx*dx;yy+=dy*dy;xy+=dx*dy;l=Math.min(l,X);R=Math.max(R,X+1);t=Math.min(t,Y);b=Math.max(b,Y+1)}
      let A=.5*Math.atan2(2*xy,xx-yy);if(R-l<(b-t)*1.5&&Math.abs(A)>.35)A=0;const c=Math.cos(A),g=Math.sin(A);let u0=1e9,u1=-1e9,v0=1e9,v1=-1e9;for(let i=0;i<e;i++){const dx=st[i]%w+.5-cx,dy=((st[i]/w)|0)+.5-cy,u=dx*c+dy*g,v=dy*c-dx*g;u0=Math.min(u0,u);u1=Math.max(u1,u);v0=Math.min(v0,v);v1=Math.max(v1,v)}
      u0-=.5;u1+=.5;v0-=.5;v1+=.5;const d=(u1-u0)*(v1-v0)*1.6/(2*(u1-u0+v1-v0));u0-=d;u1+=d;v0-=d;v1+=d;out.push([[u0,v0],[u1,v0],[u1,v1],[u0,v1]].map(([u,v])=>[(cx+u*c-v*g)*W/w,(cy+u*g+v*c)*H/h]))}
    return out}
  async function chars(m,src,P){ // 讀一行，回傳每個字元和它在行裡的位置（0 到 1）
    const D=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]),lw=D(P[0],P[1]),lh=D(P[0],P[3]),tw=Math.max(16,Math.min(2400,Math.round(48*lw/lh))),W=Math.max(320,tw);
    const ax=(P[1][0]-P[0][0])/tw,ay=(P[1][1]-P[0][1])/tw,bx=(P[3][0]-P[0][0])/48,by=(P[3][1]-P[0][1])/48,z=1/(ax*by-ay*bx),[,x]=cv(tw,48);x.setTransform(by*z,-ay*z,-bx*z,ax*z,(bx*P[0][1]-by*P[0][0])*z,(ay*P[0][0]-ax*P[0][1])*z);x.drawImage(src,0,0);
    const a=x.getImageData(0,0,tw,48).data,f=new Float32Array(3*48*W),n=48*W;for(let y=0;y<48;y++)for(let i=0;i<tw;i++)for(let c=0;c<3;c++)f[c*n+y*W+i]=a[(y*tw+i)*4+2-c]/127.5-1;
    const r=await m.rec.run({[m.rec.inputNames[0]]:new ort.Tensor('float32',f,[1,3,48,W])}),o=r[m.rec.outputNames[0]],[,T,K]=o.dims,d=o.data,out=[];let last=0;
    for(let t=0;t<T;t++){let b=0,v=-1;for(let i=0,j=t*K;i<K;i++,j++)if(d[j]>v){v=d[j];b=i}if(b&&b!==last)out.push([m.dict[b],(t+.5)/T*W/tw,v]);last=b}
    return out}
  const run=async src=>{const m=await load(),L=(await lines(m,src)).sort((a,b)=>a[0][1]-b[0][1]||a[0][0]-b[0][0]),out=[];let n=0;
    for(const P of L){const ch=await chars(m,src,P),text=ch.map(c=>c[0]).join('');let cur=[];
      const put=()=>{while(cur.length&&/['’\-]/.test(cur[0][0]))cur.shift();while(cur.length&&/['’\-]/.test(cur.at(-1)[0]))cur.pop();
        if(cur.length){const g=cur.slice(1).map((c,i)=>c[1]-cur[i][1]).sort((a,b)=>a-b),w=g.length?g[g.length>>1]:.5/Math.max(1,ch.length),a=Math.max(0,cur[0][1]-w*.65),b=Math.min(1,cur.at(-1)[1]+w*.65),q=(A,B,t)=>[A[0]+(B[0]-A[0])*t,A[1]+(B[1]-A[1])*t];
          out.push({t:cur.map(c=>c[0]).join('').replace(/’/g,"'").replace(/''+/g,"'"),c:cur.reduce((s,c)=>s+c[2],0)/cur.length,q:[q(P[0],P[1],a),q(P[0],P[1],b),q(P[3],P[2],b),q(P[3],P[2],a)],l:n,line:text})}cur=[]};
      for(const c of ch)/[\p{Script=Latin}\d'’\-]/u.test(c[0])?cur.push(c):put();put();n++;if(n%8===0)await new Promise(r=>setTimeout(r))}
    return out};
  run.warm=()=>load().catch(()=>null);return run})();
