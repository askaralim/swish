const { test } = require('node:test');
const assert = require('node:assert/strict');
const { selectNews } = require('./select-news.cjs');

function row(id, headline, overrides = {}) {
  return {
    source_id: 'espn_' + id,
    original_title: headline,
    original_content: headline + '.',
    original_source_url: 'https://www.espn.com/nba/story/_/id/' + id,
    translated_title: '测试快讯',
    translated_content: '测试快讯。',
    published_at: '2026-02-04T06:00:00Z',
    ...overrides,
  };
}
const run = (rows, articles = []) => selectNews({ rows }, { articles });
const bins = rows => run(rows).items.map(x => x.bucket);
const path = suffix => ({ original_source_url:'https://www.espn.com' + suffix });

test('routes previews, recaps, and videos even when the source export lacks a match', () => {
  const rows = [
    row(1,'A at B',path('/nba/preview?gameId=123')),
    row(2,'A wins',path('/nba/recap?gameId=123')),
    row(3,'A vs. B: Game Highlights',path('/video/clip/_/id/3')),
    row(4,'A wins',path('/nba/recap')),
  ];
  const { items } = run(rows);
  assert.deepEqual(items.map(i => i.bucket), ['schedule','game','video','review']);
  assert.deepEqual(items.slice(0,2).map(i => i.gameId), ['123','123']);
  assert.equal(items[2].factCheck, undefined);
});

test('keeps video leads for verification with or without a related article', () => {
  const rows = [
    row(1,'Player A under review for ankle injury'),
    row(2,'Roster update: Player A ankle injury under review'),
    row(3,'Player B ruled out',path('/video/clip/_/id/3')),
  ];
  const articles = rows.slice(0,2).map((r,i) => ({
    id:i+1, type:i ? 'HeadlineNews' : 'Media', headline:r.original_title, description:r.original_content,
    categories:[{ type:'athlete', athleteId:5, description:'Player A' }, { type:'topic', description:'fantasy' }],
  }));
  const { stats, items } = run(rows,articles);
  assert.equal(stats.matched,2);
  assert.equal(stats.videoFacts,2);
  assert.equal(items[0].bucket,'video');
  assert.equal(items[0].relatedTo,'espn_2');
  assert.equal(items[2].factCheck,true);
  assert.equal(items[2].relatedTo,undefined);
});

test('does not conflate the source channel with a byline, an incidental mention or a URL query', () => {
  const rows = [
    row(1,'New signing',{ original_author:'Associated Press' }),
    row(2,'ESPN reports...', { source_type:'twitter' }),
    row(3,'Report', { original_source_url:'https://espn.com.example.org/nba/story' }),
    row(4,'Report', { original_source_url:'https://example.org/?to=espn.com' }),
    row(5,'Report',path('/nfl/story/_/id/5')),
    row(6,'News',path('/nba/story/_/id/6?next=/fantasy/basketball/')),
    row(7,'News',path('/nba/story/_/id/8')),
  ];
  assert.deepEqual(bins(rows), ['main','review','review','review','review','main','review']);
  assert.equal(run(rows).items[1].source_type,'twitter');
});

test('filters promotional bets and fantasy but retains news about betting and draft picks', () => {
  const rows = [
    row(1,'Risers and fallers',path('/fantasy/basketball/story/_/id/1')),
    row(2,'NBA best bets for today'),
    row(3,'NBA investigates illegal betting'),
    row(4,'Against the odds, a team wins'),
    row(5,'No. 1 draft pick returns'),
    row(6,'Video review overturns call'),
    row(7,'NBA draft lottery: Projections and odds'),
    row(8,'New player rankings'),
    row(9,'Every player eligible for a trade'),
    row(10,'All-Star tips off', {original_content:'Here is the complete schedule. See who else joins the list.'}),
  ];
  assert.deepEqual(bins(rows), ['fantasy','fantasy','main','main','main','main','review','review','review','review']);
});

test('keeps short facts, reversals and later developments but not repeated copies', () => {
  const rows = [
    row(1,'Smith out'),
    row(2,'Smith OUT!', {published_at:'2026-02-04T05:00:00Z',original_content:'Smith out'}),
    row(3,'Smith cleared'),
    row(4,'Smith out', {original_content:'Smith out. He will be reviewed on Friday.'}),
    row(5,'Smith out', {published_at:'2026-02-01T04:00:00Z'}),
    row(6,'Smith out at least 2 weeks',{original_content:'At least the next 10-14 days.'}),
    row(7,'Smith not out'),
  ];
  const result = run(rows);
  assert.deepEqual(result,run([...rows].reverse()));
  const index = Object.fromEntries(result.items.map(i => [i.source_id,i]));
  assert.equal(result.stats.counts.main,5);
  assert.equal(index.espn_1.compact,true);
  assert.equal(index.espn_2.relatedTo,'espn_1');
  assert.equal(index.espn_2.bucket,'duplicate');
  assert.equal(index.espn_6.bucket,'review');
  assert.equal(index.espn_4.bucket,'main');
});

test('flags changed originals separately and does not leak source text or URLs', () => {
  const row1 = row(1,'Coach dismissed');
  const result = run([row1], [{ id:1, type:'HeadlineNews', headline:'Coach reinstated', description:'After review' }]);
  assert.equal(result.stats.changed,1);
  assert.equal(result.items[0].sourceChanged,true);
  assert.doesNotMatch(JSON.stringify(result), /https:|Coach /);
});

test('checks event identities and never drops a single-line update just for its length', () => {
  const rows = [
    row(1,'Player cleared',{ original_content:null, translated_content:null }),
    row(2,'A at B',path('/nba/preview?gameId=123')),
    row(3,'A wins',path('/nba/recap?gameId=123')),
    row(4,'Smith out',{ translated_title:'球员缺阵', translated_content:'The player is out' }),
  ];
  const { items } = run(rows, [
    { id:2, type:'Preview', categories:[{type:'event',event:{league:'nba',id:124}}] },
    { id:3, type:'Preview' },
  ]);
  assert.deepEqual(items.map(i => i.bucket), ['main','review','review','review']);
  assert.equal(items[0].compact,true);
});

test('ignores clip posters, generated score tiles, duplicate photos and false source domains', () => {
  const photo = {type:'header',credit:'Photographer',width:600,height:400,url:'https://a.espncdn.com/photo/2026/test.jpg'};
  const {stats,items}=run([row(1,'Injury report'),row(2,'Team signs player')], [
    {id:1,images:[photo,photo,{...photo,type:'Media'},{...photo,credit:null}]},
    {id:2,images:[{...photo,type:'stitcher'},{...photo,url:'https://a.espncdn.com.other.example/photo/test.jpg'}]},
  ]);
  assert.equal(stats.withImages,2);
  assert.equal(stats.withPhotos,1);
  assert.deepEqual(items.map(i=>i.photoCount),[1,0]);
  assert.doesNotMatch(JSON.stringify(items),/https:/);
});
