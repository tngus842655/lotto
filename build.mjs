// 공개할 파일을 _site 폴더에 만든다. 실행: node build.mjs
// 자바스크립트를 실행하지 않는 검색 로봇도 읽을 수 있게, 최신 당첨번호와 출현 횟수를 HTML에 미리 넣는다.
import { execFileSync } from "node:child_process";
import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";

globalThis.window = {};
await import("./lotto-data.js");
const draws = window.LOTTO_DRAWS;

const [round, date, numbers, bonus] = draws.at(-1);
const [year, month, day] = date.split("-").map(Number);
const winning = `${numbers.join(", ")} + 보너스 ${bonus}`;

const description =
  `생년월일로 사주를 계산해 로또 번호를 무료로 추천합니다. ` +
  `번호가 나온 이유와 번호별 당첨 횟수도 볼 수 있습니다. 최신 ${round}회 당첨번호: ${winning}`;

const rows = Array.from({ length: 45 }, (_, i) => {
  const n = i + 1;
  const wins = draws.filter((draw) => draw[2].includes(n));
  const bonuses = draws.filter((draw) => draw[3] === n);
  return `<tr><td>${n}</td><td class="count">${wins.length}번</td><td>${bonuses.length}번</td><td>${wins.at(-1)[0]}회</td></tr>`;
}).join("\n");

let html = await readFile("index.html", "utf8");

// 바꿀 자리가 정확히 한 곳이 아니면 배포를 멈춘다.
function fill(pattern, value) {
  const found = html.match(new RegExp(pattern, "g"))?.length ?? 0;
  if (found !== 1) throw new Error(`index.html에서 바꿀 자리를 ${found}곳 찾았습니다: ${pattern.source}`);
  html = html.replace(pattern, (_, before, after) => before + value + after);
}

fill(/(<meta name="description" content=")[^"]*(">)/, description);
fill(/(<meta property="og:description" content=")[^"]*(">)/, description);
fill(/(<p id="latest-title"[^>]*>)[^<]*(<\/p>)/, `${round}회 당첨번호 (${year}년 ${month}월 ${day}일 추첨): ${winning}`);
fill(/(<tbody id="stats-body">)(<\/tbody>)/, `\n${rows}\n`);

const url = html.match(/<link rel="canonical" href="([^"]+)">/)[1];
const lastmod = execFileSync("git", ["log", "-1", "--format=%cs"], { encoding: "utf8" }).trim();
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>${url}</loc><lastmod>${lastmod}</lastmod></url>
</urlset>
`;

await mkdir("_site/images", { recursive: true });
await writeFile("_site/index.html", html);
await writeFile("_site/sitemap.xml", sitemap);
for (const file of ["lotto-data.js", "saju.js", "images/hero.webp", "images/og.jpg", "images/icon.png", "images/apple-touch-icon.png"]) await copyFile(file, `_site/${file}`);
console.log(`_site 생성 완료: ${round}회까지, 수정일 ${lastmod}`);
