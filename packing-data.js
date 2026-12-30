'use strict';
window.PackingData={
 // Work in hundredths of kg so the proposed parcels always sum to the total.
 distribute(d){
  if(!d.weightPlan?.enabled||d.carrier?.simple)return '';
  // En rettet vægt, der er tømt igen, bliver et forslag igen i stedet for at blokere Gem.
  // Er der kun gemte colli tilbage (ingen nye at lægge resten på), fordeles hele totalvægten ligeligt på dem.
  if(d.parcels.every((p,i)=>d.weightPlan.locked?.[i]==='record'))d.weightPlan.locked=d.parcels.map(()=>false);
  const total=Math.round(Number(d.weightPlan.total)*100),locked=d.weightPlan.locked||[],valid=p=>p.weight!==''&&p.weight!=null&&Number(p.weight)>0,isLocked=i=>!!locked[i]&&valid(d.parcels[i]),free=d.parcels.map((p,i)=>i).filter(i=>!isLocked(i));
  const fixed=d.parcels.reduce((sum,p,i)=>sum+(isLocked(i)?Math.round(Number(p.weight)*100):0),0),rest=total-fixed;
  if(!Number.isFinite(total)||total<=0||!Number.isFinite(fixed))return 'Kontrollér de manuelt angivne vægte.';
  if(!free.length)return ''; // 2026-12-17: alle colli er vejet – de indtastede vægte gælder, totalen er kun en oplysning
  if(rest<0)return 'De indtastede vægte overstiger totalvægten. Ret totalvægten, eller vælg "Brug individuelle vægte" under Foreslået fordeling.';
  if(rest<free.length)return 'Der er ikke nok restvægt til de øvrige colli. Ret totalvægten eller en colli-vægt.';
  const each=Math.floor(rest/free.length);free.forEach((index,i)=>d.parcels[index].weight=String((each+(i<rest%free.length?1:0))/100));return '';
 },
 address(r){return [r.customer,r.city].filter(Boolean).join(' · ');},
 // 2026-12-29: vægt fra ekstra ordrer på en fælles pakning. d.extraWeights[i] hører til d.extraOrders[i]:
 // {order: det scannede nummer, kg: vægten på labelen, counted: er lagt til totalvægten} eller {order, included:true},
 // når ordrens vægt indgår i totalen uden at være kendt for sig (gemt pakning, eller totalvægten er rettet i hånden).
 round(v){return Math.round(Number(v)*100)/100;},
 weighed(p){return p.weight!==''&&p.weight!==null&&p.weight!==undefined&&Number(p.weight)>0;},
 sameOrder(a,b){a=String(a||'');b=String(b||'');return a.length===6&&b.length===6&&[...a].filter((c,i)=>c!==b[i]).length<=1;},
 alignExtras(d){d.extraOrders=d.extraOrders||[];d.extraWeights=d.extraOrders.map((_,i)=>d.extraWeights?.[i]||null);return d.extraWeights;},
 extraTotal(d){return this.round(this.alignExtras(d).reduce((sum,w)=>sum+(w?.kg||0),0));},
 countExtras(d,counted){const list=this.alignExtras(d);list.forEach((w,i)=>{if(w?.kg)w.counted=counted;else if(!counted)list[i]=null;});},
 // Totalvægten er skrevet i hånden og gælder derfor alle ordrer på pakningen.
 coverExtras(d){const list=this.alignExtras(d);list.forEach((w,i)=>{if(w?.kg)w.counted=true;else if(/^\d{6}$/.test(d.extraOrders[i]))list[i]={order:d.extraOrders[i],included:true};});},
 // Findes der en vægt at lægge oveni? Vægtene fra en gemt pakning bliver først en samlet plan, når der kommer en ordre til.
 ensurePlan(d){
  if(d.weightPlan?.enabled)return true;
  const from=d.recordWeights;if(!from||d.carrier?.simple)return false;
  const old=d.parcels.slice(0,from.count);if(!old.length||!old.every(p=>this.weighed(p)))return false;
  const free=d.parcels.some(p=>!this.weighed(p)),total=this.round(d.parcels.reduce((sum,p)=>sum+(this.weighed(p)?Number(p.weight):0),0));
  // "Tilføj flere colli": de gamle colli beholder deres vægt, og de nye får resten. Ellers fordeles alt ligeligt.
  d.weightPlan={enabled:true,total,source:d.carrier?.scanner==='label'?'label':'delivery-note',locked:d.parcels.map(p=>from.keep&&free&&this.weighed(p)?'record':false)};
  d.recordWeights=null;return true;
 },
 changeTotal(d,delta){
  const plan=d.weightPlan,total=this.round(Number(plan.total)+delta);
  if(!(total>0)){if(!d.carrier?.simple)d.parcels.forEach((p,i)=>{if(!plan.locked?.[i])p.weight='';});d.weightPlan=null;this.countExtras(d,false);return;}
  plan.total=total;this.distribute(d);
 },
 // Svar: 'added', 'none' (ingen vægt på labelen), 'typed' (vægtene er tastet i hånden) eller 'missing' (de øvrige ordrers vægt er ukendt).
 setExtraWeight(d,index,order,kg){
  const list=this.alignExtras(d),before=list[index]?.counted&&d.weightPlan?.enabled?list[index].kg:0;
  kg=kg?this.round(kg):0;list[index]=kg?{order,kg,counted:false}:null;
  if(!kg){if(before)this.changeTotal(d,-before);return 'none';}
  if(!this.ensurePlan(d))return !d.carrier?.simple&&d.parcels.some(p=>this.weighed(p))?'typed':'missing';
  list[index].counted=true;this.changeTotal(d,kg-before);return 'added';
 },
 // 2026-12-30 (1.9.0): bilagsnumre står i ét felt med komma imellem. d.extraDocs husker, hvilke der kom fra ekstra ordrer, så de kan fjernes igen:
 // {order, doc, own:true, hvis nummeret ikke også stod der i forvejen}.
 docs(v){return [...new Set(String(v||'').split(',').map(x=>x.trim()).filter(Boolean))];},
 setMainDoc(d,value){if(value===d.externalDoc)return;const main=this.docs(value),extra=d.extraDocs||[];extra.forEach(x=>{x.own=!main.includes(x.doc);});d.externalDoc=this.docs([...main,...extra.map(x=>x.doc)].join(',')).join(', ');},
 extraDoc(d,order){const list=d.extraDocs||[];return list.find(x=>x.order===order)||list.find(x=>this.sameOrder(x.order,order)&&!(d.extraOrders||[]).includes(x.order))||null;},
 dropExtraDoc(d,order){const hit=this.extraDoc(d,order);if(!hit)return '';d.extraDocs=d.extraDocs.filter(x=>x!==hit);if(!hit.own||d.extraDocs.some(x=>x.doc===hit.doc))return '';d.externalDoc=this.docs(d.externalDoc).filter(x=>x!==hit.doc).join(', ');return hit.doc;},
 // Svar: false, hvis der ikke er plads til nummeret i feltet.
 addExtraDoc(d,order,doc){if(!doc)return true;const now=this.docs(d.externalDoc),next=this.docs([...now,doc].join(',')).join(', ');if(next.length>200)return false;(d.extraDocs=d.extraDocs||[]).push({order,doc,own:!now.includes(doc)});d.externalDoc=next;return true;},
 // Fjerner ordren og trækker dens vægt fra igen. Svar: true, hvis totalvægten blev rettet.
 removeExtra(d,index){
  const list=this.alignExtras(d),kg=list[index]?.counted&&d.weightPlan?.enabled?list[index].kg:0;
  d.extraOrders.splice(index,1);list.splice(index,1);if(kg)this.changeTotal(d,-kg);return !!kg;
 }
};
