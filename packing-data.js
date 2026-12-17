'use strict';
window.PackingData={
 // Work in hundredths of kg so the proposed parcels always sum to the total.
 distribute(d){
  if(!d.weightPlan?.enabled||d.carrier?.simple)return '';
  // En rettet vægt, der er tømt igen, bliver et forslag igen i stedet for at blokere Gem.
  const total=Math.round(Number(d.weightPlan.total)*100),locked=d.weightPlan.locked||[],valid=p=>p.weight!==''&&p.weight!=null&&Number(p.weight)>0,isLocked=i=>!!locked[i]&&valid(d.parcels[i]),free=d.parcels.map((p,i)=>i).filter(i=>!isLocked(i));
  const fixed=d.parcels.reduce((sum,p,i)=>sum+(isLocked(i)?Math.round(Number(p.weight)*100):0),0),rest=total-fixed;
  if(!Number.isFinite(total)||total<=0||!Number.isFinite(fixed))return 'Kontrollér de manuelt angivne vægte.';
  if(!free.length)return ''; // 2026-12-17: alle colli er vejet – de indtastede vægte gælder, totalen er kun en oplysning
  if(rest<0)return 'De indtastede vægte overstiger totalvægten. Ret totalvægten, eller vælg "Brug individuelle vægte" under Foreslået fordeling.';
  if(rest<free.length)return 'Der er ikke nok restvægt til de øvrige colli. Ret totalvægten eller en colli-vægt.';
  const each=Math.floor(rest/free.length);free.forEach((index,i)=>d.parcels[index].weight=String((each+(i<rest%free.length?1:0))/100));return '';
 },
 address(r){return [r.customer,r.city].filter(Boolean).join(' · ');}
};
