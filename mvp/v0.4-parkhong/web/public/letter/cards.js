// 창구에서 보여주는 두 언어 카드(첫 모습). 누르면 한국어를 크게 보여주고, 직원의 답은 고른 언어로 크게 보여준다.
// 문장은 모두 여기에 적어 둔 것이고 AI를 부르지 않는다. (확인 필요) 한국어 밖의 글은 그 언어를 쓰는 사람이 아직 보지 않았다.
import { h, icon } from '../ui/dom.js';
import { frame, listOf } from '../ui/parts.js';
import { UI } from './langs.js';
import { speak, stop, voiceFor, voicesReady } from './speak.js';

// 차례: 화면 이름, 내가 묻는 말, 직원이 답하는 말, 질문 일곱, 답 여덟
const KEYS = ['name', 'mine', 'staff', 'why', 'papers', 'write', 'when', 'pay', 'slow', 'interpreter', 'yes', 'no', 'more', 'fill', 'sign', 'wait', 'desk', 'done'];
export const ASKS = ['why', 'papers', 'write', 'when', 'pay', 'slow', 'interpreter'];
export const REPLIES = ['yes', 'no', 'more', 'fill', 'sign', 'wait', 'desk', 'done'];
const make = (...texts) => Object.fromEntries(KEYS.map((key, i) => [key, texts[i]]));

export const CARDS = {
  ko: make('창구에서 보여주기', '내가 묻는 말', '직원이 고르는 답', '이 종이 때문에 왔어요.', '제가 준비한 서류가 맞나요?', '여기에 무엇을 적나요?', '언제까지 해야 하나요?', '돈을 내야 하나요?', '쉬운 말로 천천히 말해 주세요.', '통역이 필요해요. 다누리콜센터(1577-1366)에 전화해도 될까요?',
    '네, 맞아요.', '아니요.', '서류가 더 필요해요.', '여기에 적어 주세요.', '여기에 서명해 주세요.', '잠시 기다려 주세요.', '다른 창구로 가 주세요.', '다 끝났어요.'),
  vi: make('Đưa cho nhân viên xem', 'Câu tôi hỏi', 'Nhân viên chọn câu trả lời', 'Tôi đến vì tờ giấy này.', 'Giấy tờ tôi chuẩn bị có đúng không?', 'Tôi phải viết gì ở đây?', 'Hạn cuối là ngày nào?', 'Tôi có phải trả tiền không?', 'Xin hãy nói chậm và dùng từ dễ hiểu.', 'Tôi cần phiên dịch. Tôi gọi Trung tâm Danuri (1577-1366) được không?',
    'Vâng, đúng rồi.', 'Không.', 'Cần thêm giấy tờ.', 'Hãy viết vào đây.', 'Hãy ký tên vào đây.', 'Xin chờ một chút.', 'Hãy sang quầy khác.', 'Đã xong.'),
  zh: make('给窗口工作人员看', '我要问的话', '工作人员选择回答', '我是为这份文件来的。', '我准备的材料对吗？', '这里要写什么？', '最晚什么时候要办好？', '需要交钱吗？', '请用简单的话慢慢说。', '我需要翻译。可以打电话给多努里热线(1577-1366)吗？',
    '是的，对。', '不是。', '还需要其他材料。', '请写在这里。', '请在这里签名。', '请稍等。', '请到其他窗口。', '已经办好了。'),
  en: make('Show at the counter', 'What I want to ask', 'Staff choose an answer', 'I came because of this letter.', 'Are these the right documents?', 'What should I write here?', 'What is the deadline?', 'Do I have to pay?', 'Please speak slowly in simple words.', 'I need an interpreter. May I call the Danuri Helpline (1577-1366)?',
    'Yes, that is right.', 'No.', 'You need more documents.', 'Please write here.', 'Please sign here.', 'Please wait a moment.', 'Please go to another counter.', 'It is all done.'),
  ru: make('Показать сотруднику', 'Что я хочу спросить', 'Сотрудник выбирает ответ', 'Я по поводу этого документа.', 'Я подготовил(а) правильные документы?', 'Что здесь написать?', 'Какой крайний срок?', 'Нужно ли платить?', 'Говорите, пожалуйста, медленно и простыми словами.', 'Мне нужен переводчик. Можно позвонить в центр Данури (1577-1366)?',
    'Да, верно.', 'Нет.', 'Нужны ещё документы.', 'Напишите здесь, пожалуйста.', 'Распишитесь здесь, пожалуйста.', 'Подождите немного, пожалуйста.', 'Пройдите к другому окну, пожалуйста.', 'Всё готово.'),
  uz: make('Xodimga koʻrsatish', 'Mening savolim', 'Xodim javobni tanlaydi', 'Men shu qogʻoz boʻyicha keldim.', 'Tayyorlagan hujjatlarim toʻgʻrimi?', 'Bu yerga nima yozaman?', 'Oxirgi muddat qachon?', 'Pul toʻlashim kerakmi?', 'Iltimos, oddiy soʻzlar bilan sekin gapiring.', 'Menga tarjimon kerak. Danuri markaziga (1577-1366) qoʻngʻiroq qilsam boʻladimi?',
    'Ha, toʻgʻri.', 'Yoʻq.', 'Yana hujjat kerak.', 'Iltimos, shu yerga yozing.', 'Iltimos, shu yerga imzo qoʻying.', 'Iltimos, biroz kuting.', 'Iltimos, boshqa darchaga boring.', 'Hammasi tayyor.'),
  km: make('បង្ហាញបុគ្គលិក', 'សំណួររបស់ខ្ញុំ', 'បុគ្គលិកជ្រើសរើសចម្លើយ', 'ខ្ញុំមកដោយសារលិខិតនេះ។', 'តើឯកសារដែលខ្ញុំរៀបចំត្រឹមត្រូវទេ?', 'តើខ្ញុំត្រូវសរសេរអ្វីនៅទីនេះ?', 'តើថ្ងៃផុតកំណត់នៅពេលណា?', 'តើខ្ញុំត្រូវបង់ប្រាក់ទេ?', 'សូមនិយាយយឺតៗដោយពាក្យងាយៗ។', 'ខ្ញុំត្រូវការអ្នកបកប្រែ។ តើខ្ញុំអាចទូរស័ព្ទទៅមជ្ឈមណ្ឌល Danuri (1577-1366) បានទេ?',
    'បាទ/ចាស ត្រឹមត្រូវ។', 'ទេ។', 'ត្រូវការឯកសារបន្ថែម។', 'សូមសរសេរនៅទីនេះ។', 'សូមចុះហត្ថលេខានៅទីនេះ។', 'សូមរង់ចាំបន្តិច។', 'សូមទៅបញ្ជរផ្សេង។', 'រួចរាល់ហើយ។'),
  ne: make('कर्मचारीलाई देखाउनुहोस्', 'मेरो प्रश्न', 'कर्मचारीले जवाफ छान्नुहोस्', 'म यो कागजको कारणले आएको हुँ।', 'मैले तयार गरेका कागजातहरू ठीक छन्?', 'यहाँ के लेख्ने?', 'अन्तिम मिति कहिले हो?', 'पैसा तिर्नुपर्छ?', 'कृपया सजिलो शब्दमा बिस्तारै बोल्नुहोस्।', 'मलाई दोभाषे चाहिन्छ। दानुरी कल सेन्टर (1577-1366) मा फोन गर्न सक्छु?',
    'हो, ठीक छ।', 'होइन।', 'थप कागजात चाहिन्छ।', 'कृपया यहाँ लेख्नुहोस्।', 'कृपया यहाँ हस्ताक्षर गर्नुहोस्।', 'कृपया एकछिन पर्खनुहोस्।', 'कृपया अर्को काउन्टरमा जानुहोस्।', 'सबै सकियो।'),
  tl: make('Ipakita sa staff', 'Ang itatanong ko', 'Pumipili ng sagot ang staff', 'Pumunta ako dahil sa papel na ito.', 'Tama ba ang mga dokumentong inihanda ko?', 'Ano ang isusulat ko rito?', 'Kailan ang huling araw?', 'Kailangan ko bang magbayad?', 'Pakisabi nang mabagal at sa simpleng salita.', 'Kailangan ko ng interpreter. Puwede ba akong tumawag sa Danuri Helpline (1577-1366)?',
    'Oo, tama.', 'Hindi.', 'Kailangan pa ng ibang dokumento.', 'Pakisulat dito.', 'Pakipirma rito.', 'Pakihintay sandali.', 'Pumunta po sa ibang counter.', 'Tapos na.'),
  th: make('ให้เจ้าหน้าที่ดู', 'สิ่งที่ฉันจะถาม', 'เจ้าหน้าที่เลือกคำตอบ', 'ฉันมาเรื่องเอกสารนี้', 'เอกสารที่ฉันเตรียมมาถูกต้องไหม', 'ต้องเขียนอะไรตรงนี้', 'วันสุดท้ายคือเมื่อไร', 'ต้องจ่ายเงินไหม', 'กรุณาพูดช้า ๆ ด้วยคำง่าย ๆ', 'ฉันต้องการล่าม โทรหาศูนย์ดานูรี (1577-1366) ได้ไหม',
    'ใช่ ถูกต้อง', 'ไม่ใช่', 'ต้องใช้เอกสารเพิ่ม', 'กรุณาเขียนตรงนี้', 'กรุณาเซ็นชื่อตรงนี้', 'กรุณารอสักครู่', 'กรุณาไปที่ช่องอื่น', 'เสร็จเรียบร้อยแล้ว'),
  mn: make('Ажилтанд үзүүлэх', 'Миний асуулт', 'Ажилтан хариулт сонгоно', 'Би энэ бичгийн учир ирсэн.', 'Миний бэлдсэн бичиг баримт зөв үү?', 'Энд юу бичих вэ?', 'Эцсийн хугацаа хэзээ вэ?', 'Мөнгө төлөх үү?', 'Энгийн үгээр удаан ярина уу.', 'Надад орчуулагч хэрэгтэй. Данури төв (1577-1366) рүү залгаж болох уу?',
    'Тийм, зөв.', 'Үгүй.', 'Нэмж бичиг баримт хэрэгтэй.', 'Энд бичнэ үү.', 'Энд гарын үсэг зурна уу.', 'Түр хүлээнэ үү.', 'Өөр цонх руу очно уу.', 'Бүгд дууслаа.'),
};

// 카드에 함께 보여줄 종이의 글. 무슨 일로 왔는지에는 제목, 서류를 물을 때는 준비할 것.
export const extraOf = (key, x) => (key === 'why' ? [x.title].filter(Boolean) : key === 'papers' ? x.bring.map((b) => b.name) : []);

export function letterCardsScreen({ letter }) {
  const { lang, result: x } = letter, mine = CARDS[lang], ko = CARDS.ko;
  const both = (key) => [h('span', { lang }, mine[key]), h('small', { class: 'ko', lang: 'ko' }, ko[key])];
  const big = h('dialog', { class: 'show-card', onclose: stop });

  // 보는 사람의 언어를 크게: 내가 묻는 말은 한국어를, 직원의 답은 내 언어를.
  function open(key, toStaff) {
    const [large, tag, speech, other, otherTag] = toStaff ? [ko[key], 'ko', 'ko-KR', mine[key], lang] : [mine[key], lang, UI[lang].speech, ko[key], 'ko'];
    const extra = toStaff ? extraOf(key, x) : [];
    const silent = h('p', { class: 'show-silent', role: 'status' }); // 카드 뒤의 알림은 가려지므로 카드 안에 적는다
    const read = async () => {
      await voicesReady();
      if (voiceFor(speech)) speak([large, ...extra].map((text, i) => ({ text, tag: i ? 'ko-KR' : speech })), { slow: letter.slow, ended() {} });
      else silent.replaceChildren(toStaff ? '이 기기에는 한국어 목소리가 없어요.' : h('span', { lang }, UI[lang].noVoice));
    };
    big.replaceChildren(h('p', { class: 'show-large', lang: tag }, large),
      extra.length > 0 && h('ul', { class: 'dots show-extra', lang: 'ko' }, extra.map((text) => h('li', {}, text))) || '',
      h('p', { class: 'show-other', lang: otherTag }, other),
      silent, h('div', { class: 'show-buttons' },
        h('button', { type: 'button', class: 'second', onclick: read }, icon('sound'), toStaff ? '한국어로 읽기' : h('span', { lang }, UI[lang].listen)),
        h('button', { type: 'button', class: 'big', autofocus: true, onclick: () => big.close() }, '닫기 · OK')));
    big.showModal();
  }

  const group = (key, keys, toStaff) => h('section', { class: 'box' }, h('h2', {}, both(key)),
    listOf(keys.map((k) => h('button', { type: 'button', class: 'row', 'data-key': k, onclick: () => open(k, toStaff) }, h('span', { class: 'row-text' }, toStaff ? both(k) : [h('b', { lang: 'ko' }, ko[k]), h('small', { lang }, mine[k])]), icon('next')))));
  const page = frame({ field: 'home', title: '', subtitle: ko.name }, group('mine', ASKS, true), group('staff', REPLIES, false), big);
  page.querySelector('h1').replaceChildren(h('span', { lang }, mine.name));
  return page;
}
