const $=s=>document.querySelector(s), main=$('main'),dlg=$('dialog')
const esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const norm=x=>x.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim()
const demo={demo:true,version:1,recipes:['Risotto aux champignons','Soupe de lentilles','Galettes de sarrasin','Gratin de courge','Riz aux légumes','Tarte aux pommes et chèvre','Curry de légumes','Œufs à la coque'].map((name,i)=>({id:String(i),name,family:name,public:'Tous',season:'Toute l’année',base:4,ingredients:i===0?'Riz | 320 | g | Épicerie\nChampignons | 400 | g | Marché':'',suggest:name,sources:[]})),notes:[],people:4,exclude:'',weeks:{},extras:{},done:{}}
const samples=[
 ['Raviolis','lundi'],
 ['Pâtes bolognaise','vendredi','Pâtes + Bœuf haché + Sauce tomate'],
 ['Pâtes à la burrata','vendredi','Pâtes + Burrata'],
 ['Soupe de carottes + pizza + pinsa','dimanche','Carottes + Pizza + Pinsa'],
 ['Velouté de poireaux + pizza + pinsa','dimanche','Poireaux + Pizza + Pinsa'],
 ['Soupe de courgettes + pizza + pinsa','dimanche','Courgettes + Pizza + Pinsa'],
 ...['Filet de truite + épinards','Steak haché + haricots verts en bocal','Omelette + salade verte','Escalope de dinde + petits pois','Cabillaud + ratatouille en pot','Rôti de porc + endives','Poulet rôti + chou-fleur','Quiche lorraine','Croque-monsieur','Gnocchis au parmesan','Saucisses grillées','Crêpes au fromage','Couscous + légumes','Saumon + concombre','Blanquette de veau','Falafels','Boulettes d’agneau','Filet de lieu + tomates','Polenta au comté','Jambon grillé','Moules marinières','Calamars frits'].map(name=>[name])
].map(([name,rituel,items=name],i)=>({...demo.recipes[0],id:'sample-'+i,name,family:name,suggest:name,rituel,ingredients:items.split(' + ').map(x=>x+' | | | '+(/bœuf|steak|poulet|dinde|porc|agneau|veau|saucisse|jambon/i.test(x)?'Boucher':'Bio')).join('\n')}))
demo.recipes.push(...samples)
demo.demoRevision=2
const storage=initial?'atable-prive-v1':'atable-v1',days=['Lundi','Mardi','Mercredi','Jeudi','Vendredi','Samedi','Dimanche'],seasons=['Toute l’année','Hiver','Printemps','Été','Automne']
let db=initial||demo,tab=0,offset=0,week,slots,timer,filter='',query=''
try{db=JSON.parse(localStorage.getItem(storage))||db}catch{}
function save(){try{localStorage.setItem(storage,JSON.stringify(db))}catch{alert('Stockage local indisponible. Exporte ta sauvegarde avant de quitter.')}}
// Compléter les anciennes bases privées sans remplacer les fiches modifiées.
function migrate(d){
 if(!initial?.compositions||d.compositions||d.demo)return d
 const originals=new Map(initial.recipes.map(r=>[r.id,r]))
 if(!d.recipes.some(r=>originals.get(r.id)?.name===r.name))return d
 for(const r of d.recipes){
  const src=originals.get(r.id)
  if(!src||src.name!==r.name)continue
  if(!r.ingredients.trim()){r.ingredients=src.ingredients;r.estimated=true;r.suggest=''}
  if(src.rituel)r.rituel=src.rituel
 }
 for(const r of initial.recipes.filter(x=>x.rituel==='dimanche'))if(!d.recipes.some(x=>x.id===r.id))d.recipes.push({...r})
 d.compositions=initial.compositions
 return d
}
if(initial&&db!==initial&&!db.compositions){
 try{localStorage.setItem(storage+'-avant-compositions',JSON.stringify(db));migrate(db);save()}catch{alert('Sauvegarde impossible. Exporte tes données avant de poursuivre.')}
}
function say(t){$('#toast').textContent=t;clearTimeout(timer);timer=setTimeout(()=>$('#toast').textContent='',3500)}
function date(i=0){let d=new Date();d.setHours(12,0,0,0);d.setDate(d.getDate()-(d.getDay()+6)%7+7*offset+i);return d}
function daykey(i){return date(i).toISOString().slice(0,10)}
function fmt(i){return date(i).toLocaleDateString('fr-FR',{day:'numeric',month:'short'})}
function dish(id){return db.recipes.find(r=>r.id===id)}
function options(a,v){return a.map(x=>'<option '+(x===v?'selected':'')+'>'+esc(x)+'</option>').join('')}
function openBox(title,body){dlg.innerHTML='<div class="line"><h2>'+esc(title)+'</h2><button aria-label="Fermer" onclick="dlg.close()">×</button></div>'+body;if(!dlg.open)dlg.showModal();dlg.scrollTop=0}
function render(){
 week=daykey(0)
 const fresh=!db.weeks[week]
 slots=db.weeks[week]??=Array.from({length:14},()=>({id:'',n:db.people}))

 if(db.demo&&db.demoRevision!==2){
  for(const r of samples)if(!dish(r.id))db.recipes.push({...r})
  db.demoRevision=2
 }
 db.planned??={}
 const start=(offset>=0||fresh)&&!db.planned[week]
 if(start&&db.demo&&!fresh)slots.forEach((s,j)=>{
  if(s.auto&&!s.lock&&!s.out&&[1,9,13].includes(j)&&!dish(s.id)?.rituel)slots[j]={id:'',n:s.n}
 })
 if(!start&&(fresh||!db.defaults?.[week])){
  for(const j of [1,9,13]){
   const r=ritual(j)
   if(r&&!slots[j].id&&!slots[j].out&&!slots[j].lock)slots[j]=compose(r,slots[j],j)
  }
  db.defaults??={};db.defaults[week]=true;save()
 }
 db.extras[week]??=[];db.done[week]??={}
 if(offset>=0||fresh){
  let changed=false
  slots.forEach((s,j)=>{
   if(!s.auto||s.lock||s.out)return
   if((withoutSides(dish(s.id))||tenderBeans(dish(s.id)))&&(s.veg||s.extra||s.kid)){
    slots[j]={...s,veg:'',extra:'',kid:''};changed=true
   }
   if(s.veg&&!weekendSlot({name:s.veg},j)){
    s.veg=side(vegetables,j,'veg',dish(s.id),usedTags((_,i)=>i!==j))
    changed=true
   }
   if(!weekendSlot(dish(s.id),j)||!weekendSlot(dish(s.kid),j)||(j!==13&&(soup(dish(s.id))||soup(dish(s.kid))))){
    const used=usedTags((_,i)=>i!==j)
    const candidates=db.recipes.filter(r=>!r.rituel&&r.public==='Tous'&&childBase(r)&&allowed(r,j)&&!norm(r.name).includes('salade')&&!tags(r).some(t=>used.has(t)))
    const r=candidates.sort((a,b)=>vegNames(b).size-vegNames(a).size)[0]
    slots[j]=r?compose(r,s,j):{id:'',n:s.n}
    changed=true
   }
  })
  if(start){
   plan(false,scheduled)
   db.planned[week]=true
   db.defaults??={};db.defaults[week]=true
   changed=true
  }else if(slots.some((s,j)=>weekendLunch(j)&&!s.id&&!s.out)){
   propose(false,weekendLunch)
   changed=true
  }
  if(changed)save()
 }
 $('nav').innerHTML=['Semaine','Catalogue','Courses'].map((s,i)=>'<button class="'+(tab===i?'active':'')+'" onclick="tab='+i+';render();scrollTo(0,0)">'+s+'</button>').join('')
 const dates='<div class="tools"><button aria-label="Précédente" onclick="offset--;render()">‹</button><button onclick="offset=0;render()">'+fmt(0)+' – '+fmt(6)+'</button><button aria-label="Suivante" onclick="offset++;render()">›</button></div>'
 main.innerHTML='<div class="line hero"><div><div class="eyebrow">'+(tab===1?db.recipes.length+' fiches':date().getFullYear()+' · '+(offset===0?'Cette semaine':'Planning'))+'</div><h1>'+['Au menu','Mes recettes','Mes courses'][tab]+'</h1></div>'+(tab===1?'<button class="primary" onclick="edit()">+ Nouveau plat</button>':dates)+'</div>'
 if(!initial&&(db===demo||db.demo))main.innerHTML+='<div class="card">Démonstration · <button onclick="importer()">Importer mon catalogue</button></div>'
 else if(!initial&&tab===0)main.innerHTML+='<div class="eyebrow">Catalogue personnel · '+db.recipes.length+' fiches</div>'
 if(tab===1)catalog();else if(tab===2)shopping();else planning()
}
function weekendLunch(j){return j===10||j===12}
function scheduled(j){return j%2===1||weekendLunch(j)||lunches()}
function lunches(){return db.lunches?.[week]===true}
function toggleLunches(value){
 db.lunches??={}
 db.lunches[week]=value
 if(!value)slots.forEach((s,j)=>{if(j%2===0&&!weekendLunch(j)&&s.auto&&!s.lock&&!s.out)slots[j]={id:'',n:s.n}})
 save();render()
}
const previousMeal=new WeakMap()
function undoMeal(j){
 const prior=previousMeal.get(slots[j])
 if(!prior)return
 slots[j]=prior
 save();render()
}
function another(j){
 const s=slots[j]
 if(s.lock||s.out)return
 const used=usedTags((_,i)=>i!==j)
 const kids=s.kids??childrenCount(s.n)
 const pool=db.recipes.filter(r=>allowed(r,j)&&!tags(r).some(t=>used.has(t)))
 const children=pool.filter(r=>!r.rituel&&plainKid(r))
 const day=({1:'lundi',9:'vendredi',13:'dimanche'})[j]
 const custom=day&&db.recipes.some(r=>r.rituel===day)
 const prior=previousMeal.get(s)
 const candidates=pool.filter(r=>{
  if(r.id===s.id||r.public==='Enfants'||(kids&&!childBase(r)&&!children.length))return false
  if(custom){
   if(day==='dimanche')return soup(r)&&/pizza|pinsa|quiche|focaccia/.test(norm(r.name))
   return day==='lundi'?/ravioli/.test(norm(r.name)):r.rituel===day
  }
  return !r.rituel
 })
 if(!candidates.length){
  say('Pas d’autre plat compatible avec cette semaine. Le repas reste inchangé.')
  return
 }
 const next=candidates.map(r=>[r,Math.random()+(custom&&day==='dimanche'&&!r.rituel?2:0)+(r.id===prior?.id?5:0)-(vegNames(r).size?1:0)]).sort((a,b)=>a[1]-b[1])[0][0]
 const kid=kids&&!childBase(next)?children[Math.floor(Math.random()*children.length)]:null
 const replacement=compose(next,s,j,kid,used,kids)
 previousMeal.set(replacement,{...s})
 slots[j]=replacement
 save();render()
 document.querySelectorAll('.reroll')[j]?.focus({preventScroll:true})
}
function planning(){
 const planned=slots.filter((s,j)=>scheduled(j)||s.id||s.out)
 main.innerHTML+='<div class="line"><span class="muted">'+planned.filter(s=>s.id||s.out).length+' / '+planned.length+' repas planifiés</span><div class="tools"><button onclick="generate(false)">Compléter</button><button class="primary" onclick="generate(true)">Proposer une semaine</button></div></div>'+
 '<label class="check"><input id="lunches" type="checkbox" '+(lunches()?'checked':'')+' onchange="toggleLunches(this.checked)"> Inclure les déjeuners du lundi au vendredi</label><small>Samedi et dimanche midi sont toujours prévus. Les repas saisis à la main ou verrouillés sont conservés.</small>'+
 days.map((d,i)=>'<section class="day '+(date(i).toDateString()===new Date().toDateString()?'today':'')+'"><div><h3>'+d+'</h3><small>'+fmt(i)+'</small></div>'+[0,1].map(k=>{
 const j=2*i+k,s=slots[j],r=dish(s.id),kid=dish(s.kid),kidsText=kid?.name||kidDescription(s,r)
 return '<div class="slot"><button class="meal '+(!r&&!s.out?'empty':'')+'" onclick="meal('+j+')"><small>'+(k?'Soir':'Midi')+'<span>'+(r?.rituel&&r.rituel===norm(d)&&k?'Habituel · ':'')+(s.lock?'🔒 ':'')+(r?s.n+' pers.':'')+'</span></small>'+(s.out?'À l’extérieur':r?(kidsText?'Parents · ':'')+esc(adultName(r)):'+ Choisir un plat')+(s.veg?'<small>Parents · + '+esc(s.veg)+'</small>':'')+(kidsText?'<small>Enfants · '+esc(kidsText)+'</small>':'')+'</button>'+
 '<div class="slotActions"><button class="reroll" aria-label="Autre idée · '+d+(k?' soir':' midi')+'" onclick="another('+j+')" '+(s.lock||s.out?'disabled':'')+'>'+(s.lock?'Verrouillé':s.out?'À l’extérieur':r?'↻ Autre idée':'+ Proposer')+'</button>'+
 (previousMeal.has(s)?'<button class="undo" onclick="undoMeal('+j+')">Annuler</button>':'')+'</div></div>'
 }).join('')+'</section>').join('')
}
// Calendrier indicatif des produits frais, France métropolitaine.
const windowsFR=[
 [/\bendives?\b/,[10,11,12,1,2,3,4]],
 [/\bpoireaux?\b/,[9,10,11,12,1,2,3,4]],
 [/\b(courgettes?|concombres?)\b/,[5,6,7,8,9,10]],
 [/\b(tomates?|melons?)\b/,[6,7,8,9]],
 [/\bpotimarron/,[10,11,12]],
 [/\b(butternut|courges?)\b/,[9,10,11,12,1]],
 [/\bchou[- ]fleur/,[9,10,11,12,1,2,3]],
 [/\bartichaut/,[5,6,7,8,9]],
 [/\bharicots? (frais|verts?)\b/,[6,7,8,9,10]],
 [/\bpetits? pois\b/,[5,6,7]]
]
function months(r){
 const names=r.ingredients.split('\n').map(l=>norm(l.split('|')[0]))
 const fresh=names.filter(x=>!/(bocal|en pot|conserve|surgele|sauce|coulis|seche|puree de courgette|bouteille)/.test(x))
 if(!r.ingredients.trim())fresh.push(norm(r.name).replace(/(coulis de |sauce )tomates?/g,''))
 return Array.from({length:12},(_,i)=>i+1).filter(m=>windowsFR.every(([pattern,ok])=>!fresh.some(x=>pattern.test(x))||ok.includes(m)))
}
function seasonText(r){
 const a=months(r)
 return a.length===12?'Toute l’année':a.length?a.map(m=>['jan','fév','mars','avr','mai','juin','juil','août','sept','oct','nov','déc'][m-1]).join(' · '):'Saisons incompatibles'
}
function ritual(j){
 const day=({1:'lundi',9:'vendredi',13:'dimanche'})[j]
 if(!day)return null
 const choices=db.recipes.filter(r=>r.rituel===day&&allowed(r,j)&&(!childrenCount(slots[j].n)||childBase(r)))
 const w=Math.floor(Date.parse(week)/604800000)
 if(j===9){
  const desired=choices.filter(r=>norm(r.name).includes(w%2?'burrata':'bolognaise'))
  if(desired.length)return desired[Math.floor(w/2)%desired.length]
 }
 if(j===13){
  const specials=choices.filter(r=>months(r).length<12)
  const carrot=choices.find(r=>r.id==='dim-car')
  if(carrot&&w%4===0)return carrot
  if(specials.length)return specials[w%specials.length]
 }
 return choices[0]
}
function soup(r){
 return !!r&&/\b(?:soupes?|veloutes?)\b/.test(norm(r.name+' '+r.family+' '+r.ingredients))
}
function withoutSides(r){
 return !!r&&/\b(?:raviolis?|bolo|bologn[aie]+se?s?)\b/.test(norm(r.name))
}
function weekendSlot(r,j){
 if(!r)return true
 const text=norm([r.name,r.family,r.ingredients].join(' '))
 if(/\bpoulets?\s+rotis?\b/.test(text)&&j!==10)return false
 if(/\bchoux?[\s‑–-]*fleurs?\b/.test(text)&&j!==10&&j!==12)return false
 return true
}
function allowed(r,j){
 if(!weekendSlot(r,j))return false
 if(j!==13 && soup(r))return false
 const i=j>>1
 const season=seasons[1+Math.floor(((date(i).getMonth()+1)%12)/3)]
 return !r.review&&months(r).includes(date(i).getMonth()+1)&&(r.season===seasons[0]||r.season===season)&&!norm(db.exclude).split(',').some(t=>t.trim()&&norm(r.name+' '+r.ingredients+' '+r.suggest).includes(t.trim()))
}
function vegNames(r){
 const names=norm(r.name+' '+r.ingredients)
 return new Set((names.match(/carotte|poireau|haricot(?:s)? vert|haricot(?:s)? en bocal|endive|courgette|tomate|concombre|chou.fleur|potimarron|artichaut|legume|ratatouille|petit(?:s)? pois|epinard|butternut|salade verte/g)||[]).map(x=>x.startsWith('haricot')?'haricot':x))
}
const vegetables=['Carottes','Courgettes','Tomates','Concombre','Endives','Chou-fleur','Poireaux','Haricots frais','Ratatouille en pot','Haricots verts en bocal','Légumes surgelés','Petits pois en bocal','Artichaut','Potimarron','Butternut']
const starches=['Riz','Coquillettes','Semoule','Pomme de terre','Pâtes']
function childrenCount(n){return Math.min(n-1,db.children??Math.floor(n/2))}
// Les mêmes aliments peuvent être partagés à table, mais pas repris à un autre repas.
const markers=[
 ['endives',/endive/],['cordon bleu',/cordons? bleu/],['poulet',/poulet/],
 ['raviolis',/ravioli/],['pâtes',/\b(pates?|pasta|penne|spaghetti\w*|coquillette\w*)\b/],
 ['saumon',/saumon/],['poisson',/poisson|fish and chips/],['dinde',/dinde/],
 ['saucisses',/saucisse/],['steak haché',/steak hache/],['nuggets',/nugget/],
 ['tenders',/tender/],['quenelles',/quenelle/],['pizza',/pizza/],['pinsa',/pinsa/],
 ['quiche',/quiche/],['croque-monsieur',/croque/],['omelette',/omelette/],
 ['falafels',/falafel/],['riz',/\briz\b/],['semoule',/semoule/],['frites',/frite/],
 ['pommes dauphines',/dauphine/],['pommes de terre',/pommes? de terre|\bpdt\b/],
 ['purée',/puree/],['poireaux',/poireau/],['carottes',/carotte/],['petits pois',/petits? pois/],
 ['chou-fleur',/chou.fleur/],['courgettes',/courgette/],['tomates',/\btomates?\b/],
 ['concombre',/concombre/],['ratatouille',/ratatouille/],['haricots verts',/haricots?\b(?! rouges?)/],
 ['potimarron',/potimarron/],['butternut',/butternut/],['artichaut',/artichaut/],
 ['salade verte',/salade verte/],['taboulé',/taboule/],['pois chiches',/pois chiche/]
]
function tags(r){
 if(!r)return []
 const txt=norm(r.name+' '+r.ingredients).replace(/(coulis de |sauce |sauce de )tomates?/g,'')
 const keys=markers.filter(([,re])=>re.test(txt)).map(([k])=>k)
 if(r.family)keys.push(norm(r.family))
 if(r.name)keys.push(norm(r.name))
 return keys
}
function mealTags(s){
 if(!s||s.out||!s.id)return new Set()
 const sides=[s.veg,s.extra].filter(Boolean).flatMap(name=>tags({name,ingredients:''}))
 return new Set([...tags(dish(s.id)),...tags(dish(s.kid)),...sides])
}
function usedTags(keep){
 const used=new Set()
 slots.forEach((s,j)=>{if(keep(s,j))for(const t of mealTags(s))used.add(t)})
 return used
}
function side(options,j,field,r,used){
 const available=options.filter(name=>{
 const x={name,family:'',ingredients:name,season:seasons[0],suggest:''}
 return reference(db,name)&&!tags(x).some(k=>used.has(k)||tags(r).includes(k))&&allowed(x,j)
 })
 if(field==='extra'){
  const preferred=available.filter(x=>['Pomme de terre'].includes(x))
  if(preferred.length)return preferred[Math.floor(Math.random()*preferred.length)]
 }
 return available[Math.floor(Math.random()*available.length)]||''
}
function hasVeg(text){
 const plain=norm(text).replace(/(coulis de |sauce |sauce de )tomates?/g,'')
 return /endive|crudite|legume|poireau|carotte|haricot|courgette|tomate|concombre|chou.fleur|potimarron|artichaut|ratatouille|petit[s]? pois|epinard|butternut|salade|soupe|veloute|avocat|pois chiche|brocoli|aubergine|poivron|courge|champignon|lentille|taboule|mais en bocal/.test(plain)
}
function tenderBeans(r){
 return !!r&&['tender','frite','haricot'].every(x=>norm(r.name).includes(x))
}
function adultName(r){
 return tenderBeans(r)?r.name.split(' + ').filter(x=>!norm(x).includes('frite')).join(' + '):r.name
}
function childBase(r){
 if(!r)return ''
 if(r.rituel==='dimanche')return 'Pizza + pinsa'
 if(r.public==='Adultes'||/salade|tarte aux endives/.test(norm(r.name)))return ''
 return r.name.split(/\s+[+/]\s+/).filter(x=>!hasVeg(x)).join(' + ')
}
function plainKid(r){
 return !!childBase(r)&&!hasVeg(r.name+' '+r.ingredients)
}
function kidDescription(s,r){
 if(!r||!s.kids||s.kid||(s.shareVeg&&!tenderBeans(r)))return ''
 const base=childBase(r)
 if(!base)return 'Choisir un autre plat'
 return base!==r.name||s.extra?[base,s.extra].filter(Boolean).join(' + '):''
}
function compose(r,s,j,kid=null,used=usedTags((_,i)=>i!==j),kids=childrenCount(s.n)){
 if(withoutSides(r)||tenderBeans(r))return {id:r.id,n:s.n,kids,kid:'',veg:'',extra:'',auto:true}
 const veg=vegNames(r).size===0&&r.rituel!=='dimanche'?side(vegetables,j,'veg',r,used):''
 const hasStarch=/pate|pasta|riz|pomme de terre|pomme[s]? dauph|pinsa|pizza|pain|ravioli|quiche|taboule|semoule|spaghetti|coquillett|frite|boulgour|gnocchi|aligot|croque|focaccia|tarte|pois chiche/.test(norm(childBase(r)))
 const extra=kids&&!kid&&!hasStarch?side(starches,j,'extra',r,used):''
 return {id:r.id,n:s.n,kid:kid?.id||'',kids,veg,extra,auto:true}
}
function generate(all){
 const active=scheduled
 if(all&&slots.some((s,j)=>active(j)&&s.id&&!s.lock)&&!confirm('Remplacer les repas non verrouillés '+(lunches()?'du midi et du soir':'du soir et des midis du week-end')+' ?'))return
 plan(all,active)
 save();render();if(slots.some((s,j)=>active(j)&&!s.id&&!s.out))say('Cases libres pour éviter les répétitions ou respecter tes filtres.')
}
function plan(all,active){
 const before=slots.slice()
 let best,score=Infinity
 for(let attempt=0;attempt<6;attempt++){
  slots=before.slice()
  propose(all,active)
  const cost=slots.reduce((sum,s,j)=>sum+(!active(j)||s.out||s.lock?0:!s.id?(weekendLunch(j)?10000:100):!withoutSides(dish(s.id))&&!vegNames(dish(s.id)).size&&!s.veg?1:0),0)
  if(cost<score){score=cost;best=slots}
  if(!cost)break
 }
 db.weeks[week]=slots=best
}
function propose(all,active){
 const recent=new Set([-7,-14].flatMap(n=>(db.weeks[daykey(n)]||[]).flatMap(s=>[dish(s.id)?.family,dish(s.kid)?.family])))
 const retain=(s,j)=>!active(j)||(s.lock&&(!weekendLunch(j)||s.id))||s.out||(!all&&s.id)
 const used=usedTags(retain)
 const fits=r=>!tags(r).some(t=>used.has(t))
 function assign(j,value){
  slots[j]=value
  for(const t of mealTags(value))used.add(t)
 }
 function pick(pool,parents,lunch){
  const ranked=pool.map(r=>[r,(tags(r).includes('riz')&&!lunch?2:0)+Math.random()-(months(r).length<12?0.65:0)+(recent.has(r.family)?1:0)-(parents?Math.min(lunch?1:2,vegNames(r).size)*2:r.public==='Enfants'?2:0)+new Set(tags(r)).size*(lunch ? .48 : .12)]).sort((a,b)=>a[1]-b[1])
  return ranked[0]?.[0]
 }

 const reserved=new Map()
 for(const j of [1,9,13]){
  if(retain(slots[j],j))continue
  const fixed=ritual(j)
  const r=fixed&&fits(fixed)?fixed:db.recipes.find(x=>fixed&&x.rituel===fixed.rituel&&allowed(x,j)&&fits(x)&&(!childrenCount(slots[j].n)||childBase(x)))
  if(r){
   reserved.set(j,r)
   for(const t of tags(r))used.add(t)
  }
 }
 for(const j of [1,9,13,3,5,7,11,10,12,0,2,4,6,8]){
  const s=slots[j]
  if(retain(s,j))continue
  const lunch=j%2===0
  if(reserved.has(j)){assign(j,compose(reserved.get(j),s,j,null,used));continue}
  // Préserver le choix du poulet rôti pour le samedi et du chou-fleur pour le week-end.
  const available=db.recipes.filter(r=>!r.rituel&&allowed(r,j)&&fits(r))
  const preferred=available.filter(r=>j===10||!tags(r).includes('poulet')||retain(slots[10],10)&&slots[10].id)
  const pool=preferred.some(r=>r.public==='Tous'&&childBase(r))?preferred:available
  const children=pool.filter(plainKid)
  const separate=r=>!childBase(r)
  const adults=pool.filter(r=>r.public!=='Enfants'&&(!childrenCount(s.n)||!separate(r)||children.length))
  const shared=adults.filter(r=>!separate(r))
  const candidates=lunch&&shared.length?shared:adults
  const greens=candidates.filter(r=>vegNames(r).size)
  // Un déjeuner qui bloque peu de plats laisse plus de choix pour la fin de semaine.
  const conflicts=r=>{
   const keys=new Set(tags(r))
   return shared.filter(x=>tags(x).some(k=>keys.has(k))).length
  }
  let choices=greens.length?greens:candidates
  if(lunch&&shared.length){
   const ranked=shared.map(r=>[r,conflicts(r)-(weekendSlot(r,0)?0:2)])
   const min=Math.min(...ranked.map(x=>x[1]))
   const limited=ranked.filter(x=>x[1]===min).map(x=>x[0])
   const seasonal=limited.filter(x=>vegNames(x).size)
   choices=seasonal.length?seasonal:limited
  }
  const r=pick(choices,true,lunch)
  if(!r){slots[j]={id:'',n:s.n};continue}
  const childOnly=children.filter(x=>x.public==='Enfants')
  const kid=childrenCount(s.n)&&separate(r)?pick(childOnly.length?childOnly:children,false,lunch):null
  if(lunch)assign(j,{id:r.id,n:s.n,kids:childrenCount(s.n),kid:kid?.id||'',auto:true,pending:true})
  else assign(j,compose(r,s,j,kid,used))
 }
 for(let j=0;j<14;j+=2){
  const s=slots[j]
  if(s.pending)assign(j,compose(dish(s.id),s,j,dish(s.kid),used))
 }
}
function meal(j){
 const s=slots[j],all=db.recipes.filter(r=>weekendSlot(r,j)||r.id===s.id||r.id===s.kid).sort((a,b)=>a.name.localeCompare(b.name,'fr'))
 function choices(id){return '<option value="">Aucun</option>'+all.map(r=>'<option value="'+esc(r.id)+'" '+(r.id===id?'selected':'')+'>'+esc(r.name)+(r.review?' · à vérifier':!allowed(r,j)?' · hors filtre':'')+'</option>').join('')}
 openBox(days[j>>1]+(j%2?' soir':' midi'),'<form><label>Plat commun ou adultes<select id="dish">'+choices(s.id)+'</select></label><label>Nombre total de personnes<input type="number" min="1" max="60" required id="people" value="'+s.n+'"></label><label>Autre plat pour les enfants<select id="kid">'+choices(s.kid)+'</select></label><label>Dont enfants<input id="kids" type="number" min="0" max="59" value="'+(s.kids??childrenCount(s.n))+'"></label><label class="check"><input type="checkbox" id="lock" '+(s.lock?'checked':'')+'> Verrouiller ce repas</label><label class="check"><input type="checkbox" id="out" '+(s.out?'checked':'')+'> Repas à l’extérieur</label><div class="tools"><button class="primary">Enregistrer</button><button type="button" id="clear">Libérer</button></div></form>')
 const sides=document.createElement('div')
 sides.innerHTML='<label>Accompagnement des parents<select id="veg"><option value="">Aucun</option>'+options(vegetables.filter(name=>weekendSlot({name},j)||s.veg===name),s.veg)+'</select></label><label>Complément des enfants avec le plat commun<select id="extra"><option value="">Aucun</option>'+options(starches,s.extra)+'</select></label>'
 $('#kids').parentElement.after(sides)
 $('#extra').disabled=!!s.kid
 const share=document.createElement('label')
 share.className='check'
 share.innerHTML='<input type="checkbox" id="shareVeg" '+(s.shareVeg?'checked':'')+'> Servir aussi les légumes du plat commun aux enfants'
 sides.append(share)
 const variants=document.createElement('div')
 $('#dish').parentElement.after(variants)
 function related(){
 const current=dish($('#dish').value)
 share.hidden=tenderBeans(current)
 share.style.display=share.hidden?'none':''
 if(share.hidden)$('#shareVeg').checked=false
 const others=current?all.filter(x=>x.family===current.family&&x.id!==current.id&&allowed(x,j)):[]
 variants.replaceChildren()
 if(tenderBeans(current))variants.textContent='Parents · tenders et haricots. Enfants · tenders et frites.'
 if(others.length){
 const summary=document.createElement('summary'),details=document.createElement('details')
 summary.textContent='Variantes de la même famille ('+others.length+')';details.append(summary)
 others.forEach(x=>{const btn=document.createElement('button');btn.type='button';btn.className='tiny';btn.textContent=x.name+(x.review?' · à vérifier':'');btn.onclick=()=>{$('#dish').value=x.id;related()};details.append(btn)})
 variants.append(details)
 }
 }
 $('#dish').onchange=related;related()
 $('#kid').onchange=()=>{$('#extra').disabled=!!$('#kid').value;if($('#kid').value)$('#extra').value=''}
 $('#people').onchange=()=>$('#kids').value=childrenCount(+$('#people').value)
 function commit(v){
 const other=usedTags((_,i)=>i!==j)
 const repeats=[...mealTags(v)].filter(k=>other.has(k)&&!mealTags(s).has(k))
 if(repeats.length&&!confirm('Déjà prévu cette semaine · '+repeats.join(', ')+'. Garder ce repas quand même ?'))return
 slots[j]=v;save();dlg.close();render()}
 if(weekendLunch(j)){$('#clear').textContent='Autre idée';$('#clear').disabled=!!(s.lock||s.out)}
 $('#clear').onclick=()=>{if(weekendLunch(j)){dlg.close();another(j)}else commit({id:'',n:db.people})}
 dlg.querySelector('form').onsubmit=e=>{e.preventDefault();const n=+$('#people').value,out=$('#out').checked,kid=out?'':$('#kid').value,id=out?'':$('#dish').value,kids=id?+$('#kids').value:0,veg=id?$('#veg').value:'',extra=id&&!kid?$('#extra').value:''
 if(weekendLunch(j)&&!id&&!out)return alert('Choisis un plat ou indique un repas à l’extérieur.')
 if(kids>=n||((kid||extra)&&(!id||!kids)))return alert('Choisis un plat adulte et vérifie le nombre d’enfants.')
 if(!weekendSlot(dish(id),j)||!weekendSlot(dish(kid),j)||!weekendSlot({name:veg},j))return alert('Poulet rôti le samedi midi uniquement. Chou-fleur le samedi ou dimanche midi.')
 const shareVeg=$('#shareVeg').checked
 if(kids&&!kid&&!shareVeg&&!childBase(dish(id)))return alert('Choisis un autre plat pour les enfants ou autorise les légumes pour ce repas.')
 commit({n,out,kid,id,kids,veg,extra,shareVeg,lock:$('#lock').checked})}
}
function catalog(){
 main.innerHTML+='<div class="tools"><input type="search" class="fill" id="search" placeholder="Rechercher un plat" value="'+esc(query)+'"><select id="filter">'+options(['Tous les plats','À vérifier','Sans ingrédients','Adultes','Enfants'],filter)+'</select></div><div class="grid"></div>'
 function draw(){query=$('#search').value;filter=$('#filter').value
 $('.grid').innerHTML=db.recipes.map((r,i)=>[r,i]).filter(([r])=>norm(r.family+' '+r.name).includes(norm(query))&&(filter==='Tous les plats'||filter===r.public||filter==='À vérifier'&&r.review||filter==='Sans ingrédients'&&!r.ingredients)).sort(([a],[b])=>a.family.localeCompare(b.family,'fr')||a.name.localeCompare(b.name,'fr')).map(([r,i])=>'<button class="item" onclick="edit('+i+')"><small>'+esc(r.family)+' · '+esc(r.public)+'</small>'+esc(r.name)+'<small>'+(r.review?'À vérifier':r.estimated?'Composition proposée':r.ingredients?'Ingrédients renseignés':'Courses à préciser')+'</small></button>').join('')||'Aucune fiche correspondante.'}
 $('#search').oninput=$('#filter').onchange=draw;draw()
}
function edit(i){
 const r=db.recipes[i]||{id:'p'+Date.now(),base:db.people,sources:[]}
 openBox(r.name?'Modifier le plat':'Nouveau plat','<form><label>Nom du plat<input id="name" required value="'+esc(r.name)+'"></label><label>Famille de variantes<input id="family" value="'+esc(r.family)+'"></label><div class="tools"><select id="public">'+options(['Tous','Adultes','Enfants'],r.public)+'</select><select id="season">'+options(seasons,r.season)+'</select></div><label>Portions de référence<input type="number" required min="1" id="base" max="60" value="'+r.base+'"></label><label>Ingrédients<textarea id="ingredients" placeholder="Riz | 300 | g | Bio">'+esc(r.ingredients)+'</textarea></label><small>Une ligne par article · nom | quantité | unité | rayon. Seul le nom est obligatoire.</small>'+(r.suggest?'<p><small>Suggestions tirées du titre, à contrôler</small><br>'+esc(r.suggest.split('\n').join(' · '))+'</p><button class="tiny" type="button" id="suggest">Reprendre ces suggestions</button>':'')+'<label>Préparation<textarea id="method">'+esc(r.method)+'</textarea></label><label class="check"><input id="review" type="checkbox" '+(r.review?'checked':'')+'> À vérifier · exclure des propositions</label><button class="primary">Enregistrer</button> <small>'+ (r.sources.length?'Lignes source '+esc(r.sources.join(', ')):'')+'</small></form>')
 $('#season').parentElement.insertAdjacentHTML('afterend','<small>Disponibilité des produits frais · '+seasonText(r.ingredients!==undefined?r:{ingredients:'',name:''})+'</small>'+(r.estimated?'<label class="check"><input type="checkbox" id="confirmIngredients"> Confirmer cette composition proposée</label>':''))
 if($('#suggest'))$('#suggest').onclick=()=>{$('#ingredients').value=[...new Set(($('#ingredients').value+'\n'+r.suggest).trim().split('\n'))].join('\n')}
 dlg.querySelector('form').onsubmit=e=>{e.preventDefault()
 const values=Object.fromEntries(['name','family','public','season','ingredients','method'].map(k=>[k,$('#'+k).value.trim()]))
 if(!values.name)return
 if(values.ingredients.split('\n').some(x=>x.trim()&&(!x.split('|')[0].trim()||x.split('|').length>4||x.split('|')[1]?.trim()&&!/^\d+([.,]\d+)?$/.test(x.split('|')[1].trim()))))return alert('Vérifie les champs et les quantités numériques.')
 Object.assign(r,values,{estimated:!!r.estimated&&!$('#confirmIngredients')?.checked,base:+$('#base').value,review:$('#review').checked,family:values.family||values.name})
 if(i===undefined)db.recipes.push(r)
 applyAisles(db)
 save();dlg.close();render()}
}
const equivalent=s=>norm(s).replace(/\bmozza\b/g,'mozzarella').replace(/\bpdt\b/g,'pommes de terre').replace(/s\b/g,'').replace(/\s+/g,' ')
function noteKey(s){
 return equivalent(s.replace(/\s+x\s*\d+\s*$/i,''))
}
function reference(d,name){
 const k=noteKey(name)
 return d.notes.find(x=>noteKey(x.article)===k||(Array.isArray(x.aliases)&&x.aliases.some(a=>typeof a==='string'&&noteKey(a)===k)))
}
function applyAisles(d){
 for(const r of d.recipes)if(norm(r.name)==='tarte aux endives')r.public='Adultes'
 d.notes=d.notes.filter(x=>norm(x.rayon)!=='drive')
 if(initial)for(const x of initial.notes){
  if(x.ajout&&!reference(d,x.article))d.notes.push({...x})
 }
 if(initial)for(const x of d.notes){
  const source=initial.notes.find(a=>a.article===x.article&&a.rayon===x.rayon)
  if(source?.aliases)x.aliases=source.aliases
 }
 function fix(line){
  const parts=line.split('|')
  if(norm(parts[3]||'')==='drive'||norm(parts[3]||'')==='a classer'||['ravioli','jambon','poisson pane'].includes(noteKey(parts[0]))){
   const ref=reference(d,parts[0])
   parts[3]=' '+(ref?.rayon||'À classer')
   return parts.join('|')
  }
  return line
 }
 for(const r of d.recipes)r.ingredients=r.ingredients.split('\n').map(line=>{
  if(r.rituel==='dimanche' && norm(line.split('|')[0])==='pizza'){
   const parts=line.split('|')
   parts[0]='Pizza margherita '
   parts[3]=' Bio'
   return parts.join('|')
  }
  return fix(line)
 }).join('\n')
 for(const w in d.extras)d.extras[w]=d.extras[w].map(fix)
 for(const done of Object.values(d.done))for(const k of Object.keys(done)){
  if(/\bx\s*\d+\b/i.test(k)&&k.includes(' · quantité à préciser')){
   done[k.replace(' · quantité à préciser','')]=done[k];delete done[k]
  }
  if(!k.startsWith('["DRIVE",'))continue
  const label=JSON.parse(k)[1],name=label.split(' · ')[0],ref=reference(d,name)
  if(ref)done[JSON.stringify([ref.rayon,label.replace(name,ref.article).replace(/(x\d+) · quantité à préciser$/i,'$1')])]=done[k]
  delete done[k]
 }
 return d
}
applyAisles(db)
save()
function aggregate(){
 const unmatched=new Set(),estimates=new Set(),items=new Map(),missing=new Set(),aisles=[...new Set(db.notes.map(a=>a.rayon).filter(Boolean))]
 const add=(line,factor=1,manual=false)=>{
 let [name,q='',unit='',section='']=line.split('|').map(v=>v.trim());if(!name)return
 const ref=reference(db,name)
 if(!ref&&!manual&&db.notes.length){unmatched.add(name);return}
 if(norm(section)==='drive')section=''
 if(ref){
  section=ref.rayon
  name=ref.article
 }else section=section||'À classer'
 let amount=Number(q.replace(',','.'))*factor
 const units={kg:['g',1000],g:['g',1],l:['ml',1000],cl:['ml',10],ml:['ml',1],piece:['pièce',1],pieces:['pièce',1]}
 const conv=units[norm(unit)]
 if(conv){unit=conv[0];amount*=conv[1]}
 const k=JSON.stringify([equivalent(name),unit,section])
 const row=items.get(k)||{name,section,unit,total:0,unknown:false}
 if(q&&Number.isFinite(amount))row.total+=amount;else if(!/\bx\s*\d+\b/i.test(name))row.unknown=true
 items.set(k,row)
 }
 for(const s of slots)if(!s.out&&s.id){
 if(s.veg)add(s.veg)
 if(s.extra&&!s.kid&&s.kids)add(s.extra)
 for(const [id,n] of [[s.id,s.kid?s.n-s.kids:s.n],[s.kid,s.kids]]){
 const r=dish(id);if(!r)continue
 if(r.estimated)estimates.add(db.recipes.indexOf(r))
 if(!r.ingredients)missing.add(db.recipes.indexOf(r))
 else r.ingredients.split('\n').forEach(l=>{
  if(tenderBeans(r)){
   const ingredient=norm(l.split('|')[0])
   const portions=ingredient.includes('frite')?(id===s.id?(s.kid?0:s.kids||0):n):ingredient.includes('haricot')?(id===s.id?s.n-(s.kids||0):0):n
   if(portions)add(l,portions/r.base)
   return
  }
  const parentsOnly=id===s.id&&!s.kid&&s.kids&&!s.shareVeg&&(r.rituel==='dimanche'?!/^(pizza|pinsa)/i.test(l):hasVeg(l.split('|')[0]))
  add(l,(parentsOnly?n-s.kids:n)/r.base)
 })
 }
 }
 db.extras[week].forEach(l=>add(l,1,true))
 const rank=x=>{let i=aisles.indexOf(x);return i<0?999:i}
 const position=r=>{const i=db.notes.findIndex(x=>x.article===r.name);return i<0?999:i}
 const list=[...items.values()].sort((a,b)=>rank(a.section)-rank(b.section)||a.section.localeCompare(b.section)||position(a)-position(b)||a.name.localeCompare(b.name,'fr'))
 for(const r of list){
 r.label=r.name+(r.total?' · '+r.total.toLocaleString('fr-FR',{maximumFractionDigits:3})+' '+r.unit:'')+(r.unknown?(r.total?' + complément à préciser':' · quantité à préciser'):'')
 r.key=JSON.stringify([r.section,r.label])
 }
 return {list,missing,aisles,estimates,unmatched}
}
function shopping(){
 const {list,missing,aisles,estimates,unmatched}=aggregate(),extras=db.extras[week],done=db.done[week]
 const left=list.filter(r=>!done[r.key]).length
 let html='<div class="line"><span>'+left+(left===1?' article restant':' articles restants')+'</span><button class="primary" id="copy">Copier pour Notes</button></div>'
 if(unmatched.size)html+='<details class="card"><summary class="warn">'+unmatched.size+' produits hors liste · non ajoutés</summary><p>Sans correspondance dans tes rayons habituels. Ajoute-les manuellement si besoin.</p>'+[...unmatched].map(esc).join(' · ')+'</details>'
 if(estimates.size)html+='<details class="card"><summary>'+estimates.size+' compositions proposées · vérifier les quantités</summary><p>Les articles sont inclus dans la liste. Choisis un plat pour ajuster ses ingrédients et les confirmer.</p>'+[...estimates].map(i=>'<button class="tiny" onclick="edit('+i+')">'+esc(db.recipes[i].name)+'</button>').join(' ')+'</details>'
 if(missing.size)html+='<details class="card"><summary class="warn">'+missing.size+' plats sans ingrédients · liste incomplète</summary><p>Ouvre chaque fiche pour confirmer les ingrédients.</p>'+[...missing].map(i=>'<button class="tiny" onclick="edit('+i+')">'+esc(db.recipes[i].name)+'</button>').join(' ')+'</details>'
 html+='<form id="manual" class="card"><label>Ajouter aux courses<input list="usual" required id="article" placeholder="Article ou article | quantité | unité"></label><datalist id="usual">'+db.notes.map(a=>'<option value="'+esc(a.article)+'"></option>').join('')+'</datalist><div class="tools"><select id="aisle"><option value="">Rayon automatique</option>'+options(aisles)+'</select><button class="primary">Ajouter</button></div>'+extras.map((l,i)=>'<button type="button" class="tiny" onclick="db.extras[week].splice('+i+',1);save();render()">× '+esc(l.split('|')[0])+'</button>').join(' ')+'</form>'
 let text='Courses\n',last=''
 list.forEach((r,i)=>{
 if(last!==r.section){html+=(last?'</section>':'')+'<section class="card"><h3>'+esc(r.section)+'</h3>';last=r.section;text+='\n'+last+'\n'}
 html+='<label class="check '+(done[r.key]?'bought':'')+'"><input type="checkbox" data-row="'+i+'" '+(done[r.key]?'checked':'')+'>'+esc(r.label)+'</label>'
 text+='- ['+(done[r.key]?'x':' ')+'] '+r.label+'\n'
 })
 main.innerHTML+=html+(last?'</section>':'<p>Choisis tes repas ou ajoute tes articles habituels.</p>')
 $('#manual').onsubmit=e=>{e.preventDefault();let [name,q='',u='']=$('#article').value.split('|').map(x=>x.trim());if(!name)return;extras.push([name,q,u,$('#aisle').value].join('|'));save();render()}
 main.querySelectorAll('[data-row]').forEach(el=>el.onchange=()=>{done[list[el.dataset.row].key]=el.checked;save();render()})
 $('#copy').onclick=async()=>{const output=missing.size?'Liste incomplète · '+missing.size+' plats à compléter\n'+text:text
 try{await navigator.clipboard.writeText(output);say('Liste copiée · colle-la dans Notes')}catch{openBox('Copie manuelle','<textarea style="height:50vh">'+esc(output)+'</textarea>');dlg.querySelector('textarea').select()}}
}
function backup(){
 const a=document.createElement('a');a.download='a-table-'+Date.now()+'.json';a.href=URL.createObjectURL(new Blob([JSON.stringify(db)],{type:'application/json'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
}
function importer(){$('#file').click()}
function validate(d){
 const obj=x=>x&&typeof x==='object'&&!Array.isArray(x)
 const str=x=>typeof x==='string',count=x=>Number.isInteger(x)&&x>0&&x<=60
 if(d.children!==undefined&&(!Number.isInteger(d.children)||d.children<0||d.children>=d.people))throw Error()
 if(d.version!==1||!Array.isArray(d.recipes)||!d.recipes.length||!Array.isArray(d.notes)||!d.notes.every(a=>str(a.article)&&str(a.rayon))||!count(d.people)||!str(d.exclude))throw Error()
 const ids=new Set()
 for(const r of d.recipes){
 if(![r.name,r.id,r.family,r.public,r.season,r.ingredients,r.suggest??''].every(str)||!r.id||ids.has(r.id)||!count(r.base)||!Array.isArray(r.sources))throw Error()
 ids.add(r.id)
 }
 for(const k of ['weeks','extras','done'])if(!obj(d[k])||Object.keys(d[k]).some(w=>!/^\d{4}-\d\d-\d\d$/.test(w)))throw Error()
 if(!Object.values(d.extras).every(a=>Array.isArray(a)&&a.every(str))||!Object.values(d.done).every(obj))throw Error()
 for(const w of Object.values(d.weeks))if(!Array.isArray(w)||w.length!==14||w.some(s=>!count(s.n)||s.id&&!ids.has(s.id)||s.kid&&(!ids.has(s.kid)||!count(s.kids)||s.kids>=s.n)))throw Error()
 return d
}
$('#file').onchange=async e=>{
 const f=e.target.files[0];if(!f)return
 try{const imported=validate(JSON.parse(await f.text()))
 if(!confirm(imported.recipes.length+' fiches. Remplacer le catalogue, les semaines et les courses de cet appareil ? Pense à exporter avant.'))return
 db=applyAisles(migrate(imported));save();dlg.close();tab=0;offset=0;render();say('Import terminé')
 }catch{alert('Fichier invalide. Choisis une sauvegarde À table.')}finally{e.target.value=''}
}
$('#settings').onclick=()=>{
 openBox('Réglages','<form><label>Personnes par défaut<input type="number" min="1" max="60" required id="default" value="'+db.people+'"></label><label>Dont enfants par défaut<input id="children" type="number" min="0" max="59" required value="'+childrenCount(db.people)+'"></label><label>Exclure des propositions<input id="exclude" placeholder="Ex. thon, brocoli" value="'+esc(db.exclude)+'"></label><small>Filtre par mots sur les libellés et les ingrédients connus. Les portions déjà planifiées sont conservées.</small><div class="tools"><button class="primary">Appliquer</button></div></form><hr><h3>Mes données</h3><p>Stockées sur ce navigateur. Transfert manuel par fichier JSON.</p><div class="tools"><button onclick="backup()">Exporter la sauvegarde</button><button onclick="importer()">Importer un fichier</button></div>')
 dlg.querySelector('form').onsubmit=e=>{e.preventDefault();if(+$('#children').value>=+$('#default').value)return alert('Prévois au moins un adulte.');db.children=+$('#children').value;db.people=+$('#default').value;db.exclude=$('#exclude').value;for(const w of Object.values(db.weeks))for(const s of w)if(!s.id&&!s.lock)s.n=db.people;save();dlg.close();render()}
}
render()
if('serviceWorker' in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('./sw.js').catch(()=>say('Mode hors ligne indisponible'))


