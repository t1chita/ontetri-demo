const { chromium } = require('playwright-core');
const fs = require('fs');
const configs = [
  ['sys_amount',        "'CL_Sys'[Description]", 'თანხა', 'ჩარიცხვა', null],
  ['sys_count',         "'CL_Sys'[Description]", 'რაოდენობა', 'ჩარიცხვა', null],
  ['mainsys_amount',    "'CL_Sys'[Sys_Desc_Gr]", 'თანხა', 'ჩარიცხვა', null],
  ['italy_sys_amount',  "'CL_Sys'[Description]", 'თანხა', 'ჩარიცხვა', 'იტალია'],
  ['italy_sys_count',   "'CL_Sys'[Description]", 'რაოდენობა', 'ჩარიცხვა', 'იტალია'],
  ['group_amount',      "'CL_Coun'[Gr]", 'თანხა', 'ჩარიცხვა', null],
];
(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  await page.goto(process.argv[2], { waitUntil: 'load' });
  await page.waitForTimeout(20000);
  for (const [key, cat, mtype, io, country] of configs) {
    const r = await page.evaluate(async ([cat, mtype, io, country]) => {
      const rep = powerbi.get(document.getElementById('report-container'));
      const p = (await rep.getPages())[0];
      const vs = await p.getVisuals();
      const byTitle = t => vs.find(v => v.title === t || v.name === t);
      const basic = (table, column, values) => ({ $schema: 'http://powerbi.com/product/schema#basic', target: { table, column }, filterType: 1, operator: 'In', values, requireSingleSelection: false });
      await byTitle('77405f190901db40c160').setSlicerState({ filters: [basic('Parameter_Category', 'Parameter_Category Fields', [cat])] });
      await byTitle('ff5be00c534000057425').setSlicerState({ filters: [basic('CL_MType', 'Description', [mtype])] });
      await byTitle('b345d78556985c4a197e').setSlicerState({ filters: [basic('CL_InOut', 'Description', [io])] });
      await byTitle('8a99bdd71c97318ec906').setSlicerState({ filters: country ? [basic('CL_Coun', 'Description', [country])] : [] });
      await new Promise(r => setTimeout(r, 10000));
      const vs2 = await p.getVisuals();
      const pv = vs2.find(v => v.type === 'pivotTable');
      try { const d = await pv.exportData(window['powerbi-client'].models.ExportDataType.Summarized); return { title: pv.title, data: d.data }; }
      catch (e) { return { title: pv.title, err: JSON.stringify(e).slice(0, 400) }; }
    }, [cat, mtype, io, country]);
    if (r.data) fs.writeFileSync(`out/x_${key}.csv`, r.data);
    console.log(key, '|', r.title, '|', r.data ? r.data.split('\n').length + ' lines; ' + r.data.split('\n')[0] : r.err);
  }
  await browser.close();
})();
