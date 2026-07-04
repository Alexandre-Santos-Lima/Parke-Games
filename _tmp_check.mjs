import { chromium } from "playwright";
const b = await chromium.launch({ headless: true, args:["--use-gl=swiftshader","--enable-unsafe-swiftshader"] });
const p = await b.newPage();
await p.goto("http://localhost:3005/", { timeout: 20000 });
console.log("title:", await p.title());
await b.close();
console.log("CHROMIUM OK");
