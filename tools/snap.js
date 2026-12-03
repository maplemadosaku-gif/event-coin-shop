function snapBox(img,box){
  const {width:W,height:H,data:D}=img;
  const [x0,y0,x1,y1]=box.map(Number);
  if(![x0,y0,x1,y1].every(isFinite)||x1<=x0||y1<=y0)return box;
  const bw=(x1-x0)*W,bh=(y1-y0)*H,cx=(x0+x1)/2*W,cy=(y0+y1)/2*H;
  const ax0=Math.max(0,Math.floor(cx-bw*1.1)),ax1=Math.min(W-1,Math.ceil(cx+bw*1.1)),ay0=Math.max(0,Math.floor(cy-bh*1.1)),ay1=Math.min(H-1,Math.ceil(cy+bh*1.1));
  const px=(x,y)=>{const o=(y*W+x)*4;return[D[o],D[o+1],D[o+2]]};
  // background = most common colour on the search area's border
  const cnt=new Map();const add=(x,y)=>{const[r,g,b]=px(x,y);const k=(r>>3)<<10|(g>>3)<<5|(b>>3);cnt.set(k,(cnt.get(k)||0)+1)};
  for(let x=ax0;x<=ax1;x++){add(x,ay0);add(x,ay1)}for(let y=ay0;y<=ay1;y++){add(ax0,y);add(ax1,y)}
  let bk=0,bn=-1;for(const[k,n]of cnt)if(n>bn){bn=n;bk=k}
  const br=((bk>>10)&31)*8+4,bg=((bk>>5)&31)*8+4,bb=(bk&31)*8+4;
  // grid of small cells: a cell is "ink" if any pixel differs from the background
  const c=Math.max(2,Math.round(Math.min(bw,bh)/30)),gw=Math.ceil((ax1-ax0+1)/c),gh=Math.ceil((ay1-ay0+1)/c);
  const ink=new Uint8Array(gw*gh);
  for(let y=ay0;y<=ay1;y++)for(let x=ax0;x<=ax1;x++){const[r,g,b]=px(x,y);if(Math.abs(r-br)+Math.abs(g-bg)+Math.abs(b-bb)>60)ink[((y-ay0)/c|0)*gw+((x-ax0)/c|0)]=1}
  // start from the ink cell nearest the AI box centre, flood-fill connected ink cells
  const sx=(cx-ax0)/c|0,sy=(cy-ay0)/c|0;let start=-1;
  for(let d=0;d<Math.max(gw,gh)/3&&start<0;d++)for(let j=-d;j<=d&&start<0;j++)for(let i=-d;i<=d;i++){const X=sx+i,Y=sy+j;if(X>=0&&Y>=0&&X<gw&&Y<gh&&ink[Y*gw+X]){start=Y*gw+X;break}}
  if(start<0)return box;
  const seen=new Uint8Array(gw*gh),q=[start];seen[start]=1;let l=gw,r=0,t=gh,b=0;
  while(q.length){const v=q.pop(),X=v%gw,Y=v/gw|0;if(X<l)l=X;if(X>r)r=X;if(Y<t)t=Y;if(Y>b)b=Y;
    for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){const nx=X+i,ny=Y+j;if(nx<0||ny<0||nx>=gw||ny>=gh)continue;const n=ny*gw+nx;if(!seen[n]&&ink[n]){seen[n]=1;q.push(n)}}}
  const L=ax0+l*c,R=ax0+(r+1)*c,T=ay0+t*c,B=ay0+(b+1)*c,nw=R-L,nh=B-T;
  // touching the search edge = ran into the card frame or a neighbour; too small = caught a sparkle
  if(nw<bw*.4||nh<bh*.4||nw>bw*1.6||nh>bh*1.6||l==0||t==0||r==gw-1||b==gh-1)return box;
  const p=2;return[(L-p)/W,(T-p)/H,(R+p)/W,(B+p)/H].map(v=>Math.min(1,Math.max(0,v)));
}
