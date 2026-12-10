// Windows use existing documented deadlines; no progress IDs are added or changed.
(function(g){
g.safetyWindows=[
 {after:'m21',until:'m27',items:['audit-house-repairs','necklace'],jobs:['m22','m23','m24','m25','m26'],text:'Подготовь дом и выполни просьбы до миссии «Возвращение домой».'},
 {after:'day',until:'recal',jobs:['clock'],text:'Проверь звонок Люсии: «Конец смены» ограничен временем, до 16:00. Выполни при появлении; не жди конца главы.'},
 {after:'m17',until:'tourist',jobs:['m18'],items:['scooter'],text:'Продолжи поручения Ширли до конца первой главы.'},
 {after:'build',until:'swamped',jobs:['bell'],items:['bar'],text:'Проверь приглашение Кэла в бар до встречи с Брайаном. Точный дедлайн приглашения спорный.'},
 {after:'lost',until:'recal',items:['family-savings-check'],text:'До входа домой и запуска миссии «Перезагрузка» проверь семейные накопления.'},
 {after:'girls',until:'moses',items:['audit-free-registration'],text:'До первой встречи с Мозесом выбери машину для бесплатной регистрации.'},
 {after:'m57',until:'checkout',items:['audit-necklace-return'],text:'Проверь возврат ожерелья до выезда из мотеля, если оно было заложено.'},
 {after:'m72',until:'m96',items:['mural-start','mural1','mural2','mural3','mural4','mural5'],text:'Открой публикацию 1010 и проверь рисунки до подготовки банка. Точные сроки отдельных рисунков уточняются.'},
 {after:'m112',until:'m148',jobs:['m121'],text:'После знакомства с Эдди проверь приглашение на вечеринку; выполни при первой возможности.'},
 {after:'down',until:'tourist',items:['meditation'],text:'Проверь приглашение Люсии на балкон после «Возвращения на землю».'},
 {after:'m114',until:'m148',jobs:['m136'],text:'Когда появится звонок Шейны, выполни её поручение «Вам звонят бесплатно…» за Люсию.'},
 {after:'m119',until:'m148',jobs:['m122'],items:['kd-bike'],text:'После проморолика проверь вызов Дре’Куана и его подарок.'},
 {after:'m117',until:'m137',jobs:['m120'],text:'«Плохой водитель!» — выполнить до начала миссии «Игра силой». Если хочешь уникальную награду, проверь выбор в карточке.'},
 {after:'m120',until:'m148',items:['felipe'],jobs:['mf-felipe-gift'],text:'Если оставил Фелипе в живых, проверь его подарок, когда появится поручение.'}
];
const girls=g.missions.find(m=>m.id==='girls');if(girls&&!girls.items.includes('audit-jacket-save'))girls.items.push('audit-jacket-save');
// Connected story transitions: checks must be presented before the preceding playable segment.
g.linkedTransitions=[{from:'tourist',to:'home'},{from:'m148',to:'m149'}];
// Presentation groups only: canonical marks remain in safety/items/missions.
g.chapterSafetyGroups={
  "1": [
    {
      "title": "При первом доступе",
      "tone": "review",
      "text": "Забери деньги и коробку сигар при первой возможности; проверь распродажу. Точные сроки некоторых событий не установлены.",
      "items": [
        "opening-cash",
        "cigar",
        "sale"
      ]
    },
    {
      "anchor": "m27",
      "phase": "before",
      "tone": "review",
      "text": "Подготовь дом и выполни просьбы до освобождения Люсии.",
      "items": [
        "audit-house-repairs",
        "necklace"
      ],
      "jobs": [
        "m22",
        "m23",
        "m24",
        "m25",
        "m26"
      ]
    },
    {
      "anchor": "down",
      "phase": "after",
      "tone": "review",
      "text": "После возвращения проверь приглашение на балкон.",
      "items": [
        "meditation"
      ]
    },
    {
      "anchor": "day",
      "phase": "during",
      "tone": "critical",
      "text": "Осмотри яхту, затем проверь звонок Люсии. «Конец смены» лучше выполнить при появлении, до 16:00.",
      "items": [
        "yacht"
      ],
      "jobs": [
        "clock"
      ]
    },
    {
      "anchor": "swamped",
      "phase": "before",
      "tone": "review",
      "text": "Проверь приглашение Кэла в бар до встречи с Брайаном. Точный срок приглашения спорный.",
      "items": [
        "bar"
      ],
      "jobs": [
        "bell"
      ]
    },
    {
      "anchor": "don",
      "phase": "during",
      "tone": "critical",
      "text": "Осмотри багажник до уничтожения машины и место рядом с раковиной до ухода.",
      "items": [
        "revolver",
        "donnie-glasses"
      ]
    },
    {
      "anchor": "recal",
      "phase": "before",
      "tone": "critical",
      "text": "Сделай отдельное ручное сохранение до входа домой. Проверь семейные накопления.",
      "items": [
        "family-savings-check",
        "ashes",
        "orca-book",
        "hook"
      ],
      "jobs": [
        "lost",
        "m33"
      ]
    },
    {
      "anchor": "tourist",
      "phase": "before",
      "tone": "critical",
      "text": "Закрой оставшиеся дела Ширли и проверь прежний дом. Некоторые книги доступны в других местах.",
      "items": [
        "rum",
        "scooter",
        "lethal",
        "body"
      ],
      "jobs": [
        "m17",
        "m18"
      ]
    },
    {
      "anchor": "home",
      "phase": "during",
      "tone": "critical",
      "text": "Следующее задание запускается связанной цепочкой. Куртку Энди нужно получить уже в этой миссии.",
      "items": [
        "andy-jacket"
      ]
    }
  ],
  "2": [
    {
      "anchor": "girls",
      "phase": "after",
      "tone": "review",
      "text": "Если куртка Энди получена, сохрани комплект с ней в гардеробе до возвращения в мотель. Возможное исчезновение куртки описано игроками.",
      "items": [
        "audit-jacket-save"
      ]
    },
    {
      "anchor": "moses",
      "phase": "before",
      "tone": "critical",
      "text": "Выбери машину без трекера для однократной бесплатной регистрации. Обычная регистрация позже остаётся доступной.",
      "items": [
        "audit-free-registration"
      ]
    },
    {
      "title": "Во время побочных заданий",
      "tone": "review",
      "text": "Клубнику съешь при предложении. Ковбойскую шляпу надёжнее купить Люсией в этой главе.",
      "items": [
        "strawberry",
        "cowboy"
      ]
    },
    {
      "anchor": "checkout",
      "phase": "before",
      "tone": "critical",
      "text": "До выселения осмотри мотель, проверь возврат ожерелья у Линды и временные дела. Некоторые коллекционные предметы имеют альтернативные места.",
      "items": [
        "help-book",
        "wizard",
        "vicki",
        "victor",
        "bryson",
        "wyman-engine",
        "delights-pool",
        "audit-necklace-return"
      ],
      "jobs": [
        "m57"
      ]
    }
  ],
  "3": [
    {
      "title": "В начале главы",
      "tone": "critical",
      "text": "Сначала открой публикацию 1010 в телефоне, затем ищи рисунки.",
      "items": [
        "mural-start"
      ]
    },
    {
      "title": "Дополнительная проверка",
      "tone": "review",
      "text": "Проверь выступление и VIP-разговор до встречи с Даймзом.",
      "items": [
        "club-vip"
      ]
    },
    {
      "anchor": "m74",
      "phase": "during",
      "tone": "review",
      "text": "Проверь условия передачи статуэтки Халифаксу и получения часов; продолжи цепочку до конца главы.",
      "items": [
        "bobby"
      ],
      "jobs": [
        "m74"
      ]
    },
    {
      "anchor": "m96",
      "phase": "before",
      "tone": "review",
      "text": "Лучше сфотографировать пять рисунков до подготовки банка. Точные сроки отдельных рисунков уточняются.",
      "items": [
        "mural1",
        "mural2",
        "mural3",
        "mural4",
        "mural5",
        "cheetah"
      ]
    },
    {
      "anchor": "m101",
      "phase": "during",
      "tone": "review",
      "text": "Заверши тренировку с сейфом и проверь награду до ухода.",
      "items": [
        "gil"
      ]
    },
    {
      "anchor": "m102",
      "phase": "during",
      "tone": "review",
      "text": "Вернись в комнату фотосъёмки и забери пистолет до ухода.",
      "items": [
        "monty"
      ]
    },
    {
      "anchor": "m107",
      "phase": "during",
      "tone": "critical",
      "text": "Осмотри первую комнату квартиры до побега.",
      "items": [
        "redbag"
      ]
    },
    {
      "anchor": "m109",
      "phase": "before",
      "tone": "critical",
      "text": "Проверь квартиру, гараж и автомобиль Ванессы, временные поручения и цепочки. Часть предметов имеет альтернативы; не все сроки одинаково подтверждены.",
      "items": [
        "growler",
        "passion",
        "twopricks",
        "hotel-cars",
        "hustler"
      ],
      "jobs": [
        "m95",
        "side178"
      ]
    }
  ],
  "4": [
    {
      "anchor": "m112",
      "phase": "after",
      "tone": "review",
      "text": "Познакомься с Эдди у бассейна и проверь приглашение на вечеринку. Выполни при первой возможности; точный крайний срок не подтверждён.",
      "jobs": [
        "m112",
        "m121"
      ],
      "title": "В начале главы · знакомство с Эдди"
    },
    {
      "anchor": "side202",
      "phase": "during",
      "tone": "review",
      "text": "Осмотри заднюю комнату ангара за красной дверью до ухода.",
      "items": [
        "pete"
      ]
    },
    {
      "anchor": "m114",
      "phase": "after",
      "tone": "review",
      "text": "Выполни временное поручение Шейны за Люсию, когда появится звонок.",
      "jobs": [
        "m136"
      ]
    },
    {
      "anchor": "m122",
      "phase": "during",
      "tone": "review",
      "text": "Проверь подарок Дре’Куана после его вызова.",
      "items": [
        "kd-bike"
      ]
    },
    {
      "anchor": "m123",
      "phase": "during",
      "tone": "review",
      "text": "Проверь предложение усиления Люсии в зале.",
      "items": [
        "lucia-steroids"
      ]
    },
    {
      "anchor": "m137",
      "phase": "before",
      "after": "m117",
      "tone": "critical",
      "text": "«Плохой водитель!» появляется после работы в охране клуба. Не начинай «Игру силой», пока не выполнишь это побочное задание. Если нужна уникальная машина, оставь Фелипе в живых.",
      "jobs": [
        "m120"
      ]
    },
    {
      "anchor": "m144",
      "phase": "during",
      "tone": "critical",
      "text": "В финальной части за Джейсона проверь оружие Франсиско перед посадкой в фургон.",
      "items": [
        "francisco"
      ]
    },
    {
      "anchor": "m148",
      "phase": "before",
      "tone": "critical",
      "text": "До начала «Заката» закрой доступные городские дела и сделай отдельное ручное сохранение. Подарок Фелипе доступен только при соответствующем выборе; катер — для Ultimate Edition.",
      "items": [
        "felipe",
        "jack-sheepe",
        "ultimate-boat"
      ],
      "jobs": [
        "mf-felipe-gift"
      ]
    }
  ],
  "5": [
    {
      "anchor": "m156",
      "phase": "before",
      "tone": "review",
      "text": "Проверь подготовку к желаемому финалу. Отдельные необратимые предметы этой главы пока не подтверждены.",
      "always": true
    },
    {
      "anchor": "m158",
      "phase": "before",
      "tone": "critical",
      "text": "Создай отдельное ручное сохранение. После титров свободные дела снова доступны, но сюжетные миссии нельзя переиграть.",
      "always": true
    }
  ]
};

})(window.GUIDE);
