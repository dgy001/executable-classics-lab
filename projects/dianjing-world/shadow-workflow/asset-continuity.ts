import sharp from 'sharp';
import type { PuppetManifest } from './index.ts';

// Decoding is a delivery requirement; an optional model opinion is not.
export async function decodeShadowImage(bytes: Buffer): Promise<Buffer> {
  return sharp(bytes, { failOn: 'error' }).ensureAlpha().png().toBuffer();
}

const ink = '#29180f', gold = '#b9792e', red = '#9c3827', jade = '#527563';
const svg = (width: number, height: number, content: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${content}</svg>`;

export function fallbackShadowStageSvg(name: string, direction = ''): string {
  const context = `${name} ${direction}`;
  const water = /海|河|江|湖|水|舟|船|岸|池/.test(context);
  const indoors = /殿|宫|朝堂|帐|房|室|厅|堂内/.test(context);
  const city = /城|街|市|门楼|邯郸/.test(context);
  const field = /田|禾|耕|苗|农|麦/.test(context);
  const well = /井/.test(context);
  let scenery = indoors
    ? `<path d="M90 120H550V540H90ZM1140 80H1450V540H1140Z" fill="${red}"/><path d="M90 215H550M90 350H550M1140 170H1450M1140 330H1450M145 120V540M470 120V540M1220 80V540M1390 80V540"/><path d="M0 85Q300 190 680 95L680 30H0ZM1030 30H1536V110Q1300 190 1030 95Z" fill="${jade}"/>`
    : `<path d="M0 470L180 300L345 410L570 220L850 480L1140 345L1536 470V565H0Z" fill="${jade}"/><path d="M60 610V230M64 260L0 310M67 330L140 235M64 420L210 330M1460 620V390M1458 410L1350 340" stroke-width="30"/><path d="M0 270Q120 150 270 250L190 330L30 365ZM1320 325Q1450 260 1536 360V440L1365 410Z" fill="${gold}"/>`;
  if (city) scenery = `<path d="M80 560V245H570V560M1100 560V325H1450V560" fill="${gold}"/><path d="M30 245L330 105L630 245ZM1060 325L1270 210L1490 325Z" fill="${red}"/><path d="M230 560V330Q330 245 430 330V560M1160 410H1210V470H1160ZM1330 410H1380V470H1330Z" fill="#422a19"/>`;
  if (well) scenery += `<ellipse cx="295" cy="550" rx="195" ry="64" fill="#362c1c"/><path d="M100 548V635Q290 710 490 635V548Q290 620 100 548Z" fill="${gold}"/><path d="M100 590Q290 665 490 590M190 580V662M320 602V680M422 580V659"/>`;
  if (field) scenery += `<g fill="${jade}" stroke-width="9">${[160,260,370,1200,1310,1420].map((x, i) => `<path d="M${x} 670V${570 - i % 3 * 20}M${x} 625Q${x - 45} 575 ${x - 55} 620M${x} 610Q${x + 48} 560 ${x + 55} 605"/>`).join('')}</g>`;
  const ground = water ? '#7e9d8b' : '#ca9b55';
  const lines = water
    ? '<path d="M0 685Q140 650 280 685T560 685T840 685T1120 685T1536 685M0 770Q140 735 280 770T560 770T840 770T1120 770T1536 770"/>'
    : '<path d="M0 715Q490 685 900 728T1536 705M0 820Q500 798 1000 825T1536 815"/>';
  return svg(1536, 864, `<rect width="1536" height="864" fill="#d9ba79"/><rect y="550" width="1536" height="314" fill="${ground}"/><g stroke="${ink}" stroke-width="15" stroke-linejoin="round" stroke-linecap="round">${scenery}<path d="M0 625Q580 600 1000 628T1536 610" fill="none"/><g fill="none" stroke="#a17343" stroke-width="6">${lines}</g></g>`);
}

export function fallbackShadowPropSvg(name: string, direction = ''): string {
  const context = `${name} ${direction}`;
  let shape: string;
  if (/剑|刀|刃/.test(context)) shape = '<path d="M540 80L590 165L570 650H510L490 165Z" fill="#dac590"/><path d="M440 650H630V700H440ZM510 700H570V895H510Z"/>';
  else if (/鞋|履/.test(context)) shape = '<path d="M240 650L340 550L660 550L735 650Q880 680 845 775H240Z"/><path d="M300 730H810M385 580L490 710M465 580L570 710" fill="none"/>';
  else if (/船|舟/.test(context)) shape = '<path d="M125 600H900L780 815H290Z"/><path d="M500 140V600M510 180L790 530H510Z" fill="#d8bc79"/><path d="M240 675H820M300 745H770" fill="none"/>';
  else if (/苗|禾|草|花|树|木/.test(context)) shape = `<path d="M520 860V200M520 430Q300 225 225 405Q300 570 520 600M520 620Q750 385 815 565Q750 735 520 760" fill="${jade}"/>`;
  else if (/卷|书|纸|尺|绳/.test(context)) shape = '<path d="M250 220H770V820H250Z" fill="#d8bc79"/><path d="M210 180H280V860H210ZM750 180H820V860H750Z"/><path d="M350 330H660M350 440H660M350 550H610" fill="none"/>';
  else if (/钟|铃/.test(context)) shape = '<path d="M460 175Q512 120 565 175V265Q720 300 745 730H280Q305 300 460 265Z"/><path d="M300 650H725M390 370H635M512 750V855" fill="none"/>';
  else if (/蚌|贝/.test(context)) shape = '<path d="M170 570Q510 50 860 570L720 800H310Z"/><path d="M260 570L460 245M390 580L500 235M520 580V230M650 580L550 240M790 580L580 265" fill="none"/>';
  else if (/石|岩/.test(context)) shape = '<path d="M130 680L285 320L570 195L820 420L900 750L550 865Z" fill="#8f8770"/><path d="M280 460L490 350L630 570M620 740L775 680" fill="none"/>';
  else shape = '<path d="M270 200H750L820 820H200Z"/><path d="M280 285H745M250 720H780M360 450H670" fill="none"/>';
  return svg(1024, 1024, `<g fill="${gold}" stroke="${ink}" stroke-width="20" stroke-linecap="round" stroke-linejoin="round">${shape}</g>`);
}

function wholeBodySilhouette(context: string): string {
  if (/蛙|蟾/.test(context)) return `<ellipse cx="540" cy="560" rx="230" ry="170" fill="${jade}"/><path d="M340 550Q160 465 135 645L295 775H90L75 855H400L395 730M730 550Q905 465 900 645L775 775H970L985 855H665L680 730"/><circle cx="370" cy="420" r="76"/><circle cx="650" cy="420" r="76"/><circle cx="350" cy="405" r="18" fill="${ink}"/><circle cx="630" cy="405" r="18" fill="${ink}"/><path d="M335 590Q500 685 690 580" fill="none"/>`;
  if (/龟|鳖/.test(context)) return `<ellipse cx="540" cy="560" rx="300" ry="220" fill="${jade}"/><path d="M275 505L95 450L45 485L85 555L280 580M355 725L230 825H400L450 740M665 740L725 825H875L775 695M835 570L950 540L865 620"/><path d="M345 450L540 340L740 450L740 650L540 750L345 650Z" fill="none"/><circle cx="115" cy="490" r="15" fill="${ink}"/>`;
  if (/鸟|鹬|鹤|雁|鹰|鸡|雀|鸭/.test(context)) return `<path d="M480 620L550 850H410M650 610L720 850H595" fill="none"/><ellipse cx="565" cy="540" rx="230" ry="155"/><path d="M465 490L340 255L265 235L145 305L260 315L370 560M690 505L915 390L805 590Z"/><path d="M420 520Q560 380 700 540L610 640Z" fill="${red}"/><circle cx="280" cy="275" r="14" fill="${ink}"/>`;
  if (/人|公|臣|王|君|士|者|父|母|童|女|翁|仙|余子/.test(context)) return `<path d="M400 790L360 925H475L520 785M600 790L635 925H750L700 765"/><path d="M390 400L290 690L370 745L465 495M650 395L780 640L850 715L760 750L600 495"/><path d="M400 385H640L720 810H320Z" fill="${red}"/><path d="M485 330L465 420H585L600 315"/><path d="M405 170Q525 80 635 190L620 340L475 370L380 285Z"/><path d="M395 185L370 120L600 95L675 170Z" fill="${ink}"/><circle cx="435" cy="230" r="12" fill="${ink}"/><path d="M430 280H490M390 550H670" fill="none"/>`;
  const fox = /狐/.test(context), rabbit = /兔/.test(context), deer = /鹿/.test(context);
  return `<path d="M680 500Q910 200 940 490Q940 665 730 660" fill="${fox ? gold : red}"/><path d="M325 620L260 830H365L445 635M620 620L645 830H760L710 590"/><ellipse cx="550" cy="550" rx="260" ry="150"/><path d="M380 520L305 275L175 265L90 375L195 445L335 530Z"/><path d="M180 280L165 ${rabbit ? 70 : 170}L235 240L270 ${rabbit ? 60 : 145}L310 285Z"/><circle cx="215" cy="335" r="15" fill="${ink}"/><path d="M100 375H175" fill="none"/>${deer ? '<path d="M240 260L215 125L135 80M212 165L285 85M205 130L195 55" fill="none"/>' : ''}`;
}

export function fallbackShadowSkinSvg(manifest: PuppetManifest, role: { name: string; identity?: string; look?: string; silhouette?: string; palette?: string }): string {
  const { width, height } = manifest.canvas;
  if (manifest.parts.length === 1 && manifest.templateId.startsWith('whole-body-continuity')) {
    return svg(width, height, `<g transform="scale(${width / 1024} ${height / 1024})" fill="${gold}" stroke="${ink}" stroke-width="18" stroke-linejoin="round" stroke-linecap="round">${wholeBodySilhouette(`${role.name} ${role.identity || ''} ${role.look || ''} ${role.silhouette || ''}`)}</g>`);
  }
  const palette = /青|绿|碧/.test(role.palette || '') ? [jade, gold, red] : [red, gold, jade];
  const outline = Math.max(3, width * .007);
  const parts = [...manifest.parts].sort((a, b) => a.zIndex - b.zIndex).map((part, index) => `<g${part.transform ? ` transform="${part.transform}"` : ''} fill="${palette[index % palette.length]}" stroke="${ink}" stroke-width="${outline}" stroke-linejoin="round">${part.maskSvg}</g>`).join('');
  const bolts = manifest.parts.filter(part => part.parentId).map(part => `<circle cx="${part.pivot.x}" cy="${part.pivot.y}" r="${outline * 1.7}" fill="#d5ae57" stroke="${ink}" stroke-width="${outline / 2}"/>`).join('');
  return svg(width, height, parts + bolts);
}
