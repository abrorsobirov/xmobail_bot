import type { Lang } from "./i18n";

/** What the landing page says about the shop itself. Phone and address come from the panel's `Sozlamalar` when they are filled in there. */
export const SHOP = { phone: "", address: "", hours: "" };

const uz = {
  title: "xmobail: iPhone va Samsung, naqd yoki 3 oyga bo'lib to'lash",
  desc: "Yangi va b/u telefonlar, aksessuarlar. Yarmini hozir to'laysiz, qolganini 3 oyda. Buyurtma Telegram'da.",
  navPay: "Muddatli to'lov", navDocs: "Hujjatlar", navContact: "Aloqa", open: "Do'konni ochish", openShort: "Do'kon", other: "Русский", skip: "Asosiy qismga o'tish",
  h1: "Yarmini hozir. Qolganini 3 oyda.", hero: "iPhone, Samsung va aksessuarlar. Naqd ham olishingiz mumkin.", heroCta: "Telegram'da ochish",
  apple: "iPhone. Har tomondan.", appleSub: "Modelni tanlang va telefonni aylantirib ko'ring.",
  samsung: "Galaxy'ni yaqindan ko'ring", samsungSub: "S, Note, Z va A seriyalari. Rangini tanlang, buklang, aylantiring.",
  v_front: "Oldi", v_back: "Orqasi", v_side: "Yoni", v_flat: "Gorizontal", v_closed: "Buklangan", v_spin: "360°", views: "Ko'rinish", series: "Seriya", models: "Modellar", colors: "Rangi",
  screen: "Ekran", camera: "Asosiy kamera", year: "Chiqqan yili", inch: "dyuym", mp: "MP", cover: "Tashqi ekran",
  inShop: "Hozir do'konda bor", cash: "Naqd", inst: "Muddatli", from: "dan", ask: "Narxi va borligini botdagi do'konda ko'rasiz.", order: "Botda ko'rish", drag: "Aylantirish uchun suring", art: "3D rasmlarni xmobail chizgan. Ular haqiqiy telefondan biroz farq qilishi mumkin.", loading: "3D ko'rinish yuklanmoqda", no3d: "Bu brauzerda 3D ko'rinish ochilmadi. Rasmga qarab tanlang.",
  pay: "To'lovni oldindan hisoblang.", paySub: "Yarmini telefonni olayotganda berasiz. Qolgani teng 3 qismga bo'linadi, to'lov kunini o'zingiz tanlaysiz.", price: "Telefonning muddatli narxi", now: "Hozir", m1: "1-oy", m2: "2-oy", m3: "3-oy", payNote: "Naqd va muddatli narx alohida bo'ladi. Ikkalasini ham do'konda oldindan ko'rasiz.",
  docs: "Muddatli to'lovga nima kerak?", docsSub: "Fuqaroligingizni tanlang, ro'yxat o'zi chiqadi.", passport: "Pasport", reg: "Registratsiya, ikki tomoni", regAmina: "Registratsiya: qog'ozi yoki Amina ilovasidagi skrinshoti", mig: "Migratsion karta, ikki tomoni", patent: "Ishlash patenti, ikki tomoni. Bo'lmasa ham ariza yuborsangiz bo'ladi", face: "Yuzingiz surati. Kamera o'zi oladi", people: "Ikki yaqiningizning ismi va telefoni, biri O'zbekistondan", place: "Joylashuvga ruxsat va kamerasi bor telefon", docsNote: "Hujjatlarni oldindan suratga olmang: bot ularni kamera orqali o'zi oladi.",
  how: "Telefon qanday olinadi", steps: [["Tanlaysiz", "Botda telefonni savatga solasiz va muddatli to'lovni belgilaysiz."], ["Ariza yuborasiz", "Ma'lumotlarni yozib, hujjatlarni suratga olasiz."], ["Javob olasiz", "1 ish kuni ichida siz bilan bog'lanishadi."], ["Olib ketasiz", "50% ni naqd, karta yoki SBP orqali to'laysiz va telefon sizniki. Har oy to'lov kunini bot eslatadi."]],
  more: "Do'konda yana nima bor", used: "B/u telefonlar", usedT: "Holati tavsifda yoziladi, rasmlari ham bor.", acc: "Aksessuarlar", accT: "Quloqchin, quvvatlagich, power bank, g'ilof va soatlar.", repair: "Ta'mirlash", repairT: "Telefoningiz buzilgan bo'lsa, do'konga olib keling.",
  faq: "Savollar", qa: [["Naqd olsam, arzonroqmi?", "Har bir mahsulotda ikkita narx turadi: naqd va muddatli. Farqini buyurtmadan oldin ko'rasiz."], ["Patentim yo'q. Ariza bersam bo'ladimi?", "Bo'ladi. Do'kon arizani ko'rib chiqib, javob beradi."], ["Hujjatlarim qayerda saqlanadi?", "Ular do'kon xodimiga Telegram orqali yuboriladi. Sayt va botning bazasida pasport va hujjat rasmlari saqlanmaydi."], ["Oylik to'lovni qanday qilaman?", "Do'konda naqd yoki karta bilan, yoki SBP orqali. Botda chekni yuborasiz, do'kon tasdiqlaydi. To'lov kunidan 5 kun oldin bot eslata boshlaydi."], ["Arizani kompyuterda to'ldirsam bo'ladimi?", "Yo'q, telefonda to'ldiring. Hujjat va yuz surati uchun kamera, ariza uchun joylashuv kerak."]],
  contact: "Do'konga keling", address: "Manzil", phone: "Telefon", hours: "Ish vaqti", soonAddress: "[Do'kon manzili shu yerda bo'ladi]", soonPhone: "[Telefon raqami shu yerda bo'ladi]", soonHours: "[Ish vaqti shu yerda bo'ladi]", map: "Xaritada ochish",
  end: "Do'kon Telegram'ingizda.", endSub: "Botni oching va Start'ni bosing. Havola ochilmasa, Telegram'da @x_mobail_bot deb qidiring.", scan: "Telefon kamerasi bilan ochasiz",
  legal: "Bu Apple yoki Samsung'ning rasmiy sayti emas. iPhone va Apple nomlari Apple Inc. kompaniyasiga, Galaxy va Samsung nomlari Samsung Electronics kompaniyasiga tegishli.",
  c: { uz: "O'zbekiston", tj: "Tojikiston", kg: "Qirg'iziston", kz: "Qozog'iston", tm: "Turkmaniston", ru: "Rossiya" } as Record<string, string>,
};
export type SiteText = typeof uz;
const ru: SiteText = {
  title: "xmobail: iPhone и Samsung, наличными или в рассрочку на 3 месяца",
  desc: "Новые и б/у телефоны, аксессуары. Половину платите сразу, остальное за 3 месяца. Заказ в Telegram.",
  navPay: "Рассрочка", navDocs: "Документы", navContact: "Контакты", open: "Открыть магазин", openShort: "Магазин", other: "O'zbekcha", skip: "Перейти к содержанию",
  h1: "Половина сразу. Остальное за\u00a03\u00a0месяца.", hero: "iPhone, Samsung и аксессуары. Можно и за наличные.", heroCta: "Открыть в Telegram",
  apple: "iPhone. Со\u00a0всех\u00a0сторон.", appleSub: "Выберите модель и покрутите телефон.",
  samsung: "Рассмотрите Galaxy вблизи", samsungSub: "Серии S, Note, Z и A. Выберите цвет, сложите, поверните.",
  v_front: "Спереди", v_back: "Сзади", v_side: "Сбоку", v_flat: "Горизонтально", v_closed: "Сложен", v_spin: "360°", views: "Вид", series: "Серия", models: "Модели", colors: "Цвет",
  screen: "Экран", camera: "Основная камера", year: "Год выхода", inch: "дюйма", mp: "Мп", cover: "Внешний экран",
  inShop: "Сейчас в магазине", cash: "Наличными", inst: "В рассрочку", from: "от", ask: "Цену и наличие смотрите в магазине в боте.", order: "Смотреть в боте", drag: "Потяните, чтобы повернуть", art: "3D-модели нарисованы xmobail и могут немного отличаться от настоящих телефонов.", loading: "Загружаем 3D", no3d: "3D не открылось в этом браузере. Выбирайте по картинке.",
  pay: "Посчитайте платежи заранее.", paySub: "Половину платите при покупке. Остаток делится на 3 равные части, день платежа выбираете сами.", price: "Цена телефона в рассрочку", now: "Сразу", m1: "1-й мес.", m2: "2-й мес.", m3: "3-й мес.", payNote: "Цена за наличные и в рассрочку разная. Обе видны в магазине до заказа.",
  docs: "Что нужно для рассрочки?", docsSub: "Выберите гражданство, и список появится сам.", passport: "Паспорт", reg: "Регистрация, обе стороны", regAmina: "Регистрация: бумажная или скриншот из приложения Амина", mig: "Миграционная карта, обе стороны", patent: "Патент на работу, обе стороны. Без него заявку тоже можно отправить", face: "Фото лица. Камера сделает его сама", people: "Имена и телефоны двух близких, один из Узбекистана", place: "Доступ к местоположению и телефон с камерой", docsNote: "Не фотографируйте документы заранее: бот снимет их через камеру.",
  how: "Как получить телефон", steps: [["Выбираете", "Кладёте телефон в корзину в боте и отмечаете рассрочку."], ["Отправляете заявку", "Заполняете данные и снимаете документы."], ["Получаете ответ", "С вами свяжутся в течение 1 рабочего дня."], ["Забираете", "Платите 50% наличными, картой или по СБП, и телефон ваш. О дне платежа каждый месяц напомнит бот."]],
  more: "Что ещё есть в магазине", used: "Б/у телефоны", usedT: "Состояние указано в описании, есть фото.", acc: "Аксессуары", accT: "Наушники, зарядки, power bank, чехлы и часы.", repair: "Ремонт", repairT: "Если телефон сломался, приносите его в магазин.",
  faq: "Вопросы", qa: [["За наличные дешевле?", "У каждого товара две цены: за наличные и в рассрочку. Разницу видно до заказа."], ["У меня нет патента. Можно подать заявку?", "Можно. Магазин рассмотрит заявку и ответит."], ["Где хранятся мои документы?", "Они отправляются сотруднику магазина через Telegram. В базе сайта и бота фото паспорта и документов не хранятся."], ["Как платить каждый месяц?", "В магазине наличными или картой либо по СБП: отправляете чек в боте, магазин подтверждает. Бот начинает напоминать за 5 дней."], ["Можно заполнить заявку на компьютере?", "Нет, только на телефоне. Для документов и лица нужна камера, для заявки нужна геолокация."]],
  contact: "Приходите в магазин", address: "Адрес", phone: "Телефон", hours: "Часы работы", soonAddress: "[Здесь будет адрес магазина]", soonPhone: "[Здесь будет номер телефона]", soonHours: "[Здесь будут часы работы]", map: "Открыть на карте",
  end: "Магазин в\u00a0вашем Telegram.", endSub: "Откройте бота и нажмите Start. Если ссылка не открывается, найдите в Telegram @x_mobail_bot.", scan: "Откройте камерой телефона",
  legal: "Это не официальный сайт Apple или Samsung. Названия iPhone и Apple принадлежат Apple Inc., названия Galaxy и Samsung принадлежат Samsung Electronics.",
  c: { uz: "Узбекистан", tj: "Таджикистан", kg: "Кыргызстан", kz: "Казахстан", tm: "Туркменистан", ru: "Россия" },
};
export const SITE: Record<Lang, SiteText> = { uz, ru };
