// 동행복권에서 전 회차 당첨번호를 받아 lotto-data.js로 저장한다.
// 실행: node update-data.mjs  (GitHub Actions가 매주 추첨 후 자동으로 실행한다)
import { readFile, writeFile } from "node:fs/promises";

const SOURCE = "https://www.dhlottery.co.kr/lt645/selectPstLt645Info.do?srchLtEpsd=all";
const OUTPUT = new URL("./lotto-data.js", import.meta.url);
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

function toDraw(row) {
  const numbers = [1, 2, 3, 4, 5, 6]
    .map((i) => row[`tm${i}WnNo`])
    .sort((a, b) => a - b);
  const date = row.ltRflYmd.replace(/^(\d{4})(\d{2})(\d{2})$/, "$1-$2-$3");
  // 등수 전체의 당첨자가 0명이면 아직 집계 전이라는 뜻이라, "1등 없음"과 구분해 null로 둔다.
  const counted = row.sumWnNope > 0;
  return [row.ltEpsd, date, numbers, row.bnsWnNo, counted ? row.rnk1WnNope : null, counted ? row.rnk1WnAmt : null];
}

// 하나라도 이상하면 저장하지 않고 멈춰서, 기존 파일을 망가뜨리지 않는다.
function validate(draws) {
  if (draws.length === 0) throw new Error("받은 회차가 없습니다.");
  draws.forEach(([round, date, numbers, bonus, winners, prize], i) => {
    const all = [...numbers, bonus];
    const inRange = all.every((n) => Number.isInteger(n) && n >= 1 && n <= 45);
    if (round !== i + 1) throw new Error(`${i + 1}회차가 빠졌거나 중복됐습니다.`);
    if (!inRange || new Set(all).size !== 7) throw new Error(`${round}회차 번호가 이상합니다: ${all}`);
    if (winners !== null && !(Number.isInteger(winners) && Number.isInteger(prize) && winners > 0 === prize > 0)) {
      throw new Error(`${round}회차 1등 결과가 이상합니다: ${winners}명, ${prize}원`);
    }
    if (i > 0 && Date.parse(date) - Date.parse(draws[i - 1][1]) !== WEEK_MS) {
      throw new Error(`${round}회차 추첨일이 이전 회차와 7일 간격이 아닙니다: ${date}`);
    }
  });
}

async function savedCount() {
  const saved = await readFile(OUTPUT, "utf8").catch(() => "");
  return (saved.match(/^  \[/gm) ?? []).length;
}

const response = await fetch(SOURCE, { signal: AbortSignal.timeout(30_000) });
if (!response.ok) throw new Error(`동행복권 응답 오류: ${response.status}`);

const body = await response.json();
const draws = (body.data?.list ?? []).map(toDraw).sort((a, b) => a[0] - b[0]);
validate(draws);

const before = await savedCount();
if (draws.length < before) throw new Error(`기존 ${before}개보다 적은 ${draws.length}개만 받아서 저장하지 않았습니다.`);

const lines = draws.map((draw) => `  ${JSON.stringify(draw)}`).join(",\n");
await writeFile(
  OUTPUT,
  `// update-data.mjs가 만든 파일입니다. 직접 고치지 마세요.\n` +
    `// [회차, 추첨일, [당첨번호 6개], 보너스번호, 1등 당첨자 수, 1등 1인당 당첨금(세전)]\n` +
    `window.LOTTO_DRAWS = [\n${lines}\n];\n`,
);

const [round, date, numbers, bonus] = draws.at(-1);
console.log(`${draws.length}개 회차 저장 완료. 최신: ${round}회 (${date}) ${numbers.join(", ")} + ${bonus}`);
