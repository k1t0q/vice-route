// Windows use existing documented deadlines; no progress IDs are added or changed.
(function(g){
g.safetyWindows=[
 {after:'m21',until:'m27',items:['audit-house-repairs','necklace'],jobs:['m22','m23','m24','m25','m26'],text:'Подготовь дом и выполни просьбы до Coming Home.'},
 {after:'day',until:'recal',jobs:['clock'],text:'Проверь звонок Люсии: Clock Out ограничено временем, до 16:00. Выполни при появлении; не жди конца главы.'},
 {after:'m17',until:'tourist',jobs:['m18'],items:['scooter'],text:'Продолжи поручения Ширли до конца первой главы.'},
 {after:'build',until:'swamped',jobs:['bell'],items:['bar'],text:'Проверь приглашение Кэла в бар до встречи с Брайаном. Точный дедлайн приглашения спорный.'},
 {after:'lost',until:'recal',items:['family-savings-check'],text:'До входа домой и запуска Recalibration проверь семейные накопления.'},
 {after:'girls',until:'moses',items:['audit-free-registration'],text:'До первой встречи с Мозесом выбери машину для бесплатной регистрации.'},
 {after:'m57',until:'checkout',items:['audit-necklace-return'],text:'Проверь возврат ожерелья до выезда из мотеля, если оно было заложено.'},
 {after:'m72',until:'m96',items:['mural-start','mural1','mural2','mural3','mural4','mural5'],text:'Открой публикацию 1010 и проверь рисунки до подготовки банка. Точные сроки отдельных рисунков уточняются.'},
 {after:'m112',until:'m148',jobs:['m121'],text:'После знакомства с Эдди проверь приглашение на вечеринку; выполни при первой возможности.'},
 {after:'m117',until:'m137',jobs:['m120'],text:'Bad Driver! — выполнить до Power Play. Если хочешь уникальную награду, проверь выбор в карточке.'},
 {after:'m120',until:'m148',items:['felipe'],jobs:['mf-felipe-gift'],text:'Если оставил Фелипе в живых, проверь его подарок, когда появится поручение.'}
];
const girls=g.missions.find(m=>m.id==='girls');if(girls&&!girls.items.includes('audit-jacket-save'))girls.items.push('audit-jacket-save');
// Connected story transitions: checks must be presented before the preceding playable segment.
g.linkedTransitions=[{from:'tourist',to:'home'},{from:'m148',to:'m149'}];
})(window.GUIDE);
