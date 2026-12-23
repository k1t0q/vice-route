/* Visit conditions: reported windows are distinct from examples and unknowns. */
(function(root){
'use strict';
const unknownTime='',unknownHero='',unknownParty='';
const profiles={};
function visit(ids,time,hero,party,prepare,retry,sources=[]){for(const id of ids.split(' '))profiles[id]={time:time||unknownTime,hero:hero||unknownHero,party:party||unknownParty,prepare,retry,sources};}
const vc='https://gta6vc.ru/guides/',guias='https://guiasgta6.com/en/';
visit('gps-43','12:00–13:00 по игровым часам.','Джейсон или Люсия.','Один герой: так описано прохождение; вдвоём не подтверждено.','Свободная игра. Подойди к Sunlite Motel со стороны красного навеса Bobby Hurricane’s.','Упрись в первую дверь справа у стеклоблоков; уйди по дальней лестнице к улице. Если сцены нет, освободи бордюр у столиков, отъедь и вернись в тот же дневной интервал.',[vc+'gta6-scarface-easter-egg/',guias+'easter-eggs/gta-6-scarface-little-friend-easter-egg/']);
visit('gps-40','После 00:00. В прохождении шар замечен около 03:40–03:51 — это пример, не обязательная минута.','Показано прохождение за Джейсона; Люсия отдельно не подтверждена.',null,'Haymarket в Оушен-Бич: из вестибюля налево к двум лифтам.','Сначала проверь красный шар и ограждение у левого лифта. Если шара нет, вернись ночью; затем вызывай правый лифт.',[vc+'gta6-stephen-king-easter-eggs/',guias+'easter-eggs/gta-6-ufo-alien-locations/']);
visit('gps-70 gps-71 gps-89','Начало у маяка: после 22:00. Финальный корабль: после 01:00, до рассвета.','Джейсон или Люсия.','По гайду лучше одному; обязательность одиночного режима не доказана.','Лодка со снаряжением для дайвинга и бинокль; металлоискатель поможет под водой.','Пройди призраков → журнал → затонувшее судно. После ножа вернись на вершину маяка и смотри на северо-восток.', ['https://www.videogameschronicle.com/guide/gta-6-cursed-knife-ghost-ship-easter-egg-walkthrough/']);
visit('gps-78 gps-79 gps-80','Встречи с котом — в разные игровые дни; между этапами минимум сутки. Финал ночью, точные часы не указаны.','Татуировка Zombie Deer Motif предназначена Джейсону; прохождение за Люсию отдельно не подтверждено.',null,'Ищи пешком по мяуканью. Журнал под столом в Benson Real Estate сканируется через WAiNK.','Кот должен исчезнуть с мяуканьем дважды. После второго раза пропусти ещё сутки. На кладбище дождись горящих свечей.', ['https://gta6.house/guides/gta-6-pet-cemetery-easter-egg-ghost-cat']);
visit('gps-91',null,'Джейсон или Люсия, любая глава.','Приезжай один.','Лодка от причала южнее Hyde Island; перед началом сохранись. Оружие временно забирают.','Побегай по острову. При гибели вернись с материка. Не уходи с острова до окончания охоты.',[guias+'easter-eggs/gta-6-hyde-island-kidnapping-hunter/']);
visit('gps-23','Час, погода и глава для дорожной встречи не установлены.',null,null,'Дорога южнее Hamlet. Задания Кирка — отдельное продолжение.','Убежавшее существо ведёт к чучелу в зелёном тумане; подойди к туману и дождись сцены.',[guias+'guides/gta-6-bigfoot-sasquatch-easter-egg/']);
visit('gps-83',null,'Описанная последовательность — за Джейсона; за Люсию не подтверждена.',null,'Сохранение, фонарик и огонь: коктейли Молотова либо канистра на алтаре.','Положи оглушённого игрового NPC в центр рисунка. Против существа нужен огонь; на складе есть запас Молотовых.',[guias+'guides/gta-6-pentagram-ritual-altar-capri/']);
visit('gps-72','Ночью; точный час не указан.',null,null,'Бинокль: наблюдай за каналом издалека.','Не подходи вплотную. Отдельно проверь соседние Intriguing Substance и карточку Ratster.',[guias+'easter-eggs/all-gta-6-easter-eggs/',vc+'gta6-ninja-turtles-easter-egg/']);
visit('gps-74','Час не указан. Распродажа доступна с главы 2.','Шляпу могут носить Джейсон и Люсия.',null,'$35; синий дом с флагом на юге Порт-Геллхорна.','До главы 2 двор может быть пуст. Осмотри диван и чехол гитары.',[guias+'easter-eggs/all-gta-6-easter-eggs/']);
visit('gps-92',null,'Награды: кепка J для Джейсона и L для Люсии. Совместное получение не подтверждено.',null,'Развалины Lawton Co. Paper Mill; ищи фиолетовый брезент.','После взаимодействия посмотри вверх, найди блок и подпрыгни под ним с верхних руин.',[guias+'easter-eggs/all-gta-6-easter-eggs/']);
visit('gps-41',null,null,null,'Доступ после пролога. Trinity Apartments: нужна наружная лестница на крышу.','Запертая квартира не мешает осмотреть набор на крыше и оранжевый ящик.',[guias+'easter-eggs/all-gta-6-easter-eggs/']);
visit('gps-42',null,null,null,'Западный причал Trinity Apartments; лодка Slice of Life.','Это осмотр лодки, а не отдельный этап с обязательной катсценой.',[guias+'easter-eggs/all-gta-6-easter-eggs/']);
visit('gps-59',null,null,null,'Пляжный дом на Surfside Drive; ищи действие Break In у гаража.','Отсылка — обстановка внутри гаража. Обязательная связь с двумя другими точками Декстера не установлена.',[guias+'easter-eggs/all-gta-6-easter-eggs/']);
visit('gps-49',null,null,null,'Задний вход Marbelle Hotel, NW 8th Street; фонарик.','На крыше прочитай записку. Сейф внизу: 955214. Открытие сейфа снимает туман.',[guias+'easter-eggs/gta-6-ufo-alien-locations/']);
visit('gps-54',null,null,null,'Cicada Avenue возле Bluegrass: ананас у остановки.','Зайди внутрь. Для этой визуальной отсылки отдельная сцена не описана.');
visit('gps-25',null,null,null,'Лодка и дайверское снаряжение; морское дно к юго-востоку от Gloriana Key.','Щупальца обвивают затонувшее судно. Это неподвижная находка; нападение Кракена не описано.');
visit('gps-44','Во время задания Day Release; свободный выбор часа не описан.',null,'Состав персонажей задаёт миссия, возможность отдельного визита вдвоём не подтверждена.','Во время вечеринки на яхте пройди к корме.','Свободное повторение после миссии не подтверждено; не обещаем повторную сцену.');
visit('gps-47',null,null,null,'Высокая красно-белая мачта Bluegrass; предстоит подъём по лестнице.','Ищи гнездо справа на верхней площадке и взаимодействие с яйцом.');
visit('gps-48',null,null,null,'Осмотр особняка с доступной территории.','Это предполагаемое архитектурное сходство. Подтверждённого события, таймера или награды нет.');
visit('gps-60','Осмотр доступен с главы 1; обязательное время не указано.',null,null,'Парусная лодка у дома Джейсона в Key Lento.','Приблизь изображение навигатора. Появление Майкла из этой отсылки не следует.');
visit('gps-82',null,null,null,'Берег Belpoint: сравни место с фото, чтобы не спутать с обычным крокодилом.','Отдельный триггер и гарантированное сканирование не установлены.');
visit('gps-24','Начало линии — глава 2, продолжение — глава 3. Точный час не указан.',null,null,'Заверши предшествующие работы Кайла и проверь сообщения.','Сам приезд на ферму не заменяет задания. Дождись продолжения линии.');
visit('gps-88',null,null,null,'Лодка до островка западнее Watson Bay.','Осмотри телефон в песке возле SOS и #sendbeer. Отдельная миссия не установлена.');
visit('gps-97',null,null,null,'Мини-гольф Wild West возле Waning Sands.','Ищи собаку с фигуркой на спине; отдельное взаимодействие не описано.');
visit('gps-100',null,null,null,'Дом с белой оградой и двумя пальмами в Belville.','Осмотри записи в гараже; это отсылка, разгадка с отдельным финалом не подтверждена.');
visit('secret-washington-ufo','Ночью: в сохранённом гайде рекомендовано после 22:00; точное окно источники дают по-разному.',null,'В сохранённом гайде рекомендовано одному; вдвоём не подтверждено.','Верхний открытый этаж парковки Aichi Condominiums.','Если нет синего кабриолета и разговора по телефону, вернись другой ночью ближе к полуночи.');
visit('secret-scared-shit-coveralls',null,'Джейсон или Люсия; костюм проверяй у выбранного героя.','Только один: с напарником нужный бокс не открывается.','После сюжетного посещения склада в главе 3. Сделай сохранение.','Проверь задний вход, этаж боксов и вторые синие ворота слева. Напарника оставь до визита.', ['https://showgamer.com/guides/8538-stoit-li-pit-iz-stakana-v-big-house-storage-v-gta-6-i-kak-poluchit-kostyum']);
visit('secret-berry',null,'Ведущий герой задания получает бонус. Выбери Джейсона или Люсию до начала.','Бонус напарнику не подтверждён; присутствие второго не означает получение улучшения.','Работы Кайла: опрыскивание полей, затем доставка химикатов.','Съешь предложенную ягоду сразу: запас в амбаре может исчезнуть. Повторная ягода в тот же визит бонус не суммирует.', ['https://www.gtaboss.gg/gta-6/guides/gta-6-mutated-strawberries']);
visit('secret-hell','Ночью, с главы 2. Точные часы не указаны.','Джейсон или Люсия.','Обязательно одному: присутствие напарника закрывает гараж.','Паркуйся в стороне от въезда, чтобы не перекрыть фургон.','Проверь главу и ночь; не вызывай второго героя к гаражу. В разговоре выбирай дружелюбные ответы.', ['https://www.gtaboss.gg/gta-6/guides/gta-6-circles-of-hell']);
visit('secret-ufo','После 00:00; часть гайдов советует после 02:00. Машина появляется не каждую ночь.','Джейсон или Люсия; сон и продолжение проходи тем же героем.','Старт только одному. Пришедший на финал напарник бонус автоматически не получает.','С главы 2. Запиши код из своего сна.','Пустая обочина не означает пропуск: отъедь, проспи до другой ночи и проверь снова.', ['https://www.gtaboss.gg/gta-6/guides/gta-6-ufo-abduction']);
visit('secret-flush','Скан QR без указанного часа; Frank’s Waffles открыт днём и ночью. При замке на значке вернись позже.','Выбери героя, которому нужен бонус; второй герой не получает его автоматически.',null,'Один QR-плакат, WAiNK и ответ TRUTH. Перед очистными сохранись.','Если Мёрл застрял, используй повтор контрольной точки. По GTA Boss второму герою можно позднее вернуться в камеру; отдельно в игре не проверено.', ['https://www.gtaboss.gg/gta-6/guides/gta-6-final-flush']);
visit('secret-1010','Точный час не указан. Сначала прочитай пост Snapmatic в начале главы 3.',null,null,'Игровая камера; проверь, что снимки засчитываются в 1010 Murals.','Если фото не считается, проверь исходный пост: без него съёмка не запускает коллекцию. Пост может исчезнуть по сюжету.', ['https://www.powerpyx.com/gta-6-all-1010-mural-locations/']);
visit('secret-growler',null,null,null,'Сначала письма на ноутбуке Буби, затем гараж.','Введи код гаража 92665. Если гараж закрыт после прежнего визита, повторный доступ не гарантирован.');
visit('secret-bunker','Первый разговор удобнее искать днём; точный интервал не установлен. Остальные этапы без указанного часа.','Джейсон или Люсия; с главы 3.',null,'Лодка для острова, фонарик для бункеров. Осматривай обороты фотографий.','Неактивная панель: вернись за уликами и дослушай записи. Код сам по себе не заменяет прохождение предыдущих этапов.', ['https://www.gtaboss.gg/gta-6/guides/gta-6-secret-bunker']);
visit('secret-crab',null,null,null,'Фонарик; включи питание станции, затем компьютер и журнал.','Три разных замка: CLEAVES → сейф 0072 → сарай 0212. При нападении следуй экранным подсказкам.');
visit('secret-tags',null,null,null,'WAiNK; 10 разных меток из 15 и переписка. Для регистрации Thrax нужно $70 000.','QR в туалете относится к «Последнему смыву». Проверь засчитанные метки, ответ в чате и приглашение.', ['https://www.gtaboss.gg/gta-6/guides/gta-6-no-flusher-tags']);
visit('secret-portal','Подстанции без указанного часа; финал у Reactor 2 — 19:00–06:00.','В сохранённом прохождении — Джейсон. Не меняй героя в пути.','Прохождение вдвоём не подтверждено; планируй одним героем.','Быстрая машина или вертолёт. Сначала включи телевизор на башне.','Быстрое перемещение, смерть, арест или смена героя сбрасывают цепочку по гайду. Если SMS не пришло, проверь порядок нажатий.',[guias+'easter-eggs/gta-6-vice-city-portal-tommy-vercetti/']);
visit('secret-gliding-man','Журналы без указанного часа. Радио сгоревшей Moreau Tower: около 03:00; шум с 22:00 — сообщения игроков.',null,null,'Прочитай все страницы трёх журналов. Сарай у Stone Hills: 69185.','Сюжетный финал загадки не доказан. Отсутствие сцены после журналов не означает ошибку маршрута.');
visit('secret-la-llorona','01:00–04:00 по сохранённому гайду.','Ограничение по герою не указано.','Для первой встречи — без напарника и розыска. Позже в проклятой машине можно ездить вдвоём: в гайде описан комментарий второго героя.','Обычная нелюбимая машина: в финале она сгорает.','Едь медленно; встреча случайная. Если нет тумана и фонаря, повтори другой ночью.');
visit('secret-dino-golf',null,null,null,'Поле Dino Golf южнее Frogswater; 18 лунок, игра бесплатная.','Проверяй счётчик лунок. Отдельный постоянный приз за полный круг не подтверждён.');
visit('secret-old-goliath',null,'Джейсон и Люсия.','Оба героя вместе — условие действия J+L.','С главы 2 после Coffee Break; возьми нож.','Осмотри старые инициалы на стволе. Проверь присутствие обоих героев.');
visit('secret-fountain-youth',null,'Эффект получает выпивший герой.','Совместный визит и автоматический бонус второму не подтверждены.','Каменный фонтан под беседкой в южной части Capri.','Эффект временный. Повторное действие, по гайдам, доступно через несколько игровых дней.');
visit('secret-panther-race',null,null,null,'Две альтернативные точки: Калага или Грейсон.','Не мешай мужчине у дерева, дождись приглашения. Если нет встречи, вернись позже. Золотая концентрация не гарантирована.');
visit('secret-kalaga-drain','После переключения на Low — пять раз поспать до утра. Точный час входа на плотину не указан.',null,null,'Сначала Low и рычаг в управлении Dawson Dam.','Оцени уровень озера на карте. Пистолет у машины можно подобрать под водой, не дожидаясь осушения.');
visit('secret-nancy-garage','Повторный визит примерно через двое игровых суток; точный час не указан.','Джейсон, с главы 3.',null,'Сначала разговор и звонок у вышки; потом записка на компьютере.','Не путай вышку и гараж: 6156 вводится в гараже в Moreau. Код сверь со своей запиской.');
visit('secret-belpoint-mystery',null,null,null,'Лодка, ручное сохранение до разговора с Максом; фонарик для яхты.','Разговор может быть однократным. Код сейфа на яхте сверяй с надписью у зелёной картины.');
visit('secret-half-respirator',null,'Люсия.',null,'Верстак за разноцветным домом на Vela Rota Drive.','Проверь раздел масок в гардеробе. Особый эффект концентрации не доказан.');
profiles['secret-la-llorona'].sources=['https://holdtoreset.com/where-to-find-the-la-llorona-ghost-in-gta-6/'];
profiles['secret-old-goliath'].sources=['https://gta6.house/guides/gta-6-carve-initials-tree-old-goliath'];
profiles['secret-nancy-garage'].sources=['https://gta6neonmap.com/en/places/easter-egg/manifest-canyon-cell-tower-nancys-tapped-call-mystery/'];
const patches={
 'gps-43':{conditions:'Sunlite Motel, Shore Drive, Ocean Beach.',steps:[
  'В 12:00–13:00 поднимись по лестнице у красного навеса Bobby Hurricane’s. На верхней галерее упрись в первую дверь справа, рядом с окном из стеклоблоков: отдельной кнопки открытия нет.',
  'Пройди галерею до дальнего конца и спустись по другой лестнице. Через переулок выйди к столикам на улице и дождись отъезда красного кабриолета.',
  'Вернись в тот же номер. Сразу за порогом подбери Little Friend W-10 с установленным глушителем. Осмотри ванную, деньги и другие предметы в комнате.',
  'После сцены можно проверить красный Albany Cereza Manana у спуска к воде южнее The Savannah на Waxman Island. В багажнике по гайду лежит красная гавайская рубашка; повторное появление не гарантировано.'
 ],reward:'Little Friend W-10 с глушителем; деньги и предметы в номере. Дополнительно по гайду — машина и рубашка на Waxman Island.',source:vc+'gta6-scarface-easter-egg/'},
 'gps-40':{conditions:'Haymarket, западная сторона Ocean Beach, напротив Starfish Island.',steps:[
  'Из вестибюля поверни налево в проход к лифтам. У левого ищи красный шар, табличку о неисправности и жёлтое ограждение.',
  'Вызови правый лифт. Если внутри разноцветные шары, войди и выбери на панели крышу.',
  'Дождись отключения света и появления клоуна. Когда двери откроются, осмотри розовый билет у порога и переверни его.'
 ],reward:'Сценка с клоуном и билет шоу Benny Bedson; отдельная награда не подтверждена.',source:vc+'gta6-stephen-king-easter-eggs/'},
 'gps-91':{steps:['Приплыви с южного причала и побегай по Hyde Island до сцены похищения. После пробуждения дождись открытия контейнера.','Возьми пистолет в освещённой зоне. Дробовик и патроны ищи на контейнерах к северо-западу; ещё припасы — на ящиках южнее.','Во время охоты не пытайся уплыть: ошейник остаётся активным. Используй укрытия и концентрацию.','После победы забери Island Poacher FF-50 с тела охотника. Дойди до лодочного сарая и открой сумку в лодке, чтобы вернуть снаряжение и получить деньги.'],source:guias+'easter-eggs/gta-6-hyde-island-kidnapping-hunter/'},
 'gps-23':{steps:['На дороге южнее Hamlet ищи Skunk Ape у туши оленя. При приближении он убежит в болото.','Следуй к чучелу с зелёным туманом. Останься рядом с ним до потери сознания и окончания сценки.','Полная линия охоты Кирка проходится отдельно: Search for the Skunk Ape → Search for Tree Effigies → Help Kirk Find Mr. Mangrove.'],source:guias+'guides/gta-6-bigfoot-sasquatch-easter-egg/'}
};
const locations={
 'gps-40':'Haymarket, западная сторона Ocean Beach, напротив Starfish Island.',
 'gps-41':'Trinity Apartments, Washington Island; наружная лестница на крышу.',
 'gps-42':'Причал к западу от Trinity Apartments.',
 'gps-43':'Sunlite Motel на Shore Drive, Ocean Beach; лестница у красного навеса Bobby Hurricane’s.',
 'gps-44':'Яхта Маттиа, кормовая часть палубы.',
 'gps-47':'Красно-белая радиомачта Bluegrass к северу от Hamlet.',
 'gps-48':'Особняк в Vice City по метке.',
 'gps-49':'Marbelle Hotel, NW 8th Street, рядом с Nine1Nine; вход сзади.',
 'gps-23':'Дорога и болото к югу от Hamlet.',
 'gps-54':'Cicada Avenue возле Bluegrass, у автобусной остановки.',
 'gps-59':'Гараж пляжного дома на Surfside Drive, юго-запад Key Lento.',
 'gps-60':'Парусная лодка во дворе дома Джейсона в Key Lento.',
 'gps-64':'Southpoint Airfield к югу от Hamlet.',
 'gps-65':'Крабовая исследовательская станция Gullet Marsh, Pelican Valley.',
 'gps-66':'Второй президентский бункер в лесу западнее Big Pine.',
 'gps-69':'Контейнер на стройке возле Lake Tallaloko.',
 'gps-70':'Маяк St. Lucia на Little Hardin Island.',
 'gps-71':'Разрушенный дом на островке к северо-западу от маяка St. Lucia.',
 'gps-89':'Затонувшее судно восточнее маяка St. Lucia; обзор корабля — с вершины маяка.',
 'gps-72':'Канал у очистных сооружений к северу от Millport.',
 'gps-74':'Дворовая распродажа у синего дома с американским флагом на юге Port Gellhorn.',
 'gps-78':'Улицы Grayson; офис Benson Real Estate севернее Pay ’n’ Spray.',
 'gps-79':'Лесное кладбище питомцев возле Grayson, у SR-73.',
 'gps-80':'Benson Real Estate в Grayson; журнал под столом.',
 'gps-82':'Берег Belpoint к северу от маяка.',
 'gps-83':'Заброшенный склад на севере Capri, западнее Top Fun Drones.',
 'gps-25':'Морское дно к юго-востоку от Gloriana Key.',
 'gps-87':'Дорога к западу от Starlet Motel, Kelly County.',
 'gps-24':'McKittrick Farm, Frogswater.',
 'gps-88':'Островок западнее Watson Bay, к северу от Riquezas Keys.',
 'gps-91':'Hyde Island, Lummox County; причал отправления — южнее острова на Moreau River.',
 'gps-92':'Руины Lawton Co. Paper Mill в Moreau, севернее Mount Kalaga.',
 'gps-94':'Peregrine Bay по метке.',
 'gps-97':'Мини-гольф Wild West возле Waning Sands.',
 'gps-98':'Президентский бункер на Sharktooth Island.',
 'gps-100':'Дом с белой оградой и двумя пальмами в Belville, Leonard County.'
};
// Prerequisites belong above the route; durations after an action stay in that action.
const access={
 'gps-41':'После пролога.','gps-44':'Только описанная сцена задания Day Release; повтор в свободной игре не подтверждён.',
 'gps-74':'С главы 2.','gps-60':'С главы 1.','gps-24':'Работы Кайла с главы 2; финал линии — глава 3.',
 'gps-91':'Любая глава; предшествующая миссия не требуется.',
 'secret-scared-shit-coveralls':'После сюжетного посещения склада в главе 3.',
 'secret-berry':'Работы Кайла: опрыскивание полей, затем доставка химикатов; с главы 2.',
 'secret-hell':'С главы 2.','secret-ufo':'С главы 2; сон и лаборатория следуют за первой встречей.',
 'secret-1010':'Прочитай пост Snapmatic в начале главы 3 до съёмки граффити.',
 'secret-bunker':'С главы 3. Сначала разговор с Хосе, затем улики в квартире.',
 'secret-tags':'С главы 3; 10 разных коммунальных меток из 15 и переписка в чате.',
 'secret-old-goliath':'С главы 2 после Coffee Break.','secret-nancy-garage':'С главы 3.'
};
const preparation={
 'gps-40':'','gps-43':'','gps-41':'','gps-42':'','gps-44':'','gps-47':'','gps-48':'','gps-49':'Фонарик.',
 'gps-23':'','gps-54':'','gps-59':'','gps-60':'','gps-72':'Бинокль.','gps-74':'$35.',
 'gps-78':'WAiNK для журнала и кладбища.','gps-79':'WAiNK для журнала и кладбища.','gps-80':'WAiNK для журнала и кладбища.',
 'gps-82':'','gps-88':'Лодка.','gps-92':'','gps-97':'','gps-100':'',
 'secret-washington-ufo':'','secret-scared-shit-coveralls':'Ручное сохранение до напитка.',
 'secret-berry':'','secret-hell':'Оставь въезд в гараж свободным для фургона.',
 'secret-ufo':'Запиши свой код во время сна.','secret-flush':'WAiNK. Ручное сохранение перед очистными.',
 'secret-1010':'Игровая камера.','secret-growler':'','secret-bunker':'Лодка и фонарик.',
 'secret-tags':'WAiNK; $70 000, если собираешься зарегистрировать Thrax.',
 'secret-portal':'Быстрая машина или вертолёт.','secret-gliding-man':'',
 'secret-la-llorona':'Своя обычная машина, которую не жалко: в финале она сгорит.',
 'secret-dino-golf':'','secret-old-goliath':'Любой нож в инвентаре.',
 'secret-fountain-youth':'','secret-panther-race':'','secret-kalaga-drain':'',
 'secret-nancy-garage':'','secret-belpoint-mystery':'Лодка, фонарик и сохранение до разговора с Максом.',
 'secret-half-respirator':''
};
function tidyProfiles(){
 for(const [id,p] of Object.entries(profiles)){
  if(access[id])p.requirements=access[id];
  if(Object.hasOwn(preparation,id))p.prepare=preparation[id];
 }
 profiles['gps-74'].time=unknownTime;
 profiles['gps-60'].time=unknownTime;
 profiles['gps-24'].time=unknownTime;
 profiles['gps-44'].time='Время задаёт миссия; отдельный час приезда не указан.';
 profiles['gps-91'].hero='Джейсон или Люсия.';
 profiles['secret-hell'].time='Ночью; точные часы не указаны.';
 profiles['secret-bunker'].hero='Джейсон или Люсия.';
 profiles['secret-1010'].time=unknownTime;
 profiles['secret-nancy-garage'].time=unknownTime;
 profiles['secret-nancy-garage'].hero='Джейсон.';
 profiles['secret-kalaga-drain'].time='Час посещения плотины не указан; осушение занимает несколько игровых дней.';
 for(const id of ['gps-78','gps-79','gps-80'])profiles[id].time='Финал ночью; точные часы не указаны. Встречи с котом проходят в разные игровые дни.';
 // Show only actionable conditions or a documented example of who completed it.
 const documentedHero={
  'gps-40':'За Джейсона (описанное прохождение).',
  'gps-78':'За Джейсона (описанное прохождение).',
  'gps-79':'За Джейсона (описанное прохождение).',
  'gps-80':'За Джейсона (описанное прохождение).',
  'gps-83':'За Джейсона (описанное прохождение).',
  'secret-portal':'За Джейсона (описанное прохождение).'
 };
 for(const [id,p] of Object.entries(profiles)){
  if(documentedHero[id])p.hero=documentedHero[id];
  if(p.time)p.time=p.time.replace(/(?:Точные часы|точные часы|Точный час|точный час|Час посещения плотины)[^.;]*не указан[ыа]?[.;]?\s*/g,'').trim();
  if(p.time&&(/не указан|не установл|не описан/.test(p.time))&&!/\d{1,2}:\d{2}|ночью|днём|после полуночи|в разные игровые дни|несколько игровых дней/.test(p.time))p.time='';
  if(p.hero&&/не подтвержден|не указано|не указан|не доказан/.test(p.hero))p.hero='';
  if(p.party&&/не подтвержден|не доказан|не указано|не указан/.test(p.party))p.party='';
 }
 profiles['secret-kalaga-drain'].time='';
}
tidyProfiles();
function tidyMain(g){
 const edits={
  'secret-washington-ufo':[[0,'Приезжай ночью, лучше после 22:00. По гайдам стоит приехать одному. ','']],
  'secret-scared-shit-coveralls':[[0,'С главы 3 приезжай','Приезжай'],[0,' Выбранный герой должен быть один, без напарника.',''],[1,'Сделай ручное сохранение. ','']],
  'secret-berry':[[0,'В главе 2 найти','Найди'],[1,' Начать тем героем, которому нужен бонус.','']],
  'secret-hell':[[0,'С главы 2 приехать одному ночью к','Подойди к']],
  'secret-ufo':[[0,'С главы 2 одному после полуночи: мигающая машина западнее Starlet Motel. Если пуста обочина — другая ночь.','На обочине к западу от Starlet Motel найди машину с мигающими фарами.'],[1,'тем же героем ','']],
  'secret-flush':[[1,'; ресторан доступен днём и ночью',''],[2,'Сделать сохранение, предупреждать','Предупреждать']],
  'secret-1010':[[0,'В начале главы 3 прочитать соответствующий пост Snapmatic — до начала фотосессии.','Открой и прочитай пост Snapmatic, чтобы запустить коллекцию 1010.']],
  'secret-bunker':[[0,'С главы 3, за Джейсона или Люсию. Днём отправляйся','Отправляйся']],
  'secret-tags':[[0,'С главы 3 отсканируй','Отсканируй']],
  'secret-portal':[[0,'Играть Джейсоном. ','']],
  'secret-gliding-man':[[3,' после наступления темноты',''],[3,'Поднимись к радио и проверь его около 03:00; некоторые игроки слышат шум уже с 22:00.','Поднимись к радио и проверь, слышен ли сигнал.']],
  'secret-la-llorona':[[0,'На своей обычной машине, без напарника и розыска, медленно проедь','Медленно проедь'],[0,' с 01:00 до 04:00',''],[0,' Если не получилось, повтори другой ночью.','']],
  'secret-old-goliath':[[0,'С главы 2 после Coffee Break приди','Подойди'],[0,' вместе с обоими героями',''],[1,'Возьми нож, осмотри','Осмотри']],
  'secret-nancy-garage':[[0,'С главы 3 приезжай','Приезжай'],[0,' за Джейсона','']],
  'secret-belpoint-mystery':[[0,'Перед разговором сделай ручное сохранение: Макс, по опубликованным прохождениям, говорит только один раз. ','']],
  'secret-half-respirator':[[0,'За Люсию найди','Найди']]
 };
 for(const s of g.secrets||[])for(const [i,from,to] of edits[s.id]||[])if(s.steps[i])s.steps[i]=s.steps[i].replace(from,to);
 const portal=g.secrets.find(s=>s.id==='secret-portal');if(portal)portal.steps=portal.steps.map(text=>text.replace('приезжай с 19:00 до 06:00','приезжай в финальное окно из блока «Время»'));
 const parking=g.finds.find(f=>f.id==='washington-ufo-start');if(parking)parking.note='';
 const gun=g.finds.find(f=>f.id==='catalog-unique-weapon-011');if(gun){gun.itemType='Уникальный пистолет-пулемёт';gun.itemDescription='Вариант Wortham W-10 с установленным глушителем. Оружие лежит на полу номера и подбирается вручную после уличной сцены.';gun.pickupLocation='На полу сразу за порогом номера Sunlite Motel.';}
}
function tidyCommunity(g,guides){
 for(const o of g.secretIndex||[]){
  const guide=guides[o.id]||o.communityGuide;if(!guide)continue;
  guide.location=locations[o.id]||o.where||o.region||o.note||'';
  if(o.id==='gps-43')guide.steps[0]=guide.steps[0].replace(/^В 12:00–13:00 поднимись/,'Поднимись');
  if(['gps-70','gps-71','gps-89'].includes(o.id)){
   guide.steps[0]='Подойди к маяку St. Lucia на Little Hardin Island и дождись сцены с двумя призраками.';
   guide.steps[4]='Найди Cursed Knife под водой. Вернись на вершину маяка в финальное окно из блока «Время» и осмотри море в бинокль.';
  }
  if(['gps-78','gps-79','gps-80'].includes(o.id))guide.steps=guide.steps.map(s=>s.replace(/^Ночью последуй/,'Последуй'));
  if(o.id==='gps-41')guide.steps[0]='Осмотри угловую квартиру; входная дверь заперта.';
 }
}

function apply(g){
 const egg=g.secretIndex.find(x=>x.id==='gps-43'),gun=g.finds.find(x=>x.id==='catalog-unique-weapon-011');
 if(egg&&gun){
  egg.title='«Лицо со шрамом» — Little Friend W-10';egg.nameAliases=['Little Friend W‑10','Scarface','Sunlite Motel'];
  egg.rewardFindId=gun.id;egg.rewardCatalogGroup=gun.catalogGroup;gun.mergedSecretId=egg.id;gun.catalogActive=false;
  egg.photos=[...(egg.photos||[]),...(gun.photos||[])].filter((p,i,a)=>a.findIndex(q=>q.url===p.url)===i);
  g.easterSharedMarks=[{secret:'secret-gps-43',find:gun.id}];
  root.VICE_EXPLORATION.progressBindings[gun.id]='secret-gps-43';
 }
 for(const s of g.secrets||[])if(profiles[s.id])s.visit=profiles[s.id];
 // The old night-only diner instruction conflicts with the source's day/night access.
 const flush=g.secrets.find(s=>s.id==='secret-flush');if(flush){flush.steps=flush.steps.map(s=>s.replace('Встретить Мёрла ночью в Frank’s Waffles.','Встретить Мёрла в Frank’s Waffles; ресторан доступен днём и ночью.'));flush.warning=flush.warning.replace('Перенос бонуса второму герою не подтверждён.','По GTA Boss второй герой может получить бонус при отдельном возвращении в камеру; в игре нами не проверено.');}
}
function enrich(g,guides){
 for(const [id,p] of Object.entries(patches))if(guides[id])Object.assign(guides[id],p);
 for(const o of g.secretIndex||[]){const guide=guides[o.id]||o.communityGuide;if(!guide)continue;o.communityGuide=guide;guide.visit=profiles[o.id]||{time:unknownTime,hero:unknownHero,party:unknownParty,prepare:guide.conditions,retry:'Сверь место и последовательность действий ниже. Дополнительные условия появления пока не подтверждены.',sources:[]};}
}
const originalApply=apply,originalEnrich=enrich;
root.VR_EASTER_VISITS={profiles,apply(g){originalApply(g);tidyMain(g);},enrich(g,guides){originalEnrich(g,guides);tidyCommunity(g,guides);}};root.VR_EASTER_VISITS.apply(root.GUIDE);
})(window);
