import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const dataPath = path.join(root, "public", "data", "atlas.json");
const data = JSON.parse(fs.readFileSync(dataPath, "utf8"));
const failures = [];
const check = (value, message) => {
  if (!value) failures.push(message);
};

check(data.scan.total === 897 && data.scan.detailsOk === 897, "897条详情必须全部核验成功");
check(data.routes.length === 3, "城市夜行必须包含三个年代路线");
check(
  JSON.stringify(data.routes.map((route) => route.date)) ===
    JSON.stringify(["2008-03-15", "2010-10-22", "2013-11-15"]),
  "三个高峰日必须与质量筛选结果一致",
);
const stops = data.routes.flatMap((route) => route.stops);
const performances = stops.flatMap((stop) => stop.performances);
check(stops.length === 9, "三条路线必须包含九个场馆节点");
check(new Set(stops.map((stop) => stop.id)).size === stops.length, "场馆节点ID必须唯一");
check(
  data.routes.every(
    (route) =>
      route.stops.length === route.venueCount &&
      route.stops.reduce((sum, stop) => sum + stop.performances.length, 0) <= route.count,
  ),
  "每条路线的场馆与记录统计必须自洽",
);
check(stops.every((stop) => stop.address && stop.performances.length && stop.evidence.length), "每一站必须有地址、节目和证据");
check(
  stops.every((stop) => stop.mapX >= 0 && stop.mapX <= 100 && stop.mapY >= 0 && stop.mapY <= 100),
  "所有地图坐标必须位于画布内",
);
check(
  performances
    .filter((entry) => entry.nid === "聚合扫描")
    .every((entry) => entry.note?.includes("聚合") || entry.note?.includes("映射")),
  "聚合节目必须显式说明逐条映射边界",
);
check(
  performances
    .filter((entry) => entry.nid !== "聚合扫描")
    .every((entry) => /^\d+$/.test(entry.nid)),
  "逐条确认的戏单必须使用数字NID",
);
check(
  data.routes.every((route) => fs.existsSync(path.join(root, "public", route.texture.replace("./", "")))),
  "三条路线的AIGC氛围资产必须存在",
);

const scanDirectories = ["src", "public", "research"];
const sourceText = scanDirectories
  .flatMap((directory) =>
    fs
      .readdirSync(path.join(root, directory), { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile())
      .map((entry) => fs.readFileSync(path.join(entry.parentPath, entry.name)))
  )
  .join("\n");
check(!/(api[_-]?key|apikey)\s*[:=]\s*["'][A-Za-z0-9_-]{16,}/i.test(sourceText), "源码与交付资料不得包含APIKey");

if (failures.length) {
  console.error(failures.map((message) => `✗ ${message}`).join("\n"));
  process.exit(1);
}

console.log("✓ 三夜上海数据边界校验通过");
