import sharp from "sharp";
import type { PuppetManifest } from "./index.ts";

// Local, explicitly labelled backup artwork. No remote model or visual grader
// is needed to finish a play when its image provider is unavailable.
export async function basicShadowImage(kind: "stage" | "prop" | "role", name: string, direction = "", manifest?: PuppetManifest): Promise<Buffer> {
  const width = manifest?.canvas.width || (kind === "stage" ? 1536 : 1024);
  const height = manifest?.canvas.height || (kind === "stage" ? 864 : 1024);
  const description = name + direction;
  let content: string;
  if (kind === "stage") {
    const water = /海|江|河|湖|水|渡/.test(description);
    const palace = /殿|宫|朝堂|室|城|邯郸|宅/.test(description);
    content = `<rect width="1536" height="864" fill="#cfaa6d"/><path d="M0 500V250L240 100 510 350 740 170 1040 400 1260 210 1536 330V560Z" fill="#657666"/><path d="M0 540Q440 480 840 560T1536 510V864H0Z" fill="${water ? '#748f86' : '#b8884c'}"/>${palace ? '<path d="M70 520V190H580V520M30 190L320 70 620 190ZM160 500V300H420V500" fill="#955432"/><path d="M700 560H1520M740 590H1490"/>' : '<path d="M1260 590L1225 100M1230 350L1090 210M1238 300L1360 170" fill="none" stroke-width="32"/><path d="M1060 220Q1020 20 1230 60Q1450 0 1460 200Z" fill="#596951"/>'}${water ? '<path d="M80 650Q250 590 430 650T850 650T1320 650M230 760Q420 710 660 760T1240 760" fill="none" stroke="#cbb57e"/>' : '<path d="M0 690Q530 650 950 700T1536 690" fill="none"/>'}`;
  } else if (kind === "role" && manifest && manifest.templateId !== "whole-body-continuity-v1") {
    content = manifest.parts.map((part, i) => `<defs><mask id="part-${i}"><g fill="white" stroke="none">${part.maskSvg.replace(/fill="[^"]*"/g,'fill="white"')}</g></mask></defs><g mask="url(#part-${i})"><rect width="${width}" height="${height}" fill="${['#b96f37','#a7482a','#688578','#d0a34d'][i % 4]}"/><path d="M0 ${part.pivot.y}H${width}M${part.pivot.x} 0V${height}" stroke="#e0bd75" stroke-width="10"/></g><circle cx="${part.pivot.x}" cy="${part.pivot.y}" r="9" fill="#ccaa63"/>`).join('');
  } else {
    let shape: string;
    if (kind === "prop") {
      shape = /剑|刀|矛|枪/.test(description) ? '<path d="M220 800L630 190 690 130 720 210 310 850ZM160 720L400 890M220 820L150 930"/>'
        : /杯|酒|斗|碗|鼎/.test(description) ? '<path d="M250 400H770L720 670Q510 800 300 670ZM470 730V870M360 880H670"/>'
        : /舟|船/.test(description) ? '<path d="M120 590H900L760 790H300ZM490 590V120L790 460H490"/>'
        : /树|株|苗|草/.test(description) ? '<path d="M490 880V250M490 530Q200 500 220 220Q470 200 490 530M500 650Q770 550 810 330Q560 280 500 650"/>'
        : /书|信|简|册/.test(description) ? '<path d="M220 190H800V850H220Z"/><path d="M300 210V830M400 260V740M510 260V700M620 260V740" stroke="#dfbd7b"/>'
        : '<path d="M260 800L200 340Q500 130 800 340L740 800Z"/>';
    } else if (/蛙/.test(description)) shape = '<path d="M240 590Q180 280 470 290Q730 250 760 560L900 720 720 800 630 650 370 680 220 830 110 780Z"/><circle cx="290" cy="330" r="90"/><circle cx="570" cy="310" r="90"/><circle cx="270" cy="310" r="24" fill="#ead496"/>';
    else if (/鳖|龟|蚌/.test(description)) shape = '<ellipse cx="550" cy="530" rx="300" ry="230"/><path d="M270 490Q30 380 80 600L280 600M390 730L250 840M670 730L780 840M820 500L940 650"/>';
    else if (/鸟|鹬|鹤|鸡/.test(description)) shape = '<path d="M460 590Q200 510 320 360Q480 270 610 500L740 600 520 610 540 790 660 890M460 590L400 790 300 870M400 370Q530 160 310 170L120 270 310 230Z"/>';
    else if (/蛇|龙/.test(description)) shape = '<path d="M170 330Q350 130 430 400T700 570Q880 410 900 720Q690 920 550 680T280 520Z"/>';
    else if (/鱼/.test(description)) shape = '<path d="M150 500Q500 120 760 450L930 250V750L760 550Q500 880 150 500Z"/>';
    else if (manifest?.canvas.width === 1536) shape = `<path d="M270 480L160 300 350 330 430 450Q600 270 770 490L870 250Q970 470 780 590L740 850 660 850 620 610 450 610 380 850 300 850 330 560 180 550Z"/>${/兔/.test(description) ? '<path d="M220 350L210 60Q300 40 310 330M310 340L340 70Q420 50 380 390"/>' : ''}<circle cx="265" cy="410" r="20" fill="#ead496"/>`;
    else shape = '<path d="M400 330Q290 150 460 120Q620 100 610 280L570 340 670 410 760 650 650 680 580 500 620 760 570 760 590 920 470 920 470 760 410 760 360 920 250 920 310 740 350 500 270 690 170 650 290 400Z"/><path d="M350 160H620L530 70H420Z" fill="#577264"/>';
    content = `<g transform="scale(${width / 1024} ${height / 1024})" fill="#b46935">${shape}<path d="M390 450L560 520 430 600" fill="none" stroke="#dfb775"/></g>`;
  }
  return sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><g stroke="#30271c" stroke-width="12" stroke-linejoin="round" stroke-linecap="round">${content}</g></svg>`)).png().toBuffer();
}
