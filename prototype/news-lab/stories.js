// Editorial mock based on the 2026-12-16 snapshot. Linked media stays at the source.
const stories = [
  {
    "id": "50791460",
    "lead": "利拉德右小腿疑似再次出现血栓，NBA 正在评估",
    "detail": "据消息人士向 ESPN 透露，NBA 参赛健康评估小组正在审查利拉德的情况。他的右小腿可能再次出现血栓。",
    "team": "por",
    "label": "开拓者",
    "section": "伤停",
    "author": "Shams Charania",
    "at": "2026-12-15T20:14:15.000Z",
    "url": "https://www.espn.com/nba/story/_/id/50791460/sources-nba-reviewing-damian-lillard-possible-new-blood-clot",
    "text": "利拉德右小腿疑似再次出现血栓。据 ESPN 报道，NBA 正在评估他的身体状况。",
    "photos": [
      {
        "url": "https://a.espncdn.com/photo/2026/1120/r1748447_1296x729_16-9.jpg",
        "alt": "利拉德",
        "credit": "Jeff Hanisch-Imagn Images",
        "width": 1296,
        "height": 729
      }
    ],
    "video": {
      "author": "ESPN",
      "at": "2026-12-15T20:43:13.000Z",
      "url": "https://www.espn.com/video/clip/_/id/50791603/damian-lillard-possible-new-blood-clot-nba-review-chapter-shams-charania-malika-andrews",
      "label": "Shams Charania 与 Malika Andrews 谈利拉德的伤情"
    }
  },
  {
    "id": "50790760",
    "lead": "转播商计划停运，湖人要求对方继续履行合同",
    "team": "lal",
    "label": "湖人",
    "section": "场外",
    "author": "Ramona Shelburne",
    "at": "2026-12-15T18:55:48.000Z",
    "url": "https://www.espn.com/nba/story/_/id/50790760/lakers-intend-hold-charter-communications-contract",
    "text": "湖人要求 Charter 继续履行转播合同。球队称，如果转播商照常转播、收钱，却停付球队转播费，这与盗窃无异。",
    "photos": [
      {
        "url": "https://a.espncdn.com/photo/2026/0527/r1664559_1296x729_16-9.jpg",
        "alt": "湖人队标",
        "credit": "Jevone Moore/Icon Sportswire via Getty Images",
        "width": 1296,
        "height": 729
      }
    ],
    "earlier": {
      "author": "Dave McMenamin",
      "at": "2026-12-15T01:35:17.000Z",
      "url": "https://www.espn.com/nba/story/_/id/50784841/spectrum-sportsnet-plans-sever-contract-lakers-rsn-provider-season",
      "text": "湖人地区转播商 Spectrum SportsNet 告知球队，将在本赛季结束后停止运营。原转播合同持续到 2031–32 赛季。"
    }
  },
  {
    "id": "50790557",
    "lead": "爵士新秀彼得森腹股沟拉伤，预计缺阵 1 至 2 周",
    "team": "utah",
    "label": "爵士",
    "section": "伤停",
    "author": "Tim MacMahon",
    "at": "2026-12-15T17:42:25.000Z",
    "url": "https://www.espn.com/nba/story/_/id/50790557/sources-jazz-rookie-peterson-1-2-weeks-groin-injury",
    "text": "爵士新秀后卫达林·彼得森腹股沟拉伤，预计缺阵 1 至 2 周。",
    "photos": [
      {
        "url": "https://a.espncdn.com/photo/2026/1019/r1732867_600x400_3-2.jpg",
        "alt": "达林·彼得森",
        "credit": "Chris Gardner/ Getty Images",
        "width": 600,
        "height": 400
      }
    ]
  },
  {
    "id": "50789313",
    "team": "",
    "label": "联盟",
    "section": "场外",
    "author": "ESPN",
    "at": "2026-12-15T15:10:42.000Z",
    "url": "https://www.espn.com/nba/story/_/id/50789313/us-vs-world-format-returning-2027-nba-all-star-game",
    "text": "NBA 宣布，2027 年菲尼克斯全明星赛将沿用上赛季首次采用的美国队对阵世界队赛制。",
    "photos": [
      {
        "url": "https://a.espncdn.com/photo/2026/1215/r1760319_600x400_3-2.jpg",
        "alt": "菲尼克斯全明星赛标志",
        "credit": "Kate Frese/NBAE via Getty Images",
        "width": 600,
        "height": 400
      }
    ]
  },
  {
    "id": "50789260",
    "team": "ny",
    "label": "尼克斯",
    "section": "场外",
    "author": "ESPN",
    "at": "2026-12-15T14:58:25.000Z",
    "url": "https://www.espn.com/nba/story/_/id/50789260/knicks-star-jalen-brunson-wins-ap-male-athlete-year",
    "text": "布伦森当选美联社年度最佳男运动员，成为第六位获此殊荣的 NBA 球员。他带领尼克斯拿到了自 1973 年以来的首个总冠军。",
    "photos": [
      {
        "url": "https://a.espncdn.com/photo/2026/1122/r1749349_600x400_3-2.jpg",
        "alt": "杰伦·布伦森",
        "credit": "David Berding/Getty Images",
        "width": 600,
        "height": 400
      }
    ]
  },
  {
    "id": "50786859",
    "team": "mem",
    "label": "灰熊",
    "section": "赛场",
    "author": "Anthony Slater",
    "at": "2026-12-15T06:11:33.000Z",
    "url": "https://www.espn.com/nba/story/_/id/50786859/grizzlies-cedric-coward-scores-career-high-44-points-win-warriors",
    "text": "库里生涯第 79 次得分达到 40 分，但二年级后卫考沃德拿了 44 分。灰熊主场 135 比 129 击败勇士。",
    "photos": [
      {
        "url": "https://a.espncdn.com/photo/2026/1215/r1760211_600x400_3-2.jpg",
        "alt": "考沃德",
        "credit": "Petre Thomas/Imagn Images",
        "width": 600,
        "height": 400
      },
      {
        "url": "https://a.espncdn.com/photo/2026/1215/r1760212_600x400_3-2.jpg",
        "alt": "库里与考沃德",
        "credit": "Grant Burke/NBAE via Getty Images",
        "width": 600,
        "height": 400
      }
    ],
    "game": {
      "line": [
        "gs",
        "勇士",
        "129",
        "135",
        "灰熊",
        "mem"
      ],
      "text": "库里三分14投8中拿下40分。终场前12.5秒，梅尔顿完成抢断，随后在还剩9秒时投进三分，勇士追到只差4分。还剩6.9秒，考沃德两罚全中，把个人得分定格在44分。"
    }
  },
  {
    "id": "50786748",
    "team": "mil",
    "label": "雄鹿",
    "section": "赛场",
    "author": "ESPN",
    "at": "2026-12-15T05:58:16.000Z",
    "url": "https://www.espn.com/nba/story/_/id/50786748/rollins-washington-ejected-altercation-bucks-mavs",
    "text": "雄鹿后卫瑞安·罗林斯与独行侠前锋 P.J. 华盛顿从篮下冲突到场边，两人都被驱逐出场。",
    "photos": [
      {
        "url": "https://a.espncdn.com/photo/2026/1215/r1760210_600x400_3-2.jpg",
        "alt": "瑞安·罗林斯",
        "credit": "Photo by Stacy Revere/Getty Images",
        "width": 600,
        "height": 400
      }
    ]
  },
  {
    "id": "50786276",
    "team": "was",
    "label": "奇才",
    "section": "赛场",
    "author": "ESPN",
    "at": "2026-12-15T05:01:21.000Z",
    "url": "https://www.espn.com/nba/story/_/id/50786276/boston-native-aj-dybantsa-makes-return-td-garden",
    "text": "奇才新秀、状元秀 AJ·迪班萨回到出生地波士顿，第一次以职业球员身份在 TD 花园出战。",
    "photos": [
      {
        "url": "https://a.espncdn.com/photo/2026/1215/r1760206_600x400_3-2.jpg",
        "alt": "AJ·迪班萨",
        "credit": "Eric Canha-Imagn Images",
        "width": 600,
        "height": 400
      }
    ]
  },
  {
    "id": "50786341",
    "team": "min",
    "label": "森林狼",
    "section": "伤停",
    "author": "ESPN",
    "at": "2026-12-15T04:41:51.000Z",
    "url": "https://www.espn.com/nba/story/_/id/50786341/lamelo-ball-paces-wolves-29-return-ankle-sprain",
    "text": "因脚踝扭伤缺席 7 场后，拉梅洛·鲍尔复出，为森林狼拿下 29 分、送出 7 次助攻。",
    "photos": [
      {
        "url": "https://a.espncdn.com/photo/2026/1215/r1760200_600x400_3-2.jpg",
        "alt": "拉梅洛·鲍尔",
        "credit": "AP Photo/Rob Gray",
        "width": 600,
        "height": 400
      }
    ],
    "game": {
      "line": [
        "min",
        "森林狼",
        "119",
        "115",
        "爵士",
        "utah"
      ],
      "text": "森林狼半场领先19分，最后却险些被追平。还剩5.1秒，爵士只差2分，马尔卡宁突破抛投不中，麦克丹尼尔斯抢下防守篮板。还剩4.3秒，拉梅洛·鲍尔两罚全中。"
    }
  },
  {
    "id": "50785573",
    "team": "hou",
    "label": "火箭",
    "section": "赛场",
    "author": "Michael C. Wright",
    "at": "2026-12-15T03:20:53.000Z",
    "url": "https://www.espn.com/nba/story/_/id/50785573/rockets-coach-ime-udoka-ejected-yelling-officials",
    "text": "火箭对阵尼克斯的第二节，火箭主帅乌度卡因向裁判大喊被驱逐出场。",
    "photos": [
      {
        "url": "https://a.espncdn.com/photo/2026/1215/r1760183_600x400_3-2.jpg",
        "alt": "乌度卡",
        "credit": "AP Photo/Karen Warren",
        "width": 600,
        "height": 400
      }
    ]
  },
  {
    "id": "50783889",
    "team": "",
    "label": "联盟",
    "section": "场外",
    "author": "Ben Golliver",
    "at": "2026-12-14T23:29:00.000Z",
    "url": "https://www.espn.com/nba/story/_/id/50783889/cameron-indoor-early-fave-host-27-nba-cup-final",
    "text": "据消息人士透露，杜克大学的卡梅伦室内球馆是 NBA 目前优先考虑的 2027 年 NBA 杯决赛场馆。",
    "photos": []
  },
  {
    "id": "50783027",
    "team": "phi",
    "label": "76 人",
    "section": "伤停",
    "author": "Kris Rhim",
    "at": "2026-12-14T21:13:49.000Z",
    "url": "https://www.espn.com/nba/story/_/id/50783027/sources76ers-brown-targeting-thursday-vs-mavs-return",
    "text": "因左腿腘绳肌受伤从 11 月 25 日起休战的杰伦·布朗，计划在周四对阵独行侠时复出。",
    "photos": []
  },
  {
    "id": "50777507",
    "team": "no",
    "label": "鹈鹕",
    "section": "赛场",
    "author": "ESPN",
    "at": "2026-12-14T05:28:33.000Z",
    "url": "https://www.espn.com/nba/story/_/id/50777507/porter-jr-leads-pelicans-28-points-winning-debut",
    "text": "小迈克尔·波特在鹈鹕首秀拿下 28 分，帮助球队 122 比 110 击败国王，结束三连败。",
    "photos": []
  }
];
