// 기기가 찾아 가린 개인정보를 알리는 글. 다 가렸다고 하지 않고, 빠진 곳을 꼭 보게 한다.
// (확인 필요) 한국어 밖의 글은 그 언어를 쓰는 사람이 아직 보지 않았다.
const told = (wait, done, zero, none) => ({ wait, done, zero, none, fail: none });
const kinds = (name, id, birth, address, phone, account, car, mail) => ({ name, id, birth, address, phone, account, car, mail });

export const TOLD = {
  ko: told('개인정보를 찾고 있어요. 이 기기 안에서만 찾아요.', '찾은 곳을 먼저 가렸어요. 빠진 곳이 있을 수 있으니 꼭 살펴보고, 남은 곳은 문질러 가려 주세요.', '개인정보로 보이는 곳을 찾지 못했어요. 있으면 문질러 가려 주세요.', '이 사진에서는 글자를 찾지 못했어요. 직접 문질러 가려 주세요.'),
  vi: told('Đang tìm thông tin cá nhân. Chỉ tìm trong thiết bị này.', 'Đã che những chỗ tìm thấy. Có thể còn sót, hãy xem kỹ và tô che phần còn lại.', 'Không tìm thấy thông tin cá nhân. Nếu có, hãy tô để che lại.', 'Không tìm được chữ trong ảnh này. Hãy tự tô để che lại.'),
  zh: told('正在查找个人信息。只在此设备内查找。', '已先遮住找到的部分。可能有遗漏，请务必检查，并涂抹遮住其余部分。', '没有找到个人信息。如有，请涂抹遮住。', '在这张照片中找不到文字。请自行涂抹遮住。'),
  en: told('Looking for personal information. This happens only on this device.', 'We covered what we found. Some may be missed, so please check and rub over the rest.', 'We found no personal information. If there is any, rub over it.', 'We could not find text in this photo. Please cover it yourself.'),
  ru: told('Ищем личные данные. Поиск идёт только на этом устройстве.', 'Найденное закрыто. Что-то могло быть пропущено: проверьте и закрасьте остальное.', 'Личные данные не найдены. Если они есть, закрасьте их.', 'На этом фото не удалось найти текст. Закрасьте данные сами.'),
  uz: told('Shaxsiy maʼlumotlar qidirilmoqda. Faqat shu qurilma ichida qidiriladi.', 'Topilgan joylar yopildi. Qolib ketgani boʻlishi mumkin, albatta tekshiring va qolganini surtib yoping.', 'Shaxsiy maʼlumot topilmadi. Agar boʻlsa, surtib yoping.', 'Bu suratda yozuv topilmadi. Oʻzingiz surtib yoping.'),
  km: told('កំពុងស្វែងរកព័ត៌មានផ្ទាល់ខ្លួន។ ស្វែងរកតែក្នុងឧបករណ៍នេះ។', 'បានបិទបាំងកន្លែងដែលរកឃើញ។ អាចមានកន្លែងខ្វះ សូមពិនិត្យ ហើយគូសបិទកន្លែងដែលនៅសល់។', 'រកមិនឃើញព័ត៌មានផ្ទាល់ខ្លួនទេ។ បើមាន សូមគូសបិទ។', 'រកមិនឃើញអក្សរក្នុងរូបនេះទេ។ សូមគូសបិទដោយខ្លួនឯង។'),
  ne: told('व्यक्तिगत जानकारी खोज्दैछ। यो उपकरणभित्र मात्र खोजिन्छ।', 'भेटिएका ठाउँ ढाकिए। छुटेको हुन सक्छ, राम्ररी हेर्नुहोस् र बाँकी रगडेर ढाक्नुहोस्।', 'व्यक्तिगत जानकारी भेटिएन। छ भने रगडेर ढाक्नुहोस्।', 'यो फोटोमा अक्षर भेटिएन। आफैं रगडेर ढाक्नुहोस्।'),
  tl: told('Hinahanap ang personal na impormasyon. Sa device na ito lang ito ginagawa.', 'Tinakpan na ang mga nakita. Maaaring may nalaktawan, kaya tingnan at kuskusin ang natitira.', 'Walang nakitang personal na impormasyon. Kung mayroon, kuskusin para takpan.', 'Walang nakitang teksto sa litratong ito. Ikaw mismo ang magtakip.'),
  th: told('กำลังค้นหาข้อมูลส่วนตัว ค้นหาเฉพาะในเครื่องนี้', 'ปิดส่วนที่พบแล้ว อาจมีส่วนที่ตกหล่น โปรดตรวจดูและถูปิดส่วนที่เหลือ', 'ไม่พบข้อมูลส่วนตัว หากมี โปรดถูเพื่อปิด', 'ไม่พบตัวอักษรในรูปนี้ โปรดถูปิดด้วยตนเอง'),
  mn: told('Хувийн мэдээллийг хайж байна. Зөвхөн энэ төхөөрөмж дотор хайна.', 'Олсон хэсгийг халхаллаа. Орхигдсон байж болох тул сайтар шалгаж, үлдсэнийг нь будаж халхлаарай.', 'Хувийн мэдээлэл олдсонгүй. Байвал будаж халхлаарай.', 'Энэ зургаас бичиг олдсонгүй. Өөрөө будаж халхлаарай.'),
};
export const KIND_NAMES = {
  ko: kinds('이름', '주민·외국인등록번호', '생년월일', '주소', '휴대전화', '계좌·긴 번호', '차량번호', '이메일'),
  vi: kinds('Tên', 'Số đăng ký', 'Ngày sinh', 'Địa chỉ', 'Điện thoại', 'Tài khoản, số dài', 'Biển số xe', 'Email'),
  zh: kinds('姓名', '登录证号', '出生日期', '地址', '手机', '账号、长号码', '车牌号', '电子邮箱'),
  en: kinds('Name', 'ID number', 'Birth date', 'Address', 'Mobile', 'Account, long number', 'Car number', 'Email'),
  ru: kinds('Имя', 'Номер регистрации', 'Дата рождения', 'Адрес', 'Мобильный', 'Счёт, длинный номер', 'Номер машины', 'Email'),
  uz: kinds('Ism', 'Roʻyxat raqami', 'Tugʻilgan sana', 'Manzil', 'Mobil telefon', 'Hisob, uzun raqam', 'Mashina raqami', 'Email'),
  km: kinds('ឈ្មោះ', 'លេខចុះបញ្ជី', 'ថ្ងៃខែឆ្នាំកំណើត', 'អាសយដ្ឋាន', 'ទូរស័ព្ទដៃ', 'គណនី លេខវែង', 'លេខរថយន្ត', 'អ៊ីមែល'),
  ne: kinds('नाम', 'दर्ता नम्बर', 'जन्म मिति', 'ठेगाना', 'मोबाइल', 'खाता, लामो नम्बर', 'गाडी नम्बर', 'इमेल'),
  tl: kinds('Pangalan', 'Numero ng rehistro', 'Petsa ng kapanganakan', 'Tirahan', 'Mobile', 'Account, mahabang numero', 'Plaka', 'Email'),
  th: kinds('ชื่อ', 'เลขทะเบียน', 'วันเกิด', 'ที่อยู่', 'มือถือ', 'บัญชี เลขยาว', 'ทะเบียนรถ', 'อีเมล'),
  mn: kinds('Нэр', 'Бүртгэлийн дугаар', 'Төрсөн өдөр', 'Хаяг', 'Гар утас', 'Данс, урт дугаар', 'Машины дугаар', 'Имэйл'),
};
