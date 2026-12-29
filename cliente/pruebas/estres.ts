import * as P from "../src/expedicion/partida";
import { HABILIDADES } from "../src/combate/habilidades";
import { ESENCIAS } from "../src/combate/esencias";
import { REGIONES } from "../src/expedicion/travesia";
import { pelear } from "./bot";
// Busca fallos: combates con habilidades al azar.  npx vite-node pruebas/estres.ts <semilla> <consejo|azar>
const ids=[...HABILIDADES,...ESENCIAS].map(h=>h.id), err:Record<string,number>={}; const t0=Date.now(); let n=0;
for(let s=1;Date.now()-t0<35000;s++){const z=REGIONES[s%6].tramo,f=P.faroNuevo(),q=P.nuevaPartida(f,s*31+Number(process.argv[2])*100003,["guerrera","picaro","mago","clerigo"],"facil",REGIONES[s%6].id,[]);q.pendientes=[];
 q.heroes.forEach((h,i)=>{h.nivel=6+z;h.habilidades=[...ids].sort(()=>Math.random()-.5).slice(0,4);for(const a of ["fue","des","int","sab","car"] as const)h.atributos[a]=18;h.pg=200});
 const todas=q.mapa.flatMap((fi,a)=>fi.map((x,b)=>({x,a,b}))).filter(k=>["combate","elite","jefe"].includes(k.x.tipo)),k=todas[s%todas.length];q.fila=k.a;q.col=k.b;q.hecha=false;
 const c=P.combateDe(q);n++;try{pelear(c,process.argv[3])}catch(e){const m=(e as Error).message.slice(0,170);err[m]=(err[m]??0)+1}}
console.log(process.argv[3],n,JSON.stringify(err,null,1));
