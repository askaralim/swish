// Offline replay. Inputs are read-only exports, never fetched by the selector.
const { readFileSync } = require('node:fs');

const buckets = ['main', 'schedule', 'game', 'review', 'video', 'fantasy', 'duplicate'];
const normalize = text => (text || '').normalize('NFKC').trim().toLowerCase()
  .replace(/[’‘]/g, "'").replace(/[–—]/g, '-').replace(/\s+/g, ' ').replace(/[。.！!？?]+$/, '');
const timestamp = row => Date.parse(row.published_at) || 0;
const withinDay = (a,b) => timestamp(a) && timestamp(b) && Math.abs(timestamp(a)-timestamp(b)) <= 86400000;
const id = value => /^[1-9]\d*$/.test(String(value)) ? String(value) : null;

function classify(row, article) {
  const source_id = row.source_id || '';
  const title = row.original_title || '';
  const body = row.original_content || '';
  const source_type = row.source_type || source_id.split('_')[0] || 'unknown';
  const item = { source_id, source_type };
  const route = (bucket, reason) => ({ ...item, bucket, reason });
  if (source_type !== 'espn' || !/^espn_\d+$/.test(source_id)) return route('review', '来源需确认');
  const href = row.original_source_url || article?.links?.web?.href;
  let url;
  try { url = new URL(href); } catch { return route('review', '缺少可靠来源链接'); }
  if (!/^https?:$/.test(url.protocol) || !/(^|\.)espn\.com$/i.test(url.hostname)) return route('review', '来源域名不符');
  const path = url.pathname.toLowerCase();
  const type = article?.type;
  const linkedId = path.match(/\/_\/id\/(\d+)/)?.[1];
  if (linkedId && 'espn_' + linkedId !== source_id) return route('review', '链接与稿件编号不符');
  const event = article?.categories?.find(c => c.type === 'event' && c.event?.league === 'nba');
  const eventId = id(event?.eventId || event?.event?.id);
  const gameId = id(url.searchParams.get('gameId'));
  if (gameId && eventId && gameId !== eventId) return route('review', '比赛编号冲突');
  if (gameId || eventId) item.gameId = gameId || eventId;

  // A media clip may also be tagged "fantasy". Never use a secondary topic as its format.
  if (/^\/(?:nba\/)?video(?:\/|$)/.test(path) || ['Media','Video'].includes(type)) {
    if (/\b(?:review|injury|report|sources|suspended|signs|trade|ruled out|out for|diagnosed|returns?)\b/i.test(title + ' ' + body)) {
      item.factCheck = true;
      return route('video', '视频含消息线索，核对文字来源');
    }
    return route('video', /\bhighlights\b/i.test(title) ? '比赛集锦' : '视频或口播');
  }
  if (/^\/(?:fantasy|sports-betting|betting)\//.test(path) ||
      /\b(?:fantasy (?:basketball|hoops|adds|streamers)|bets? to make|best bets|betting (?:picks|tips|preview)|player props|over\/under)\b/i.test(title)) {
    return route('fantasy', '梦幻篮球或投注推荐');
  }
  const section = path.match(/^\/nba\/(preview|recap|story)(?:\/|$)/)?.[1];
  if (!section) return route('review', '跨项目或栏目待核实');
  const preview = section === 'preview' || type === 'Preview';
  const recap = section === 'recap' || type === 'Recap';
  if (preview || recap) {
    if ((preview && recap) || !item.gameId) return route('review', '比赛归属待核实');
    return preview ? route('schedule', '赛前对阵') : route('game', '赛后战报');
  }
  if (!normalize(title) && !normalize(body)) return route('review', '原文缺失');
  if (/\b(?:rankings|projections|all time|season preview|all 30 teams|every player|nba buzz|how to watch)\b|^how\b/i.test(title) ||
      /\b(?:see who else|here are the details|here.s a look|news, rumblings and analysis)\b/i.test(body) ||
      article?.categories?.some(c => c.type === 'topic' && c.description === 'seo explainer')) {
    return route('review', '榜单、专题或摘要缺少正文');
  }
  const weeks = title.match(/\bat least (\d+) weeks?\b/i);
  const days = body.match(/\b(\d+)[–-](\d+) days?\b/i);
  if (weeks && days && Number(weeks[1])*7 !== Number(days[1])) return route('review', '标题与摘要的伤停下限不同');
  if (!/[\u3400-\u9fff]/.test(row.translated_content || row.translated_title || '')) return route('review', '缺少中文译文');
  if (!row.translated_content || !row.translated_title || normalize(row.translated_title) === normalize(row.translated_content)) item.compact = true;
  return route('main', item.compact ? '单句快讯' : '独立文字消息');
}

// Inspect photo metadata only. A matching URL does not establish reuse rights.
function editorialPhotos(images) {
  const usable = new Set();
  for (const image of Array.isArray(images) ? images : []) {
    if (image?.type !== 'header' || typeof image.credit !== 'string' || !image.credit.trim() || !(image.width >= 480 && image.height >= 240)) continue;
    let url;
    try { url = new URL(image.url); } catch { continue; }
    if (url.origin === 'https://a.espncdn.com' && !url.username && !url.password &&
        /^\/photo\/.+\.(?:jpe?g|png|webp)$/i.test(url.pathname)) usable.add(url.href);
  }
  return usable.size;
}

function selectNews({ rows }, { articles = [] } = {}) {
  const sources = new Map(articles.map(a => ['espn_' + a.id, a]));
  const ordered = [...rows].sort((a,b) => timestamp(b)-timestamp(a) || String(a.source_id).localeCompare(String(b.source_id), 'en', {numeric:true}));
  const counts = Object.fromEntries(buckets.map(b => [b,0]));
  const stats = { total: rows.length, inferredSource: rows.filter(r => !r.source_type).length, matched: 0, withImages: 0, withPhotos: 0, changed: 0, videoFacts: 0, counts };
  const kept = new Map();
  const items = ordered.map(row => {
    const source = sources.get(row.source_id);
    const item = classify(row, source);
    if (source) {
      stats.matched++;
      if (source.images?.length) stats.withImages++;
      item.photoCount = editorialPhotos(source.images);
      if (item.photoCount) stats.withPhotos++;
      if ((source.headline && source.headline !== row.original_title) || (source.description && source.description !== row.original_content)) {
        item.sourceChanged = true;
        stats.changed++;
      }
    }
    if (item.factCheck) stats.videoFacts++;
    // Preserve updates, denials and new numbers. A shared player, team or game alone is not a duplicate.
    if (item.bucket === 'main') {
      const key = JSON.stringify([normalize(row.original_title), normalize(row.original_content)]);
      const prior = kept.get(key);
      if (prior && withinDay(prior,row)) {
        item.bucket = 'duplicate';
        item.relatedTo = prior.source_id;
        item.reason = '24 小时内原文标题和摘要重复';
      } else kept.set(key,row);
    }
    counts[item.bucket]++;
    return item;
  });
  // Point editors to a possible text version, without treating that link as verified.
  const athletes = item => sources.get(item.source_id)?.categories?.filter(c => c.type === 'athlete' && c.athleteId) || [];
  const words = index => normalize(ordered[index].original_title).match(/[a-z]{4,}/g) || [];
  items.forEach((item,i) => {
    if (!item.factCheck) return;
    const subjects = athletes(item);
    const related = items.find((other,j) => other.bucket === 'main' && withinDay(ordered[i],ordered[j]) &&
      athletes(other).some(a => subjects.some(b => a.athleteId === b.athleteId)) &&
      new Set(words(i).filter(w => words(j).includes(w) && !subjects.some(a => normalize(a.description).includes(w)))).size >= 2);
    if (related) item.relatedTo = related.source_id;
  });
  return { stats, items };
}

if (require.main === module) {
  const [snapshot, source] = process.argv.slice(2);
  const read = file => JSON.parse(readFileSync(file,'utf8'));
  console.log(JSON.stringify(selectNews(read(snapshot), source && read(source))));
}
module.exports = { selectNews };
