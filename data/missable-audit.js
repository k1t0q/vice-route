(function(g){
const F=id=>g.finds.find(x=>x.id===id),M=id=>g.missions.find(x=>x.id===id);
const union=(a,b)=>[...new Set([...(a||[]),...b])];
Object.assign(g.sources,{auditDB:'https://gtadb.net/articles/gta-6-missables-guide-chapter-checklists/',auditMotel:'https://www.gtabase.com/gta-6/articles/everything-to-do-before-the-final-mission-of-chapter-2-in-gta-6',auditField:'https://vifieldguide.com/guides/missables/',auditChapter1:'https://gta-top.com/en/gta-6/missables/chapter-1',auditGrowler:'https://www.vice.com/en/article/gta-6-pink-porsche-location-garage-code/',auditJacket:'https://gta6bugs.com/bugs/gta-6-dont-trip-leather-jacket-missing-from-wardrobe',auditMoses:'https://www.powerpyx.com/gta-6-moses-take-a-vehicle-to-moses-walkthrough/',auditWeapons:'https://gta-top.com/en/gta-6/unique-weapons',auditEddie:'https://www.gtabase.com/gta-6/missions/attend-eddie-acostas-party',auditFinal:'https://www.powerpyx.com/gta-6-protective-custody-walkthrough/',auditFinalPrep:'https://www.powerpyx.com/gta-6-unfinished-business-walkthrough/',auditReplay:'https://www.powerpyx.com/gta-6-is-there-mission-replay/',auditKirk:'https://www.powerpyx.com/gta-6-all-strangers-freaks-side-missions/'});
function patch(id,v){const f=F(id);if(f)Object.assign(f,v)}
function add(id,name,ch,region,where,note,source,deadline,risk='check',cat='Задание'){if(F(id))return;g.finds.push({id,name,cat,chapter:ch,region,where,note,source,deadline,missRisk:risk,status:risk==='critical'?'guide':'disputed',photos:[],photoKind:'item',photoStatus:'missing',mapStatus:'missing',mapurl:''})}
function note(id,warning,tips=[]){const m=M(id);if(m){m.warning=union(m.warning?[m.warning]:[],[warning]).join(' ');m.tips=union(m.tips,tips)}}
function gate(id,items,jobs,label){const m=M(id);if(!m)return;m.earlySafety={items:items.filter(x=>F(x)),jobs:jobs.filter(x=>M(x)),label};m.before=union(m.before,m.earlySafety.items)}
function chapter(ch,items,jobs){const c=g.safety[ch];c.items=union(c.items,items.filter(x=>F(x)));c.jobs=union(c.jobs,jobs.filter(x=>M(x)))}
add('audit-house-repairs','Завершить четыре ремонта дома',1,'Дом Джейсона, Key Lento','Проверь стену спальни, лестницу, крышу и ограждение балкона / площадки.','Сделай до Coming Home, пока доступны приготовления. Меняются домашние сцены; точный более ранний срок отдельных ремонтов не установлен.','auditDB','До Coming Home');
add('audit-jacket-save','Сохранить куртку Don’t Trip в гардеробе',2,'Магазин одежды с гардеробом','Если куртка получена, после Girl’s Trip сохрани комплект одежды с ней до возвращения в Starlet Motel.','Сообщения игроков об исчезновении куртки после кат-сцены; исправление ошибки не подтверждено. Проверь наличие в гардеробе. Если куртки нет, нужен ранний сейв.','auditJacket','До возвращения в мотель после Girl’s Trip');
add('audit-necklace-return','Забрать ожерелье Люсии у Линды',2,'Starlet Motel, стойка администратора','Если Линда забрала ожерелье в залог, оплати задолженность и проверь, что оно возвращено.','Это отдельная проверка возврата, не повторная покупка. Если залога не было, проверь наличие ожерелья.','auditMotel','До Checking Out');
add('audit-free-registration','Выбрать машину для бесплатной регистрации Мозеса',2,'Гараж Мозеса, Port Gellhorn','Перед миссией Moses выбери желаемую машину без трекера.','Бесплатное оформление только один раз; не путать с невозможностью зарегистрировать машину позднее.','auditMoses','При первой регистрации в миссии Moses');
patch('family-savings-check',{where:'До Recalibration переведи до $5 000 в Family Savings. Проверь остаток наличных и обычного счёта.',note:'Наличные и текущий баланс рискуют исчезнуть при переходе. Остаток разумно потратить на сохраняемые покупки. Сделай отдельный сейв до входа домой.',source:'auditChapter1'});
patch('cigar',{note:(F('cigar')?.note||'')+' Проверь также газон рядом с домом: ряд гайдов описывает вторую коробку. Теряется бесплатная возможность, не доказана уникальность самих сигар.',missRisk:'check',source:'auditChapter1'});
patch('donnie-glasses',{note:(F('donnie-glasses')?.note||'')+' Не просто надень: сохрани аксессуар в гардеробе до смены одежды.',source:'auditField'});
patch('andy-jacket',{note:'Ответь Энди во время побега и доберись до неё без обнаружения. Есть сообщения об исчезновении куртки в главе 2: сохрани комплект в гардеробе после Girl’s Trip до возвращения в мотель.',source:'auditJacket'});
patch('growler',{deadline:'Получить машину И гараж до The Cartel Heist (глава 3)',missRisk:'critical',source:'auditGrowler',note:(F('growler')?.note||'')+' Убедись, что гараж открыт и автомобиль оформлен как личный; после переезда доступ может быть утрачен.'});
patch('bryson',{missRisk:'check',deadline:'До Checking Out — проверить прачечную',source:'auditMotel',note:'На стиральной машине в прачечной мотеля. GTABase 30 ноября указывает третью карточку; отсутствие альтернативного места не доказано.'});
patch('delights-pool',{missRisk:'alternate',note:'Оппонент доступен во время главы 2. По PowerPyx / VI Field Guide клуб позже открывается вновь; это не доказанная необратимая потеря.',source:'auditField'});
patch('gil',{missRisk:'check',deadline:'Во время Safe Word — до ухода',source:'auditWeapons'});
patch('monty',{missRisk:'check',deadline:'Во время The Missing Link — до ухода',source:'auditWeapons'});
patch('pete',{missRisk:'check',deadline:'Во время Passing the Torch — проверь до ухода',source:'auditWeapons'});
patch('meditation',{missRisk:'critical',note:'Уникальная домашняя сцена главы 1. Для трофея не обязательно: обучение можно пройти позже. Для максимального прохождения сделай при первой возможности.',source:'auditDB'});
gate('m27',['audit-house-repairs','necklace'],['m22','m23','m24','m25','m26'],'До освобождения Люсии');
gate('swamped',['bar'],['bell'],'До встречи с Брайаном на пристани');
gate('recal',[],[],'До входа в дом и начала связанной цепочки');
gate('moses',['audit-free-registration'],[],'Однократная бесплатная регистрация');
gate('m137',[],['m120'],'Bad Driver! исчезает после начала Power Play');
gate('m96',['mural-start','mural1','mural2','mural3','mural4','mural5'],[],'До подготовки ограбления банка');
gate('m123',[],[],'До временного ограничения совместных действий');
note('swamped','В дороге следи за сообщением Кэла: сначала выполни Ring the Bell!, затем встречайся с Брайаном.',['После бара довези Кэла домой и проверь футболку и кепку в продаже.']);
note('clock','После Day Release прими звонок и успей к Key Lento Community Center до 16:00.',['Если вызов не появился, не отмечай выполнение автоматически.']);
note('day','После завершения следи за звонком Clock Out на следующий игровой день.');
note('girls','Если есть куртка Энди, до возвращения в мотель сохрани её в комплекте одежды. Ошибка описана игроками.');
note('m57','После оплаты Линде проверь возврат ожерелья, если оно было заложено.');
note('m112','Познакомься с Эдди у бассейна. GTABase отмечает вечеринку как пропускаемую; точный срок не установлен.');
note('m121','GTABase отмечает поручение как временное. Сделай при первой возможности до Sunset; точный срок не подтверждён.');
note('m123','После Making Gainz совместное появление героев на публике временно ограничено до VCIA Takedown. Это не подтверждённый срок окончания вечеринки Эдди.');
note('m158','Сделай отдельный сейв: после запуска начнутся финальные миссии подряд; после титров игра возвращает к свободному режиму перед ними.');
note('side178','Для Ultimate Edition: ранние задания Уаймана желательно закрыть до главы 4; ошибка оплаты сообщалась в гайдах, её исправление не подтверждено.');
chapter(1,['audit-house-repairs'],['m17','m18','m22','m23','m24','m25','m26','m33']);
chapter(2,['audit-jacket-save','audit-necklace-return','audit-free-registration'],['m57']);
chapter(3,[],['side178']);
chapter(4,[],['m112','m121','mf-felipe-gift']);
g.safety[1].text='Самый ранний безопасный рубеж — до Coming Home для приготовлений. До встречи с Брайаном в Swamped — бар Кэла. Перед Recalibration, ещё до входа домой, сделай отдельное сохранение; Tourist Trap запускает связанную цепочку. Куртка Энди получается уже в Home Sweet Home.';
g.safety[2].text+=' Проверь возврат ожерелья у Линды и сохранение куртки в гардеробе. Три карточки в мотеле лучше взять сразу. ';
g.safety[4].text+=' Не жди Sunset для Bad Driver! — срок наступает уже в Power Play. Pool Day и вечеринка Эдди — предупредительные проверки.';
g.safety[5].cutoffs=union(g.safety[5].cutoffs,['m158']);g.safety[5].text='До Unfinished Business проверь подготовку к желаемому финалу. Перед Protective Custody — отдельный слот. После титров свободные дела снова доступны, но пройденные миссии нельзя переиграть.';
g.coverage.finds=g.finds.length;
g.missableAudit={date:'2026-12-02',sources:['auditDB','auditMotel','auditField','auditChapter1','auditGrowler','auditJacket','auditMoses','auditWeapons','auditEddie','auditFinal','auditReplay'],note:'Проверены опубликованные руководства; это не доказательство исчерпывающего перечня всех уникальных предметов.'};
})(window.GUIDE);
