import { open } from './shoot.mjs'
const out=process.argv[2], B='http://localhost:5199/'
const days=async(name,opts,list)=>{const {browser,page,errors}=await open(opts)
 await page.goto(B);await page.waitForSelector('.hero.ready')
 const go=d=>page.evaluate(d=>{const s=document.querySelector('.days'),p=s.querySelector('.pin');scrollTo(0,s.offsetTop+(s.offsetHeight-p.offsetHeight)*d/8)},d)
 await go(0.3);await page.waitForSelector('.days.ready');
 for(const [i,d] of list){await go(d);await page.waitForTimeout(800);await page.screenshot({path:`${out}/${name}${i}.png`})}
 console.log(name,errors);await browser.close()}
const hero=async(n,w,h)=>{const {browser,page,errors}=await open({viewport:{width:w,height:h}});await page.goto(B);await page.waitForSelector('.hero.ready');await page.waitForTimeout(2500);await page.screenshot({path:`${out}/${n}.png`});if(errors.length)console.log(n,errors);await browser.close()}
const P={viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true}
await Promise.all([days('p',P,[[0,0.5],[1,1.6],[2,2.5],[3,3.35]]),days('p',P,[[4,4.6],[5,5.5],[6,6.4],[7,7.9]]),days('w',{viewport:{width:1440,height:900}},[[0,2.5],[1,7.9]]),hero('h1440',1440,900)])
await Promise.all([hero('h1024',1024,768),hero('h1920',1920,1080),hero('h768',768,1024)])
