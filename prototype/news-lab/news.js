// Static, reviewed stories with the same reading states as the mobile flow.
const app = document.querySelector('#app');
const viewer = document.querySelector('#photo');
const tabs = {latest:'最新', injuries:'伤停', court:'赛场', offcourt:'场外'};
const storageKey = 'swish.news-lab.saved';
const mark = name => '<i aria-hidden="true">&#'+({
  back:61743, next:61744, bookmark:61732, check:61739, play:61887,
  thread:61835, external:61719, article:61804, clock:61753
})[name]+';</i>';
const crest = team => team ? '../../assets/images/teams/'+team+'.png' : 'swish.svg';
const teamLogo = team => `<img class="crest" src="${crest(team)}" alt="">`;
const stamp = at => new Date(Date.parse(at)+8*3600000).toISOString().slice(0,16);
const day = at => stamp(at).slice(5,10).replace('-','月')+'日';
const clock = at => stamp(at).slice(11);
const when = at => `<time datetime="${at}">${day(at)} ${clock(at)}</time>`;
const source = p => `<a class="source" href="${p.url}" target="_blank" rel="noopener noreferrer">查看原文 ${mark('external')}</a>`;
let saved = [];
try {
  const stored=JSON.parse(localStorage.getItem(storageKey));
  if (Array.isArray(stored)) saved=stored.filter(id=>stories.some(p=>p.id===id));
} catch { /* Some file previews disable storage. */ }

function saveButton(p) {
  const on = saved.includes(p.id);
  return `<button class="icon save" data-save="${p.id}" aria-label="${on?'取消收藏':'收藏'}" aria-pressed="${on}">${mark(on?'check':'bookmark')}</button>`;
}

function nav(title, back, story) {
  return `<nav><a class="back" href="#${back}" aria-label="${back==='home'?'返回首页':'返回'}">${mark('back')}</a>
    <h1>${title}</h1>${story ? saveButton(story) : title==='收藏' ? '<span class="icon"></span>' :
      `<a class="icon relative" href="#saved" aria-label="查看收藏">${mark('bookmark')}${saved.length ? '<span class="saved-dot"></span>':''}</a>`}
    </nav>`;
}

function media(p,thumb=false) {
  if (!p.photos.length) return '';
  return `<div class="media${thumb?' thumb':''}">${p.photos.map((f,i)=>`
    <button aria-label="放大${f.alt}配图" data-photo="${p.id}/${i}">
      <img loading="lazy" src="${f.url}" width="${f.width}" height="${f.height}" alt="${f.alt}"></button>`).join('')}</div>`;
}

function post(p,from,index) {
  const target='#post/'+p.id+'/'+from;
  const thumb = index>0 && !p.game;
  const link = p.earlier ? ['thread','查看前情'] : p.game ? ['article','本场战报'] : null;
  const tool = p.video ? `<a href="${p.video.url}" target="_blank" rel="noopener noreferrer">${mark('play')} 相关视频 ${mark('external')}</a>` :
    link ? `<a href="${target}">${mark(link[0])} ${link[1]}</a>` :
    `<a class="minor" href="${p.url}" target="_blank" rel="noopener noreferrer">原文 ${mark('external')}</a>`;
  return `<article class="post">${teamLogo(p.team)}<div>
    <div class="author"><strong>${p.author}</strong><span class="club">${p.label}</span>
      <time datetime="${p.at}">${from==='saved'?day(p.at):clock(p.at)}</time></div>
    ${thumb&&!p.earlier ? media(p,true):''}
    <p class="copy">${link||p.video||p.photos.length ? `<a class="target" href="${target}">${p.text}</a>` : p.text}</p>
    ${!thumb?media(p):''}
    <div class="tools">${tool}${saveButton(p)}</div></div></article>`;
}

function feed(page) {
  const library=page==='saved';
  const rows=library ? saved.map(id=>stories.find(p=>p.id===id)) :
    stories.filter(p=>page==='latest'||p.section===tabs[page]);
  const menu=Object.entries(tabs).map(([key,name])=>`<a href="#${key}" ${page===key?'aria-current="page"':''}>${name}</a>`).join('');
  const head=nav(library?'收藏':'快讯',library?'latest':'home');
  const list=rows.map((p,i)=>{
    const divider=!library && (i===0?day(p.at)!=='12月16日':day(rows[i-1].at)!==day(p.at));
    return (divider?`<h2 class="group">${day(p.at)}</h2>`:'')+post(p,page,i);
  }).join('');
  return `<header>${head}${library?'':`<div class="tabs">${menu}</div>`}</header>`+
    (list||`<section class="empty">${mark('bookmark')}<h2>还没有收藏</h2>
      <p>轻点快讯右下角的书签，留到稍后阅读。</p><a href="#latest">浏览快讯</a></section>`);
}

function detail(p,from) {
  let context='';
  if (p.earlier) {
    const e=p.earlier;
    context=`<section class="extra"><h2>此前报道</h2><strong>${e.author}</strong>
      <p class="copy">${e.text}</p><div class="info">${when(e.at)}${source(e)}</div></section>`;
  } else if (p.video) {
    context=`<section class="extra"><h2>相关视频</h2>
      <a class="video" target="_blank" rel="noopener noreferrer" href="${p.video.url}">${mark('play')}
      <div>${p.video.label}<span class="stamp">ESPN · ${clock(p.video.at)}</span></div>${mark('external')}</a></section>`;
  } else if (p.game) {
    const [a,b,c,d,e,f]=p.game.line;
    context=`<section class="extra"><h2>本场战报</h2><div class="result">
      <span>${teamLogo(a)}${b}</span><b>${c} – ${d}</b><span>${e}${teamLogo(f)}</span>
      </div><p class="copy">${p.game.text}</p></section>`;
  }
  return `<header>${nav('快讯',from,p)}</header>
    <article class="detail"><div class="byline">${teamLogo(p.team)}
      <div><strong>${p.author}</strong><div class="stamp">${p.author==='ESPN'?'':'ESPN · '}${p.label}</div></div></div>
      <p class="copy">${p.detail||p.text}</p>${media(p)}
      <div class="info">${when(p.at)}${source(p)}</div>
    </article>${context}`;
}

function home() {
  const game=(a,b,time,c,d)=>`<div class="fixture"><span>${teamLogo(a)}${b}</span><b>${time}</b><span>${c}${teamLogo(d)}</span></div>`;
  const latest=stories.slice(0,3).map(p=>`<a class="homeItem" href="#post/${p.id}/home">
    <div><p>${p.lead}</p><span class="stamp">${p.author} · ${clock(p.at)}</span></div>
    ${p.photos.length&&!p.earlier?`<img src="${p.photos[0].url}" alt="${p.photos[0].alt}">`:''}</a>`).join('');
  return `<header><nav class="homeNav"><img src="swish.svg" alt=""><h1>唰数据</h1>
    <span class="stamp">12 月 16 日</span><a class="icon" href="#latest" aria-label="查看快讯">${mark('article')}</a></nav></header>
    <div class="homeBody"><h2>今日比赛</h2>${game('sa','马刺','09:00','骑士','cle')}
      ${game('den','掘金','11:00','开拓者','por')}
      <a class="homeLink" href="#latest">最新消息 ${mark('next')}</a>${latest}</div>`;
}

let current='', noticeTimer;
const offsets = new Map();
function render() {
  const path=location.hash.slice(1)||'latest';
  const [page,id,from]=path.split('/');
  const post=page==='post' && stories.find(p=>p.id===id);
  const back=Object.hasOwn(tabs,from)||['home','saved'].includes(from)?from:'latest';
  const restore=current.startsWith('post/') && current.split('/')[2]===path;
  if (current) offsets.set(current, window.scrollY);
  app.innerHTML=page==='home' ? home() : post ? detail(post,back) :
    feed(page==='saved'||Object.hasOwn(tabs,page)?page:'latest');
  document.title=(post?post.label+'快讯':app.querySelector('h1').textContent)+' · Swish Insight';
  app.focus({preventScroll:true});
  window.scrollTo(0,restore ? offsets.get(path)||0 : 0);
  current=path;
}

app.addEventListener('error',event=>{
  const image=event.target;
  if (image.tagName!=='IMG') return;
  const frame=image.closest('.media');
  if(frame) {
    image.closest('button').remove();
    if(!frame.querySelector('img')) frame.remove();
  } else if (image.closest('.homeItem')) image.remove();
},true);
app.addEventListener('click',event=>{
  const button=event.target.closest('button');
  if(!button) return;
  if(button.dataset.photo) {
    const [id,i]=button.dataset.photo.split('/');
    const photo=stories.find(p=>p.id===id).photos[i];
    const img=viewer.querySelector('img');
    img.src=photo.url;
    img.alt=photo.alt;
    viewer.querySelector('p').textContent=photo.credit;
    viewer.showModal();
  } else if (button.dataset.save) {
    const id=button.dataset.save;
    const on=!saved.includes(id);
    saved=on?[id,...saved]:saved.filter(k=>k!==id);
    let message=on?'已收藏':'已取消收藏';
    try{localStorage.setItem(storageKey,JSON.stringify(saved))}catch{if(on)message='仅保留到关闭本页'}
    if (current==='saved') {
      const y=window.scrollY;
      render();
      window.scrollTo(0,y);
    } else {
      button.innerHTML=mark(on?'check':'bookmark');
      button.setAttribute('aria-pressed',String(on));
      button.setAttribute('aria-label',on?'取消收藏':'收藏');
      const link=app.querySelector('a[href="#saved"]');
      if(link)link.innerHTML=mark('bookmark')+(saved.length?'<span class="saved-dot"></span>':'');
    }
    const notice=document.querySelector('#notice');
    clearTimeout(noticeTimer);
    notice.textContent=message;
    noticeTimer=setTimeout(()=>notice.textContent='',1200);
  }
});
viewer.addEventListener('click',()=>viewer.close());
window.addEventListener('hashchange',render);
history.scrollRestoration='manual';
render();
