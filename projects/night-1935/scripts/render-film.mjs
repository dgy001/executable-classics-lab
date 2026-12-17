import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import sharp from "sharp";

const root = resolve(import.meta.dirname, "..");
const tempDir = resolve(root, "tmp/film-render");
const segmentDir = resolve(tempDir, "segments");
const overlayDir = resolve(tempDir, "overlays");
const subtitleDir = resolve(tempDir, "subtitles");
const outputDir = resolve(root, "output/film");

[tempDir, segmentDir, overlayDir, subtitleDir, outputDir].forEach((dir) =>
  mkdirSync(dir, { recursive: true }),
);

const archive = (name) => resolve(root, `public/media/archive/${name}`);
const aigc = (name) => resolve(root, `film/assets/${name}`);

const segments = [
  {
    duration: 5,
    image: aigc("aigc-night.jpg"),
    level: "AIGC情境重构",
    title: "1935 · 从银幕响起",
    note: "合成语音临时版",
  },
  {
    duration: 7,
    image: archive("premiere-poster.jpg"),
    level: "官方馆藏史料",
    title: "一张海报　一座戏院\n一部电影　一首歌",
  },
  {
    duration: 8,
    image: aigc("aigc-night.jpg"),
    level: "AIGC情境重构｜虚构观众视角",
    title: "以下观众为虚构人物",
  },
  {
    duration: 9,
    image: aigc("aigc-arrival.jpg"),
    level: "AIGC情境重构",
    title: "纸上城市 · 不是现场照片",
  },
  {
    duration: 9,
    image: aigc("aigc-night.jpg"),
    level: "日期与地点：官方馆藏史料",
    title: "一九三五年五月二十四日",
  },
  {
    duration: 11,
    image: archive("huangpu-theatre.jpg"),
    level: "官方馆藏史料",
    title: "金城大戏院",
  },
  {
    duration: 9,
    image: aigc("aigc-arrival.jpg"),
    level: "官方馆藏关系＋AIGC情境重构",
    title: "金城大戏院\n→ 黄浦剧场",
  },
  {
    duration: 10,
    image: aigc("aigc-arrival.jpg"),
    level: "缺失数据｜不补写",
    title: "票价\n官方数据未见记录",
  },
  {
    duration: 9,
    image: archive("premiere-poster.jpg"),
    level: "官方馆藏史料",
    title: "《风云儿女》\n1935",
  },
  {
    duration: 12,
    image: archive("still-lu-wang.jpg"),
    level: "官方馆藏关系数据",
    title: "夏衍 · 田汉 · 许幸之\n王人美 · 袁牧之",
  },
  {
    duration: 12,
    image: archive("still-yuan-wang.jpg"),
    level: "官方馆藏史料",
    title: "原始剧照\n不补写历史人物对白",
  },
  {
    duration: 10,
    image: aigc("aigc-sound.jpg"),
    level: "关联推导＋AIGC情境重构",
    title: "一首歌，从银幕响起",
  },
  {
    duration: 12,
    image: aigc("aigc-sound.jpg"),
    level: "官方馆藏事件记录",
    title: "1935.05.24 · 首映\n《义勇军进行曲》唱响并传播",
  },
  {
    duration: 12,
    image: aigc("aigc-sound.jpg"),
    level: "AIGC情境重构",
    title: "只让纸屑震动\n让灯泡一盏盏亮起",
  },
  {
    duration: 11,
    image: archive("still-wang.jpg"),
    level: "证据边界",
    title: "能确认：电影 · 歌声 · 戏院 · 日期\n不能确认：每位观众当时的神情",
  },
  {
    duration: 11,
    image: archive("huangpu-theatre.jpg"),
    level: "官方馆藏史料",
    title: "灯亮以后",
  },
  {
    duration: 10,
    image: archive("huangpu-theatre.jpg"),
    level: "官方馆藏史料",
    title: "北京东路780号",
  },
  {
    duration: 8,
    image: archive("still-yuan-tan.jpg"),
    level: "证据台",
    title: "海报 · 建筑 · 电影\n音乐 · 人物关系 · 留白",
  },
  {
    duration: 9,
    image: aigc("aigc-echo.jpg"),
    level: "关联推导｜戏单仅作后世余响",
    title: "1930—1949\n0 / 897",
  },
  {
    duration: 6,
    image: aigc("aigc-echo.jpg"),
    level: "来源可追溯",
    title: "1935 · 从银幕响起",
    note: "数据来源：上海图书馆开放数据",
  },
];

const totalDuration = segments.reduce((sum, item) => sum + item.duration, 0);
if (totalDuration !== 190) throw new Error(`Expected 190s, got ${totalDuration}s.`);

function run(command, args, options = {}) {
  const result = spawnSync(command, args, {
    cwd: root,
    encoding: "utf8",
    stdio: options.quiet ? "pipe" : "inherit",
  });
  if (result.status !== 0) {
    throw new Error(
      `${command} failed with ${result.status}\n${result.stderr ?? ""}`,
    );
  }
  return result.stdout ?? "";
}

function escapeXml(value) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function svgTextBlock(text, x, y, options = {}) {
  const lines = text.split("\n");
  const size = options.size ?? 74;
  const anchor = options.anchor ?? "start";
  const weight = options.weight ?? 400;
  return `<text x="${x}" y="${y}" text-anchor="${anchor}" fill="${
    options.fill ?? "#eadfc6"
  }" font-family="Songti SC, STSong, serif" font-size="${size}" font-weight="${weight}" letter-spacing="${
    options.spacing ?? 2
  }">${lines
    .map(
      (line, index) =>
        `<tspan x="${x}" dy="${index === 0 ? 0 : size * 1.35}">${escapeXml(
          line,
        )}</tspan>`,
    )
    .join("")}</text>`;
}

async function makeSegmentOverlay(spec, index) {
  const titleLines = spec.title.split("\n").length;
  const titleY = titleLines > 1 ? 660 : 735;
  const titleSize = titleLines > 1 ? 70 : 82;
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080">
      <defs>
        <linearGradient id="shade" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#0b0806" stop-opacity=".38"/>
          <stop offset=".48" stop-color="#0b0806" stop-opacity=".08"/>
          <stop offset="1" stop-color="#0b0806" stop-opacity=".86"/>
        </linearGradient>
      </defs>
      <rect width="1920" height="1080" fill="url(#shade)"/>
      <line x1="76" y1="83" x2="265" y2="83" stroke="#c7a056" stroke-width="2"/>
      <text x="76" y="60" fill="#d9bd7b" font-family="Baskerville, serif" font-size="21" letter-spacing="5">1935.05.24 · SHANGHAI</text>
      <rect x="1260" y="37" width="584" height="54" fill="#100c09" fill-opacity=".72" stroke="#d1aa58" stroke-opacity=".72"/>
      <text x="1552" y="70" text-anchor="middle" fill="#eadfc6" font-family="Songti SC, STSong, serif" font-size="20" letter-spacing="3">${escapeXml(
        spec.level,
      )}</text>
      <text x="77" y="995" fill="#b6382b" font-family="Baskerville, serif" font-size="18" letter-spacing="4">${String(
        index + 1,
      ).padStart(2, "0")} / 20</text>
      ${svgTextBlock(spec.title, 960, titleY, {
        size: titleSize,
        anchor: "middle",
        fill: "#f0e5ca",
        spacing: 5,
      })}
      ${
        spec.note
          ? svgTextBlock(spec.note, 960, 960, {
              size: 24,
              anchor: "middle",
              fill: "#d1aa58",
              spacing: 4,
            })
          : ""
      }
    </svg>`;
  const path = resolve(overlayDir, `overlay-${String(index + 1).padStart(2, "0")}.png`);
  await sharp(Buffer.from(svg)).png().toFile(path);
  return path;
}

async function renderSegments() {
  for (let index = 0; index < segments.length; index += 1) {
    const spec = segments[index];
    const overlay = await makeSegmentOverlay(spec, index);
    const out = resolve(segmentDir, `segment-${String(index + 1).padStart(2, "0")}.mp4`);
    const fadeOutStart = Math.max(0, spec.duration - 0.55);
    const drift = index % 2 === 0 ? "0.00042" : "0.00032";
    const filter = [
      "scale=2200:1238:force_original_aspect_ratio=increase",
      "crop=2200:1238",
      `zoompan=z='min(zoom+${drift},1.09)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s=1920x1080:fps=24`,
      "eq=contrast=1.05:saturation=0.68:brightness=-0.025",
      "vignette=PI/5",
      `fade=t=in:st=0:d=0.45,fade=t=out:st=${fadeOutStart}:d=0.55`,
    ].join(",");

    run("ffmpeg", [
      "-y",
      "-loop",
      "1",
      "-i",
      spec.image,
      "-loop",
      "1",
      "-i",
      overlay,
      "-t",
      String(spec.duration),
      "-filter_complex",
      `[0:v]${filter}[base];[base][1:v]overlay=0:0:shortest=1,format=yuv420p[v]`,
      "-map",
      "[v]",
      "-an",
      "-r",
      "24",
      "-c:v",
      "libx264",
      "-preset",
      "veryfast",
      "-crf",
      "21",
      "-movflags",
      "+faststart",
      out,
    ]);
  }
}

function parseSrt(srt) {
  return srt
    .trim()
    .split(/\n\s*\n/)
    .map((block) => {
      const lines = block.split("\n");
      const timing = lines[1]?.match(
        /(\d{2}):(\d{2}):(\d{2}),(\d{3}) --> (\d{2}):(\d{2}):(\d{2}),(\d{3})/,
      );
      if (!timing) throw new Error(`Invalid SRT block: ${block}`);
      const toSeconds = (offset) =>
        Number(timing[offset]) * 3600 +
        Number(timing[offset + 1]) * 60 +
        Number(timing[offset + 2]) +
        Number(timing[offset + 3]) / 1000;
      return {
        start: toSeconds(1),
        end: toSeconds(5),
        text: lines.slice(2).join("\n"),
      };
    });
}

async function renderSubtitleTrack() {
  const srt = readFileSync(resolve(root, "film/subtitles.srt"), "utf8");
  const entries = parseSrt(srt);
  const concatLines = ["ffconcat version 1.0"];

  for (let index = 0; index < entries.length; index += 1) {
    const entry = entries[index];
    const y = entry.text.split("\n").length > 1 ? 916 : 938;
    const svg = `
      <svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080">
        <rect x="260" y="850" width="1400" height="156" rx="4" fill="#090705" fill-opacity=".72"/>
        ${svgTextBlock(entry.text, 960, y, {
          size: 38,
          anchor: "middle",
          fill: "#f5ead1",
          spacing: 2,
        })}
      </svg>`;
    const path = resolve(subtitleDir, `subtitle-${String(index + 1).padStart(2, "0")}.png`);
    await sharp(Buffer.from(svg)).png().toFile(path);
    concatLines.push(`file '${path.replaceAll("'", "'\\''")}'`);
    concatLines.push(`duration ${(entry.end - entry.start).toFixed(3)}`);
  }

  const lastPath = resolve(
    subtitleDir,
    `subtitle-${String(entries.length).padStart(2, "0")}.png`,
  );
  concatLines.push(`file '${lastPath.replaceAll("'", "'\\''")}'`);
  const concatPath = resolve(tempDir, "subtitle-track.ffconcat");
  writeFileSync(concatPath, `${concatLines.join("\n")}\n`);
  const trackPath = resolve(tempDir, "subtitle-track.mov");

  run("ffmpeg", [
    "-y",
    "-f",
    "concat",
    "-safe",
    "0",
    "-i",
    concatPath,
    "-vsync",
    "vfr",
    "-c:v",
    "qtrle",
    "-pix_fmt",
    "argb",
    trackPath,
  ]);
  return trackPath;
}

function concatSegments() {
  const concatPath = resolve(tempDir, "segments.ffconcat");
  writeFileSync(
    concatPath,
    `ffconcat version 1.0\n${segments
      .map(
        (_segment, index) =>
          `file '${resolve(segmentDir, `segment-${String(index + 1).padStart(2, "0")}.mp4`)}'`,
      )
      .join("\n")}\n`,
  );
  const out = resolve(tempDir, "picture.mp4");
  run("ffmpeg", [
    "-y",
    "-f",
    "concat",
    "-safe",
    "0",
    "-i",
    concatPath,
    "-c",
    "copy",
    out,
  ]);
  return out;
}

function finalize(picturePath, subtitleTrack) {
  const narration = resolve(outputDir, "narration-local.aiff");
  const cleanOut = resolve(outputDir, "1935-from-the-screen.mp4");
  const captionedOut = resolve(outputDir, "1935-from-the-screen-captioned.mp4");
  const audioFilter =
    "[2:a]atempo=0.905,adelay=1200|1200,volume=1.18[n];" +
    "[3:a]lowpass=f=1500,volume=0.055[a];" +
    "[n][a]amix=inputs=2:duration=longest,atrim=duration=190," +
    "afade=t=in:st=0:d=1.2,afade=t=out:st=187:d=3[mix]";

  run("ffmpeg", [
    "-y",
    "-i",
    picturePath,
    "-i",
    subtitleTrack,
    "-i",
    narration,
    "-f",
    "lavfi",
    "-i",
    "anoisesrc=color=brown:amplitude=0.035:duration=190:sample_rate=48000",
    "-filter_complex",
    `[0:v][1:v]overlay=0:0:shortest=1,noise=alls=2.5:allf=t,format=yuv420p[v];${audioFilter}`,
    "-map",
    "[v]",
    "-map",
    "[mix]",
    "-t",
    "190",
    "-r",
    "24",
    "-c:v",
    "libx264",
    "-preset",
    "medium",
    "-crf",
    "20",
    "-c:a",
    "aac",
    "-b:a",
    "192k",
    "-movflags",
    "+faststart",
    captionedOut,
  ]);

  run("ffmpeg", [
    "-y",
    "-i",
    picturePath,
    "-i",
    narration,
    "-f",
    "lavfi",
    "-i",
    "anoisesrc=color=brown:amplitude=0.035:duration=190:sample_rate=48000",
    "-filter_complex",
    `[0:v]noise=alls=2.5:allf=t,format=yuv420p[v];[1:a]atempo=0.905,adelay=1200|1200,volume=1.18[n];[2:a]lowpass=f=1500,volume=0.055[a];[n][a]amix=inputs=2:duration=longest,atrim=duration=190,afade=t=in:st=0:d=1.2,afade=t=out:st=187:d=3[mix]`,
    "-map",
    "[v]",
    "-map",
    "[mix]",
    "-t",
    "190",
    "-r",
    "24",
    "-c:v",
    "libx264",
    "-preset",
    "medium",
    "-crf",
    "20",
    "-c:a",
    "aac",
    "-b:a",
    "192k",
    "-movflags",
    "+faststart",
    cleanOut,
  ]);
}

console.log("Rendering 20 scene plates…");
await renderSegments();
console.log("Building subtitle track…");
const subtitleTrack = await renderSubtitleTrack();
console.log("Concatenating picture…");
const picture = concatSegments();
console.log("Mixing narration and final exports…");
finalize(picture, subtitleTrack);
console.log("Film renders complete.");
