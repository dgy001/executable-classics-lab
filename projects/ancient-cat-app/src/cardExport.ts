import type { CardProfile, CanonMatch } from "./types";

function loadImage(source: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("卡片画面读取失败。"));
    image.src = source;
  });
}

function roundedRect(context: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, radius: number) {
  context.beginPath();
  context.roundRect(x, y, width, height, radius);
}

function drawCover(context: CanvasRenderingContext2D, image: HTMLImageElement, x: number, y: number, width: number, height: number) {
  const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight);
  const sourceWidth = width / scale;
  const sourceHeight = height / scale;
  const sourceX = (image.naturalWidth - sourceWidth) / 2;
  const sourceY = (image.naturalHeight - sourceHeight) / 2;
  context.drawImage(image, sourceX, sourceY, sourceWidth, sourceHeight, x, y, width, height);
}

function statLabel(key: keyof CardProfile["stats"]) {
  return ({ vitality: "生命", force: "武力", agility: "敏捷", spirit: "灵识" } as const)[key];
}

export async function downloadCard(profile: CardProfile, art: string, match: CanonMatch) {
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1512;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("浏览器无法生成卡片。" );
  const image = await loadImage(art);

  const background = context.createLinearGradient(0, 0, 1080, 1512);
  background.addColorStop(0, "#081816");
  background.addColorStop(.52, "#163a31");
  background.addColorStop(1, "#070d0c");
  context.fillStyle = background;
  context.fillRect(0, 0, 1080, 1512);

  context.save();
  roundedRect(context, 36, 36, 1008, 1440, 54);
  context.clip();
  drawCover(context, image, 52, 52, 976, 956);
  const shade = context.createLinearGradient(0, 420, 0, 1050);
  shade.addColorStop(0, "rgba(3,12,10,0)");
  shade.addColorStop(.7, "rgba(3,12,10,.45)");
  shade.addColorStop(1, "#07110f");
  context.fillStyle = shade;
  context.fillRect(52, 52, 976, 1020);
  context.restore();

  context.strokeStyle = "#d0af68";
  context.lineWidth = 5;
  roundedRect(context, 36, 36, 1008, 1440, 54);
  context.stroke();
  context.strokeStyle = "rgba(240,213,151,.42)";
  context.lineWidth = 1;
  roundedRect(context, 54, 54, 972, 1404, 42);
  context.stroke();

  context.fillStyle = "rgba(6,18,15,.86)";
  roundedRect(context, 70, 72, 220, 62, 31);
  context.fill();
  context.fillStyle = "#ecd597";
  context.font = "700 28px 'Songti SC', serif";
  context.textAlign = "center";
  context.fillText(`${profile.rarity.label}  ${"✦".repeat(profile.rarity.stars)}`, 180, 113);

  context.textAlign = "left";
  context.fillStyle = "#f6e7bd";
  context.font = "700 84px 'Kaiti SC', serif";
  context.fillText(profile.name, 84, 914);
  context.fillStyle = "rgba(246,231,189,.72)";
  context.font = "28px 'Songti SC', serif";
  context.fillText(profile.rank, 88, 960);

  context.save();
  context.translate(942, 170);
  context.fillStyle = "rgba(8,22,18,.72)";
  roundedRect(context, 0, 0, 72, 350, 30);
  context.fill();
  context.fillStyle = "#f5df9b";
  context.font = "700 44px 'Kaiti SC', serif";
  context.textAlign = "center";
  [...profile.trait].slice(0, 4).forEach((character, index) => context.fillText(character, 36, 65 + index * 72));
  context.restore();

  const entries = Object.entries(profile.stats) as Array<[keyof CardProfile["stats"], number]>;
  entries.forEach(([key, value], index) => {
    const column = index % 2;
    const row = Math.floor(index / 2);
    const x = 86 + column * 480;
    const y = 1060 + row * 122;
    context.fillStyle = "rgba(238,217,164,.68)";
    context.font = "26px 'Songti SC', serif";
    context.textAlign = "left";
    context.fillText(statLabel(key), x, y);
    context.fillStyle = "#f5df9b";
    context.font = "700 46px Georgia, serif";
    context.textAlign = "right";
    context.fillText(String(value), x + 400, y + 2);
    context.fillStyle = "rgba(222,191,112,.18)";
    roundedRect(context, x, y + 20, 400, 10, 5);
    context.fill();
    const bar = context.createLinearGradient(x, 0, x + 400, 0);
    bar.addColorStop(0, "#88663a");
    bar.addColorStop(1, "#f1d68d");
    context.fillStyle = bar;
    roundedRect(context, x, y + 20, 400 * value / 100, 10, 5);
    context.fill();
  });

  context.fillStyle = "rgba(239,220,175,.82)";
  context.font = "28px 'Kaiti SC', serif";
  context.textAlign = "left";
  context.fillText(profile.skills.join("  ·  "), 86, 1342);
  context.fillStyle = "rgba(239,220,175,.46)";
  context.font = "20px 'Songti SC', serif";
  context.fillText(`据《猫苑》· 官方PDF第${match.evidence.apiPage}页  /  ${profile.cardNo}`, 86, 1404);

  const link = document.createElement("a");
  link.download = `猫谱-${profile.name}-${profile.cardNo}.png`;
  link.href = canvas.toDataURL("image/png");
  link.click();
}

