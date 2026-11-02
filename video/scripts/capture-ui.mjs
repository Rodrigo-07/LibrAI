// Captura telas REAIS do frontend LibrAI (npm run dev em librAI/, porta 5199) com o Chrome do sistema.
// Uso: UI_URL=http://127.0.0.1:5199 node scripts/capture-ui.mjs
// Requisições para hosts externos (imagens de terceiros hotlinkadas pelo app) são bloqueadas.
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';

const BASE = process.env.UI_URL ?? 'http://127.0.0.1:5199';
const OUT = new URL('../public/real/', import.meta.url).pathname;
fs.mkdirSync(OUT, {recursive: true});
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: true,
});
const page = await browser.newPage();
await page.setViewport({width: 1440, height: 900, deviceScaleFactor: 2});
await page.setRequestInterception(true);
page.on('request', (r) => {
  const u = r.url();
  if (u.startsWith(BASE) || u.startsWith('data:') || u.startsWith('blob:') || /fonts\.(googleapis|gstatic)/.test(u)) return r.continue();
  return r.abort();
});
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const shot = async (name, full = false) => {
  await wait(700);
  await page.screenshot({path: OUT + name + '.png', fullPage: full});
  console.log('saved', name);
};
const clickText = (t) => page.evaluate((t) => {
  const b = [...document.querySelectorAll('button')].find((e) => e.textContent.includes(t) && !e.disabled);
  if (b) { b.click(); return true; } return false;
}, t);
const clickExact = (t) => page.evaluate((t) => {
  const b = [...document.querySelectorAll('button')].find((e) => e.textContent.trim() === t && !e.disabled);
  if (b) { b.click(); return true; } return false;
}, t);

await page.goto(BASE, {waitUntil: 'networkidle2'});
await shot('map-full', true);
await shot('map-top');
const layout = await page.evaluate(() => ({
  pageHeight: document.documentElement.scrollHeight,
  cards: [...document.querySelectorAll('main button.w-full')].map((b) => {
    const r = b.getBoundingClientRect();
    return {top: r.top + scrollY, left: r.left, width: r.width, height: r.height};
  }),
}));
fs.writeFileSync(OUT + 'map-layout.json', JSON.stringify(layout, null, 1));

await clickText('Começar Trilha');
await shot('trail-detail-full', true);
await shot('trail-detail-top');
const detail = await page.evaluate(() => ({
  pageHeight: document.documentElement.scrollHeight,
  stages: [...document.querySelectorAll('main button')].map((b) => {
    const r = b.getBoundingClientRect();
    const cta = [...b.querySelectorAll('div')].find((d) => /Começar/.test(d.textContent) && d.children.length === 0);
    const c = cta ? cta.getBoundingClientRect() : null;
    return {top: r.top + scrollY, left: r.left, width: r.width, height: r.height, cta: c && {top: c.top + scrollY, left: c.left, width: c.width, height: c.height}};
  }),
}));
fs.writeFileSync(OUT + 'trail-detail-layout.json', JSON.stringify(detail, null, 1));

await page.goto(BASE, {waitUntil: 'networkidle2'});
await clickText('Começar Trilha'); await wait(300);
await clickText('Começar Treinar'); await wait(400);
// atividade 1 (INES): marcar os 5 vídeos (cada clique avança sozinho) e finalizar
for (let i = 0; i < 10; i++) {
  if (await page.evaluate(() => document.body.innerText.includes('Finalizar Atividade'))) break;
  await clickText('Marcar como assistido'); await wait(350);
}
await clickText('Finalizar Atividade'); await wait(500);
await shot('quiz-q1');
for (const L of ['A', 'B', 'C', 'D', 'E']) {
  await clickExact(L); await wait(400);
  if (L === 'A') await shot('quiz-q1-correct');
  await wait(1800);
  await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find((e) => /Pr[óo]xim/.test(e.textContent) && !e.disabled); if (b) b.click(); });
  await wait(500);
}
await shot('match');
await browser.close();
