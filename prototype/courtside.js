
const paths={
  home:'M3 10 12 3l9 7v11h-6v-7H9v7H3Z',
  ball:'M3 7q9 0 14 14M6 4q3 9 15 12M5 19 19 5M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0',
  rank:'M4 20V9h5v11M9 20V4h6v16M15 20V12h5v8M2 20h20',
  star:'m12 2 3 6.5 7 .9-5.2 5 .99 7L12 18l-6 3.4 1-7-5-5 7-.9Z',
  back:'M19 12H4m7-7-7 7 7 7',arrow:'M5 12h14m-7-7 7 7-7 7',up:'M5 19 19 5M6 5h13v13',
  share:'M12 15V2m-5 5 5-5 5 5M5 11H3v10h18V11h-2',next:'m9 6 6 6-6 6'
}
const icon=(k,fill=false)=>`<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24"><path d="${paths[k]}" fill="${fill?'currentColor':'none'}" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>`
const zh='文班亚马 祖巴茨 阿库夫 阿门·汤普森 塔图姆 内史密斯 亚历山大 巴恩斯 马拉 科林斯'.split(' ')
const aliases={4396907:'加兰',5107199:'詹金斯',3064514:'兰德尔',4683750:'霍金斯',4278104:'小波特'}
const notes=['只差两次助攻就拿下三双，抢断和盖帽各有三次。','20 投 13 中，摘下 16 个篮板，全场只失误一次。','三分线外 10 投 7 中，独得全队近三分之一的分数。','19 次出手拿下 31 分，一次失误都没有。','自己投进 5 记三分，还送出 11 次助攻。','三分 8 投 6 中，罚球线上再添 10 分。','19 投 13 中，全场只出手一次三分。','投篮手感一般，靠 14 个篮板和 6 次助攻撑起进攻。','拿到两双，还在篮下送出 4 次封盖。','离两双只差一个篮板，另有两次抢断、两次盖帽。']
players.forEach((p,i)=>{p.cn=zh[i]||aliases[p.id]||p.name;p.note=notes[i]})
const byId=id=>players.find(p=>p.id===id)
const names=t=>teams[t].name
const roster=t=>players.filter(p=>p.t===t)
const indexOfTeam=t=>games.findIndex(g=>g.includes(t))
const teamAsset=t=>`../assets/images/teams/${t.toLowerCase()}.png`
const logo=t=>`<img src="${teamAsset(t)}" alt="">`
const summary=p=>`${p.points} 分　${p.rebounds} 板　${p.assists} 助`
const word='<span class="word">SWISH<i>.</i></span>'
const btn=(key,body,cls='',label='')=>`<button data-go="${key}" class="${cls}" ${label?`aria-label="${label}"`:''}>${body}</button>`
const title=(s,r='')=>`<div class="title"><h2>${s}</h2><span class="chip">${r}</span></div>`
const tabs=(arr,active,key)=>`<div class="strip">${arr.map((s,i)=>btn(key+i,s,+active===i?'on':'')).join('')}</div>`
const root=document.querySelector('main')
let favorites=[]
try{favorites=JSON.parse(localStorage.getItem('swish.issue.favs')||'[]')}catch{}
const fav=k=>btn('fav/'+k,icon('star',favorites.includes(k)),favorites.includes(k)?'red':'',favorites.includes(k)?'取消关注':'关注')
const header=(text,right='')=>`<header>${btn('back',icon('back'),'','返回')}<b>${text}</b>${right||'<span style="width:36px"></span>'}</header>`
const sections={home:'比赛日',ball:'球队',rank:'球员',star:'关注'}
const nav=active=>`<nav>${Object.entries(sections).map(([k,v])=>btn(k,icon(k)+v,active===k?'active':'')).join('')}</nav>`
const score=(i,first)=>{
  const [a,b]=first===games[i][1]?[...games[i]].reverse():games[i],x=teams[a],y=teams[b]
  return btn('game/'+i,`<span class="flex">${logo(a)}${x.name}</span><span class="center"><span class="num">${x.score} – ${y.score}</span><small class="${i===0?'red':''}">${i===0?'加时完场':'完场'}</small></span><span class="flex">${y.name}${logo(b)}</span>`,'row score')
}
const person=(p,rank='',note=false)=>`<div class="row">
  ${rank?`<span class="rank num">${rank}</span>`:logo(p.t)}
  ${btn('player/'+p.id,`<div class="name">${p.cn}</div><div class="stat">${names(p.t)} · ${summary(p)}</div>${note&&p.note?`<div class="note">${p.note}</div>`:''}`,'grow')}
  ${season[p.id]?btn('pick/'+p.id,'对比','mini'):btn('player/'+p.id,icon('next'),'icon','看单场')}
</div>`
const home=()=>`<header>${word}<div class="chip">2026 年 12 月 14 日　周一</div></header>
  ${btn('game/0',`${logo('SA')}<span class="label">今日回看</span>${icon('up')}
  <h1>半场落后 18 分，马刺加时逆转</h1><p>文班亚马　46 分 · 15 篮板 · 8 助攻</p>`,'cover')}
  ${title('今日比赛','6 场完赛　·　客队在左')}${games.map((_,i)=>score(i)).join('')}
  ${title('今日之星','单场 GIS 前十')}${players.slice(0,10).map((p,i)=>person(p,i+1,true)).join('')}
  ${btn('rank','看全部 129 名球员 '+icon('arrow'),'pill')}`
const comeback=[
  '快船一节拿了 36 分，马刺只有 15 分。两队之间差了整整 21 分。',
  '马刺终于赢了一节。追回 3 分，半场仍落后 18 分。',
  '这一节轮到快船只拿 15 分。马刺追回 11 分，差距回到个位数。',
  '马刺把最后 7 分也追了回来。打了四节，两队回到同一起点。',
  '加时五分钟，马刺 14 比 9。半场落后 18 分，终场赢了 5 分。'
]
const stories=[
  '马刺下半场追回 18 分。快船撑到了加时，最后五分钟只拿到 9 分。',
  '半场还差 8 分，凯尔特人第三节轰下 44 分，一节就把比分翻了过来。',
  '猛龙带着 3 分优势进入末节，雷霆用一节 31 比 22 把胜利留在主场。',
  '首节落后 1 分的步行者，第二节一口气拿下 41 分。活塞没能追回来。',
  '火箭第三节拿到 36 分，最后一节却只得到一半。公牛守住了主场。',
  '鹈鹕第二节净胜 14 分。整个下半场，国王只追回两分。'
]
function game(n,selected,mode=0){
  const [a,b]=games[n],x=teams[a],y=teams[b],len=x.q.length
  const i=Number(selected??(n==='0'?2:len-1))
  const total=(t,j)=>t.q.slice(0,j+1).reduce((s,v)=>s+v,0)
  const diff=y.q.map((_,j)=>total(y,j)-total(x,j))
  const periods=['首节','次节','第三节','末节','加时'].slice(0,len)
  const lead=(v)=>v===0?'战平':v>0?`领先 ${v} 分`:`落后 ${-v} 分`
  const side=t=>btn('team/'+t,logo(t)+names(t),'teamline')
  const prefix=`game/${n}/${i}/`
  const bars=diff.map((d,j)=>{
    const h=Math.abs(d)*51/Math.max(...diff.map(Math.abs),1),dir=d>=0?'bottom':'top'
    return btn(`game/${n}/${j}/0`,`<i style="${dir}:50%;height:${h}px"></i><b style="${dir}:calc(50% + ${h}px)">${d>0?'+':''}${d}</b>`,i===j?'sel':'',periods[j]+lead(d))
  }).join('')
  const list=t=>[...roster(t)].sort((a,b)=>b.points-a.points).map(p=>person(p)).join('')
  const hero=roster('SA')[0]
  return header('12 月 14 日　·　常规赛')+
  `<div class="flex">${side(a)}<div class="center"><div class="num" style="font-size:33px">${x.score} – ${y.score}</div><small>${len===5?'加时完场':'完场'}</small></div>${side(b)}</div>`+
  tabs(['回看',x.name+'统计',y.name+'统计'],mode,prefix)+
  (+mode?list(+mode===1?a:b):`<div class="band">
    <div class="flex"><b>${y.name} · 节末分差</b><small>左右滑动或点选节次</small></div>
    <div class="period" style="grid-template-columns:repeat(${len},1fr)">${bars}</div>
    ${tabs(periods,i,`game/${n}/`)}
    <h3>${periods[i]}结束，${y.name}${lead(diff[i])}</h3>
    <small>单节 ${x.q[i]} – ${y.q[i]}　 /　累计 ${total(x,i)} – ${total(y,i)}　·　${x.name}在左</small>
  </div><p class="quote">${n==='0'?comeback[i]:stories[n]}</p>
  ${n==='0'?btn('player/'+hero.id,`<div class="flex"><strong>文班亚马 · 查看本场表现</strong>${icon('arrow')}</div>`,'pill hot'):''}
  ${title('两队焦点','各队单场 GIS 最高')}${[a,b].map(t=>person(roster(t)[0],'',true)).join('')}
  ${btn('game/'+((+n+1)%6),`下一场　${games[(+n+1)%6].map(names).join(' × ')} ${icon('arrow')}`,'pill pale')}`)
}


const recent=[
  ['12/03','猛龙',109,120,34],['12/05','独行侠',129,122,40],['12/09','灰熊',109,91,35],['12/12','凯尔特人',84,94,30],['12/14','快船',111,106,46]
]
function trend(i,team){
  const [date,opp,a,b,v]=recent[i]
  const pick=team?'team/SA/':'player/5104157/'
  return title(team?'近 5 场 · 3 胜 2 负':'近 5 场 · 场均 37 分',team?'本队在前':'比本季高 4.8 分')+
    `<div class="bars">${recent.map((r,j)=>btn(pick+j,`${team?(r[2]>r[3]?'胜':'负'):r[4]}<i style="height:${team?Math.abs(r[2]-r[3])*5:r[4]*2}px"></i>${r[1]}`,j===+i?'on':'')).join('')}</div>
    <div class="row"><b>${date}　马刺 ${a} – ${b} ${opp}</b><span class="red">${team?`净${a>b?'胜':'负'} ${Math.abs(a-b)}`:`${v} 分`}</span></div>`
}
const metricNames=['出场','分钟','得分','篮板','助攻','抢断','盖帽','失误','投篮命中率','场均出手']
const unit=(i,v)=>i===8?v+'%':v
const headline=(p,s)=>s?`<p class="quote">本季场均 ${s[2]} 分。今天${p.points===+s[2]?'与场均持平':(p.points>s[2]?'多拿了':'少了')+Number(Math.abs(p.points-s[2]).toFixed(1))+' 分'}。</p>`:''
function lines(p){
  const primary=[['得分',p.points],['篮板',p.rebounds],['助攻',p.assists]]
  const other=[['分钟',p.min],['抢断',p.steals],['盖帽',p.blocks],['失误',p.turnovers],['犯规',p.fouls],['正负值',p.pm]]
  const shooting=['fieldGoals','threePointers','freeThrows'].map((k,j)=>{
    const [made,attempts]=p[k].split('-').map(Number)
    return [['投篮','三分','罚球'][j],made+' / '+attempts,attempts?(made*100/attempts).toFixed(1)+'%':'无出手']
  })
  return {primary,other,shooting}
}
function player(id,i=4){
  const p=byId(id),s=season[id],w=p===players[0]
  const {primary,other,shooting}=lines(p)
  const stats=group=>group.map(([label,v])=>`<div><b>${v}</b><small>${label}</small></div>`).join('')
  return header('单场表现',fav(id))+`
    <div class="spread identity">
      ${btn('team/'+p.t,logo(p.t),'badge',names(p.t))}
      <div class="grow"><h1>${p.cn}</h1>${p.name!==p.cn?`<small>${p.name}</small>`:''}
        ${btn('team/'+p.t,names(p.t)+'　#'+p.jersey+' · '+(p.starter?'首发':'替补')+' ›','muted')}
      </div><div class="num gis red">${p.gis}<small>GIS</small></div>
    </div>
    <div class="metrics primary">${stats(primary)}</div>
    <div class="metrics">${stats(other)}</div>
    <div class="metrics shots">${shooting.map(([label,line,pct])=>`<div><small>${label}</small><b>${line}</b><small>${pct}</small></div>`).join('')}</div>
    <div class="split"><span>前场篮板 <b>${p.oreb}</b>　后场篮板 <b>${p.dreb}</b></span><span>12 月 14 日</span></div>
    <div class="actions">${btn('poster/'+id,icon('share')+' 分享表现')}${s?btn('pick/'+id,'赛季对比','pale'):''}</div>
    ${score(indexOfTeam(p.t))}
    ${headline(p,s)}${p.note?`<p>${p.note}</p>`:''}
    ${w?trend(i,false):''}
    ${s?`<details><summary>2026–27 常规赛 · 场均</summary>${s.map((v,k)=>`<div class="row">${metricNames[k]}<b>${unit(k,v)}</b></div>`).join('')}</details>`:''}`
}
function team(t,i=4){
  const a=teams[t],sa=t==='SA'
  return header('球队',fav(t))+`<div class="flex"><div><b>${a.city}</b><h1>${a.name}</h1><small>${a.record}</small></div><div>${logo(t).replace('<img','<img style="width:92px;height:92px"')}</div></div>`+
    (sa?`<div class="quote"><small>下一场　·　12/16　09:00</small>客场挑战骑士<p class="muted">次日 08:30 再战猛龙，连续两个客场。</p></div>${trend(i,true)}`:'')+
    title('本场回看','本队在前')+score(indexOfTeam(t),t)+title('球员表现','按本场 GIS 排列')+roster(t).map(p=>person(p)).join('')
}
function pick(id,replace='R',team=''){
  const options=players.filter(p=>p.id!==id&&season[p.id])
  const dest=p=>replace==='L'?`vs/${p.id}/${id}`:`vs/${id}/${p.id}`
  const option=p=>btn(dest(p),`${logo(p.t)}<div class="grow"><b>${p.cn}</b><small>${names(p.t)} · 场均 ${season[p.id][2]} 分</small></div>${icon('next')}`,'row')
  const clubs=Object.keys(teams).filter(t=>options.some(p=>p.t===t))
  return header('选择对比球员')+`<h2>谁和${byId(id).cn}比？</h2><small>2026–27 常规赛 · 本期收录 15 人</small><br>
    <input type="search" placeholder="搜索中英文姓名或球队" aria-label="搜索球员">
    <div id="results" hidden>${options.map(p=>`<div data-search="${p.cn} ${p.name} ${names(p.t)} ${p.t}">${option(p)}</div>`).join('')}<p hidden>本期未收录这名球员</p></div>
    <div id="choices">${team?title(names(team),btn(`pick/${id}/${replace}`,'重新选队','mini'))+options.filter(p=>p.t===team).map(option).join(''):
    title('今日焦点')+options.slice(0,3).map(option).join('')+title('从球队里选')+clubs.map(t=>btn(`pick/${id}/${replace}/${t}`,logo(t)+`<b class="grow">${names(t)}</b>`+icon('next'),'row')).join('')}</div>`
}
function vs(a,b,mode=0){
  const x=season[a],y=season[b],p=byId(a),q=byId(b)
  const side=(who,other,which)=>btn(`pick/${other}/${which}`,`${logo(who.t)}<b>${who.cn} ↻</b><small>${names(who.t)} · ${season[who.id][0]} 场</small>`)
  const difference=k=>`${Number(Math.abs(x[k]-y[k]).toFixed(1))}`
  const high=k=>+x[k]>+y[k]?p:q
  return header('赛季对比')+`<div class="center chip">2026–27　 /　 常规赛场均</div>
  <div class="match" style="grid-template-columns:1fr 30px 1fr;margin:20px 0">${side(p,b,'L')}<span class="num">vs</span>${side(q,a,'R')}</div>
  <div class="band"><div class="story">${+x[2]===+y[2]?'两人场均得分相同':high(2).cn+'场均多得 '+difference(2)+' 分'}。</div><small>${+x[8]===+y[8]?'两人投篮命中率相同':high(8).cn+'投篮命中率高 '+difference(8)+' 个百分点'}。<br>场均出手　${p.cn} ${x[9]} 次，${q.cn} ${y[9]} 次。</small></div>
  ${tabs(['主要数据','看差距'],mode,`vs/${a}/${b}/`)}
  ${[2,3,4,8,9,6,5,7,1].map(k=>`<div class="row match"><b class="num">${unit(k,x[k])}</b><div>${metricNames[k]}${+mode?`<small class="red">${+x[k]===+y[k]?'持平':(+x[k]>+y[k]?'左侧':'右侧')+' +'+difference(k)+(k===8?' 个百分点':'')}</small>`:''}</div><b class="num">${unit(k,y[k])}</b></div>`).join('')}
  <div class="actions">${btn('player/'+a,p.cn,'pale')}${btn('player/'+b,q.cn,'pale')}</div>`
}
function rank(i=0){
  const key=['gis','points','rebounds','assists'][i]
  const ordered=players.slice().sort((a,b)=>b[key]-a[key])
  return `<h1 class="sheet">当日表现</h1><small>12 月 14 日 · 129 名出场球员</small>`+tabs(['GIS','得分','篮板','助攻'],i,'rank/')+
  ordered.map((p,j)=>`<div class="row"><span class="muted">${j+1}</span>${btn('player/'+p.id,`<b>${p.cn}</b><small>${names(p.t)} · ${summary(p)}</small>`,'grow')}<b class="num">${p[key]}</b>${season[p.id]?btn('pick/'+p.id,'对比','mini'):''}</div>`).join('')
}
function ball(){
  return `<h1 class="sheet">今日出战</h1><small>12 月 14 日 · 12 支球队</small>`+games.map(g=>`<div class="lineup">${g.map(t=>btn('team/'+t,`${logo(t)}<h3>${names(t)}</h3><small>${teams[t].record}</small>`)).join('')}</div>`).join('')
}
function star(){
  const saved=players.filter(p=>favorites.includes(p.id)),clubs=Object.keys(teams).filter(t=>favorites.includes(t))
  const ids=[...new Set([...clubs,...saved.map(p=>p.t)].map(indexOfTeam))]
  return `<h1 class="sheet">我的关注</h1><small>本期 · 仅保存在本机</small>`+
    (ids.length?title('相关比赛')+ids.map(score).join('')+clubs.map(t=>btn('team/'+t,logo(t)+`<b class="grow">${names(t)}　${teams[t].record}</b>`+icon('next'),'row')).join('')+saved.map(p=>person(p)).join(''):
    `<p class="quote">今天，想跟着谁看球？</p><div class="actions">${btn('ball','选择主队')}${btn('player/5104157','看看文班','pale')}</div><small>点球队或球员页右上角的星星，比赛和表现就会留在这里。</small>`)
}


function poster(id){
  return header('表现海报')+`<canvas width="1080" height="1350" aria-label="${byId(id).cn} ${summary(byId(id))}"></canvas>
  <div class="actions"><a id="save" download="Swish-1214-${id}.png">生成中…</a>${navigator.share?btn('share/'+id,icon('share')+' 分享','hot'):''}</div><small id="status">4∶5　·　1080 × 1350</small>`
}
let exportFile
async function draw(id){
  const canvas=document.querySelector('canvas'),ctx=canvas.getContext('2d'),p=byId(id),[a,b]=games[indexOfTeam(p.t)]
  const light='#f4f5f6',soft='#aeb1b8',accent='#ffa467'
  const text=(line,x,y,size,color=light,align='left',weight='700',width=950)=>{
    ctx.fillStyle=color
    ctx.font=`${weight} ${size}px "Helvetica Neue", Arial, sans-serif`
    ctx.textAlign=align
    ctx.fillText(line,x,y,width)
  }
  const rule=y=>{
    ctx.fillStyle='#373a40'
    ctx.fillRect(60,y,960,2)
  }
  exportFile=null
  ctx.fillStyle='#111316'
  ctx.fillRect(0,0,1080,1350)
  text('SWISH.',60,105,63,light,'left','italic 900')
  text('2026.12.14',1020,99,37,soft,'right')
  rule(148)
  const teamLogo=new Image()
  teamLogo.src=teamAsset(p.t)
  try{
    await teamLogo.decode()
    if(location.protocol!=='file:'||teamLogo.src.startsWith('data:'))ctx.drawImage(teamLogo,50,193,150,150)
    else text(p.t,60,290,50)
  }catch{text(p.t,60,290,50)}
  text(p.cn,227,265,76,light,'left','800',554)
  text(`${names(p.t)}   #${p.jersey}   ·   ${p.starter?'首发':'替补'}   ·   ${p.min} 分钟`,229,332,36,soft,'left','500')
  text(p.gis,1020,265,78,accent,'right')
  text('GIS',1020,330,36,soft,'right')
  const {primary,other,shooting}=lines(p)
  primary.forEach(([label,v],j)=>{
    text(v,220+j*320,537,149,light,'center','800')
    text(label,220+j*320,604,40,soft,'center','500')
  })
  rule(666)
  other.slice(1).forEach(([label,v],j)=>{
    text(v,156+j*192,774,64,light,'center')
    text(label,156+j*192,835,37,soft,'center','500')
  })
  ctx.fillStyle='#1e2126'
  ctx.fillRect(60,893,960,225)
  shooting.forEach(([label,v,pct],j)=>{
    const x=220+j*320
    text(label,x,953,37,soft,'center','500')
    text(v,x,1027,57,light,'center')
    text(pct,x,1087,40,soft,'center','500')
  })
  text(`前场篮板  ${p.oreb}      后场篮板  ${p.dreb}`,540,1190,37,soft,'center','500')
  rule(1232)
  text(`${names(a)}  ${teams[a].score}   –   ${teams[b].score}  ${names(b)}`,60,1310,46)
  text(teams[a].q.length>4?'加时完场':'完场',1020,1310,39,soft,'right')
  const save=document.getElementById('save')
  if(!canvas.isConnected)return
  canvas.toBlob(blob=>{
    if(!canvas.isConnected)return
    exportFile=new File([blob],save.download,{type:'image/png'})
    save.href=URL.createObjectURL(blob)
    save.textContent='下载图片'
  })
}
const views={home,game,player,team,pick,vs,ball,rank,star,poster}
const stack=[{route:'home',y:0}]
function show(y=0){
  const save=document.getElementById('save')
  if(save?.href)URL.revokeObjectURL(save.href)
  const [page,...args]=stack.at(-1).route.split('/')
  root.innerHTML=`<section>${views[page](...args)}</section>`+(sections[page]?nav(page):'')
  if(page==='poster')draw(...args)
  window.scrollTo(0,y)
}
function back(){
  if(stack.length>1)stack.pop()
  show(stack.at(-1).y)
}
root.oninput=e=>{
  if(e.target.type!=='search')return
  const term=e.target.value.trim().toLowerCase(),results=document.querySelector('#results')
  document.querySelector('#choices').hidden=!!term
  results.hidden=!term
  const rows=[...results.querySelectorAll('[data-search]')]
  rows.forEach(el=>el.hidden=!el.dataset.search.toLowerCase().includes(term))
  results.querySelector('p').hidden=rows.some(el=>!el.hidden)
}
root.onclick=async e=>{
  const route=e.target.closest('button')?.dataset.go
  if(!route)return
  const [page,id]=route.split('/')
  const prev=stack.at(-1),[last,old]=prev.route.split('/')
  if(page==='back')return back()
  if(page==='fav'){
    favorites=favorites.includes(id)?favorites.filter(v=>v!==id):[...favorites,id]
    try{localStorage.setItem('swish.issue.favs',JSON.stringify(favorites))}catch{}
    e.target.closest('button').outerHTML=fav(id)
    return
  }
  if(page==='share'){
    const status=document.querySelector('#status')
    if(!exportFile||!navigator.canShare?.({files:[exportFile]})){status.textContent='请先下载图片，再从相册分享。';return}
    try{await navigator.share({files:[exportFile],title:byId(id).cn})}catch(err){if(err.name!=='AbortError')status.textContent='分享未完成，可以先下载图片。'}
    return
  }
  const same=page===last&&(old===id||page==='rank')
  if(same){
    prev.route=route
    show(page==='rank'?0:scrollY)
  }else{
    prev.y=scrollY
    if(sections[page])stack.length=0
    if(last==='pick'&&page==='vs'){
      while(stack.at(-1)?.route.startsWith('pick/'))stack.pop()
      if(stack.at(-1)?.route.startsWith('vs/'))stack.pop()
    }
    stack.push({route,y:0})
    show()
  }
}
let start
root.addEventListener('touchstart',e=>{
  start=e.target.closest('.band .period, .band .strip')&&e.touches.length===1?e.touches[0]:null
},{passive:true})
root.addEventListener('touchend',e=>{
  if(!start)return
  const dx=e.changedTouches[0].clientX-start.clientX,dy=e.changedTouches[0].clientY-start.clientY
  start=null
  if(Math.abs(dx)<40||Math.abs(dy)>Math.abs(dx)/2)return
  const active=root.querySelector('.period .sel')
  if(active)(dx<0?active.nextElementSibling:active.previousElementSibling)?.click()
},{passive:true})
window.addEventListener('keydown',e=>{if(e.key==='Escape')back()})
show()
