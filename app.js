"use strict";
// Complex arithmetic uses the principal branch of logarithms and roots.
const ComplexMath=(()=>{
  const z=(re,im=0)=>({re,im});
  const add=(a,b)=>z(a.re+b.re,a.im+b.im);
  const neg=a=>z(-a.re,-a.im);
  const sub=(a,b)=>add(a,neg(b));
  const mul=(a,b)=>z(a.re*b.re-a.im*b.im,a.re*b.im+a.im*b.re);
  const conj=a=>z(a.re,-a.im);
  const abs=a=>Math.hypot(a.re,a.im);
  const div=(a,b)=>{
    const scale=Math.max(Math.abs(b.re),Math.abs(b.im));
    if(!scale)throw Error('Complex division by zero is undefined.');
    const c=b.re/scale,d=b.im/scale,den=c*c+d*d;
    return z((a.re/scale*c+a.im/scale*d)/den,(a.im/scale*c-a.re/scale*d)/den);
  };
  const exp=a=>z(Math.exp(a.re)*Math.cos(a.im),Math.exp(a.re)*Math.sin(a.im));
  const ln=a=>{
    if(!abs(a))throw Error('Complex logarithm of zero is undefined.');
    return z(Math.log(abs(a)),Math.atan2(a.im,a.re));
  };
  const sqrt=a=>{
    if(a.im===0)return a.re<0?z(0,Math.sqrt(-a.re)):z(Math.sqrt(a.re));
    const r=abs(a),t=Math.sqrt((r+Math.abs(a.re))/2);
    return a.re>=0?z(t,a.im/(2*t)):z(Math.abs(a.im)/(2*t),Math.sign(a.im)*t);
  };
  const pow=(a,b)=>{
    if(b.im===0&&Number.isSafeInteger(b.re)&&Math.abs(b.re)<=1024){
      let n=Math.abs(b.re),base=a,out=z(1);
      if(b.re<0)base=div(z(1),base);
      while(n){if(n%2)out=mul(out,base);n=Math.floor(n/2);if(n)base=mul(base,base);}
      return out;
    }
    return exp(mul(b,ln(a)));
  };
  const sin=a=>z(Math.sin(a.re)*Math.cosh(a.im),Math.cos(a.re)*Math.sinh(a.im));
  const cos=a=>z(Math.cos(a.re)*Math.cosh(a.im),-Math.sin(a.re)*Math.sinh(a.im));
  const sinh=a=>z(Math.sinh(a.re)*Math.cos(a.im),Math.cosh(a.re)*Math.sin(a.im));
  const cosh=a=>z(Math.cosh(a.re)*Math.cos(a.im),Math.sinh(a.re)*Math.sin(a.im));
  const scaleFor=mode=>mode==='DEG'?Math.PI/180:mode==='GRAD'?Math.PI/200:1;
  function evaluate(source,mode='DEG'){
    const s=source.replace(/×/g,'*').replace(/÷/g,'/').replace(/π/g,'pi').replace(/−/g,'-').replace(/\s/g,'');
    const tokens=s.match(/(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?|[A-Za-z_][A-Za-z_0-9]*|[(),+\-*/^!%]/g)||[];
    if(!tokens.length||tokens.join('')!==s||tokens.length>250)throw Error('Invalid complex expression.');
    let p=0;
    const expect=t=>{if(tokens[p++]!==t)throw Error('Check the complex expression.');};
    const scale=scaleFor(mode);
    const real=a=>{if(a.im!==0)throw Error('A real number is required here.');return a.re;};
    const angle=a=>{if(!abs(a))throw Error('The argument of zero is undefined.');return Math.atan2(a.im,a.re)/scale;};
    const trigInput=a=>mul(a,z(scale));
    const funcs={
      conj,abs:a=>z(abs(a)),arg:a=>z(angle(a)),polar:a=>({...a,polar:true}),
      sqrt,exp,ln,log:a=>div(ln(a),z(Math.LN10)),
      sin:a=>sin(trigInput(a)),cos:a=>cos(trigInput(a)),tan:a=>div(sin(trigInput(a)),cos(trigInput(a))),
      sinh,cosh,tanh:a=>div(sinh(a),cosh(a)),
      asin:a=>div(mul(z(0,-1),ln(add(mul(z(0,1),a),sqrt(sub(z(1),mul(a,a)))))),z(scale)),
      acos:a=>sub(z(Math.PI/(2*scale)),funcs.asin(a)),
      atan:a=>div(mul(z(0,.5),sub(ln(sub(z(1),mul(z(0,1),a))),ln(add(z(1),mul(z(0,1),a))))),z(scale))
    };
    function atom(){
      const t=tokens[p++];let v;
      if(t==='('){v=sum();expect(')');}
      else if(t&&/^(?:\d|\.)/.test(t))v=z(Number(t));
      else if(t==='i')v=z(0,1);
      else if(t==='pi')v=z(Math.PI);
      else if(t==='e')v=z(Math.E);
      else if(['frac','pow','rect','logbase'].includes(t)){
        expect('(');const a=sum();expect(',');const b=sum();expect(')');
        if(t==='frac')v=div(a,b);
        else if(t==='pow')v=pow(a,b);
        else if(t==='logbase')v=div(ln(b),ln(a));
        else {
          const r=real(a),input=real(b),theta=input*scale,quarter=mode==='DEG'?90:mode==='GRAD'?100:Math.PI/2;
          const q=input/quarter;
          if(Number.isSafeInteger(q)){
            const k=(q%4+4)%4;v=z(r*[1,0,-1,0][k],r*[0,1,0,-1][k]);
          } else v=z(r*Math.cos(theta),r*Math.sin(theta));
        }
      } else if(Object.prototype.hasOwnProperty.call(funcs,t)){
        expect('(');v=funcs[t](sum());expect(')');
      } else throw Error('Unsupported complex function.');
      while(tokens[p]==='%'||tokens[p]==='!'){
        const op=tokens[p++];
        if(op==='%')v=div(v,z(100));
        else {const n=real(v);if(!Number.isInteger(n)||n<0||n>170)throw Error('Invalid factorial.');let f=1;for(let i=2;i<=n;i++)f*=i;v=z(f);}
      }
      return v;
    }
    function power(){let v=atom();if(tokens[p]==='^'){p++;v=pow(v,unary());}return v;}
    function unary(){if(tokens[p]==='+'){p++;return unary();}if(tokens[p]==='-'){p++;return neg(unary());}return power();}
    function product(){
      let v=unary();
      while(tokens[p]==='*'||tokens[p]==='/'||tokens[p]==='i'||tokens[p]==='('){
        const op=tokens[p]==='*'||tokens[p]==='/'?tokens[p++]:'*',b=unary();
        v=op==='*'?mul(v,b):div(v,b);
      }
      return v;
    }
    function sum(){let v=product();while(tokens[p]==='+'||tokens[p]==='-'){const op=tokens[p++],b=product();v=op==='+'?add(v,b):sub(v,b);}return v;}
    const value=sum();
    if(p!==tokens.length||!Number.isFinite(value.re)||!Number.isFinite(value.im))throw Error('Complex result is outside the supported range.');
    return value;
  }
  function clean(n){return Number(n.toPrecision(12));}
  function literal(a){
    const re=clean(a.re),im=clean(a.im);
    if(!im)return String(re);
    const imaginary=(Math.abs(im)===1?'':String(Math.abs(im))+'*')+'i';
    return re?String(re)+(im<0?'-':'+')+imaginary:(im<0?'-':'')+imaginary;
  }
  function format(a,mode){
    if(a.polar){
      const radius=clean(abs(a)),theta=radius===0?0:clean(Math.atan2(a.im,a.re)/scaleFor(mode));
      return radius+' ∠ '+theta+(mode==='DEG'?'°':mode==='GRAD'?' grad':' rad');
    }
    const re=clean(a.re),im=clean(a.im);
    if(!im)return String(re).replace(/-/g,'−');
    const part=(Math.abs(im)===1?'':String(Math.abs(im)))+'i';
    return re?String(re).replace(/-/g,'−')+(im<0?' − ':' + ')+part:(im<0?'−':'')+part;
  }
  const combine=(a,b,subtract=false)=>{
    const asComplex=v=>typeof v==='number'?z(v):z(v.re,v.im);
    return subtract?sub(asComplex(a),asComplex(b)):add(asComplex(a),asComplex(b));
  };
  return {evaluate,literal,format,combine};
})();

"use strict";
function integerGcd(a,b) {
  a=a<0n?-a:a;b=b<0n?-b:b;
  while(b){[a,b]=[b,a%b];}
  return a;
}
function integerOperation(name,a,b) {
  if(!Number.isSafeInteger(a)||!Number.isSafeInteger(b))throw Error('GCD and LCM require safe whole numbers.');
  const x=BigInt(a),y=BigInt(b),g=integerGcd(x,y);
  const value=name==='gcd'?g:g===0n?0n:((x/g)*y<0n?-(x/g)*y:(x/g)*y);
  const result=Number(value);
  if(!Number.isSafeInteger(result))throw Error('Result is outside the supported whole-number range.');
  return result;
}
function countingOperation(name,n,r) {
  if(!Number.isSafeInteger(n)||!Number.isSafeInteger(r)||n<0||r<0||r>n)
    throw Error('nCr and nPr require whole numbers with 0 ≤ r ≤ n.');
  const N=BigInt(n),R=BigInt(r),count=name==='ncr'?(R<N-R?R:N-R):R;
  if(count>1000n)throw Error('Result is outside the supported range.');
  let result=1n;
  for(let i=1n;i<=count;i++){
    result=name==='ncr'?result*(N-count+i)/i:result*(N-i+1n);
    if(result>10n**309n)throw Error('Result is outside the supported range.');
  }
  return result;
}
// Exact rational and radical arithmetic for expressions built from rational
// numbers, square roots, arithmetic, integer powers and factorials.
const ExactMath=(()=>{
  const gcd=(a,b)=>{a=a<0n?-a:a;b=b<0n?-b:b;while(b){[a,b]=[b,a%b];}return a;};
  const rat=(n,d=1n)=>{
    if(!d)throw Error('Zero denominator');
    if(d<0n){n=-n;d=-d;}
    const g=gcd(n,d);n/=g;d/=g;
    if(n.toString().length>160||d.toString().length>160)throw Error('Too large');
    return [n,d];
  };
  const addR=([a,b],[c,d])=>rat(a*d+c*b,b*d);
  const mulR=([a,b],[c,d])=>rat(a*c,b*d);
  const negR=([a,b])=>[-a,b];
  const invR=([a,b])=>rat(b,a);
  const integerRoot=n=>{
    if(n<0n)throw Error('Negative root');
    if(n<2n)return n;
    let x=1n<<BigInt(Math.ceil(n.toString(2).length/2));
    for(;;){const y=(x+n/x)>>1n;if(y>=x)return x;x=y;}
  };
  // Return [outside, inside] with sqrt(n) = outside * sqrt(inside).
  const splitRoot=n=>{
    if(n<0n||n.toString().length>120)throw Error('Root out of range');
    if(n===0n)return [0n,1n];
    let outside=1n,inside=1n;
    const perfect=integerRoot(n);
    if(perfect*perfect===n)return [perfect,1n];
    for(let p=2n;p*p<=n&&p<=10000n;p=p===2n?3n:p+2n){
      let count=0;
      while(n%p===0n){n/=p;count++;}
      if(count){outside*=p**BigInt(Math.floor(count/2));if(count%2)inside*=p;}
    }
    if(n>1n){const r=integerRoot(n);if(r*r===n)outside*=r;else inside*=n;}
    return [outside,inside];
  };
  const scalar=(n,d=1n)=>new Map(n===0n?[]:[[1n,rat(n,d)]]);
  const put=(m,k,v)=>{
    const next=addR(m.get(k)||[0n,1n],v);
    if(next[0]===0n)m.delete(k);else m.set(k,next);
    if(m.size>16)throw Error('Too many terms');
  };
  const add=(a,b)=>{const r=new Map(a);for(const [k,v] of b)put(r,k,v);return r;};
  const neg=a=>new Map([...a].map(([k,v])=>[k,negR(v)]));
  const mul=(a,b)=>{
    const r=new Map();
    for(const [x,u] of a)for(const [y,v] of b){
      const g=gcd(x,y);
      // The remaining factors are square-free for ordinary small radicands.
      const [outside,inside]=splitRoot((x/g)*(y/g));
      put(r,inside,mulR(mulR(u,v),[g*outside,1n]));
    }
    return r;
  };
  const inverse=a=>{
    const entries=[...a];
    if(entries.length===1){
      const [k,v]=entries[0];
      return new Map([[k,mulR(invR(v),rat(1n,k))]]);
    }
    if(entries.length===2){
      const [[k,a1],[j,b1]]=entries;
      const divisor=addR(mulR(mulR(a1,a1),[k,1n]),negR(mulR(mulR(b1,b1),[j,1n])));
      const scale=invR(divisor);
      return new Map([[k,mulR(a1,scale)],[j,negR(mulR(b1,scale))]]);
    }
    throw Error('Unsupported denominator');
  };
  const asR=a=>{
    if(!a.size)return [0n,1n];
    if(a.size!==1||!a.has(1n))throw Error('Not rational');
    return a.get(1n);
  };
  const power=(a,b)=>{
    const [n,d]=asR(b);
    if(d!==1n||n>32n||n< -32n)throw Error('Unsupported power');
    let count=n<0n?-n:n,base=n<0n?inverse(a):a,result=scalar(1n);
    while(count){if(count&1n)result=mul(result,base);count>>=1n;if(count)base=mul(base,base);}
    return result;
  };
  const sqrt=a=>{
    const [n,d]=asR(a);if(n<0n)throw Error('Negative root');
    const [outside,inside]=splitRoot(n*d);
    return outside===0n?new Map():new Map([[inside,rat(outside,d)]]);
  };
  const literal=s=>{
    const match=s.match(/^(\d*\.?\d+|\d+\.?)(?:[eE]([+-]?\d+))?$/);
    if(!match||s.length>100)throw Error('Invalid number');
    const exponent=Number(match[2]||0);
    if(Math.abs(exponent)>100)throw Error('Exponent too large');
    const [whole,frac='']=match[1].split('.');
    let n=BigInt((whole||'0')+frac),d=10n**BigInt(frac.length);
    if(exponent>=0)n*=10n**BigInt(exponent);else d*=10n**BigInt(-exponent);
    return new Map(n===0n?[]:[[1n,rat(n,d)]]);
  };
  function exactTrig(fn,source,mode){
    let turnsOf15;
    if(mode==='RAD'){
      const m=source.match(/^([+-]?)(?:(\d+(?:\.\d+)?)\*)?pi(?:\/(\d+(?:\.\d+)?))?$/);
      if(!m){const value=solve(source,mode);if(!value)throw Error();const [n]=asR(value);if(n!==0n)throw Error();turnsOf15=[0n,1n];}
      else {
        const coefficient=mulR(asR(literal(m[2]||'1')),invR(asR(literal(m[3]||'1'))));
        turnsOf15=mulR(coefficient,[m[1]==='-'?-12n:12n,1n]);
      }
    } else {
      const value=solve(source,mode);if(!value)throw Error();
      turnsOf15=mulR(asR(value),mode==='GRAD'?[3n,50n]:[1n,15n]);
    }
    if(turnsOf15[1]!==1n)throw Error('Not a supported standard angle');
    const steps=Number((turnsOf15[0]%24n+24n)%24n);
    const root=n=>sqrt(scalar(BigInt(n)));
    const quarter=scalar(1n,4n);
    const s15=mul(add(root(6),neg(root(2))),quarter);
    const c15=mul(add(root(6),root(2)),quarter);
    let s=scalar(0n),c=scalar(1n);
    for(let i=0;i<steps;i++){
      const nextS=add(mul(s,c15),mul(c,s15));
      c=add(mul(c,c15),neg(mul(s,s15)));s=nextS;
    }
    return fn==='sin'?s:fn==='cos'?c:mul(s,inverse(c));
  }
  function solve(source,mode='DEG'){
    try {
      const s=source.replace(/\s/g,'');
      const tokens=s.match(/(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?|[A-Za-z_][A-Za-z_0-9]*|[(),+\-*/^!%]/g)||[];
      if(tokens.join('')!==s||!tokens.length||tokens.length>250)throw Error();
      let p=0;
      const expect=t=>{if(tokens[p++]!==t)throw Error();};
      function atom(){
        const t=tokens[p++];let v;
        if(t==='('){v=sum();expect(')');}
        else if(t&&/^[\d.]/.test(t))v=literal(t);
        else if(t==='sqrt'){expect('(');v=sqrt(sum());expect(')');}
        else if(['sin','cos','tan'].includes(t)){
          expect('(');const start=p;let depth=1;
          while(p<tokens.length&&depth){if(tokens[p]==='(')depth++;else if(tokens[p]===')')depth--;if(depth)p++;}
          if(depth)throw Error();
          const argument=tokens.slice(start,p).join('');expect(')');
          v=exactTrig(t,argument,mode);
        }
        else if(t==='frac'){expect('(');const a=sum();expect(',');const b=sum();expect(')');v=mul(a,inverse(b));}
        else if(t==='pow'){expect('(');const a=sum();expect(',');const b=sum();expect(')');v=power(a,b);}
        else if(t==='gcd'||t==='lcm'){
          expect('(');const [a,ad]=asR(sum());expect(',');const [b,bd]=asR(sum());expect(')');
          if(ad!==1n||bd!==1n)throw Error();
          const g=integerGcd(a,b),product=g===0n?0n:(a/g)*b;
          v=scalar(t==='gcd'?g:product<0n?-product:product);
        }
        else if(t==='ncr'||t==='npr'){
          expect('(');const [n,nd]=asR(sum());expect(',');const [r,rd]=asR(sum());expect(')');
          if(nd!==1n||rd!==1n)throw Error();
          const a=Number(n),b=Number(r);
          if(!Number.isSafeInteger(a)||!Number.isSafeInteger(b))throw Error();
          v=scalar(countingOperation(t,a,b));
        }
        else if(t==='mod'){
          expect('(');const [an,ad]=asR(sum());expect(',');const [bn,bd]=asR(sum());expect(')');
          if(!bn)throw Error();
          const [qn,qd]=mulR([an,ad],invR([bn,bd]));
          let q=qn/qd;if(qn%qd<0n)q--;
          const [n,d]=addR([an,ad],negR(mulR([bn,bd],[q,1n])));v=scalar(n,d);
        }
        else if(t==='logbase'){
          expect('(');const [bn,bd]=asR(sum());expect(',');const [xn,xd]=asR(sum());expect(')');
          if(bn<=0n||bn===bd||xn<=0n)throw Error();
          const base=rat(bn,bd),target=rat(xn,xd);
          let current=[1n,1n],found=false;
          for(let i=0;i<=32&&!found;i++){
            if(current[0]*target[1]===target[0]*current[1]){v=scalar(BigInt(i));found=true;break;}
            if(current[0]*target[0]===current[1]*target[1]){v=scalar(-BigInt(i));found=true;break;}
            current=mulR(current,base);
          }
          if(!found)throw Error();
        }
        else if(t==='root'){
          expect('(');const [index,den]=asR(sum());expect(',');const [n,d]=asR(sum());expect(')');
          if(den!==1n||index<1n||index>100n||(n<0n&&index%2n===0n))throw Error();
          const exactRoot=x=>{
            if(x<2n)return x;
            let low=0n,high=x+1n;
            while(high-low>1n){const mid=(low+high)>>1n;if(mid**index<=x)low=mid;else high=mid;}
            if(low**index!==x)throw Error();return low;
          };
          v=scalar((n<0n?-1n:1n)*exactRoot(n<0n?-n:n),exactRoot(d));
        }
        else if(t==='mix'){
          expect('(');const w=sum();expect(',');const n=sum();expect(',');const d=sum();expect(')');
          const [wn]=asR(w);const part=mul(n,inverse(d));v=add(w,wn<0n?neg(part):part);
        }
        else if(t==='abs'){expect('(');const a=sum();expect(')');const [n,d]=asR(a);v=scalar(n<0n?-n:n,d);}
        else if(['round','floor','ceil'].includes(t)){
          expect('(');const [n,d]=asR(sum());expect(')');
          let q=n/d,r=n%d;
          if(t==='floor'&&r<0n)q--;
          if(t==='ceil'&&r>0n)q++;
          if(t==='round'&&(r<0n?-r:r)*2n>=d)q+=n<0n?-1n:1n;
          v=scalar(q);
        }
        else throw Error('Unsupported expression');
        while(tokens[p]==='!'||tokens[p]==='%'){
          const op=tokens[p++];
          if(op==='%')v=mul(v,scalar(1n,100n));
          else {const [n,d]=asR(v);if(d!==1n||n<0n||n>100n)throw Error();let f=1n;for(let i=2n;i<=n;i++)f*=i;v=scalar(f);}
        }
        return v;
      }
      function pow(){let v=atom();if(tokens[p]==='^'){p++;v=power(v,unary());}return v;}
      function unary(){if(tokens[p]==='+'){p++;return unary();}if(tokens[p]==='-'){p++;return neg(unary());}return pow();}
      function product(){let v=unary();while(tokens[p]==='*'||tokens[p]==='/'){const op=tokens[p++],b=unary();v=mul(v,op==='*'?b:inverse(b));}return v;}
      function sum(){let v=product();while(tokens[p]==='+'||tokens[p]==='-'){const op=tokens[p++],b=product();v=add(v,op==='+'?b:neg(b));}return v;}
      const value=sum();if(p!==tokens.length)throw Error();return value;
    } catch {return null;}
  }
  function parts(value){
    const entries=[...value].sort(([a],[b])=>a===b?0:a<b?-1:1);
    let denominator=1n;
    for(const [,v] of entries)denominator=denominator/gcd(denominator,v[1])*v[1];
    return {denominator,terms:entries.map(([k,[n,d]])=>[k,n*(denominator/d)])};
  }
  function format(value,rootMarkup=null){
    const {denominator,terms}=parts(value);
    const numerator=terms.map(([k,n],i)=>{
      const magnitude=n<0n?-n:n,sign=n<0n?'−':i?'+':'';
      if(k===1n)return sign+magnitude;
      const root=rootMarkup?rootMarkup(String(k)):'√'+k;
      return sign+(magnitude===1n?'':String(magnitude))+root;
    }).join('')||'0';
    if(denominator===1n)return numerator;
    if(!rootMarkup)return (terms.length>1?'('+numerator+')':numerator)+'/'+denominator;
    return '<span class="math-fraction result-fraction"><span class="math-slot numerator">'+numerator+'</span><span class="math-slot denominator">'+denominator+'</span></span>';
  }
  function rationalPair(value){
    try {
      const [n,d]=asR(value),a=Number(n),b=Number(d);
      return d>1n&&Number.isSafeInteger(a)&&Number.isSafeInteger(b)?[a,b]:null;
    } catch {return null;}
  }
  return {solve,format,rationalPair};
})();
const paths = {
  calc:'<rect x="5" y="2.5" width="14" height="19" rx="2.5"/><path d="M8 6h8v4H8zM8 14h1m3 0h1m3 0h.1M8 17.5h1m3 0h1m3 0h.1"/>',
  book:'<path d="M12 6c-3-2-6-2.5-9-1v13c3-1.5 6-1 9 1 3-2 6-2.5 9-1V5c-3-1.5-6-1-9 1zm0 0v13"/>',
  units:'<path d="M3 8h17m-4-4 4 4-4 4M21 16H4m4-4-4 4 4 4"/>',
  history:'<path d="M3 12a9 9 0 1 0 3-6.7L3 8m0-5v5h5m4-1v5l3 2"/>',
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2"/>',
  moon:'<path d="M20 15.5A9 9 0 0 1 8.5 4 9 9 0 1 0 20 15.5z"/>',
  layers:'<path d="m12 3 9 5-9 5-9-5 9-5zm-9 9 9 5 9-5M3 16l9 5 9-5"/>',
  settings:'<path d="m9 3 1 2.4h4L15 3l3 2-1 2.4 2 2.6 2-.2v3.5l-2 .3-2 2.5 1 2.4-3 2-1-2.3h-4L9 21l-3-2 1-2.4-2-2.5-2-.3v-3.5l2 .2 2-2.6L6 5z"/><circle cx="12" cy="12" r="3"/>',
  custom:'<path d="m4 20 6-6m-5-9 5 5 3-3-5-5-4 1zm9 8 6 6-2 2-6-6m3-7 3-3 3 3-3 3-2-1"/>'
};
const icon = n => '<svg class="svg-icon" viewBox="0 0 24 24" aria-hidden="true">'+paths[n]+'</svg>';
const $ = id => document.getElementById(id);
const escapeHTML = s => String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function read(key, fallback) { try { return JSON.parse(localStorage.getItem('vscals:'+key)) ?? fallback; } catch { return fallback; } }
function write(key, value) { try { localStorage.setItem('vscals:'+key, JSON.stringify(value)); } catch {} }
const angleModes=['DEG','RAD','GRAD'];
let page='Calculator', expr='', cursor=0, result='0', displayStatus='', fractionResult=null, exactAnswer=null, decimalView=false, angle=read('angle','DEG'), solved=false, shifted=false, lastAnswer='0', domain='Civil', selected=0;
let previewReady=false;
let dmsView=false;
let hypMode=false;
let complexMode=false,complexResult=null;
let memory=read('memory',null);
if(memory!==null&&!Number.isFinite(memory)&&!(typeof memory==='object'&&Number.isFinite(memory.re)&&Number.isFinite(memory.im)))memory=null;
if(!angleModes.includes(angle))angle='DEG';
const sessionTape=[];
let hiddenTapeEntry=null;
let liveHistoryEntry=null;
const historySelection=new Set();
let historySelecting=false;
function cycleAngle(){
  angle=angleModes[(angleModes.indexOf(angle)+1)%angleModes.length];
  write('angle',angle);
  // Keep the original expression so the new angle unit applies immediately.
  // Re-evaluating a displayed answer should not add another history entry.
  if(expr&&solved){
    solved=true;
    press('=');
    solved=true;
    updateDisplay();
  } else if(expr){
    refreshPreview();
    syncLiveHistory();
    updateDisplay();
  }
}
let history=read('history',[]), custom=read('custom',[]);
const navItems=[['Calculator','calc','Calculate'],['Formula library','book','Formulas'],['History','history','History'],['Custom','custom','Custom']];
document.body.classList.toggle('dark',read('dark',true));
function themeIcon() { $('theme').innerHTML=icon('settings'); }
function toggleTheme(){document.body.classList.toggle('dark');write('dark',document.body.classList.contains('dark'));themeIcon();}
$('theme').onclick=()=>openPanel('settings');
$('units-top').onclick=()=>go('Unit converter');
function openPanel(kind) {
  const panel=$('panel'),body=$('panel-content');
  body.innerHTML=kind==='settings'
    ? '<h2>Settings</h2><button class="panel-option" id="toggle-theme">Switch to '+(document.body.classList.contains('dark')?'light':'dark')+' theme</button><button class="panel-option" id="toggle-angle">Angle mode · '+angle+'</button><button class="panel-option" id="close-panel">Close</button>'
    : '<h2>Workspace</h2>'+navItems.map(([p,i,label])=>'<button class="panel-option" data-go="'+p+'">'+icon(i)+label+'</button>').join('')+'<button class="panel-option" data-go="Unit converter">'+icon('units')+'Unit converter</button><button class="panel-option" id="close-panel">Close</button>';
  $('close-panel').onclick=()=>panel.close();
  if(kind==='settings'){
    $('toggle-theme').onclick=()=>{toggleTheme();panel.close();openPanel('settings');};
    $('toggle-angle').onclick=()=>{cycleAngle();panel.close();render();openPanel('settings');};
  } else body.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>{panel.close();go(b.dataset.go);});
  panel.showModal();
}
function toggleComplexKeypad() {
  complexMode=!complexMode;shifted=false;
  if(expr&&!solved)refreshPreview();
  render();
}
function confirmClearHistory(){
  const panel=$('panel');
  $('panel-content').innerHTML='<h2>Clear calculation history?</h2><p class="notice">This removes the saved history from this device.</p><button class="panel-option" id="confirm-clear">Clear history</button><button class="panel-option" id="cancel-clear">Cancel</button>';
  $('cancel-clear').onclick=()=>panel.close();
  $('confirm-clear').onclick=()=>{
    history=[];sessionTape.length=0;hiddenTapeEntry=null;liveHistoryEntry=null;historySelection.clear();historySelecting=false;write('history',history);panel.close();
    if(page==='Calculator')renderTape();
    else if(page==='History')showHistory();
  };
  panel.showModal();
}
function nav() {
  $('nav').innerHTML=navItems.map(([n,i,label])=>'<button class="nav-item '+(page===n||(page==='Civil tools'&&n==='Formula library')?'active':'')+'" data-page="'+n+'">'+icon(i)+label+'</button>').join('');
  $('nav').querySelectorAll('button').forEach(b=>b.onclick=()=>go(b.dataset.page));
}
function go(p) {if(p!==page){historySelection.clear();historySelecting=false;}page=p;nav();render();}
function heading(title,description,tag='ENGINEERING WORKSPACE') {
  return '<div class="page-heading"><div class="eyebrow">'+tag+'</div><h1>'+title+'</h1><p class="subtle">'+description+'</p></div>';
}
// Civil formulas use SI internally. Each field specifies its quantity dimension.
const civilTools=[
  ['Axial stress','F / A',[['F','Axial force','force'],['A','Cross-sectional area','area']],'stress','Average direct stress over the section. Excludes bending and stress concentrations.','Structures','σ = F / A'],
  ['Axial strain','delta / L',[['delta','Change in length','length'],['L','Original length','length']],'ratio','Engineering strain for a uniform change in length.','Structures','ε = ΔL / L'],
  ['Midspan moment · point load','F * L / 4',[['F','Central point load','force'],['L','Span','length']],'moment','Maximum moment for a simply supported beam with a central point load.','Structures','M = FL / 4'],
  ['Maximum moment · UDL','w * L^2 / 8',[['w','Uniform load','lineLoad'],['L','Span','length']],'moment','Maximum moment for a simply supported beam with a full-span uniform load.','Structures','M = wL² / 8'],
  ['Midspan deflection · point load','F * L^3 / (48 * E * I)',[['F','Central point load','force'],['L','Span','length'],['E','Young’s modulus','stress'],['I','Second moment of area','inertia']],'length','Maximum deflection magnitude for a simply supported, linear-elastic beam with a central point load.','Structures','δ = FL³ / (48EI)'],
  ['Midspan deflection · UDL','5 * w * L^4 / (384 * E * I)',[['w','Uniform load','lineLoad'],['L','Span','length'],['E','Young’s modulus','stress'],['I','Second moment of area','inertia']],'length','Maximum deflection magnitude for a simply supported, linear-elastic beam under a full-span uniform load.','Structures','δ = 5wL⁴ / (384EI)'],
  ['Rectangle second moment','b * h^3 / 12',[['b','Width','length'],['h','Depth','length']],'inertia','Second moment of area about the centroidal axis parallel to the width.','Sections','I = bh³ / 12'],
  ['Rectangle section modulus','b * h^2 / 6',[['b','Width','length'],['h','Depth','length']],'sectionModulus','Elastic section modulus about the centroidal axis parallel to the width.','Sections','Z = bh² / 6'],
  ['Concrete volume','length * width * depth',[['length','Length','length'],['width','Width','length'],['depth','Depth','length']],'volume','Gross volume of a rectangular pour. Excludes waste and openings.','Quantities','V = L × W × D'],
  ['Circular area','pi * radius^2',[['radius','Radius','length']],'area','Area of a solid circular section.','Sections','A = πr²'],
  ['Grade / slope','rise / run',[['rise','Vertical rise','length'],['run','Horizontal run','length']],'ratio','Grade as rise divided by horizontal run. Select % for percentage grade.','Surveying','S = rise / run'],
  ['Effective vertical stress','total - pore',[['total','Total vertical stress','stress'],['pore','Pore water pressure','stress']],'stress','Terzaghi effective stress for saturated soil under the usual effective-stress assumption.','Geotechnical','σ′ = σ − u'],
  ['Darcy discharge','k * gradient * area',[['k','Hydraulic conductivity','velocity'],['gradient','Hydraulic gradient','ratio'],['area','Flow area','area']],'flow','Steady laminar flow through a saturated porous medium.','Hydraulics','Q = kiA'],
  ['Channel discharge · Manning','area * radius^(2 / 3) * sqrt(slope) / n',[['area','Flow area','area'],['radius','Hydraulic radius','length'],['slope','Energy slope','ratio'],['n','Manning n (SI)','manning']],'flow','Steady uniform open-channel flow using the SI form of Manning’s equation. Enter n in s/m⅓.','Hydraulics','Q = (1/n) A R⅔ S½'],
  ['Hydrostatic pressure','rho * g * depth',[['rho','Fluid density','density'],['g','Gravity','acceleration'],['depth','Depth below surface','length']],'stress','Gauge pressure in a stationary fluid with constant density.','Hydraulics','p = ρgh']
];
const civilFormulas=civilTools.map(t=>['Civil',t[0],t[1],t[2].map(v=>v[0]),t[6],t]);
const formulas=[
  ['Mechanical','Force','m * a',['m','a'],'F = m × a'],
  ['Mechanical','Torque','F * r',['F','r'],'τ = F × r'],
  ['Mechanical','Mechanical power','W / t',['W','t'],'P = W / t'],
  ...civilFormulas,
  ['Electrical','Ohm’s law','I * R',['I','R'],'V = IR'],
  ['Electrical','Electric power','V * I',['V','I'],'P = VI'],
  ['Electrical','Resistance','V / I',['V','I'],'R = V / I'],
  ['Chemical','Molar concentration','n / V',['n','V'],'c = n / V'],
  ['Chemical','Ideal gas pressure','n * R * T / V',['n','R','T','V'],'P = nRT / V'],
  ['Aerospace','Lift','0.5 * rho * v^2 * A * CL',['rho','v','A','CL'],'L = ½ρv²A Cₗ'],
  ['Environmental','Volumetric flow','A * v',['A','v'],'Q = Av'],
  ['Materials','Density','m / V',['m','V'],'ρ = m / V'],
  ['Industrial','Utilization (%)','actual / capacity * 100',['actual','capacity'],'U = actual / capacity × 100'],
  ['Computer','Data transfer time','bits / rate',['bits','rate'],'t = bits / rate'],
  ['Biomedical','Flow rate','volume / time',['volume','time'],'Q = V / t'],
  ['Mechanical','Kinetic energy','0.5 * m * v^2',['m','v'],'E = ½mv²'],
  ['Electrical','Resistive heating','I^2 * R * t',['I','R','t'],'E = I²Rt'],
  ['Chemical','Mass flow rate','rho * Q',['rho','Q'],'ṁ = ρQ'],
  ['Aerospace','Dynamic pressure','0.5 * rho * v^2',['rho','v'],'q = ½ρv²'],
  ['Environmental','Mass loading rate','c * Q',['c','Q'],'L = cQ'],
  ['Materials','Young’s modulus','stress / strain',['stress','strain'],'E = σ / ε'],
  ['Industrial','Throughput','count / time',['count','time'],'T = count / time'],
  ['Computer','Storage in bytes','bits / 8',['bits'],'B = bits / 8'],
  ['Biomedical','Cardiac output','stroke * rate',['stroke','rate'],'CO = SV × HR'],
  ['Petroleum','Hydrostatic pressure','rho * g * h',['rho','g','h'],'P = ρgh'],
  ['Mining','Ore mass','volume * density',['volume','density'],'m = Vρ'],
  ['Nuclear','Radioactive decay','N0 * exp(-lambda * t)',['N0','lambda','t'],'N = N₀e⁻λᵗ'],
  ['Robotics','Rotational speed','angle / time',['angle','time'],'ω = θ / t'],
  ['Thermal','Sensible heat','m * cp * deltaT',['m','cp','deltaT'],'Q = mcₚΔT']
];
const allFormulas=()=>formulas.concat(custom.map(c=>['Custom',c.name,c.expression,c.variables,c.expression]));
const domains=()=>[...new Set(allFormulas().map(f=>f[0]))];
const fmt=n=>Number.isFinite(n)?String(Number(n.toPrecision(12))):'Error';
function trigValue(fn,x,mode){
  const quarter=mode==='DEG'?90:mode==='GRAD'?100:Math.PI/2;
  const reduced=mode==='RAD'?x:x%(quarter*4);
  const q=reduced/quarter,nearest=Math.round(q);
  const onAxis=Number.isSafeInteger(q)&&(mode!=='RAD'||(Math.abs(q)<1e6&&x===nearest*quarter));
  if(onAxis){
    const quadrant=((nearest%4)+4)%4;
    if(fn==='tan'&&quadrant%2===1)throw Error('Tangent is undefined at this angle.');
    return (fn==='sin'?[0,1,0,-1]:fn==='cos'?[1,0,-1,0]:[0,0,0,0])[quadrant];
  }
  const radians=mode==='DEG'?reduced*(Math.PI/180):mode==='GRAD'?reduced*(Math.PI/200):x;
  return Math[fn](radians);
}
function inverseTrig(fn,x){
  if((fn==='asin'||fn==='acos')&&Math.abs(x)>1)throw Error(fn+' is undefined for real inputs outside [−1, 1].');
  return Math[fn](x);
}
// A small arithmetic parser supports named functions and variables.
function evaluate(source, vars={}) {
  const s=source.replace(/×/g,'*').replace(/÷/g,'/').replace(/π/g,'pi').replace(/−/g,'-').replace(/\s/g,'');
  const tokens=s.match(/(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?|[A-Za-z_][A-Za-z_0-9]*|[(),+\-*/^!%]/g)||[];
  if(tokens.join('')!==s || !tokens.length) throw Error('Invalid expression');
  let p=0;
  const out=x=>angle==='DEG'?x*180/Math.PI:angle==='GRAD'?x*200/Math.PI:x;
  const funcs={sin:x=>trigValue('sin',x,angle),cos:x=>trigValue('cos',x,angle),tan:x=>trigValue('tan',x,angle),
    asin:x=>out(inverseTrig('asin',x)),acos:x=>out(inverseTrig('acos',x)),atan:x=>out(inverseTrig('atan',x)),
    sinh:Math.sinh,cosh:Math.cosh,tanh:Math.tanh,asinh:Math.asinh,
    acosh:x=>{if(x<1)throw Error('Inverse hyperbolic cosine is undefined for real inputs below 1.');return Math.acosh(x);},
    atanh:x=>{if(Math.abs(x)>=1)throw Error('Inverse hyperbolic tangent is undefined for real inputs outside (−1, 1).');return Math.atanh(x);},
    sqrt:x=>{if(x<0)throw Error('Square root is undefined for negative real inputs.');return Math.sqrt(x);},
    cbrt:Math.cbrt,abs:Math.abs,
    round:x=>Math.sign(x)*Math.round(Math.abs(x)),floor:Math.floor,ceil:Math.ceil,
    ln:x=>{if(x<=0)throw Error('Natural logarithm is undefined for real inputs at or below zero.');return Math.log(x);},
    log:x=>{if(x<=0)throw Error('Logarithm is undefined for real inputs at or below zero.');return Math.log10(x);},
    exp:Math.exp};
  function atom() {
    let t=tokens[p++], v;
    if(t==='(') {v=sum();if(tokens[p++]!==')')throw Error('Missing )');}
    else if(t && /^(?:\d|\.)/.test(t)) v=Number(t);
    else if(t==='mix') {
      if(tokens[p++]!=='(')throw Error('Use mixed number fields');
      const whole=sum();if(tokens[p++]!==',')throw Error('Missing numerator');
      const numerator=sum();if(tokens[p++]!==',')throw Error('Missing denominator');
      const denominator=sum();if(tokens[p++]!==')')throw Error('Missing )');
      if(denominator===0)throw Error('Division by zero is undefined.');
      v=whole+(whole<0?-1:1)*numerator/denominator;
    }
    else if(t==='frac') {
      if(tokens[p++]!=='(')throw Error('Use fraction fields');
      const numerator=sum();if(tokens[p++]!==',')throw Error('Missing denominator');
      const denominator=sum();if(tokens[p++]!==')')throw Error('Missing )');
      if(denominator===0)throw Error('Division by zero is undefined.');
      v=numerator/denominator;
    }
    else if(t==='pow') {
      if(tokens[p++]!=='(')throw Error('Use power fields');
      const base=sum();if(tokens[p++]!==',')throw Error('Missing exponent');
      const exponent=sum();if(tokens[p++]!==')')throw Error('Missing )');
      v=Math.pow(base,exponent);
    }
    else if(t==='mod') {
      if(tokens[p++]!=='(')throw Error('Use remainder fields');
      const a=sum();if(tokens[p++]!==',')throw Error('Missing divisor');
      const b=sum();if(tokens[p++]!==')')throw Error('Missing )');
      if(b===0)throw Error('Remainder is undefined when the divisor is zero.');
      const r=a%b;v=r===0?0:(r<0)!==(b<0)?r+b:r;
    }
    else if(t==='gcd'||t==='lcm') {
      if(tokens[p++]!=='(')throw Error('Use integer fields');
      const a=sum();if(tokens[p++]!==',')throw Error('Missing second number');
      const b=sum();if(tokens[p++]!==')')throw Error('Missing )');
      v=integerOperation(t,a,b);
    }
    else if(t==='ncr'||t==='npr') {
      if(tokens[p++]!=='(')throw Error('Use counting fields');
      const n=sum();if(tokens[p++]!==',')throw Error('Missing r');
      const r=sum();if(tokens[p++]!==')')throw Error('Missing )');
      v=Number(countingOperation(t,n,r));
      if(!Number.isFinite(v))throw Error('Result is outside the supported range.');
    }
    else if(t==='root') {
      if(tokens[p++]!=='(')throw Error('Use root fields');
      const index=sum();if(tokens[p++]!==',')throw Error('Missing radicand');
      const value=sum();if(tokens[p++]!==')')throw Error('Missing )');
      if(!Number.isInteger(index)||index<1)throw Error('Root index must be a positive whole number.');
      if(value<0&&index%2===0)throw Error('Even roots of negative numbers are undefined in real mode.');
      v=Math.sign(value)*Math.pow(Math.abs(value),1/index);
    }
    else if(t==='dms') {
      if(tokens[p++]!=='(')throw Error('Use DMS fields');
      const degrees=sum();if(tokens[p++]!==',')throw Error('Missing minutes');
      const minutes=sum();if(tokens[p++]!==',')throw Error('Missing seconds');
      const seconds=sum();if(tokens[p++]!==')')throw Error('Missing )');
      if(!Number.isInteger(degrees)||!Number.isInteger(minutes)||minutes<0||minutes>=60||seconds<0||seconds>=60)
        throw Error('DMS requires whole degrees and minutes, with minutes and seconds from 0 to less than 60.');
      const sign=degrees<0||Object.is(degrees,-0)?-1:1;
      v=sign*(Math.abs(degrees)+minutes/60+seconds/3600);
    }
    else if(t==='logbase') {
      if(tokens[p++]!=='(')throw Error('Use logarithm fields');
      const base=sum();if(tokens[p++]!==',')throw Error('Missing logarithm input');
      const value=sum();if(tokens[p++]!==')')throw Error('Missing )');
      if(base<=0||base===1||value<=0)throw Error('Logarithm is undefined unless the base is positive and different from 1, and the number is positive.');
      v=Math.log(value)/Math.log(base);
    }
    else if(t==='pi') v=Math.PI;
    else if(t==='e') v=Math.E;
    else if(Object.prototype.hasOwnProperty.call(funcs,t)) {
      if(tokens[p++]!=='(')throw Error('Use parentheses');
      v=funcs[t](sum());if(tokens[p++]!==')')throw Error('Missing )');
    } else if(Object.prototype.hasOwnProperty.call(vars,t)) v=Number(vars[t]);
    else throw Error('Unknown value');
    while(tokens[p]==='!'||tokens[p]==='%') {
      const op=tokens[p++];
      if(op==='%')v/=100;
      else {if(!Number.isInteger(v)||v<0||v>170)throw Error('Invalid factorial');let f=1;for(let i=2;i<=v;i++)f*=i;v=f;}
    }
    return v;
  }
  function power(){let v=atom();if(tokens[p]==='^'){p++;v=Math.pow(v,unary());}return v;}
  function unary(){if(tokens[p]==='+'){p++;return unary();}if(tokens[p]==='-'){p++;return -unary();}return power();}
  function product(){let v=unary();while(tokens[p]==='*'||tokens[p]==='/'){const op=tokens[p++],r=unary();if(op==='/'&&r===0)throw Error('Division by zero is undefined.');v=op==='*'?v*r:v/r;}return v;}
  function sum(){let v=product();while(tokens[p]==='+'||tokens[p]==='-'){const op=tokens[p++],r=product();v=op==='+'?v+r:v-r;}return v;}
  const v=sum();if(p!==tokens.length||!Number.isFinite(v))throw Error('Invalid result');return v;
}
function evaluateCalculator(source) {
  const explicit=/\bi\b|(?<=\d)i\b|\b(?:conj|arg|polar|rect)\s*\(/.test(source);
  if(explicit)return ComplexMath.evaluate(source,angle);
  try {return evaluate(source);}
  catch(error) {
    if(/Square root is undefined for negative real inputs/i.test(error.message))return ComplexMath.evaluate(source,angle);
    if(complexMode&&/undefined|Invalid result/.test(error.message))return ComplexMath.evaluate(source,angle);
    throw error;
  }
}
const calculatorText=value=>typeof value==='number'?fmt(value):ComplexMath.format(value,angle);
const calculatorLiteral=value=>typeof value==='number'?fmt(value):ComplexMath.literal(value);
const radicalSign='<svg class="radical-sign" viewBox="0 0 16 24" preserveAspectRatio="none" aria-hidden="true"><path d="M1 14 L4 12 L8 23 L15.5 .75 L16 .75" vector-effect="non-scaling-stroke"/></svg>';
const cubeRootSign='<span class="root-index" aria-hidden="true">3</span>'+radicalSign;
const scientificKeys=[
  [['SHIFT','shift','SHIFT'],['MENU','fn','MENU'],['◀','fn','LEFT'],['▶','fn','RIGHT'],['DEL','delete','DEL'],['AC','clear','AC']],
  [[angle,'fn','ANGLE'],['S↔D','fn','DECIMAL'],['<span class="mini-fraction"><span>a</span><span>b</span></span>','fn','FRAC'],['1/x','fn','RECIP'],['x²','fn','^2'],['xʸ','fn','^']],
  [['sin','fn','sin('],['cos','fn','cos('],['tan','fn','tan('],['log','fn','log('],['ln','fn','ln('],['<span class="math-root key-radical">'+radicalSign+'<span class="radicand"><span class="key-root-box"></span></span></span>','fn','sqrt(']],
  [['π','fn','pi'],['e','fn','e'],['ANS','fn','ANS'],['!','fn','!'],['%','fn','%'],['abs','fn','abs(']]
];
const numberKeys=[
  [['7','num','7'],['8','num','8'],['9','num','9'],['(','op','('],[')','op',')']],
  [['4','num','4'],['5','num','5'],['6','num','6'],['×','op','*'],['÷','op','/']],
  [['1','num','1'],['2','num','2'],['3','num','3'],['+','op','+'],['−','op','-']],
  [['0','num','0'],['.','num','.'],['(−)','op','SIGN'],['EXP','op','EXP'],['=','equals','=']]
];
const alternates={
  'pi':['i','i'],
  'ANGLE':['DMS','DMS'],
  '!':['nCr','ncr('],'*':['nPr','npr('],
  'sinh(':[ 'sinh⁻¹','asinh(' ],'cosh(':[ 'cosh⁻¹','acosh(' ],'tanh(':[ 'tanh⁻¹','atanh(' ],
  '%':['mod','mod('],
  'floor(':[ 'GCD/HCF','gcd(' ],'ceil(':[ 'LCM','lcm(' ],
  'e':['logₐ','logbase('],
  'MEMADD':['M−','MEMSUB'],'MEMRECALL':['MC','MEMCLEAR'],
  'FRAC':['a b/c','MIX'],
  'sin(':[ 'sin⁻¹','asin(' ],'cos(':[ 'cos⁻¹','acos(' ],'tan(':[ 'tan⁻¹','atan(' ],
  'log(':[ '10ˣ','10^(' ],'ln(':[ 'eˣ','exp(' ],'sqrt(':[ '∛x','cbrt(' ],
  '^2':[ 'x³','^3' ],'abs(':[ 'ln','ln(' ]
};
function calculator() {
  const key=([label,cls,value])=>{
    const alt=complexMode&&value==='abs('?null:alternates[value];
    const alternateLabel=value==='FRAC'?'<span class="math-mixed mixed-key-label"><span class="mixed-whole">a</span><span class="mini-fraction"><span>b</span><span>c</span></span></span>':value==='sqrt(' ? '<span class="math-root cube-root key-radical">'+cubeRootSign+'<span class="radicand"><span class="key-root-box"></span></span></span>':alt?.[0];
    const keyNames={'round(':'Round','floor(':'Floor','ceil(':'Ceiling','root(':'Nth root',
      'i':'Imaginary unit','conj(':'Complex conjugate','arg(':'Complex argument',
      'polar(':'Convert to polar','rect(':'Convert to rectangular'};
    const labelAttr=value==='SIGN'?'aria-label="Change sign" title="Change sign"':value==='FRAC'?'aria-label="Insert '+(shifted?'mixed number':'fraction')+'"':value==='sqrt('?'aria-label="'+(shifted?'Cube root':'Square root')+'"':value==='e'&&shifted?'aria-label="Logarithm with any base"':value==='floor('&&shifted?'aria-label="GCD or HCF"':value==='ceil('&&shifted?'aria-label="LCM"':keyNames[value]?'aria-label="'+keyNames[value]+'" title="'+keyNames[value]+'"':'';
    const holdAttr=alt&&!shifted?' data-hold="'+escapeHTML(alt[1])+'" title="Hold for '+escapeHTML(alt[0])+'"':'';
    return '<button class="key '+cls+(value==='floor('?' alias-key':'')+(value==='SHIFT'&&shifted?' shift-active':'')+'" '+labelAttr+holdAttr+' data-key="'+escapeHTML(shifted&&alt?alt[1]:value)+'">'+
      (alt&&!shifted?'<small class="key-alt">'+(value==='FRAC'?alternateLabel:alt[0])+'</small>':'')+(shifted&&alt?alternateLabel:label)+'</button>';
  };
  const sci=[...scientificKeys];sci[1]=[[angle,'fn','ANGLE'],...scientificKeys[1].slice(1)];
  if(hypMode)sci[2]=[['sinh','fn','sinh('],['cosh','fn','cosh('],['tanh','fn','tanh('],...scientificKeys[2].slice(3)];
  if(complexMode)sci[3]=[['i','fn','i'],['z̄','fn','conj('],['|z|','fn','abs('],['arg','fn','arg('],['Pol','fn','polar('],['Rec','fn','rect(']];
  return '<section class="calculator">'+
  '<div class="domain-bar"><div class="domain-picker"><span class="domain-dot"></span><select id="domain" aria-label="Engineering field">'+domains().map(d=>'<option value="'+escapeHTML(d)+'" '+(d===domain?'selected':'')+'>'+escapeHTML(d)+(d==='Custom'?' formulas':' Engineering')+'</option>').join('')+'</select></div>'+
  '<div class="domain-actions"><button class="outline-button hyp-button '+(hypMode?'hyp-active':'')+'" id="hyp-toggle" aria-pressed="'+hypMode+'" title="Hyperbolic functions">HYP</button>'+
  '<button class="outline-button hyp-button '+(complexMode?'hyp-active':'')+'" id="complex-top" aria-pressed="'+complexMode+'" title="Complex keypad" aria-label="Complex keypad">ℂ</button>'+
  '<button class="outline-button fx-button" id="domain-formulas" title="Browse formulas for this field">ƒx</button></div></div>'+
  '<div class="display" aria-live="polite"><div class="display-tape" id="display-tape" aria-label="Recent calculations"></div><div class="display-status" id="display-status"></div><div class="display-meta" id="display-meta"></div><div class="expression" id="expression"></div><div class="result" id="result"></div></div>'+
  '<div class="keypad scientific-pad">'+sci.flat().map(key).join('')+'</div>'+
  '<div class="memory-pad">'+key(['ⁿ√','fn','root('])+
  key(['M+','fn','MEMADD'])+key(['MR','fn','MEMRECALL'])+
  key(['rnd','fn','round('])+key(['⌊x⌋','fn','floor('])+key(['⌈x⌉','fn','ceil('])+'</div>'+
  '<div class="keypad number-pad">'+numberKeys.flat().map(key).join('')+'</div></section>';
}
// Fraction ranges retain their delimiters while the cursor moves between slots.
function fractionRanges(s) {
  const ranges=[];
  for(let i=0;i<s.length;i++){
    const mixed=s.slice(i,i+4)==='mix(';
    if(!mixed&&s.slice(i,i+5)!=='frac(')continue;
    const content=i+(mixed?4:5);
    let depth=1,commas=[],j=content;
    for(;j<s.length;j++){
      if(s[j]==='(')depth++;
      else if(s[j]===')'){depth--;if(!depth)break;}
      else if(s[j]===','&&depth===1)commas.push(j);
    }
    if(commas.length===(mixed?2:1)&&j<s.length)ranges.push({start:i,content,comma:commas[0],second:commas[1],end:j,mixed});
  }
  return ranges;
}
function rootRanges(s) {
  const ranges=[];
  for(let i=0;i<s.length;i++){
    const kind=s.slice(i,i+5);
    if(!['sqrt(','cbrt('].includes(kind)||i>0&&/[A-Za-z_]/.test(s[i-1]))continue;
    let depth=1,j=i+5;
    for(;j<s.length;j++){
      if(s[j]==='(')depth++;
      else if(s[j]===')'&&!--depth)break;
    }
    if(j<s.length)ranges.push({start:i,content:i+5,end:j,cube:kind==='cbrt('});
  }
  return ranges;
}
function powerRanges(s,name='pow') {
  const ranges=[],prefix=name+'(';
  for(let i=0;i<s.length;i++){
    if(s.slice(i,i+prefix.length)!==prefix||i>0&&/[A-Za-z_]/.test(s[i-1]))continue;
    let depth=1,comma=-1,j=i+prefix.length;
    for(;j<s.length;j++){
      if(s[j]==='(')depth++;
      else if(s[j]===')'){if(!--depth)break;}
      else if(s[j]===','&&depth===1)comma=j;
    }
    if(j<s.length&&comma>=0)ranges.push({start:i,content:i+prefix.length,comma,end:j});
  }
  return ranges;
}
function dmsRanges(s) {
  const ranges=[];
  for(let i=0;i<s.length;i++){
    if(s.slice(i,i+4)!=='dms('||i>0&&/[A-Za-z_]/.test(s[i-1]))continue;
    let depth=1,j=i+4,commas=[];
    for(;j<s.length;j++){
      if(s[j]==='(')depth++;
      else if(s[j]===')'){if(!--depth)break;}
      else if(s[j]===','&&depth===1)commas.push(j);
    }
    if(j<s.length&&commas.length===2)ranges.push({start:i,content:i+4,comma:commas[0],second:commas[1],end:j,mixed:true});
  }
  return ranges;
}
function fractionBracketRanges(s) {
  const ranges=[],stack=[];
  for(let i=0;i<s.length;i++){
    if(s[i]==='(')stack.push(i);
    else if(s[i]===')'&&stack.length){
      const start=stack.pop();
      if(/(?:frac|mix)\(/.test(s.slice(start+1,i)))ranges.push({start,end:i});
    }
  }
  return ranges;
}
function bracketSign(side) {
  const path=side==='left'?'M10 1 C2 6 2 18 10 23':'M2 1 C10 6 10 18 2 23';
  return '<span class="math-paren '+side+'" aria-hidden="true"><svg viewBox="0 0 12 24" preserveAspectRatio="none"><path d="'+path+'" vector-effect="non-scaling-stroke"/></svg></span>';
}
function cursorPositions() {
  const ranges=[...fractionRanges(expr),...rootRanges(expr),...dmsRanges(expr),...powerRanges(expr),...powerRanges(expr,'rect'),...powerRanges(expr,'logbase'),...powerRanges(expr,'root'),...powerRanges(expr,'mod'),...powerRanges(expr,'gcd'),...powerRanges(expr,'lcm'),...powerRanges(expr,'ncr'),...powerRanges(expr,'npr')], positions=[];
  const constants=[...expr.matchAll(/(?<![A-Za-z_])pi(?![A-Za-z_0-9])/g)].map(m=>m.index);
  for(let i=0;i<=expr.length;i++){
    if(!ranges.some(r=>i>r.start&&i<r.content)&&!constants.some(start=>i===start+1))positions.push(i);
  }
  return positions;
}
function moveCursor(direction) {
  if(solved){solved=false;cursor=expr.length;}
  const positions=cursorPositions();
  if(direction<0)cursor=positions.filter(p=>p<cursor).at(-1)??0;
  else cursor=positions.find(p=>p>cursor)??expr.length;
}
function previousOperandStart(s,end) {
  const before=s.slice(0,end);
  if(before.endsWith(')')){
    let depth=1,i=end-2;
    for(;i>=0;i--){
      if(s[i]===')')depth++;
      else if(s[i]==='('&&!--depth)break;
    }
    if(i<0)return end;
    const name=s.slice(0,i).match(/[A-Za-z_][A-Za-z_0-9]*$/);
    return name?i-name[0].length:i;
  }
  const value=before.match(/(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$|\b(?:pi|e)$/);
  return value?end-value[0].length:end;
}
function formattedExpression(s,showCursor) {
  const ranges=fractionRanges(s),roots=rootRanges(s),dms=dmsRanges(s),powers=powerRanges(s),rects=powerRanges(s,'rect'),nthRoots=powerRanges(s,'root'),logs=powerRanges(s,'logbase'),mods=powerRanges(s,'mod'),integerOps=['gcd','lcm','ncr','npr'].flatMap(name=>powerRanges(s,name).map(r=>({...r,name}))),brackets=fractionBracketRanges(s);
  const mark=i=>showCursor&&cursor===i?'<span class="math-caret" aria-hidden="true"></span>':'';
  const character=c=>escapeHTML(c==='*'?'×':c==='/'?'÷':c);
  function renderRange(start,end) {
    let html='',i=start;
    while(i<end){
      const r=ranges.find(f=>f.start===i&&f.end<end);
      const root=roots.find(f=>f.start===i&&f.end<end);
      const power=powers.find(f=>f.start===i&&f.end<end);
      const nth=nthRoots.find(f=>f.start===i&&f.end<end);
      const log=logs.find(f=>f.start===i&&f.end<end);
      const mod=mods.find(f=>f.start===i&&f.end<end);
      const integerOp=integerOps.find(f=>f.start===i&&f.end<end);
      const angleFields=dms.find(f=>f.start===i&&f.end<end);
      const rect=rects.find(f=>f.start===i&&f.end<end);
      const bracket=brackets.find(f=>f.start===i&&f.end<end);
      const emptySlot=showCursor&&s[i]===')'&&s[i-1]==='(';
      if(emptySlot)html+='<span class="input-slot" aria-label="Empty input"></span>';
      else html+=mark(i);
      if(rect){
        const field=(a,b,label)=>'<span class="mod-field" data-pos="'+b+'">'+(a===b&&showCursor?'<span class="input-slot" aria-label="Empty '+label+'"></span>':renderRange(a,b))+'</span>';
        html+='<span class="math-integer-op">rect('+field(rect.content,rect.comma,'radius')+', '+field(rect.comma+1,rect.end,'angle')+')</span>';
        i=rect.end+1;
      } else if(angleFields){
        const field=(a,b,label)=>'<span class="dms-field" data-pos="'+b+'">'+(a===b&&showCursor?'<span class="input-slot" aria-label="Empty '+label+'"></span>':renderRange(a,b))+'</span>';
        html+='<span class="math-dms">'+field(angleFields.content,angleFields.comma,'degrees')+'°'+field(angleFields.comma+1,angleFields.second,'minutes')+'′'+field(angleFields.second+1,angleFields.end,'seconds')+'″</span>';
        i=angleFields.end+1;
      } else if(integerOp){
        const counting=integerOp.name==='ncr'||integerOp.name==='npr';
        const field=(a,b,label)=>'<span class="'+(counting?'counting-field':'mod-field')+(counting&&showCursor&&a!==b?' counting-edit':'')+'" data-pos="'+b+'">'+(a===b&&showCursor?'<span class="input-slot" aria-label="Empty '+label+'"></span>':renderRange(a,b))+'</span>';
        const label=({ncr:'nCr',npr:'nPr'})[integerOp.name]||integerOp.name;
        if(counting){
          html+='<span class="math-counting" aria-label="'+(integerOp.name==='ncr'?'Combinations':'Permutations')+'">'+field(integerOp.content,integerOp.comma,'number available')+'<span class="counting-symbol">'+(integerOp.name==='ncr'?'C':'P')+'</span>'+field(integerOp.comma+1,integerOp.end,'number selected')+'</span>';
        } else {
          html+='<span class="math-integer-op">'+label+'('+field(integerOp.content,integerOp.comma,'first integer')+', '+field(integerOp.comma+1,integerOp.end,'second integer')+')</span>';
        }
        i=integerOp.end+1;
      } else if(mod){
        const field=(a,b,label)=>'<span class="mod-field" data-pos="'+b+'">'+(a===b&&showCursor?'<span class="input-slot" aria-label="Empty '+label+'"></span>':renderRange(a,b))+'</span>';
        html+='<span class="math-mod">'+field(mod.content,mod.comma,'value')+' <span class="mod-label">mod</span> '+field(mod.comma+1,mod.end,'divisor')+'</span>';
        i=mod.end+1;
      } else if(log){
        const field=(a,b,label)=>a===b&&showCursor?'<span class="input-slot" aria-label="Empty '+label+'"></span>':renderRange(a,b);
        html+='<span class="math-log">log<sub data-pos="'+log.comma+'">'+field(log.content,log.comma,'log base')+'</sub><span class="log-argument" data-pos="'+log.end+'">('+field(log.comma+1,log.end,'log input')+')</span></span>';
        i=log.end+1;
      } else if(nth){
        const index=nth.content===nth.comma&&showCursor?'<span class="input-slot" aria-label="Empty root index"></span>':renderRange(nth.content,nth.comma);
        const value=nth.comma+1===nth.end&&showCursor?'<span class="input-slot" aria-label="Empty radicand"></span>':renderRange(nth.comma+1,nth.end);
        html+='<span class="math-root cube-root nth-root" aria-label="Nth root"><span class="root-index" data-pos="'+nth.comma+'">'+index+'</span>'+radicalSign+'<span class="radicand" data-pos="'+nth.end+'">'+value+'</span></span>';
        i=nth.end+1;
      } else if(power){
        const field=(a,b,kind)=>{
          const contents=a===b&&showCursor?'<span class="input-slot" aria-label="Empty '+kind+'"></span>':renderRange(a,b);
          return '<span class="power-field'+(showCursor?' power-edit':'')+'" data-pos="'+b+'">'+contents+'</span>';
        };
        const base=field(power.content,power.comma,'base'), exponent=field(power.comma+1,power.end,'exponent');
        html+='<span class="math-power">'+base+'<sup>'+exponent+'</sup></span>';
        i=power.end+1;
      } else if(root){
        const contents=root.content===root.end&&showCursor?'<span class="input-slot" aria-label="Empty radicand"></span>':renderRange(root.content,root.end);
        html+='<span class="math-root'+(root.cube?' cube-root':'')+'" aria-label="'+(root.cube?'Cube root':'Square root')+'">'+(root.cube?cubeRootSign:radicalSign)+'<span class="radicand" data-pos="'+root.end+'">'+contents+'</span></span>';
        i=root.end+1;
      } else if(r){
        const active=(a,b)=>showCursor&&cursor>=a&&cursor<=b?' slot-active':'';
        const slot=(a,b)=>r.mixed&&a===b?'<span class="mixed-empty" aria-label="Empty field">□</span>':renderRange(a,b)||'<span class="empty-slot">□</span>';
        const numeratorStart=r.mixed?r.comma+1:r.content;
        const numeratorEnd=r.mixed?r.second:r.comma;
        const denominatorStart=numeratorEnd+1;
        const fraction='<span class="math-fraction"><span class="math-slot numerator'+active(numeratorStart,numeratorEnd)+'" data-pos="'+numeratorEnd+'">'+slot(numeratorStart,numeratorEnd)+'</span><span class="math-slot denominator'+active(denominatorStart,r.end)+'" data-pos="'+r.end+'">'+slot(denominatorStart,r.end)+'</span></span>';
        html+=r.mixed?'<span class="math-mixed" aria-label="Mixed number"><span class="whole-slot'+active(r.content,r.comma)+'" data-pos="'+r.comma+'">'+slot(r.content,r.comma)+'</span>'+fraction+'</span>':fraction;
        i=r.end+1;
      } else if(bracket){
        html+='<span class="math-delimited">'+bracketSign('left')+'<span class="delimited-content">'+renderRange(i+1,bracket.end)+'</span>'+bracketSign('right')+'</span>';
        i=bracket.end+1;
      } else if(/^(asinh|acosh|atanh|asin|acos|atan)(?=\()/.test(s.slice(i))&&!(i>0&&/[A-Za-z_]/.test(s[i-1]))){
        const name=s.slice(i).match(/^(asinh|acosh|atanh|asin|acos|atan)/)[0];
        html+='<span class="inverse-trig">'+name.slice(1)+'<sup>−1</sup></span>';i+=name.length;
      } else if(s.slice(i,i+2)==='pi'&&!(i>0&&/[A-Za-z_]/.test(s[i-1]))&&!/[A-Za-z_0-9]/.test(s[i+2]||'')){
        html+='<span class="math-constant" aria-label="pi">π</span>';i+=2;
      } else {html+=character(s[i]);i++;}
    }
    return html+mark(end);
  }
  return renderRange(0,s.length);
}
function rationalResult(value) {
  return /(?:frac|mix)\(/.test(expr)?ExactMath.rationalPair(value):null;
}
function refreshPreview() {
  previewReady=false;exactAnswer=null;fractionResult=null;decimalView=false;displayStatus='';
  complexResult=null;
  if(!expr){result='0';return;}
  try {
    const value=evaluateCalculator(expr);
    complexResult=typeof value==='number'?null:value;
    result=calculatorText(value);
    exactAnswer=complexResult?null:ExactMath.solve(expr,angle);
    fractionResult=exactAnswer?rationalResult(exactAnswer):null;
    decimalView=!fractionResult;
    previewReady=true;
  } catch(e) {
    result=/undefined/i.test(e.message)?'Undefined':/require safe whole numbers|require whole numbers|DMS requires|outside the supported/i.test(e.message)?'Error':'0';
    if(result!=='0')displayStatus=e.message;
  }
}
function syncLiveHistory() {
  if(!previewReady||!expr)return;
  const entry={expression:expr,result:fractionResult?fractionResult.join('/'):result,angleMode:angle,date:new Date().toISOString()};
  if(liveHistoryEntry&&history.includes(liveHistoryEntry))Object.assign(liveHistoryEntry,entry);
  else {
    liveHistoryEntry=entry;
    history.unshift(entry);
    history=history.slice(0,100);
  }
  write('history',history);
}
function updateDisplay() {
  if(!$('expression'))return;
  if($('display-meta'))$('display-meta').textContent=displayMeta();
  if($('display-status'))$('display-status').textContent=displayStatus;
  $('expression').innerHTML=expr?formattedExpression(expr,!solved)+(solved?' <span>=</span>':''):'<span class="expression-placeholder">0</span>';
  if(dmsView&&(solved||previewReady)){
    $('result').textContent=formatDms(evaluate(expr));
  } else if((solved||previewReady)&&exactAnswer&&!decimalView&&!expr.includes('mix(')){
    const rootMarkup=n=>'<span class="math-root" aria-label="Square root">'+radicalSign+'<span class="radicand">'+n+'</span></span>';
    $('result').innerHTML=ExactMath.format(exactAnswer,rootMarkup);
  } else if((solved||previewReady)&&fractionResult&&!decimalView){
    const [n,d]=fractionResult;
    const mixed=expr.includes('mix(')&&Math.abs(n)>d;
    const whole=Math.trunc(Math.abs(n)/d),remainder=Math.abs(n)%d;
    const fraction='<span class="math-fraction" aria-label="'+(mixed?remainder:n)+' over '+d+'"><span class="math-slot numerator">'+(mixed?remainder:n)+'</span><span class="math-slot denominator">'+d+'</span></span>';
    $('result').innerHTML=mixed?'<span class="math-mixed result-fraction"><span>'+(n<0?'−':'')+whole+'</span>'+fraction+'</span>':fraction.replace('class="math-fraction"','class="math-fraction result-fraction"');
  } else $('result').textContent=result;
  if($('expression'))$('expression').scrollTop=$('expression').scrollHeight;
}
function formatDms(value) {
  const sign=value<0||Object.is(value,-0)?'−':'';
  const absolute=Math.abs(value);
  let degrees=Math.floor(absolute);
  const totalSeconds=Math.round((absolute-degrees)*3600*1e8)/1e8;
  let minutes=Math.floor(totalSeconds/60);
  let seconds=Number((totalSeconds-minutes*60).toFixed(8));
  if(seconds>=60){seconds=0;minutes++;}
  if(minutes>=60){minutes=0;degrees++;}
  return sign+degrees+'° '+minutes+'′ '+seconds+'″';
}
function toggleDms() {
  if(!expr){press('dms(');return;}
  if(!solved&&!previewReady){displayStatus='Complete the calculation before converting to DMS.';shifted=false;render();return;}
  if(complexResult){displayStatus='DMS conversion requires a real number.';shifted=false;render();return;}
  dmsView=!dmsView;displayStatus='';shifted=false;render();
}
function displayMeta() {
  return angle+' · SCI · ANS '+lastAnswer+(memory===null?'':' · M');
}
function renderTape() {
  const tape=$('display-tape');
  if(!tape)return;
  const entry=history.find(h=>h!==liveHistoryEntry);
  if(!entry||entry===hiddenTapeEntry){tape.innerHTML='';return;}
  const fraction=String(entry.result).match(/^(-?\d+)\/(\d+)$/);
  const value=fraction?formattedExpression('frac('+fraction[1]+','+fraction[2]+')',false):escapeHTML(entry.result);
  tape.innerHTML='<div class="tape-row"><span class="tape-expression" title="'+escapeHTML(entry.expression)+'"><small class="tape-mode">'+escapeHTML(entry.angleMode||'')+'</small>'+formattedExpression(entry.expression,false)+'</span><span class="tape-value">= '+value+'</span><button class="tape-clear" id="clear-tape" aria-label="Hide recent calculation line">Clear</button></div>';
  $('clear-tape').onclick=()=>{hiddenTapeEntry=entry;renderTape();};
}
function press(k) {
  typedFunction='';justTypedFunction=false;
  const wasSolved=solved;
  if(k!=='='&&k!=='LEFT'&&k!=='RIGHT')dmsView=false;
  if(k!=='LEFT'&&k!=='RIGHT')displayStatus='';
  const insert=text=>{expr=expr.slice(0,cursor)+text+expr.slice(cursor);cursor+=text.length;};
  if(k==='LEFT'||k==='RIGHT'){moveCursor(k==='LEFT'?-1:1);updateDisplay();if(wasSolved)renderTape();return;}
  if(k==='AC'){liveHistoryEntry=null;expr='';cursor=0;result='0';solved=false;fractionResult=null;exactAnswer=null;decimalView=false;}
  else if(k==='DEL'){
    if(solved){expr=result;cursor=expr.length;solved=false;}
    const ranges=[...fractionRanges(expr),...powerRanges(expr),...powerRanges(expr,'rect'),...powerRanges(expr,'root'),...powerRanges(expr,'logbase'),...powerRanges(expr,'mod'),...powerRanges(expr,'gcd'),...powerRanges(expr,'lcm'),...powerRanges(expr,'ncr'),...powerRanges(expr,'npr')];
    const roots=rootRanges(expr);
    const after=ranges.find(r=>r.end+1===cursor);
    const afterRoot=roots.find(r=>r.end+1===cursor);
    const atRoot=roots.find(r=>r.content===cursor);
    const boundary=ranges.flatMap(r=>r.mixed?[r.comma,r.second]:[r.comma]).find(c=>c+1===cursor);
    const start=ranges.find(r=>r.content===cursor);
    const emptyPair=expr[cursor]===')'&&expr[cursor-1]==='('
      ? expr.slice(0,cursor).match(/(?:[A-Za-z_][A-Za-z_0-9]*|10\^)?\($/) : null;
    if(after){expr=expr.slice(0,after.start)+expr.slice(cursor);cursor=after.start;}
    else if(afterRoot){expr=expr.slice(0,afterRoot.start)+expr.slice(cursor);cursor=afterRoot.start;}
    else if(boundary!==undefined)cursor=boundary;
    else if(start)cursor=start.start;
    else if(emptyPair){const from=cursor-emptyPair[0].length;expr=expr.slice(0,from)+expr.slice(cursor+1);cursor=from;}
    else if(atRoot)cursor=atRoot.start;
    else if(cursor>1&&expr.slice(cursor-2,cursor)==='pi'&&!/[A-Za-z_]/.test(expr[cursor-3]||'')){
      expr=expr.slice(0,cursor-2)+expr.slice(cursor);cursor-=2;
    }
    else if(cursor>0){expr=expr.slice(0,cursor-1)+expr.slice(cursor);cursor--;}
    result='0';
  }
  else if(k==='='){
    previewReady=false;
    try {
      const n=evaluateCalculator(expr);complexResult=typeof n==='number'?null:n;
      result=calculatorText(n);lastAnswer=calculatorLiteral(n);
      exactAnswer=complexResult?null:ExactMath.solve(expr,angle);fractionResult=exactAnswer?rationalResult(exactAnswer):null;
      decimalView=!fractionResult;
      if(!solved){
        const entry={expression:expr,result:fractionResult?fractionResult.join('/'):result,angleMode:angle,date:new Date().toISOString()};
        if(liveHistoryEntry&&history.includes(liveHistoryEntry))Object.assign(liveHistoryEntry,entry);
        else {history.unshift(entry);history=history.slice(0,100);}
        liveHistoryEntry=null;write('history',history);
        sessionTape.push(entry);if(sessionTape.length>50)sessionTape.shift();
      }
      solved=true;
    }
    catch(e) {
      const undefinedResult=/undefined/i.test(e.message);
      exactAnswer=null;fractionResult=null;decimalView=false;complexResult=null;
      result=undefinedResult?'Undefined':'Error';
      displayStatus=undefinedResult?e.message:'Check the expression and inputs.';
      solved=false;
    }
  } else {
    if(solved){const previous=complexResult?ComplexMath.literal(complexResult):fractionResult?'frac('+fractionResult.join(',')+')':exactAnswer&&expr.includes('sqrt(')?'('+expr+')':result;expr=['+','-','*','/','^','!','%','^2','^3','FRAC','MIX','SIGN','EXP','mod(','gcd(','lcm(','ncr(','npr('].includes(k)?previous:'';cursor=expr.length;solved=false;fractionResult=null;exactAnswer=null;decimalView=false;}
    if(k==='dms('){
      const before=expr.slice(0,cursor),multiply=/(?:\d|\)|pi|\be)$/.test(before);
      insert((multiply?'*':'')+'dms(,,)');cursor-=3;
    }
    else if(['mod(','gcd(','lcm(','ncr(','npr('].includes(k)){
      const start=previousOperandStart(expr,cursor),value=expr.slice(start,cursor);
      expr=expr.slice(0,start)+k+value+',)'+expr.slice(cursor);
      cursor=value?start+5+value.length:start+4;
    }
    else if(k==='rect('){
      const before=expr.slice(0,cursor),multiply=/(?:\d|\)|pi|\be|\bi)$/.test(before);
      insert((multiply?'*':'')+'rect(,)');cursor-=2;
    }
    else if(k==='root('||k==='logbase('){
      const before=expr.slice(0,cursor),multiply=/(?:\d|\)|pi|\be)$/.test(before);
      insert((multiply?'*':'')+(k==='root('?'root(,)':'logbase(,)'));cursor-=2;
    }
    else if(['^','^2','^3'].includes(k)){
      const start=previousOperandStart(expr,cursor),base=expr.slice(start,cursor);
      const exponent=k==='^'?'':k.slice(1);
      expr=expr.slice(0,start)+'pow('+base+','+exponent+')'+expr.slice(cursor);
      cursor=base?(exponent?start+('pow('+base+','+exponent+')').length:start+4+base.length+1):start+4;
    }
    else if(k==='exp('||k==='10^('){
      const base=k==='exp('?'e':'10',start=cursor;
      insert('pow('+base+',)');
      cursor=start+4+base.length+1;
    }
    else if(k==='FRAC'){
      const prior=expr.slice(0,cursor).match(/(?:\d+\.?\d*|\.\d+|\bpi|\be)$/)?.[0]||'';
      const start=cursor-prior.length;
      expr=expr.slice(0,start)+'frac('+prior+','+')'+expr.slice(cursor);
      cursor=start+5+(prior?prior.length+1:0);
    }
    else if(k==='MIX'){
      const whole=expr.slice(0,cursor).match(/(?<![\d.])\d+$/)?.[0]||'';
      const start=cursor-whole.length;
      expr=expr.slice(0,start)+'mix('+whole+',,)' +expr.slice(cursor);
      cursor=start+4+(whole?whole.length+1:0);
    }
    else if(k==='SIGN'){
      const before=expr.slice(0,cursor),after=expr.slice(cursor);
      const number=before.match(/(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/);
      if(number){
        const start=cursor-number[0].length;
        const unary=before[start-1]==='-'&&(start===1||/[(*+,/^-]/.test(before[start-2]||''));
        if(unary){expr=before.slice(0,start-1)+number[0]+after;cursor--;}
        else {expr=before.slice(0,start)+'-'+number[0]+after;cursor++;}
      } else if(cursor===expr.length&&before){
        expr=before.startsWith('-(')&&before.endsWith(')')?before.slice(2,-1):'-('+before+')';
        cursor=expr.length;
      } else {insert('-');}
    }
    else if(k==='RECIP'){expr='frac(1,'+expr+')';cursor=expr.length-1;}
    else if(k==='EXP'){
      const before=expr.slice(0,cursor),multiply=/(?:\d|\)|pi|\be)$/.test(before);
      const prefix=multiply?'*':'',start=cursor;
      insert(prefix+'pow(10,)');
      cursor=start+prefix.length+7;
    }
    else if(k===')'&&expr[cursor]===')'){cursor++;}
    else {
      const before=expr.slice(0,cursor);
      const endsValue=/(?:\d|\)|pi|\be|\bi)$/.test(before);
      const startsValue=k==='('||/^(?:[a-z]+\(|pi$|e$)/.test(k);
      const afterConstant=/(?:\)|pi|\be|\bi)$/.test(before)&&/^[0-9.]/.test(k);
      insert((endsValue&&startsValue||afterConstant?'*':'')+k);
      if(k.endsWith('(')){expr=expr.slice(0,cursor)+')'+expr.slice(cursor); }
    }
  }
  if(k!=='='){
    refreshPreview();
    if(k!=='AC')syncLiveHistory();
  }
  updateDisplay();
  if(k==='='||k==='AC'||wasSolved!==solved)renderTape();
  if(shifted){shifted=false;render();}
}
function memoryAction(k) {
  if(k==='MEMCLEAR'){
    memory=null;write('memory',memory);
  } else if(k==='MEMRECALL'){
    const value=memory??0;
    press('(');press(typeof value==='number'?String(value):ComplexMath.literal(value));press(')');
  } else {
    let value=0;
    try {if(expr)value=evaluateCalculator(expr);}
    catch {displayStatus='Enter a valid calculation before storing it in memory.';shifted=false;render();return;}
    const next=typeof value==='number'&&typeof (memory??0)==='number'?(memory??0)+(k==='MEMSUB'?-value:value):ComplexMath.combine(memory??0,value,k==='MEMSUB');
    if(typeof next==='number'?!Number.isFinite(next):!Number.isFinite(next.re)||!Number.isFinite(next.im)){displayStatus='Memory value is out of range.';shifted=false;render();return;}
    memory=next;write('memory',memory);
  }
  shifted=false;render();
}
function activateKey(k) {
    if(k==='SHIFT'){shifted=!shifted;render();}
    else if(k==='MENU')openPanel('menu');
    else if(k==='ANGLE'){cycleAngle();render();}
    else if(k==='DMS')toggleDms();
    else if(['MEMADD','MEMSUB','MEMRECALL','MEMCLEAR'].includes(k))memoryAction(k);
    else if(k==='DECIMAL'){
      if((solved||previewReady)&&exactAnswer){decimalView=!decimalView;displayStatus='';updateDisplay();}
      else if(solved||previewReady){displayStatus='Exact form is unavailable for this expression.';updateDisplay();}
    }
    else if(k==='ANS'){press('(');press(lastAnswer);press(')');}
    else press(k);
}
function bindCalculatorKey(button) {
  let timer=null,origin=null,held=false;
  const cancel=()=>{if(timer!==null)clearTimeout(timer);timer=null;origin=null;};
  if(button.dataset.hold){
    button.onpointerdown=e=>{
      if(e.button!==0)return;
      cancel();held=false;origin=[e.clientX,e.clientY];
      timer=setTimeout(()=>{
        timer=null;held=true;activateKey(button.dataset.hold);
      },500);
    };
    button.onpointermove=e=>{if(origin&&Math.hypot(e.clientX-origin[0],e.clientY-origin[1])>10)cancel();};
    button.onpointerup=cancel;button.onpointercancel=cancel;button.onpointerleave=cancel;
    button.oncontextmenu=e=>e.preventDefault();
  }
  button.onclick=e=>{
    if(held&&e.detail!==0){held=false;e.preventDefault();return;}
    held=false;activateKey(button.dataset.key);
  };
}
function setupCalc() {
  updateDisplay();
  renderTape();
  document.querySelectorAll('[data-key]').forEach(bindCalculatorKey);
  $('hyp-toggle').onclick=()=>{hypMode=!hypMode;shifted=false;render();};
  $('complex-top').onclick=toggleComplexKeypad;
  $('display-meta').textContent=displayMeta();
  $('expression').onclick=e=>{
    const slot=e.target.closest('[data-pos]');
    if(slot&&!solved){cursor=Number(slot.dataset.pos);updateDisplay();}
  };
  $('domain').onchange=e=>{domain=e.target.value;selected=0;};
  $('domain-formulas').onclick=()=>{
    if(domain==='Civil'){go('Civil tools');return;}
    go('Formula library');$('filter').value=domain;$('filter').dispatchEvent(new Event('change'));
  };
}
const currentFormulas=()=>allFormulas().filter(f=>f[0]===domain);
function fillFormulas() {
  const list=currentFormulas();selected=Math.min(selected,Math.max(0,list.length-1));
  $('formula').innerHTML=list.map((f,i)=>'<option value="'+i+'" '+(i===selected?'selected':'')+'>'+escapeHTML(f[1])+'</option>').join('');
  previewFormula();
}
function previewFormula() {const f=currentFormulas()[selected];$('formula-preview').innerHTML=f?'<div class="eyebrow">FORMULA</div><div class="formula-text">'+escapeHTML(f[4])+'</div>':'';}

const units={
  Length:{m:1,mm:.001,cm:.01,km:1000,in:.0254,ft:.3048,yd:.9144,mi:1609.344},
  Pressure:{Pa:1,kPa:1000,MPa:1000000,bar:100000,psi:6894.757293},
  Force:{N:1,kN:1000,lbf:4.448221615},
  Energy:{J:1,kJ:1000,Wh:3600,kWh:3600000,BTU:1055.05585},
  Power:{W:1,kW:1000,hp:745.699872},
  Temperature:{K:1,'°C':1,'°F':1}
};
function convertValue(v,category,from,to) {
  if(category==='Temperature'){
    const k=from==='K'?v:from==='°C'?v+273.15:(v-32)*5/9+273.15;
    return to==='K'?k:to==='°C'?k-273.15:(k-273.15)*9/5+32;
  }
  return v*units[category][from]/units[category][to];
}
function converter() {
  $('content').innerHTML=heading('Unit converter','Convert common engineering measurements between units.')+
  '<section class="card page-card"><h2>Convert units</h2><label for="category">Quantity</label><select id="category">'+Object.keys(units).map(c=>'<option>'+c+'</option>').join('')+'</select>'+
  '<label for="amount">Value</label><input id="amount" type="number" step="any" value="1">'+
  '<div class="unit-row"><div><label for="from">From</label><select id="from"></select></div><button id="swap" class="secondary" aria-label="Swap units">⇄</button><div><label for="to">To</label><select id="to"></select></div></div>'+
  '<div class="formula-preview"><div class="eyebrow">CONVERTED VALUE</div><div id="converted" class="unit-result" aria-live="polite"></div></div></section>';
  const update=()=>{
    const v=$('amount').valueAsNumber;
    $('converted').textContent=Number.isFinite(v)?fmt(convertValue(v,$('category').value,$('from').value,$('to').value))+' '+$('to').value:'Enter a value';
  };
  const setup=()=>{
    const names=Object.keys(units[$('category').value]);
    ['from','to'].forEach(id=>$(id).innerHTML=names.map(n=>'<option>'+n+'</option>').join(''));
    $('to').selectedIndex=1;update();
  };
  $('category').onchange=setup;$('amount').oninput=update;$('from').onchange=update;$('to').onchange=update;
  $('swap').onclick=()=>{const a=$('from').value;$('from').value=$('to').value;$('to').value=a;update();};
  setup();
}
const unitHints={
  Force:['kg','m/s²'],Torque:['N','m'],'Mechanical power':['J','s'],
  'Normal stress':['N','m²'],Strain:['m','m'],'Beam moment (point load, center)':['N','m'],
  'Ohm’s law':['A','Ω'],'Electric power':['V','A'],Resistance:['V','A'],
  'Molar concentration':['mol','m³'],'Ideal gas pressure':['mol','J/(mol·K)','K','m³'],
  Lift:['kg/m³','m/s','m²','dimensionless'],'Volumetric flow':['m²','m/s'],
  Density:['kg','m³'],'Utilization (%)':['same units','same units'],
  'Data transfer time':['bit','bit/s'],'Flow rate':['m³','s']
};
// Factors convert the selected unit to the SI base used by the civil formulas.
const civilUnits={
  length:{units:{m:1,mm:.001,cm:.01,ft:.3048,in:.0254},us:'ft'},
  area:{units:{'m²':1,'mm²':1e-6,'ft²':.3048**2,'in²':.0254**2},us:'ft²'},
  volume:{units:{'m³':1,'L':.001,'ft³':.3048**3,'yd³':.9144**3},us:'yd³'},
  force:{units:{N:1,kN:1000,lbf:4.448221615,kips:4448.221615},us:'kips'},
  moment:{units:{'N·m':1,'kN·m':1000,'lbf·ft':4.448221615*.3048,'kip·ft':4448.221615*.3048},us:'kip·ft'},
  stress:{units:{Pa:1,kPa:1000,MPa:1e6,GPa:1e9,psi:6894.757293,ksi:6894757.293},us:'psi'},
  inertia:{units:{'m⁴':1,'mm⁴':1e-12,'in⁴':.0254**4,'ft⁴':.3048**4},us:'in⁴'},
  sectionModulus:{units:{'m³':1,'mm³':1e-9,'in³':.0254**3,'ft³':.3048**3},us:'in³'},
  lineLoad:{units:{'N/m':1,'kN/m':1000,'lbf/ft':4.448221615/.3048,'kip/ft':4448.221615/.3048},us:'kip/ft'},
  ratio:{units:{ratio:1,'%':.01},us:'ratio'},
  velocity:{units:{'m/s':1,'mm/s':.001,'ft/s':.3048},us:'ft/s'},
  flow:{units:{'m³/s':1,'L/s':.001,'ft³/s':.3048**3},us:'ft³/s'},
  density:{units:{'kg/m³':1,'t/m³':1000,'lb/ft³':.45359237/.3048**3},us:'lb/ft³'},
  acceleration:{units:{'m/s²':1,'ft/s²':.3048},us:'ft/s²'},
  manning:{units:{'s/m⅓':1},us:'s/m⅓'}
};
const baseUnit=dimension=>Object.keys(civilUnits[dimension].units)[0];
function civilConvert(value,dimension,from,to){
  const u=civilUnits[dimension].units;
  if(!Object.hasOwn(u,from)||!Object.hasOwn(u,to))throw Error('Unknown unit');
  return value*u[from]/u[to];
}
function civilHub(){
  $('content').innerHTML=heading('Civil Engineering','Choose a calculation to open its inputs, units and assumptions.','CIVIL TOOLKIT')+
    '<button class="secondary" id="back-calc">← Scientific calculator</button>'+
    '<label for="civil-search">Find a civil calculation</label><input id="civil-search" placeholder="Search structures, soil, flow…">'+
    '<div id="civil-grid"></div>';
  $('back-calc').onclick=()=>go('Calculator');
  const draw=()=>{
    const q=$('civil-search').value.toLowerCase().trim();
    const groups=[...new Set(civilTools.map(t=>t[5]))];
    $('civil-grid').innerHTML=groups.map(group=>{
      const items=civilTools.filter(t=>t[5]===group&&(t[0]+' '+t[5]+' '+t[4]).toLowerCase().includes(q));
      return items.length?'<section class="civil-group"><h2>'+escapeHTML(group)+'</h2><div class="library-grid">'+items.map(t=>
        '<button class="library-item" data-civil="'+civilTools.indexOf(t)+'"><h3>'+escapeHTML(t[0])+'</h3><div class="formula-text">'+escapeHTML(t[6])+'</div><p class="notice">'+escapeHTML(t[4])+'</p></button>').join('')+'</div></section>':'';
    }).join('')||'<p class="notice">No matching calculations.</p>';
    $('civil-grid').querySelectorAll('[data-civil]').forEach(b=>b.onclick=()=>openCivilSolver(civilFormulas[Number(b.dataset.civil)],'Civil tools'));
  };
  $('civil-search').oninput=draw;draw();
}
function openCivilSolver(f,origin='Formula library'){
  const t=f[5], fields=t[2], outDim=t[3];
  page='Civil tools';nav();
  let resultSI=null;
  const options=(dim,selected)=>Object.keys(civilUnits[dim].units).map(u=>'<option '+(u===selected?'selected':'')+'>'+escapeHTML(u)+'</option>').join('');
  $('content').innerHTML=heading(escapeHTML(t[0]),escapeHTML(t[4]),'CIVIL · '+escapeHTML(t[5].toUpperCase()))+
    '<section class="card page-card"><div class="formula-preview"><div class="eyebrow">FORMULA</div><div class="formula-text">'+escapeHTML(t[6])+'</div></div>'+
    '<div class="unit-presets"><button class="secondary" id="preset-si">SI units</button><button class="secondary" id="preset-us">US customary</button></div>'+
    '<div class="civil-fields">'+fields.map(([key,label,dim],i)=>'<div class="civil-field"><label for="civil-val'+i+'">'+escapeHTML(label)+'</label><div class="unit-row"><div><input id="civil-val'+i+'" type="number" step="any" placeholder="Enter value"></div><select id="civil-unit'+i+'" aria-label="'+escapeHTML(label)+' unit">'+options(dim,baseUnit(dim))+'</select></div></div>').join('')+'</div>'+
    '<button class="primary full" id="civil-calculate">Calculate result</button>'+
    '<label for="civil-output-unit">Result unit</label><select id="civil-output-unit">'+options(outDim,t[0]==='Grade / slope'?'%':baseUnit(outDim))+'</select>'+
    '<div class="unit-result" id="civil-result" aria-live="polite"></div><button class="secondary full" id="civil-back">← Back</button></section>';
  const previous=fields.map((_,i)=>$('civil-unit'+i).value);
  const display=()=>{if(resultSI!==null)$('civil-result').textContent=fmt(civilConvert(resultSI,outDim,baseUnit(outDim),$('civil-output-unit').value))+' '+$('civil-output-unit').value;};
  const changeUnit=(i,to)=>{
    const select=$('civil-unit'+i),input=$('civil-val'+i),dim=fields[i][2],from=previous[i];
    if(input.value!==''&&Number.isFinite(input.valueAsNumber))input.value=fmt(civilConvert(input.valueAsNumber,dim,from,to));
    select.value=to;previous[i]=to;
  };
  fields.forEach((_,i)=>{
    $('civil-unit'+i).onchange=e=>{changeUnit(i,e.target.value);};
    $('civil-val'+i).oninput=()=>{resultSI=null;$('civil-result').textContent='';};
  });
  const preset=system=>{
    fields.forEach(([, ,dim],i)=>changeUnit(i,system==='us'?civilUnits[dim].us:baseUnit(dim)));
    $('civil-output-unit').value=system==='us'?civilUnits[outDim].us:baseUnit(outDim);display();
  };
  $('preset-si').onclick=()=>preset('si');$('preset-us').onclick=()=>preset('us');
  $('civil-output-unit').onchange=display;
  $('civil-back').onclick=()=>go(origin);
  $('civil-calculate').onclick=()=>{
    const vars={};resultSI=null;
    for(let i=0;i<fields.length;i++){
      const [key,label,dim]=fields[i],v=$('civil-val'+i).valueAsNumber;
      if(!Number.isFinite(v)){$('civil-result').textContent='Enter a number for '+label+'.';return;}
      vars[key]=civilConvert(v,dim,$('civil-unit'+i).value,baseUnit(dim));
      if(['L','A','I','E','b','h','radius','length','width','depth','run','n','area'].includes(key)&&vars[key]<=0){
        $('civil-result').textContent=label+' must be greater than zero.';return;
      }
      if((t[0].includes('deflection')||t[0].includes('moment ·'))&&['F','w'].includes(key)&&vars[key]<0){
        $('civil-result').textContent=label+' must be non-negative for this magnitude calculation.';return;
      }
    }
    try {
      resultSI=evaluate(t[1],vars);
      display();
      history.unshift({expression:t[0]+' ('+Object.entries(vars).map(([k,v])=>k+'='+fmt(v)).join(', ')+'; SI)',result:fmt(resultSI)+' '+baseUnit(outDim),date:new Date().toISOString()});
      history=history.slice(0,100);write('history',history);
    } catch {resultSI=null;$('civil-result').textContent='Cannot calculate with these inputs. Check signs and denominators.';}
  };
}
function library() {
  $('content').innerHTML=heading('Formula library','Browse formulas by engineering discipline or add your own.')+
  '<section class="card page-card"><div class="unit-row"><div><label for="search">Search formulas</label><input id="search" placeholder="Search name or field"></div><button class="primary" id="add-custom">+ Add formula</button></div>'+
  '<label for="filter">Engineering field</label><select id="filter"><option value="">All fields</option>'+domains().map(d=>'<option>'+escapeHTML(d)+'</option>').join('')+'</select></section><div id="library-grid" class="library-grid"></div>';
  const draw=()=>{
    const q=$('search').value.toLowerCase(),d=$('filter').value;
    const list=allFormulas().map((f,i)=>({f,i})).filter(({f})=>(!d||f[0]===d)&&(f[0]+' '+f[1]).toLowerCase().includes(q));
    $('library-grid').innerHTML=list.length?list.map(({f,i})=>'<button class="library-item" data-index="'+i+'"><div class="eyebrow">'+escapeHTML(f[0])+'</div><h3>'+escapeHTML(f[1])+'</h3><div class="formula-text">'+escapeHTML(f[4])+'</div></button>').join(''):'<p class="subtle">No matching formulas.</p>';
    $('library-grid').querySelectorAll('button').forEach(b=>b.onclick=()=>openSolver(allFormulas()[Number(b.dataset.index)]));
  };
  $('search').oninput=draw;$('filter').onchange=draw;$('add-custom').onclick=customForm;draw();
}
function openSolver(f) {
  if(!f)return;
  if(f[5]){openCivilSolver(f);return;}
  page='Formula library';nav();
  const hints=unitHints[f[1]]||[];
  $('content').innerHTML=heading(escapeHTML(f[1]),escapeHTML(f[0])+' · Formula solver')+
  '<section class="card page-card"><div class="formula-preview"><div class="eyebrow">FORMULA</div><div class="formula-text">'+escapeHTML(f[4])+'</div></div>'+
  '<p class="notice">Use consistent SI units for the built-in formulas.</p><div class="field-grid">'+f[3].map((v,i)=>'<div><label for="var'+i+'">'+escapeHTML(v)+(hints[i]?' ('+escapeHTML(hints[i])+')':'')+'</label><input id="var'+i+'" type="number" step="any" placeholder="Enter value"></div>').join('')+'</div>'+
  '<button class="primary full" id="calculate">Calculate result</button><div class="unit-result" id="solution" aria-live="polite"></div>'+
  '<button class="secondary full" id="back-library">Back to library</button></section>';
  $('back-library').onclick=()=>go('Formula library');
  $('calculate').onclick=()=>{
    const vars={};for(let i=0;i<f[3].length;i++){const v=$('var'+i).valueAsNumber;if(!Number.isFinite(v)){$('solution').textContent='Enter a number for every variable.';return;}vars[f[3][i]]=v;}
    try {const r=fmt(evaluate(f[2],vars));$('solution').textContent='Result = '+r;history.unshift({expression:f[1]+' ('+Object.entries(vars).map(([k,v])=>k+'='+v).join(', ')+')',result:r,date:new Date().toISOString()});history=history.slice(0,100);write('history',history);}
    catch {$('solution').textContent='Unable to calculate. Check the input values.';}
  };
}
function customForm() {
  $('content').innerHTML=heading('Add a custom formula','Create a reusable formula using named variables.')+
  '<section class="card page-card"><label for="custom-name">Formula name</label><input id="custom-name" placeholder="e.g. Average speed">'+
  '<label for="custom-expression">Expression</label><input id="custom-expression" placeholder="distance / time">'+
  '<p class="notice">Use * for multiplication, ^ for powers and parentheses for functions. Variables may contain letters, digits and underscores.</p>'+
  '<button class="primary full" id="save-custom">Save formula</button><div class="notice" id="custom-msg" aria-live="polite"></div><button class="secondary full" id="back-library">Back to library</button></section>';
  $('back-library').onclick=()=>go('Formula library');
  $('save-custom').onclick=()=>{
    const name=$('custom-name').value.trim(),expression=$('custom-expression').value.trim();
    const reserved=new Set(['pi','e','frac','mix','pow','root','logbase','mod','gcd','lcm','ncr','npr','dms','sin','cos','tan','asin','acos','atan','sinh','cosh','tanh','asinh','acosh','atanh','sqrt','cbrt','abs','ln','log','exp','round','floor','ceil']);
    const variables=[...new Set((expression.replace(/(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/g,'').match(/[A-Za-z_][A-Za-z_0-9]*/g)||[]).filter(v=>!reserved.has(v)))];
    if(!name||!expression||!variables.length){$('custom-msg').textContent='Enter a name and an expression with at least one variable.';return;}
    try {
      let valid=false;
      for(const offset of [1,2,3]){try{evaluate(expression,Object.fromEntries(variables.map((v,i)=>[v,i+offset])));valid=true;break;}catch{}}
      if(!valid)throw Error();
      custom.push({name,expression,variables});write('custom',custom);go('Formula library');$('filter').value='Custom';$('filter').dispatchEvent(new Event('change'));
    } catch {$('custom-msg').textContent='Check the expression and variable names. Use explicit multiplication, such as a * b.';}
  };
}
function confirmClearSelected() {
  if(!historySelection.size)return;
  const panel=$('panel'), count=historySelection.size;
  $('panel-content').innerHTML='<h2>Clear selected calculations?</h2><p class="notice">Remove '+count+' selected '+(count===1?'calculation':'calculations')+' from history.</p><button class="panel-option" id="confirm-selected">Clear selected</button><button class="panel-option" id="cancel-selected">Cancel</button>';
  $('cancel-selected').onclick=()=>panel.close();
  $('confirm-selected').onclick=()=>{
    history=history.filter((_,i)=>!historySelection.has(i));
    if(liveHistoryEntry&&!history.includes(liveHistoryEntry))liveHistoryEntry=null;
    historySelection.clear();historySelecting=false;write('history',history);
    panel.close();showHistory();
  };
  panel.showModal();
}
function toggleHistorySelection(index) {
  historySelecting=true;
  if(historySelection.has(index))historySelection.delete(index);
  else historySelection.add(index);
  showHistory();
}
function historyExpressionLabel(expression) {
  return escapeHTML(expression).replace(/\b(asinh|acosh|atanh|asin|acos|atan)(?=\()/g,(_,name)=>name.slice(1)+'⁻¹');
}
let suppressHistoryClickUntil=0;
function showHistory() {
  const actions=history.length?'<div class="history-actions">'+
    (historySelecting?'<button class="secondary" id="cancel-selection">Cancel</button><button class="secondary" id="clear-selected" '+(historySelection.size?'':'disabled')+'>Clear selected ('+historySelection.size+')</button>':'<button class="secondary" id="select-history">Select</button>')+
    '<button class="secondary" id="clear-history">Clear all</button></div>':'';
  $('content').innerHTML=heading('Calculation history','Hold a calculation to select it. Tap additional entries to select more.')+
  '<section class="card page-card"><div class="history-heading"><h2>Recent work</h2>'+actions+'</div>'+
  (history.length?history.map((h,i)=>'<button type="button" class="history-row '+(historySelection.has(i)?'history-selected':'')+'" data-history-index="'+i+'" aria-pressed="'+historySelection.has(i)+'">'+
    (historySelecting?'<span class="history-check" aria-hidden="true">'+(historySelection.has(i)?'✓':'○')+'</span>':'')+
    '<span class="history-detail"><strong>'+historyExpressionLabel(h.expression)+'</strong><span class="notice">'+escapeHTML(new Date(h.date).toLocaleString())+(h.angleMode?' · '+escapeHTML(h.angleMode):'')+'</span></span><strong>'+escapeHTML(h.result)+'</strong></button>').join(''):'<p class="notice">Your completed calculations will appear here.</p>')+'</section>';
  if(!history.length)return;
  $('clear-history').onclick=confirmClearHistory;
  if(historySelecting){
    $('cancel-selection').onclick=()=>{historySelection.clear();historySelecting=false;showHistory();};
    $('clear-selected').onclick=confirmClearSelected;
  } else $('select-history').onclick=()=>{historySelecting=true;showHistory();};
  $('content').querySelectorAll('[data-history-index]').forEach(row=>{
    const index=Number(row.dataset.historyIndex);
    let timer=null, origin=null;
    const cancel=()=>{if(timer!==null)clearTimeout(timer);timer=null;};
    const hold=()=>{cancel();suppressHistoryClickUntil=Date.now()+600;toggleHistorySelection(index);};
    row.onpointerdown=e=>{
      if(e.button!==0||historySelecting)return;
      origin=[e.clientX,e.clientY];timer=setTimeout(hold,500);
    };
    row.onpointermove=e=>{if(origin&&Math.hypot(e.clientX-origin[0],e.clientY-origin[1])>10)cancel();};
    row.onpointerup=cancel;row.onpointercancel=cancel;row.onpointerleave=cancel;
    row.oncontextmenu=e=>{e.preventDefault();if(!historySelecting)hold();};
    row.onclick=()=>{if(Date.now()<suppressHistoryClickUntil)return;if(historySelecting)toggleHistorySelection(index);};
  });
}
function render() {
  if(page==='Calculator'){$('content').innerHTML=calculator();setupCalc();}
  else if(page==='Formula library')library();
  else if(page==='Unit converter')converter();
  else if(page==='History')showHistory();
  else if(page==='Custom')customForm();
  else if(page==='Civil tools')civilHub();
}
let typedFunction='',justTypedFunction=false;
const keyboardFunctions=['sin','cos','tan','asin','acos','atan','sqrt','cbrt','log','ln','abs','round','floor','ceil','root','mod','gcd','lcm','ncr','npr','dms','pi','i'];
document.addEventListener('keydown',e=>{
  if(page!=='Calculator'||['INPUT','SELECT','TEXTAREA','BUTTON'].includes(document.activeElement?.tagName)&&document.activeElement?.tagName!=='BUTTON')return;
  if(e.key==='Enter'&&document.activeElement?.tagName==='BUTTON')return;
  if(e.ctrlKey||e.metaKey||e.altKey)return;
  if(e.key.toLowerCase()==='h'&&justTypedFunction){
    const name=expr.slice(0,cursor).match(/(?:a?sin|a?cos|a?tan)\($/)?.[0];
    if(name){
      e.preventDefault();press('DEL');press(name.slice(0,-1)+'h(');justTypedFunction=true;return;
    }
  }
  if(/^[a-z]$/i.test(e.key)){
    const candidate=(typedFunction+e.key).toLowerCase();
    if(candidate==='e'&&!typedFunction){typedFunction='';justTypedFunction=false;e.preventDefault();press('e');return;}
    if(keyboardFunctions.includes(candidate)){
      typedFunction='';e.preventDefault();
      press(['pi','i'].includes(candidate)?candidate:candidate+'(');justTypedFunction=!['pi','i'].includes(candidate);return;
    }
    if(keyboardFunctions.some(f=>f.startsWith(candidate))){
      typedFunction=candidate;justTypedFunction=false;displayStatus='Typing: '+candidate;
      e.preventDefault();updateDisplay();return;
    }
    typedFunction='';justTypedFunction=false;displayStatus='';updateDisplay();return;
  }
  if(e.key==='('&&justTypedFunction){justTypedFunction=false;e.preventDefault();return;}
  typedFunction='';justTypedFunction=false;
  const map={'Enter':'=','Backspace':'DEL','Escape':'AC','=':'=','ArrowLeft':'LEFT','ArrowRight':'RIGHT','/':'/','π':'pi'};
  const k=map[e.key]||(/^[0-9.+\-*/^()%!]$/.test(e.key)?e.key:null);
  if(k){e.preventDefault();press(k);}
});
themeIcon();nav();render();

