// 태어난 날과 시간으로 사주 여덟 글자를 구하고, 오행이 몇 개씩 있는지 센다. 계산은 모두 브라우저 안에서 끝난다.
window.SAJU = (() => {
  const STEMS = "갑을병정무기경신임계";
  const BRANCHES = "자축인묘진사오미신유술해";
  const ELEMENTS = ["목", "화", "토", "금", "수"];
  const STEM_ELEMENTS = [0, 0, 1, 1, 2, 2, 3, 3, 4, 4];
  const BRANCH_ELEMENTS = [4, 2, 0, 0, 2, 1, 1, 2, 3, 3, 2, 4];
  // 번호 끝자리 0~9의 오행. 수 1·6, 화 2·7, 목 3·8, 금 4·9, 토 5·0
  const DIGIT_ELEMENTS = [2, 4, 1, 0, 3, 2, 4, 1, 0, 3];

  // 태어난 시간. 값은 각 시간대의 가운데 시각이며, 우리나라 해의 위치에 맞춰 30분씩 늦춘 구분이다.
  const HOURS = [
    ["자시 (0:00~1:30)", 0.75], ["축시 (1:30~3:30)", 2.5], ["인시 (3:30~5:30)", 4.5], ["묘시 (5:30~7:30)", 6.5],
    ["진시 (7:30~9:30)", 8.5], ["사시 (9:30~11:30)", 10.5], ["오시 (11:30~13:30)", 12.5], ["미시 (13:30~15:30)", 14.5],
    ["신시 (15:30~17:30)", 16.5], ["유시 (17:30~19:30)", 18.5], ["술시 (19:30~21:30)", 20.5], ["해시 (21:30~23:30)", 22.5],
    ["자시 (23:30~24:00)", 23.75],
  ];

  const DAY = 864e5;
  const FIRST_YEAR = 1920;
  // 1920~2049년 음력 달 길이. 윤달 위치 * 8192 + 달마다 30일이면 1, 29일이면 0 (첫 달이 가장 낮은 자리)
  const LUNAR_START = Date.UTC(1920, 1, 20) / DAY;
  const LUNAR_YEARS = ("d92,d25,ba4d,956,2b5,95ad,6d4,da9,5d92,e92,cd26,527,a57,b2b6,ada,6d4,6ea9,749,f693,a93,52b,ca5b,96d,b6a,9b54,ba4,b49,5a93,a95,f52b,52d,aad,b56a,db2,da4,7d49,d4a,11a95,a96,556,cab5,ad5,6d2,8ea5,ea5,e4a,6c96,a9b,f556,56a,b59,b752,752,725,964b,a4b,112ab,2ad,56b,cb69,da9,d92,9b25,d25,15a4d,a56,2b6,d5ad,6d4,da9,bd92,e92,d26,6a56,a57,112b6,b5a,6d4,aec9,749,693,9527,52b,a5b,555a,36a,fb55,ba4,b49,ba93,a95,52d,6a5d,aad,135aa,5d2,da5,bd4a,d4a,a95,952d,556,ab5,55aa,6d2,cea5,ea5,e4a,ac96,c9b,55a,6ad5,b69,17752,752,b25,d64b,a4b,4ab,a55b,56d,b69,5b52,d92,fd25,d25,a4d,b4ad,2b6,5b5")
    .split(",").map((v) => parseInt(v, 16));

  // 날짜를 1970년 1월 1일부터 센 일수로 바꾼다. 없는 날짜면 null
  function solarToDays(year, month, day) {
    const date = new Date(Date.UTC(year, month - 1, day));
    return date.getUTCMonth() === month - 1 && date.getUTCDate() === day ? date / DAY : null;
  }

  function lunarToDays(year, month, day, isLeap) {
    const info = LUNAR_YEARS[year - FIRST_YEAR];
    if (info === undefined || month < 1 || month > 12 || day < 1) return null;
    const leapMonth = info >> 13;
    if (isLeap && leapMonth !== month) return null;
    const length = (code, i) => 29 + ((code >> i) & 1);
    let days = LUNAR_START;
    for (const code of LUNAR_YEARS.slice(0, year - FIRST_YEAR)) {
      for (let i = 0; i < (code >> 13 ? 13 : 12); i++) days += length(code, i);
    }
    const index = month - 1 + (isLeap || (leapMonth && month > leapMonth) ? 1 : 0);
    for (let i = 0; i < index; i++) days += length(info, i);
    return day <= length(info, index) ? days + day - 1 : null;
  }

  // 태양의 겉보기 황경(도). 절기를 나누는 기준이며 315도가 입춘이다.
  function sunLongitude(julianDay) {
    const t = (julianDay - 2451545) / 36525;
    const sin = (degrees) => Math.sin((degrees * Math.PI) / 180);
    const anomaly = 357.52911 + 35999.05029 * t;
    const longitude = 280.46646 + 36000.76983 * t + 0.0003032 * t * t +
      (1.914602 - 0.004817 * t) * sin(anomaly) + (0.019993 - 0.000101 * t) * sin(2 * anomaly) + 0.000289 * sin(3 * anomaly) -
      0.00569 - 0.00478 * sin(125.04 - 1934.136 * t);
    return ((longitude % 360) + 360) % 360;
  }

  // days: solarToDays나 lunarToDays의 결과, hour: HOURS의 값 (모르면 null)
  function analyze(days, hour) {
    const date = new Date(days * DAY);
    const longitude = sunLongitude(days + 2440587.5 + ((hour ?? 12) - 9) / 24);
    const beforeSpring = date.getUTCMonth() < 2 && longitude < 315;
    const year = date.getUTCFullYear() - 4 - (beforeSpring ? 1 : 0);
    const month = Math.floor(((longitude + 45) % 360) / 30); // 입춘부터 첫 달
    const day = days + 2440588 + 49 + (hour >= 23.5 ? 1 : 0); // 밤 자시는 다음 날로 본다
    const pillars = [
      [year % 10, year % 12],
      [((year % 5) * 2 + 2 + month) % 10, (month + 2) % 12],
      [day % 10, day % 12],
    ];
    if (hour != null) {
      const branch = Math.floor((hour + 0.5) / 2) % 12;
      pillars.push([((day % 5) * 2 + branch) % 10, branch]);
    }
    const counts = [0, 0, 0, 0, 0];
    for (const [stem, branch] of pillars) {
      counts[STEM_ELEMENTS[stem]]++;
      counts[BRANCH_ELEMENTS[branch]]++;
    }
    const least = Math.min(...counts);
    return {
      pillars: pillars.map(([stem, branch]) => STEMS[stem] + BRANCHES[branch]),
      counts,
      lacking: ELEMENTS.map((_, i) => i).filter((i) => counts[i] === least),
    };
  }

  const elementOf = (number) => DIGIT_ELEMENTS[number % 10];

  return { ELEMENTS, HOURS, FIRST_YEAR, solarToDays, lunarToDays, analyze, elementOf };
})();
