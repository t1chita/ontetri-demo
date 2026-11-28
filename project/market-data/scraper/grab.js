const { chromium } = require('playwright-core');
const fs = require('fs');
(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  let n = 0;
  page.on('response', async r => {
    const u = r.url();
    if (/querydata|conceptualschema|modelsAndExploration|exploration/i.test(u)) {
      try { const b = await r.text(); n++; fs.writeFileSync(`out/${String(n).padStart(3,'0')}_${u.split('?')[0].split('/').pop()}.json`, b);
        const req = r.request().postData(); if (req) fs.writeFileSync(`out/${String(n).padStart(3,'0')}_req.json`, req); } catch (e) {}
    }
  });
  await page.goto(process.argv[2], { waitUntil: 'load' });
  await page.waitForTimeout(25000);
  const info = await page.evaluate(async () => {
    const rep = powerbi.get(document.getElementById('report-container'));
    const pages = await rep.getPages();
    const out = [];
    for (const p of pages) {
      out.push({ name: p.name, displayName: p.displayName, active: p.isActive, visibility: p.visibility });
    }
    return out;
  });
  console.log(JSON.stringify(info, null, 1));
  fs.writeFileSync('out/pages.json', JSON.stringify(info));
  await page.screenshot({ path: 'out/page0.png' });
  // visit each page
  for (let i = 0; i < info.length; i++) {
    const vis = await page.evaluate(async (i) => {
      const rep = powerbi.get(document.getElementById('report-container'));
      const pages = await rep.getPages();
      await pages[i].setActive();
      await new Promise(r => setTimeout(r, 12000));
      const visuals = await pages[i].getVisuals();
      const res = [];
      for (const v of visuals) {
        let data = null, err = null;
        try { const d = await v.exportData(window['powerbi-client'].models.ExportDataType.Summarized); data = d.data; } catch (e) { err = JSON.stringify(e && (e.message || e.detailedMessage || e)).slice(0,300); }
        res.push({ name: v.name, type: v.type, title: v.title, data, err });
      }
      return res;
    }, i);
    fs.writeFileSync(`out/page${i}_visuals.json`, JSON.stringify(vis, null, 1));
    await page.screenshot({ path: `out/page${i}.png` });
    console.log('page', i, info[i].displayName, vis.map(v => `${v.type}:${v.title}:${v.data ? v.data.length : 'ERR ' + v.err}`).join(' | '));
  }
  await browser.close();
})();
