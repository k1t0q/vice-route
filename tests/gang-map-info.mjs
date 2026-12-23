import { readFileSync } from 'node:fs';
import { strict as assert } from 'node:assert';
import vm from 'node:vm';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const data = vm.createContext({ window: {}, matchMedia: () => ({ matches: false }) });
for (const script of html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)) {
  const src = script[1].match(/\bsrc="([^"]+)"/);
  if (!src && script[2].includes('window.VRBootCoverUrl=') && script[2].includes('document.head.append(preload)')) continue;
  const source = src ? readFileSync(new URL('../' + src[1].split('?')[0], import.meta.url), 'utf8') : script[2];
  vm.runInContext(source, data);
  if (data.window.GuideCore) break;
}
const G = data.window.GUIDE;
const state = { items: {}, missions: {} };
const scope = vm.createContext({
  G, state, window: data.window, findOnly: 'Все', query: '', hideoutGroup: 'Все', hideoutLootFilter: 'Все',
  atlasSalonSelection: {}, atlasSelection: null, vrGangOverview: null, atlasDark: false, atlasExpanded: false,
  esc: x => String(x ?? ''), vrGangIcon: () => 'gang-hideout',
  atlasGangKey: g => 'gang-group:' + (g.group || 'Независимые'),
  atlasPinGlyph: () => '<svg></svg>', routeNumber: () => 0, activeSecretRoute: () => null,
  weaponShopPins: rows => rows, atlasHud: () => '', vrGangBanner: () => '',
  browseSalon: () => false, hideoutFlameSvg: () => '<svg></svg>', vrLootGlyph: () => '<svg></svg>',
  atlasIcon: () => '', badge: () => '', photoGallery: () => '', mapThumb: () => '',
  vrAccessCodes: () => '', vrAccessText: x => x || '', vrCollectionRelated: () => '',
  vrHideoutPlayerNote: () => '', mapAction: () => '', queueButton: () => ''
});
function source(name) {
  const start = html.indexOf('function ' + name + '(');
  assert(start >= 0, 'Missing ' + name);
  const end = html.indexOf('\nfunction ', start + 10);
  assert(end > start, 'Missing end of ' + name);
  return html.slice(start, end);
}
for (const name of ['lootKey', 'hideoutLootDone', 'hideoutLootComplete', 'hideoutDone', 'hideoutStatusHtml',
  'hideoutStealthHtml', 'vrLootList', 'gangCard', 'hideoutRows', 'atlasMarkDone', 'renderAtlas']) {
  vm.runInContext(source(name), scope);
}
const rows = () => Array.from(scope.hideoutRows(new Set(['Притоны'])), row => row.o.id);
const ids = rows();
assert(ids.length > 0);
const hideouts = [...G.gangs, ...(G.hideoutExtras || [])].filter(g => g.map);
const pin = g => scope.renderAtlas([{ o: g, kind: 'gang', cat: 'Притоны' }]).match(/<button class="atlas-pin[\s\S]*?<\/button>/)[0];
const originalPins = new Map(hideouts.map(g => [g.id, pin(g)]));
for (const g of hideouts) {
  state.missions['personal:stealth:' + g.id] = true;
  assert.match(pin(g), /class="vr-stealth-pin-flame"/, 'Stealth must be visible before collecting loot: ' + g.id);
  delete state.missions['personal:stealth:' + g.id];
}
for (const g of hideouts) {
  if (g.extra) state.missions['extra-' + g.id] = true;
  g.loot.forEach((_, i) => {
    const key = 'loot:' + g.id + ':' + i;
    state.missions[key] = true;
    const linked = data.window.VICE_HIDEOUT_LINKS[key];
    if (linked) state.items[linked] = 'done';
  });
}
for (const g of hideouts) {
  assert.equal(pin(g), originalPins.get(g.id), 'Loot alone changed the pin: ' + g.id);
  state.missions['personal:stealth:' + g.id] = true;
}
for (const status of ['Все', 'Не найдено', 'Найдено']) {
  scope.findOnly = status;
  assert.deepEqual(rows(), ids, 'Hideouts must stay visible with filter ' + status);
}
for (const g of hideouts) {
  assert.equal(scope.atlasMarkDone(g, 'gang'), false, 'Hideout must not be a found marker');
  const marked = pin(g);
  assert.match(marked, /\bis-stealth\b/, 'Missing stealth state: ' + g.id);
  assert.match(marked, /class="vr-stealth-pin-flame"/, 'Missing flame badge: ' + g.id);
  assert.match(marked, /Выполнено бесшумно/, 'Missing accessible status: ' + g.id);
  assert(!/\bis-found\b|\bis-partial\b/.test(marked), 'Pin must stay in full color: ' + g.id);
  state.missions['personal:stealth:' + g.id] = false;
  assert.equal(pin(g), originalPins.get(g.id), 'Removing stealth must remove the badge: ' + g.id);
  state.missions['personal:stealth:' + g.id] = true;
  const card = scope.gangCard(g);
  assert(!/data-gang-all|data-mission="extra-/.test(card), 'Global completion control: ' + g.id);
  assert(card.includes('data-hideout-stealth="' + g.id + '"'), 'Missing stealth control: ' + g.id);
  for (let i = 0; i < g.loot.length; i++) {
    assert(card.includes('data-mission="loot:' + g.id + ':' + i + '"'), 'Missing loot control: ' + g.id);
  }
}
scope.atlasSalonSelection['Притоны'] = ['gang-group:' + hideouts[0].group];
assert(rows().every(id => hideouts.find(g => g.id === id).group === hideouts[0].group), 'Gang filter must still work');
const other = { id: 'example', name: 'Example', map: { x: 1, y: 2 } };
state.items.example = 'done';
assert(scope.renderAtlas([{ o: other, kind: 'find', cat: 'Машины' }]).includes('is-found'), 'Other categories retain found styling');
console.log('Passed: informational hideout pins, status filters and individual controls for ' + hideouts.length + ' places');
