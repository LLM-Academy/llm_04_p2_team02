// 지원의 링크가 누구의 어떤 쪽으로 가는지. 공고가 아닌 것을 공고라고 부르지 않으려고, 주소를 보고 정해 둔 표로만 이름을 붙인다.
// 공고: 모집이나 사업을 알리는 공고문. 안내: 늘 있는 설명. 알림 글: 기관 게시판의 글인데 공고인지 확인하지 못한 것
const KINDS = {
  notice: { title: '공고 보기' },
  noticeFile: { title: '공고문 파일 보기', note: '파일로 열려요.' },
  file: { title: '안내 파일 보기', note: '파일로 열려요.' },
  guide: { title: '안내 보기' },
  post: { title: '알림 글 보기' },
  press: { title: '보도자료 보기', note: '내용을 알리는 글이에요. 신청하는 곳은 아니에요.' },
  policy: { title: '정책 소식 보기', note: '내용을 알리는 글이에요. 신청하는 곳은 아니에요.' },
  law: { title: '법령 보기', note: '법령이 적힌 쪽이에요. 신청하는 곳은 아니에요.' },
  record: { title: '의회 기록 보기', note: '의회에서 나온 말이에요. 신청하는 곳은 아니에요.' },
  home: { title: '누리집 첫 화면 보기', note: '첫 화면이 열려요. 안에서 이름으로 찾아보세요.' },
  event: { title: '행사 안내 보기' },
  article: { title: '기사 보기', note: '기관이 쓴 글이 아니에요. 담당 기관에 한 번 더 확인하세요.' },
  blog: { title: '안내 글 보기', note: '기관이 쓴 글이 아니에요. 담당 기관에 한 번 더 확인하세요.' },
};

// [주소의 앞부분, 누구의 것, 종류]. 위에서부터 보고 처음 맞는 것을 쓴다. "www."와 "m."은 떼고 본다.
const PAGES = [
  ['modoo.business/', '', 'blog'], // 이름은 공식 누리집 같지만, 스스로 비공식이라고 적은 정보 누리집
  ['mss.go.kr/site/smba/ex/bbs/', '중소벤처기업부', 'press'],
  ['gjtp.or.kr/home/business.cs', '광주테크노파크', 'notice'],
  ['bizinfo.go.kr/cmm/fms/', '기업마당', 'noticeFile'],
  ['bizinfo.go.kr/sii/', '기업마당', 'notice'],
  ['eminwon.bukgu.gwangju.kr/', '북구청', 'notice'],
  ['eminwon.namgu.gwangju.kr/', '남구청', 'notice'],
  ['namgu.gwangju.kr/board.es', '남구청', 'post'],
  ['seogu.gwangju.kr/api/eminwon/', '서구청', 'notice'],
  ['seogu.gwangju.kr/menu.es', '서구청', 'guide'],
  ['gwangsan.go.kr/boardView.do?boardId=GW_JH', '광산구청', 'notice'],
  ['gwangsan.go.kr/boardView.do', '광산구청', 'post'],
  ['gwangsan.go.kr/health/', '광산구보건소', 'guide'],
  ['gwangsan.go.kr/contentsView.do', '광산구청', 'guide'],
  ['donggu.kr/menu.es', '동구청', 'guide'],
  ['gwangju.go.kr/', '광주광역시', 'guide'],
  ['youth.jeonnam-gwangju.go.kr/', '광주 청년정책 누리집', 'guide'],
  ['welfare.jeonnam-gwangju.go.kr/main/board/', '광주 복지플랫폼', 'post'],
  ['assem.jeonnam-gwangju.go.kr/', '시의회 회의 영상', 'record'],
  ['gjsc.or.kr/record/', '서구의회 회의록', 'record'],
  ['xn--hc0by27bu6atul3dc6t.kr/', '광주아이키움', 'guide'],
  ['gjdgit.kr/', '동구 청년센터', 'guide'],
  ['gwangju.pass.or.kr/notice-material/file_down/', '광주청년미래센터', 'file'],
  ['gssc.or.kr/', '광주사회서비스원', 'guide'],
  ['gjtsc.com/', '광주교통약자이동지원센터', 'guide'],
  ['grtc.co.kr/', '광주교통공사', 'guide'],
  ['gmhc.kr/', '광주정신건강복지센터', 'guide'],
  ['mindlink.or.kr/', '마인드링크', 'guide'],
  ['bitown.or.kr/', '빛고을노인건강타운', 'guide'],
  ['hyotown.or.kr/', '효령노인복지타운', 'guide'],
  ['buknobok.or.kr/', '광주북구노인종합복지관', 'guide'],
  ['gjbizinfo.or.kr/', '', 'guide'],
  ['voucher.sbiz24.kr/', '소상공인24', 'home'],
  ['plus.gov.kr/', '정부24', 'guide'],
  ['gov.kr/portal/gvrnPolicy/', '정부24', 'policy'],
  ['gov.kr/', '정부24', 'guide'],
  ['bokjiro.go.kr/', '복지로', 'guide'],
  ['work24.go.kr/', '고용24', 'guide'],
  ['youthcenter.go.kr/', '온통청년', 'guide'],
  ['korea.kr/briefing/', '정책브리핑', 'press'],
  ['korea.kr/', '정책브리핑', 'policy'],
  ['mohw.go.kr/', '보건복지부', 'guide'],
  ['mnd.go.kr/', '국방부', 'guide'],
  ['nts.go.kr/', '국세청', 'guide'],
  ['nps.or.kr/', '국민연금공단', 'post'],
  ['nhis.or.kr/', '국민건강보험공단', 'guide'],
  ['e-health.go.kr/', 'e보건소', 'guide'],
  ['kead.or.kr/', '한국장애인고용공단', 'guide'],
  ['kosaf.go.kr/ko/info.do', '한국장학재단', 'press'],
  ['kosaf.go.kr/ko/notice.do', '한국장학재단', 'post'],
  ['ndhs.or.kr/', '남도학숙', 'guide'],
  ['kwu.ac.kr/', '광주여자대학교', 'post'],
  ['nhuf.molit.go.kr/', '주택도시기금', 'guide'],
  ['khug.or.kr/hug/homepage_file_upload/', '주택도시보증공사', 'noticeFile'],
  ['khug.or.kr/', '주택도시보증공사', 'guide'],
  ['jeonse.kgeop.go.kr/', '전세사기피해자 지원관리시스템', 'guide'],
  ['fsc.go.kr/no010101/', '금융위원회', 'press'],
  ['law.go.kr/', '국가법령정보센터', 'law'],
  ['yna.co.kr/view/RPR', '연합뉴스', 'press'],
  ['mcst.go.kr/site/s_culture/', '문화체육관광부', 'event'],
  ['artmuse.gwangju.go.kr', '광주시립미술관', 'home'],
  ['gjart.gwangju.go.kr', '광주예술의전당', 'home'],
  ['dmgj.kr', '', 'home'],
  ...[['newsgj.kr', '호남특별시뉴스'], ['pressian.com', '프레시안'], ['jnilbo.com', '전남일보'], ['newsro.kr', '뉴스로'], ['namdonews.com', '남도일보'], ['honammaeil.com', '호남매일'],
    ['kmib.co.kr', '국민일보'], ['segye.com', '세계일보'], ['siminilbo.co.kr', '시민일보'], ['bigtanews.co.kr', '']].map(([at, who]) => [`${at}/`, who, 'article']),
  ...['brionpartners.co.kr', 'amydesign.tistory.com', 'gwangjuzine.com', 'chchclub.com', 'welfare.gonow.kr', 'modubokji.com', 'cdn.agoneco.com', 'welfarehello.com', 'factlog.kr'].map((at) => [`${at}/`, '', 'blog']),
];

// 표에 없는 주소는 무엇인지 모르는 것이라, 종류를 말하지 않고 주소만 보여준다.
const UNKNOWN = { title: '연결된 곳 보기', note: '어떤 쪽인지 확인하지 못했어요. 담당 기관에 한 번 더 확인하세요.' };

export function linkOf(x) {
  const site = new URL(x.url).hostname.replace(/^www\./, ''), at = x.url.replace(/^https?:\/\/(www\.|m\.)?/, '');
  const [, who = '', kind = ''] = PAGES.find(([start]) => at.startsWith(start)) ?? [];
  const { title, note = '' } = KINDS[kind] ?? UNKNOWN;
  const past = (kind === 'notice' || kind === 'noticeFile') && !x.open && !x.soon && !x.unclear && !x.hard;
  return {
    kind, title, url: x.url,
    official: !!kind && kind !== 'article' && kind !== 'blog', // 기관이 쓴 쪽인지
    from: who ? `${who} · ${site}` : site,
    note: [note, past && '지난 공고예요. 다음 공고는 내용이 다를 수 있어요.'].filter(Boolean).join(' '),
  };
}
