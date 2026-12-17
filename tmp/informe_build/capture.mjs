import {chromium} from 'playwright';
const browser=await chromium.launch({executablePath:'/home/alejandro/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome',headless:true,args:['--no-sandbox']});
const page=await browser.newPage({viewport:{width:1440,height:1000},deviceScaleFactor:1,timezoneId:"America/Bogota",locale:"es-EC"});
await page.goto('file:///home/alejandro/Documentos/Pruebas_Alejo_proyecto/restaurante_js/playwright-report/index.html');
await page.getByText('frontend.spec.js',{exact:false}).first().waitFor();
await page.screenshot({path:'informe_pruebas/capturas/07-playwright-reporte-guardado.png'});
console.log((await page.locator('body').innerText()).slice(0,1500));
await browser.close();
