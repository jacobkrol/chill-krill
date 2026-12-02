import type { Prompt, Tier } from './types.ts';
import PlainKrillion from "./assets/krillion-gray.png";
import Krillion from "./assets/krillion-gold.png";
import Deepcut from "./assets/deepcut.png";
import Rare from "./assets/rare.png";
import Schooler from "./assets/schooler.png";
import Plankton from "./assets/plankton.png";

export const scoreMap = {
  krillion: 100,
  deepcut: 85,
  rare: 60,
  schooler: 30,
  plankton: 10
};

export function formatIsoDateNoTimezone(isoDateString: string) {
  // Extract YYYY, MM, DD parts directly
  const [year, month, day] = isoDateString.split('-').map(Number);
  
  const monthNames = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
  ];
  
  const monthStr = monthNames[month - 1];
  return `${monthStr} ${day}, ${year}`;
}

export function getSuperScore(answers: Prompt[]) {
  // --> { "p1": 10, "p3": 85, ... }
  const maxScoresObj = answers.reduce((acc, x) => ({ ...acc, [x.id]: Math.max(...x.answers.map(y => y.score)) }), {} as { [key: string]: number });

  // --> [10, 0, 85, ...]
  return new Array(7).fill(0).map((_, i) => maxScoresObj[`p${i + 1}`] ?? 0);
}

export function getSamplerAnswers(answers: Prompt[]) {
  // --> { "p1": [10, 30], "p3": [85], ... }
  const samplerAnswerObj = answers.map(x => ({ id: x.id, answers: [...new Set(x.answers.map(a => a.score))] }));
  
  // --> [[10, 30], [], [85], ...]
  return new Array(7).fill(0).map((_, i) => samplerAnswerObj.find(a => a.id === `p${i + 1}`)?.answers ?? []);
}

export function getScoringAnswers(answers: Prompt[], goalScore: number) {
  if (!answers.length) return [];

  const sortedUserScores = answers.map(x => x.answers.map(y => y.score)).flat().toSorted((a,b) => a > b ? -1 : 1);
  return sortedUserScores.reduce((p1: number[], c1) => {
    const runningTotal = p1.reduce((p2, c2) => p2 + c2, 0);
    return runningTotal >= goalScore ? p1 : [...p1, c1];
  }, []);
}

export function getTierFromScore(x: number) {
  return Object.entries(scoreMap).find(([_,v]) => v === x)?.[0];
}

export function getImgForAnswer(input: Tier | number) {
  let imgSrc;
  const value = typeof input === "number" ? input : scoreMap[input];
  switch(value) {
    case 100:
      imgSrc = Krillion;
      break;
    case 85:
      imgSrc = Deepcut;
      break;
    case 60:
      imgSrc = Rare;
      break;
    case 30:
      imgSrc = Schooler;
      break;
    case 10:
      imgSrc = Plankton;
      break;
    default:
      imgSrc = PlainKrillion;
      break;
  }
  return imgSrc;
}

export function getISODate(): string {
  return Intl.DateTimeFormat('sv-SE', { // sweden uses ISO style by default
    timeZone: 'America/New_York',
    dateStyle: 'short'
  }).format(new Date());
}

export function getPromptDiversityScore(
  prompts: Prompt[]
): number {
  const numPrompts = 7;

  const maxPromptSum = 700;
  const threshold = 700;

  // Sum answer scores, applying the per-prompt cap.
  const promptSums = prompts
    .map(prompt =>
      Math.min(
        prompt.answers.reduce((sum, answer) => sum + answer.score, 0),
        maxPromptSum
      )
    )
    .concat(new Array(numPrompts).fill(0))
    .slice(0, numPrompts);

  // check for exactly 100 (ensures 100% even with Math.floor on UI)
  const { allEqual } = promptSums.reduce((acc, curr, i) => ({ 
    value: curr, 
    allEqual: acc.allEqual && (acc.value === curr || i === 0)
  }), { value: -1, allEqual: true });

  if (prompts.length === numPrompts && allEqual) {
    return 100;
  }

  // Transform each prompt's score into a soft contribution.
  const contributions = promptSums.map(
    sum => sum / (sum + threshold)
  );

  const total = contributions.reduce((sum, value) => sum + value, 0);

  if (total === 0) return 0;

  const proportions = contributions.map(value => value / total);

  // Normalized Shannon entropy: 0 for one prompt, 1 for equal distribution.
  // Range: [0,ln(7))
  const entropy = -1 * proportions.reduce(
    (sum, p) => p > 0 ? sum + p * Math.log(p) : sum,
    0
  );

  const base = 20;
  return -100 * Math.log(-1 * entropy * (1 - base ** -1) / Math.log(numPrompts) + 1) / Math.log(base);
}

export async function handleShare(gameMode: string, hasQualifiedScore: boolean, scoringAnswers: number[], promptDiversity: number, score: number, goalScore: number, superScore: number[], samplerAnswers: number[][], isoDate: string) {
  const emojiMap = {
      "plankton": "🫧",
      "schooler": "🐟",
      "rare": "🟥",
      "deepcut": "🟪",
      "krillion": "🌟"
    };

    let gameText = "";
    switch(gameMode) {
      case "super-score":
        gameText = `${superScore.reduce((a,b) => a + b, 0)} points\n` + 
        superScore.map(getTierFromScore)
          .map(tier => typeof tier === "undefined" ? "▪️" : emojiMap?.[(tier as Tier)])
          .join("");
        break;
      case "deep-dive":
        gameText = `${score} points\n${Math.floor(promptDiversity)}% diversity`;
        break;
      case "quality-dive":
        gameText = (hasQualifiedScore 
          ? `Top ${scoringAnswers.length} answers reach goal (${score}/${goalScore} points)\n`
          : `${scoringAnswers.length} answers found. Not yet qualified dive (${score}/${goalScore} points)\n`) + 
          scoringAnswers
            .map(getTierFromScore)
            .filter((tier): tier is keyof typeof emojiMap => tier !== undefined)
            .map(tier => emojiMap[tier])
            .join("");
        break;
      case "seafood-sampler":
        gameText = `${samplerAnswers.flat().length}/35 samples found\n` +
          [100, 85, 60, 30, 10].map(r => new Array(7).fill(r)).map((row: number[], i: number) => (
            row.map((score: number, j: number) => {
              const tier = getTierFromScore(score) as Tier;
              const isFound = samplerAnswers[j].includes(score);
              return isFound ? emojiMap[tier] : "▪️"
            }).join("") + (i < 5 ? "\n" : "")
          )).join("");
        break;
      default:
        console.error("Invalid game mode for share:", gameMode);
        break;
    }

    let gameModeLabel = "";
    switch(gameMode) {
      case "super-score":
        gameModeLabel = "Super Score";
        break;
      case "deep-dive":
        gameModeLabel = "Deep Dive";
        break;
      case "quality-dive":
        gameModeLabel = "Quality Dive";
        break;
      case "seafood-sampler":
        gameModeLabel = "Seafood Sampler";
        break;
      default:
        console.error("Invalid game mode for share:", gameMode);
        break;
    }

    const shareData = {
      title: "🧊 Chill Krill 🦐 " + isoDate,
      text: "" + 
        `Chill Krill - ${isoDate} - [ ${gameModeLabel} ]\n` + 
        gameText + "\n\n",
      url: "https://chill-krill.kroljs.com"
    }

    if (navigator.share) {
      try {
        await navigator.share(shareData);
      } catch (err) {
        console.error(err);
      }
    } else {
      try {
        await navigator.clipboard.writeText(shareData.url);
      } catch (clipboardErr) {
        console.error(clipboardErr);
      }
    }
}

export const gameModeLabels: Record<string, string> = {
  "super-score": "Super Score",
  "deep-dive": "Deep Dive",
  "quality-dive": "Quality Dive",
  "seafood-sampler": "Seafood Sampler"
};