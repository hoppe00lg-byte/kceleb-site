/* K-CELEB demo catalog — prices in KRW (base), converted at display time */
window.KC = window.KC || {};

KC.RATES = { USD: 0.000719, EUR: 0.000662, CNY: 0.00513, RUB: 0.0577, VND: 18.9 };
KC.SYMBOL = { USD: '$', EUR: '€', CNY: '¥', RUB: '₽', VND: '₫' };
KC.FREE_SHIP_KRW = 108000; // about US$79

KC.COUNTRIES = [
  { code: 'US', name: { en: 'United States', es: 'Estados Unidos', zh: '美国', ru: 'США', vi: 'Hoa Kỳ' }, ccy: 'USD', region: 'global', ship: 15280, add: 8150, days: '7–12' },
  { code: 'GB', name: { en: 'United Kingdom', es: 'Reino Unido', zh: '英国', ru: 'Великобритания', vi: 'Vương quốc Anh' }, ccy: 'EUR', region: 'global', ship: 11470, add: 6120, days: '6–10' },
  { code: 'DE', name: { en: 'Germany', es: 'Alemania', zh: '德国', ru: 'Германия', vi: 'Đức' }, ccy: 'EUR', region: 'global', ship: 12060, add: 6430, days: '6–10' },
  { code: 'ES', name: { en: 'Spain', es: 'España', zh: '西班牙', ru: 'Испания', vi: 'Tây Ban Nha' }, ccy: 'EUR', region: 'es', ship: 12060, add: 6430, days: '6–10' },
  { code: 'MX', name: { en: 'Mexico', es: 'México', zh: '墨西哥', ru: 'Мексика', vi: 'Mexico' }, ccy: 'USD', region: 'es', ship: 29800, add: 9800, days: '9–16' },
  { code: 'CL', name: { en: 'Chile', es: 'Chile', zh: '智利', ru: 'Чили', vi: 'Chile' }, ccy: 'USD', region: 'es', ship: 31200, add: 10200, days: '10–18' },
  { code: 'CN', name: { en: 'China', es: 'China', zh: '中国', ru: 'Китай', vi: 'Trung Quốc' }, ccy: 'CNY', region: 'cn', ship: 9620, add: 4910, days: '3–5' },
  { code: 'HK', name: { en: 'Hong Kong', es: 'Hong Kong', zh: '香港', ru: 'Гонконг', vi: 'Hồng Kông' }, ccy: 'USD', region: 'cn', ship: 8540, add: 4620, days: '3–5' },
  { code: 'RU', name: { en: 'Russia', es: 'Rusia', zh: '俄罗斯', ru: 'Россия', vi: 'Nga' }, ccy: 'RUB', region: 'cis', ship: 12230, add: 6530, days: '10–18' },
  { code: 'KZ', name: { en: 'Kazakhstan', es: 'Kazajistán', zh: '哈萨克斯坦', ru: 'Казахстан', vi: 'Kazakhstan' }, ccy: 'USD', region: 'cis', ship: 30000, add: 7600, days: '7–14' },
  { code: 'UZ', name: { en: 'Uzbekistan', es: 'Uzbekistán', zh: '乌兹别克斯坦', ru: 'Узбекистан', vi: 'Uzbekistan' }, ccy: 'USD', region: 'cis', ship: 30500, add: 7800, days: '7–14' },
  { code: 'VN', name: { en: 'Vietnam', es: 'Vietnam', zh: '越南', ru: 'Вьетнам', vi: 'Việt Nam' }, ccy: 'VND', region: 'vn', ship: 8140, add: 3810, days: '4–7' }
];

KC.CATEGORIES = [
  { id: 'skincare', name: { en: 'Skincare', es: 'Cuidado facial', zh: '护肤', ru: 'Уход за кожей', vi: 'Chăm sóc da' } },
  { id: 'makeup', name: { en: 'Makeup', es: 'Maquillaje', zh: '彩妆', ru: 'Макияж', vi: 'Trang điểm' } },
  { id: 'hairbody', name: { en: 'Hair & Body', es: 'Cabello y cuerpo', zh: '头发与身体', ru: 'Волосы и тело', vi: 'Tóc & cơ thể' } },
  { id: 'kfood', name: { en: 'K-Food', es: 'Comida coreana', zh: '韩国食品', ru: 'Корейская еда', vi: 'Đồ ăn Hàn' } },
  { id: 'lifestyle', name: { en: 'Lifestyle', es: 'Estilo de vida', zh: '生活用品', ru: 'Для дома', vi: 'Đời sống' } },
  { id: 'goods', name: { en: 'K-Goods', es: 'K-Goods', zh: '韩国周边', ru: 'K-сувениры', vi: 'K-Goods' } }
];

KC.CONCERNS = [
  { id: 'all', name: { en: 'All', es: 'Todo', zh: '全部', ru: 'Все', vi: 'Tất cả' } },
  { id: 'hydration', name: { en: 'Hydration', es: 'Hidratación', zh: '补水', ru: 'Увлажнение', vi: 'Cấp ẩm' } },
  { id: 'brightening', name: { en: 'Brightening', es: 'Luminosidad', zh: '提亮', ru: 'Сияние', vi: 'Sáng da' } },
  { id: 'antiaging', name: { en: 'Anti-aging', es: 'Antiedad', zh: '抗老', ru: 'Антивозрастной', vi: 'Chống lão hóa' } },
  { id: 'sensitive', name: { en: 'Sensitive skin', es: 'Piel sensible', zh: '敏感肌', ru: 'Чувствительная кожа', vi: 'Da nhạy cảm' } },
  { id: 'pores', name: { en: 'Pores & texture', es: 'Poros y textura', zh: '毛孔纹理', ru: 'Поры и текстура', vi: 'Lỗ chân lông' } }
];

KC.PRODUCTS = [
  {
    id: 'p1', img: 'img/p1.jpg', cat: 'skincare', concerns: ['hydration', 'brightening'], price: 29000, was: 38000,
    rat: 4.9, rev: 1284, best: true, deal: true, size: '30 ml',
    name: {
      en: 'Rose Glow Ampoule', es: 'Ampolla Rose Glow', zh: '玫瑰焕彩精华', ru: 'Сыворотка Rose Glow', vi: 'Tinh chất Rose Glow'
    },
    desc: {
      en: 'A lightweight rose water ampoule that floods dry skin with 72 hours of moisture and leaves a soft, lit-from-within glow.',
      es: 'Una ampolla ligera de agua de rosas que hidrata la piel seca durante 72 horas y deja un brillo suave y natural.',
      zh: '轻盈玫瑰精华，为干燥肌肤注入72小时水分，由内而外透出柔亮光泽。',
      ru: 'Лёгкая сыворотка на основе розовой воды: 72 часа увлажнения и мягкое сияние кожи.',
      vi: 'Tinh chất hoa hồng mỏng nhẹ, cấp ẩm 72 giờ và mang lại vẻ rạng rỡ tự nhiên.'
    }
  },
  {
    id: 'p2', img: 'img/p2.jpg', cat: 'skincare', concerns: ['pores', 'sensitive'], price: 19000, was: 26000,
    rat: 4.8, rev: 932, best: false, deal: false, size: '120 ml',
    name: {
      en: 'Rice Enzyme Cleanser', es: 'Limpiador enzimático de arroz', zh: '大米酵素洁面', ru: 'Рисовый ферментный гель', vi: 'Sữa rửa mặt enzyme gạo'
    },
    desc: {
      en: 'Fine rice powder buffs away dead cells and sunscreen residue without stripping, leaving skin smooth and comfortable.',
      es: 'El fino polvo de arroz elimina células muertas y restos de protector solar sin resecar, dejando la piel suave y cómoda.',
      zh: '细腻米粉温和带走老废角质与防晒残留，洗后不紧绷，肌肤柔滑舒适。',
      ru: 'Мелкая рисовая пудра мягко удаляет ороговевшие клетки и остатки SPF, не стягивая кожу.',
      vi: 'Bột gạo mịn loại bỏ tế bào chết và kem chống nắng mà không làm khô, da mịn màng dễ chịu.'
    }
  },
  {
    id: 'p3', img: 'img/p3.jpg', cat: 'skincare', concerns: ['sensitive', 'hydration', 'antiaging'], price: 32000, was: 42000,
    rat: 4.9, rev: 2045, best: true, deal: true, size: '50 ml',
    name: {
      en: 'Ceramide Barrier Cream', es: 'Crema barrera con ceramidas', zh: '神经酰胺屏障面霜', ru: 'Крем с церамидами', vi: 'Kem dưỡng ceramide'
    },
    desc: {
      en: 'A rich but fast-absorbing cream with five ceramides that rebuilds a stressed skin barrier overnight.',
      es: 'Una crema nutritiva de rápida absorción con cinco ceramidas que reconstruye la barrera cutánea durante la noche.',
      zh: '蕴含五种神经酰胺的滋润面霜，吸收迅速，一夜修护受损屏障。',
      ru: 'Насыщенный, но быстро впитывающийся крем с пятью церамидами восстанавливает барьер кожи за ночь.',
      vi: 'Kem dưỡng đậm đặc nhưng thấm nhanh với 5 loại ceramide, phục hồi hàng rào da qua đêm.'
    }
  },
  {
    id: 'p4', img: 'img/p4.jpg', cat: 'makeup', concerns: ['hydration'], price: 15000, was: 19000,
    rat: 4.7, rev: 3110, best: true, deal: false, size: '4 g',
    name: {
      en: 'Velvet Lip Tint', es: 'Tinte labial velvet', zh: '丝绒唇釉', ru: 'Тинт для губ Velvet', vi: 'Son kem Velvet'
    },
    desc: {
      en: 'A blurring, transfer-resistant tint in MLBB rose. Fades into a natural stain instead of flaking.',
      es: 'Un tinte difuminador y resistente a la transferencia en rosa MLBB. Se desvanece en un tono natural sin descamarse.',
      zh: '柔雾质地、持久不沾杯的玫瑰MLBB色，层层褪为自然唇色，不拔干起皮。',
      ru: 'Тинт с эффектом размытия и стойкостью к переносу в оттенке MLBB. Сходит в естественный оттенок.',
      vi: 'Son kem lì mịn, lâu trôi tông hồng MLBB, phai thành màu môi tự nhiên không bong tróc.'
    }
  },
  {
    id: 'p5', img: 'img/p5.jpg', cat: 'makeup', concerns: ['pores'], price: 34000, was: 45000,
    rat: 4.8, rev: 878, best: false, deal: false, size: '15 g + refill',
    name: {
      en: 'Perfect Cushion SPF50+', es: 'Cushion Perfecto SPF50+', zh: '完美气垫 SPF50+', ru: 'Кушон Perfect SPF50+', vi: 'Phấn nước Perfect SPF50+'
    },
    desc: {
      en: 'Buildable medium coverage with a semi-matte finish, SPF50+ PA+++ and a refill included.',
      es: 'Cobertura media modulable con acabado semimate, SPF50+ PA+++ y recarga incluida.',
      zh: '可叠加的中等遮瑕，半哑光妆效，SPF50+ PA+++，附替换芯。',
      ru: 'Среднее перекрытие с полуматовым финишем, SPF50+ PA+++, сменный блок в комплекте.',
      vi: 'Che phủ trung bình, lớp finish bán lì, SPF50+ PA+++, tặng kèm lõi thay thế.'
    }
  },
  {
    id: 'p6', img: 'img/p6.jpg', cat: 'skincare', concerns: ['hydration', 'sensitive'], price: 18000, was: 25000,
    rat: 4.9, rev: 1760, best: true, deal: true, size: '10 sheets',
    name: {
      en: 'Daily Sheet Mask Set', es: 'Set de mascarillas diarias', zh: '每日面膜 10片装', ru: 'Набор ежедневных масок', vi: 'Set mặt nạ giấy 10 miếng'
    },
    desc: {
      en: 'Ten ampoule-soaked masks in three variants — hydrating, soothing and brightening — for a five-minute reset.',
      es: 'Diez mascarillas impregnadas en ampolla en tres variantes — hidratante, calmante y luminosa — para un reset de cinco minutos.',
      zh: '10片精华面膜，三款可选——补水、舒缓、提亮，五分钟快速急救。',
      ru: 'Десять масок, пропитанных ампулой, в трёх вариантах — увлажнение, успокоение и сияние.',
      vi: 'Mười miếng mặt nạ tẩm tinh chất với ba loại — cấp ẩm, dịu da và sáng da — cho năm phút thư giãn.'
    }
  },
  {
    id: 'p7', img: 'img/p7.jpg', cat: 'hairbody', concerns: ['pores', 'sensitive'], price: 24000, was: 30000,
    rat: 4.6, rev: 640, best: false, deal: false, size: '500 ml',
    name: {
      en: 'Scalp Balance Shampoo', es: 'Champú equilibrante', zh: '头皮平衡洗发水', ru: 'Шампунь для баланса кожи головы', vi: 'Dầu gội cân bằng da đầu'
    },
    desc: {
      en: 'A low-pH shampoo with menthol and panthenol that calms an oily, itchy scalp without over-drying hair.',
      es: 'Un champú de pH bajo con mentol y pantenol que calma el cuero cabelludo graso y con picor sin resecar el cabello.',
      zh: '弱酸性配方，含薄荷醇与泛醇，舒缓油腻发痒的头皮，同时不干燥发丝。',
      ru: 'Шампунь с низким pH, ментолом и пантенолом успокаивает жирную и зудящую кожу головы.',
      vi: 'Dầu gội pH thấp với bạc hà và panthenol làm dịu da đầu dầu, ngứa mà không làm khô tóc.'
    }
  },
  {
    id: 'p8', img: 'img/p8.jpg', cat: 'hairbody', concerns: ['hydration'], price: 21000, was: 28000,
    rat: 4.7, rev: 512, best: false, deal: false, size: '200 ml',
    name: {
      en: 'Shea Body Butter', es: 'Manteca corporal de karité', zh: '乳木果身体乳霜', ru: 'Масло ши для тела', vi: 'Bơ dưỡng thể hạt mỡ'
    },
    desc: {
      en: 'Whipped shea and squalane for elbows, knees and winter legs. Sinks in fast, no sticky film.',
      es: 'Karité batido y escualano para codos, rodillas y piernas de invierno. Se absorbe rápido, sin película pegajosa.',
      zh: '乳木果与角鲨烷打发质地，针对手肘、膝盖与冬季干燥双腿，吸收快不黏腻。',
      ru: 'Взбитое масло ши со скваланом для локтей, коленей и сухой кожи зимой. Быстро впитывается.',
      vi: 'Bơ hạt mỡ đánh bông cùng squalane cho khuỷu tay, đầu gối và làn da mùa đông. Thấm nhanh, không dính.'
    }
  },
  {
    id: 'p9', img: 'img/p9.jpg', cat: 'kfood', concerns: [], price: 5500, was: 7000,
    rat: 4.5, rev: 2410, best: true, deal: false, size: '60 g',
    name: {
      en: 'Honey Butter Chips', es: 'Chips de miel y mantequilla', zh: '蜂蜜黄油薯片', ru: 'Чипсы медово-сливочные', vi: 'Snack bơ mật ong'
    },
    desc: {
      en: 'The Korean convenience-store classic: sweet, salty and impossible to stop at one bag.',
      es: 'El clásico de las tiendas coreanas: dulce, salado e imposible de parar en una bolsa.',
      zh: '韩国便利店经典零食：甜咸交织，一包根本停不下来。',
      ru: 'Классика корейских магазинов: сладко-солёный вкус, невозможно остановиться.',
      vi: 'Món ăn vặt huyền thoại của Hàn Quốc: ngọt mặn hài hòa, ăn một gói là không dừng được.'
    }
  },
  {
    id: 'p10', img: 'img/p10.jpg', cat: 'kfood', concerns: [], price: 6500, was: 8000,
    rat: 4.4, rev: 1020, best: false, deal: false, size: '110 g',
    name: {
      en: 'Tteokbokki Cup', es: 'Vaso de tteokbokki', zh: '杯装辣炒年糕', ru: 'Чашка ттокпокки', vi: 'Cốc tokbokki'
    },
    desc: {
      en: 'Just add hot water for chewy rice cakes in a sweet-spicy gochujang sauce. Ready in four minutes.',
      es: 'Solo añade agua caliente para unos pasteles de arroz en salsa gochujang dulce y picante. Listo en cuatro minutos.',
      zh: '只需加热水，Q弹年糕裹上甜辣苦椒酱，四分钟即食。',
      ru: 'Просто добавьте горячую воду: тянущиеся рисовые клёцки в сладко-остром соусе кочхуджан. Готово за 4 минуты.',
      vi: 'Chỉ cần thêm nước nóng là có bánh gạo dai trong sốt gochujang cay ngọt, sẵn sàng sau bốn phút.'
    }
  },
  {
    id: 'p11', img: 'img/p11.jpg', cat: 'goods', concerns: [], price: 12000, was: 0,
    rat: 4.9, rev: 388, best: false, deal: false, size: '9 cm',
    name: {
      en: 'Cloud Keyring', es: 'Llavero nube', zh: '云朵钥匙扣', ru: 'Брелок Облачко', vi: 'Móc khóa Mây'
    },
    desc: {
      en: 'A palm-sized plush keyring with a tiny gold clasp — the small gift that always gets photographed.',
      es: 'Un llavero de peluche del tamaño de la palma con un pequeño cierre dorado: el regalo que siempre sale en fotos.',
      zh: '掌心大小的毛绒钥匙扣，配金色小扣环——总能出现在照片里的那份小礼物。',
      ru: 'Плюшевый брелок размером с ладонь с маленькой золотой застёжкой — подарок, который всегда фотографируют.',
      vi: 'Móc khóa thú nhồi bông cỡ lòng bàn tay với khóa vàng nhỏ — món quà luôn xuất hiện trong ảnh.'
    }
  },
  {
    id: 'p12', img: 'img/p12.jpg', cat: 'lifestyle', concerns: [], price: 27000, was: 35000,
    rat: 4.8, rev: 205, best: false, deal: false, size: '500 ml',
    name: {
      en: 'Daily Tumbler 500 ml', es: 'Vaso térmico 500 ml', zh: '日常保温杯 500ml', ru: 'Термокружка 500 мл', vi: 'Bình giữ nhiệt 500ml'
    },
    desc: {
      en: 'Double-walled stainless steel that keeps drinks cold for 12 hours and fits every cup holder.',
      es: 'Acero inoxidable de doble pared que mantiene las bebidas frías 12 horas y entra en cualquier portavasos.',
      zh: '双层不锈钢，冷饮保冷12小时，适配各种杯架。',
      ru: 'Двустенная нержавеющая сталь: холод 12 часов, помещается в любой подстаканник.',
      vi: 'Thép không gỉ hai lớp, giữ lạnh 12 giờ và vừa mọi ngăn để cốc.'
    }
  }
];

KC.REVIEWS = [
  {
    who: 'Camila R.', city: { en: 'Madrid, Spain', es: 'Madrid, España', zh: '西班牙 马德里', ru: 'Мадрид, Испания', vi: 'Madrid, Tây Ban Nha' }, flag: '🇪🇸', stars: 5, prod: 'p3',
    text: {
      en: 'My skin barrier was wrecked after winter. Three weeks with the ceramide cream and my cheeks stopped stinging. Shipping to Spain took 8 days with tracking.',
      es: 'Mi barrera cutánea estaba destrozada después del invierno. Tres semanas con la crema de ceramidas y mis mejillas dejaron de escocerme. El envío a España tardó 8 días con seguimiento.',
      zh: '冬天之后我的皮肤屏障几乎崩溃。用了三周神经酰胺面霜，脸颊不再刺痛。到西班牙用了8天，全程可追踪。',
      ru: 'После зимы кожа была в ужасном состоянии. Три недели с кремом с церамидами — и щёки перестали щипать. Доставка в Испанию 8 дней, трек отслеживался.',
      vi: 'Hàng rào da của mình hỏng hẳn sau mùa đông. Ba tuần dùng kem ceramide, má không còn rát. Giao về Tây Ban Nha 8 ngày, có theo dõi.'
    }
  },
  {
    who: 'Yuki T.', city: { en: 'Ho Chi Minh City, Vietnam', es: 'Ciudad Ho Chi Minh, Vietnam', zh: '越南 胡志明市', ru: 'Хошимин, Вьетнам', vi: 'TP. Hồ Chí Minh, Việt Nam' }, flag: '🇻🇳', stars: 5, prod: 'p4',
    text: {
      en: 'The tint colour is exactly like the photos and it does not dry my lips. Paid with MoMo and the order arrived in five days — faster than local shops.',
      es: 'El color del tinte es igual que en las fotos y no me seca los labios. Pagué con MoMo y llegó en cinco días, más rápido que las tiendas locales.',
      zh: '唇釉颜色和图片完全一致，嘴唇也不干。用 MoMo 付款，五天就到了，比本地店铺还快。',
      ru: 'Оттенок тинта точно как на фото и губы не сушит. Оплатила через MoMo, заказ пришёл за пять дней — быстрее местных магазинов.',
      vi: 'Màu son giống hệt ảnh và không làm khô môi. Thanh toán bằng MoMo, năm ngày là nhận được, còn nhanh hơn shop trong nước.'
    }
  },
  {
    who: 'Анна К.', city: { en: 'Almaty, Kazakhstan', es: 'Almatý, Kazajistán', zh: '哈萨克斯坦 阿拉木图', ru: 'Алматы, Казахстан', vi: 'Almaty, Kazakhstan' }, flag: '🇰🇿', stars: 5, prod: 'p6',
    text: {
      en: 'Ordered the mask set for my mother. Customs papers were handled by the courier, and support answered in Russian on Telegram within minutes.',
      es: 'Pedí el set de mascarillas para mi madre. El mensajero gestionó los papeles de aduana y el soporte respondió en ruso por Telegram en minutos.',
      zh: '给妈妈买了面膜套装。海关单据由快递员处理，客服在 Telegram 上用俄语几分钟就回复了。',
      ru: 'Заказала набор масок для мамы. Таможенные документы оформил курьер, а поддержка в Telegram ответила по-русски за минуты.',
      vi: 'Mình đặt set mặt nạ cho mẹ. Giấy tờ hải quan do đơn vị vận chuyển lo, hỗ trợ trả lời bằng tiếng Nga trên Telegram trong vài phút.'
    }
  }
];
