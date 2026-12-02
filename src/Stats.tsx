import { useCallback, useEffect, useMemo, useState, type MouseEventHandler } from "react";
import { 
  formatIsoDateNoTimezone, 
  getISODate, 
  getImgForAnswer, 
  getPromptDiversityScore, 
  getSamplerAnswers, 
  getSuperScore, 
  getTierFromScore,
  handleShare,
  gameModeLabels
} from "./utils";
import type { History, Prompt } from "./types";
import { STATS_STORAGE_NAME } from "./constants";

export default function Stats({ 
  handleBack,
  getScoringAnswers
}: { 
  handleBack: MouseEventHandler<HTMLButtonElement>,
  getScoringAnswers: (answers: Prompt[], goalScore: number) => number[]
}) {
  const [stats, setStats] = useState<History[]>([]);
  const [revealedKrillions, setRevealedKrillions] = useState<string[]>([]);
  const [gameMode, setGameMode] = useState("super-score");
  const [shareDate, setShareDate] = useState("");

  const loadStatsFromMemory = useCallback(() => {
    try {
      const cache = localStorage.getItem(STATS_STORAGE_NAME);
      if (!cache) return;

      const json = JSON.parse(cache);
      if (!json) return;

      setStats(json);
    } catch(err) {
      console.error(err);
    }
  }, []);

  useEffect(() => {
    loadStatsFromMemory();
  }, []);

  const refreshBoxHeight = useCallback(() => {
      [...document.querySelectorAll(".archive-puzzle-area.active")].forEach((box: any) => {
        box.style.maxHeight = box.scrollHeight + "px";
      })
    }, []);

  const handleCollapseClick = (evt: any) => {
    [...document.querySelectorAll(".archive-puzzle-title")].forEach(btn => {
      if (btn !== evt.currentTarget) {
        btn.classList.remove("active");
        const contentBox = btn.nextElementSibling as HTMLDivElement;
        contentBox.style.maxHeight = "";
        contentBox.classList.remove("active");
      }
    });

    evt.currentTarget.classList.toggle("active");
    const content = evt.currentTarget.nextElementSibling;
    if (content.style.maxHeight){
      content.style.maxHeight = null;
      content.classList.remove("active");
    } else {
      content.style.maxHeight = content.scrollHeight + "px";
      content.classList.add("active");
    }
  }

  const getStreakOnDay = useCallback((date: string, stats: History[]) => {
    const dateFromIso = (iso: string) => new Date(iso).setUTCHours(0, 0, 0, 0);
    
    const today = dateFromIso(date);
    const prevDates = stats
      .map(s => s.date)
      .toSorted((a, b) => dateFromIso(b) - dateFromIso(a))
      .filter(d => dateFromIso(d) <= today);

    if (!prevDates || prevDates.length === 0) return 0;

    let count = 0;
    const oneDayMs = 1000 * 60 * 60 * 24;

    if (today - dateFromIso(prevDates[0]) > oneDayMs) return 0;

    // if not played yet today, then start counting streak from yesterday
    let start = today;
    if (today - dateFromIso(prevDates[0]) === oneDayMs) {
      start = dateFromIso(prevDates[0]);
    }

    prevDates.forEach((el, i) => {
      if ((start - dateFromIso(el)) === i * oneDayMs) count++;
    });
    return count;
  }, []);


  const streak: number = useMemo(() => {
    return getStreakOnDay(getISODate(), stats);
  }, [stats]);

  const maxStreak: number = useMemo(() => {
    return stats.reduce((prev, curr) => {
      const currStreak = getStreakOnDay(curr.date, stats);
      return currStreak > prev ? currStreak : prev;
    }, 0);
  }, [stats]);

  const bestSuperScore: number[] = useMemo(() => {
    if(!stats || !stats.length) return [];

    return stats.reduce((prev: number[], curr: History) => {
      const superScore = getSuperScore(curr.answers);
      const currScore = superScore.reduce((a,b) => a + b, 0);

      if (prev.length === 0) return superScore;

      const prevScore = prev.reduce((a,b) => a + b, 0);
      if (currScore > prevScore) return superScore;

      return prev;
    }, []);
  }, [stats]);

  const bestDive: number[] = useMemo(() => {
    if(!stats || !stats.length) return [];

    return stats.reduce((prev: number[], curr: History) => {
      const scoringAnswers = getScoringAnswers(curr.answers, curr.goalScore);
      const currScore = scoringAnswers.reduce((a,b) => a + b, 0);

      // disqualified
      if (currScore < curr.goalScore) return prev;

      // return first qualified
      if (prev.length === 0) return scoringAnswers;

      // return next smallest dive
      if (scoringAnswers.length < prev.length) return scoringAnswers;

      // if tied for smallest dive, return if better score
      const prevScore = prev.reduce((a,b) => a + b, 0);
      if (scoringAnswers.length === prev.length && currScore > prevScore) return scoringAnswers;

      return prev;
    }, []);
  }, [stats]);

  const avgAnswers: number = useMemo(() => {
    if(!stats || !stats.length) return 0;

    const numCompletedDives = stats.filter(s => s.answers.reduce((prev, prompt) => prev + prompt.answers.reduce((prev2, answer) => prev2 + answer.score, 0), 0) >= s.goalScore).length;
    const numScoringAnswers = stats.reduce((prev, curr) => {
      const isCompleted = curr.answers.reduce((prev, prompt) => prev + prompt.answers.reduce((prev2, answer) => prev2 + answer.score, 0), 0) >= curr.goalScore;
      if (!isCompleted) return prev;
      const scoringAnswers = getScoringAnswers(curr.answers, curr.goalScore);
      return prev + scoringAnswers.length;
    }, 0);
    return numScoringAnswers / numCompletedDives;
  }, [stats]);

  const avgDiversity: number = useMemo(() => {
    if(!stats || !stats.length) return 0;

    const dives = stats.map(s => ({
      date: s.date,
      numAnswers: s.answers.map(a => a.answers).flat().length,
      diversity: getPromptDiversityScore(s.answers)
    }));
    const numQualifiedDives = dives.filter(d => d.numAnswers >= 10).length;
    return dives.reduce((a,b) => a + b.diversity, 0) / numQualifiedDives;
  }, [stats]);

  const widestDive: number = useMemo(() => {
    if(!stats || !stats.length) return 0;

    return stats.reduce((prev: number, curr: History) => {
      if (curr.answers.reduce((prev, prompt) => prev + prompt.answers.reduce((prev2, answer) => prev2 + answer.score, 0), 0) < curr.goalScore) return prev;
      const promptDiversity = getPromptDiversityScore(curr.answers);
      return promptDiversity > prev ? promptDiversity : prev;
    }, 0);
  }, [stats]);

  const deepestDive: number = useMemo(() => {
    if(!stats || !stats.length) return 0;

    return stats.reduce((prev: number, curr: History) => {
      const score = curr.answers.reduce((prev, prompt) => prev + prompt.answers.reduce((prev2, answer) => prev2 + answer.score, 0), 0);
      return Math.max(score, prev);
    }, 0);
  }, [stats]);

  const bestSamplerSize: number = useMemo(() => {
    if(!stats || !stats.length) return 0;

    return stats.reduce((prev: number, curr: History) => {
      const samplerSize = getSamplerAnswers(curr.answers).flat().length;
      return Math.max(samplerSize, prev);
    }, 0);
  }, [stats]);

  const handleToggleKrillions = useCallback((day: string) => {
    const dayStats = stats.find(s => s.date === day);
    if (!dayStats) return;

    const isHiding = revealedKrillions.includes(day);

    setRevealedKrillions(prev => isHiding ? prev.filter(d => d !== day) : [...prev, day]);
    const krillionListElements = document.querySelectorAll(`.archive-puzzle[data-date="${day}"] .archive-puzzle-prompt-krillion-list`);
    if (!krillionListElements) return;
    krillionListElements.forEach(element => element.classList.toggle("hidden", isHiding));

    refreshBoxHeight();
  }, [revealedKrillions, stats]);

  const handleOpenShareButton = useCallback((day: string) => {
    setShareDate(day);
    const dialog = document.getElementById("stats-share-dialog") as HTMLDialogElement;
    dialog.showModal();
  }, [setShareDate]);

  const handleShareButton = useCallback(() => {
    const dialog = document.getElementById("stats-share-dialog") as HTMLDialogElement;
    dialog.close();

    const userAnswers = stats.find(s => s.date === shareDate)?.answers ?? [];
    const goalScore = stats.find(s => s.date === shareDate)?.goalScore ?? 0;
    const scoringAnswers = getScoringAnswers(userAnswers, goalScore);
    const promptDiversity = getPromptDiversityScore(userAnswers);
    const score = userAnswers.reduce((prev, prompt) => prev + prompt.answers.reduce((prev2, answer) => prev2 + answer.score, 0), 0);
    const superScore = getSuperScore(userAnswers);
    const samplerAnswers = getSamplerAnswers(userAnswers);
    const hasQualifiedScore = score >= goalScore;
    handleShare(gameMode, hasQualifiedScore, scoringAnswers, promptDiversity, score, goalScore, superScore, samplerAnswers, shareDate);
  }, [stats, getScoringAnswers, getPromptDiversityScore]);

  const handleToggleGameModeMenu = () => {
    const menu = document.getElementById("game-mode-menu");
    const btn = document.getElementById("open-game-mode-menu-btn");
    if (menu?.classList.contains("active")) {
      menu.classList.remove("active");
      menu.classList.add("closing");
      setTimeout(() => menu.classList.remove("closing"), 300);
      btn?.classList.remove("active");
    } else {
      menu?.classList.add("active");
      btn?.classList.add("active");
    }
  };

  const selectGameMode = (mode: string) => {
    setGameMode(mode);
    handleToggleGameModeMenu();
  }

  return (
    <main id="stats-page">
      <dialog id="stats-share-dialog">
        <div className="dialog-body">
          <p className="dialog-title">Share This Day</p>
          <p className="share-dialog-caption">Select a game mode to share this dive as:</p>
          <div id="game-mode-container">
            <p>Game Mode:</p>
            <button id="open-game-mode-menu-btn" onClick={handleToggleGameModeMenu}>
              {gameModeLabels[gameMode]}
              <i className="toggle"></i>
            </button>
            <div id="game-mode-menu">
              <button className="game-mode-menu-btn" onClick={() => selectGameMode("super-score")}>
                <span className="game-mode-menu-btn-label">Super Score</span>
                <span className="game-mode-menu-btn-description">Standard Krillion, but no time or guess limit</span>
              </button>
              <button className="game-mode-menu-btn" onClick={() => selectGameMode("deep-dive")}>
                <span className="game-mode-menu-btn-label">Deep Dive</span>
                <span className="game-mode-menu-btn-description">Rack up as many points as possible</span>
              </button>
              <button className="game-mode-menu-btn" onClick={() => selectGameMode("quality-dive")}>
                <span className="game-mode-menu-btn-label">Quality Dive</span>
                <span className="game-mode-menu-btn-description">Reach 700 points with as few answers as possible</span>
              </button>
              <button className="game-mode-menu-btn" onClick={() => selectGameMode("seafood-sampler")}>
                <span className="game-mode-menu-btn-label">Seafood Sampler</span>
                <span className="game-mode-menu-btn-description">Find one answer of each rarity for each prompt</span>
              </button>
            </div>
          </div>
          <div className="dialog-btn-row">
            <button commandfor="qualified-dialog" command="close" className="primary-btn btn" onClick={handleShareButton}>Share</button>
          </div>
        </div>
      </dialog>
      <h1>Chill Krill</h1>
      <div id="hero-stat-container">
        <h2 className="section-title col-span-full">Diver Stats</h2>
        <div className="hero-stat">
          <p>{streak}</p>
          <label>Active Streak</label>
        </div>
        <div className="hero-stat">
          <p>{maxStreak}</p>
          <label>Max Streak</label>
        </div>
        <div className="hero-stat">
          <p>{stats.length.toLocaleString("en-US")}</p>
          <label>Total Dives</label>
        </div>
        <div className="hero-stat">
          <p>{deepestDive.toLocaleString("en-US")}</p>
          <label>Deepest Dive</label>
        </div>
        <div className="hero-stat">
          <p>{Math.floor(avgDiversity)}%</p>
          <label>Avg Diversity<sup>*</sup></label>
        </div>
        <div className="hero-stat">
          <p>{bestSamplerSize}/35</p>
          <label>Best Sampler</label>
        </div>
        <div className="hero-stat col-span-full">
          <div id="best-dive-img-row">{bestSuperScore.map((score, i) => (
            <img key={i} src={getImgForAnswer(score)} className="hero-answer-icon" alt={getTierFromScore(score)} data-tier={getTierFromScore(score)} />
          ))}</div>
          <label>Best Super Score ({bestSuperScore.reduce((a,b) => a + b, 0)})</label>
        </div>
        <div className="hero-stat col-span-full">
          <div id="best-dive-img-row">{bestDive.map((score, i) => (
            <img key={i} src={getImgForAnswer(score)} className="hero-answer-icon" alt={getTierFromScore(score)} data-tier={getTierFromScore(score)} />
          ))}</div>
          <label>Best Quality Dive ({bestDive.length})</label>
        </div>
      </div>
      <div id="archive-container">
        <h2>Dive Archive</h2>
        <div id="archive-list">
          {stats?.length 
            ? stats.toSorted((a,b) => new Date(a.date) > new Date(b.date) ? -1 : 1).map(day => {
              const answers = getScoringAnswers(day.answers, day.goalScore);
              const diversity = getPromptDiversityScore(day.answers);
              const sampler = getSamplerAnswers(day.answers);
              const samplerSize = sampler.length;
              const superScore = getSuperScore(day.answers);
              const superScoreSum = superScore.reduce((a,b) => a + b, 0);
              const score = day.answers.map(a => a.answers.reduce((a,b) => a + b.score, 0)).reduce((a,b) => a + b, 0);
              return (
                <div key={day.date} className="archive-puzzle" data-date={day.date}>
                  <button className="archive-puzzle-title" onClick={handleCollapseClick}>
                    <p>{formatIsoDateNoTimezone(day.date)}</p>
                    <p className="archive-puzzle-stats">
                      <span>{superScoreSum}</span>
                      <span>{score}</span>
                      <span>{Math.floor(diversity)}%</span>
                      <span>{answers.length}</span>
                      <span>{samplerSize}</span>
                    </p>
                    <i className="toggle"></i>
                  </button>
                  <div className="archive-puzzle-area">
                    <div className="archive-puzzle-content">
                      <div id="hero-score-row">
                        <div className="hero-stat archive-puzzle-hero-score">
                          <p>{score}</p>
                          <label>total points</label>
                        </div>
                        <div className="hero-stat archive-puzzle-hero-diversity">
                          <p>{Math.floor(diversity)}%</p>
                          <label>prompt diversity</label>
                        </div>
                      </div>
                      <div id="hero-answers">
                        {superScore.map((a,i) => {
                          const imgSrc = getImgForAnswer(a);
                          const tier = getTierFromScore(a);
                          return (
                            <img src={imgSrc} key={i} className="hero-answer-icon" data-tier={tier} alt={tier} />
                        )})}
                        {/* <p className="hero-stat-super-score">= {superScoreSum}</p> */}
                      </div>
                      <p id="hero-answer-caption">Super Score ({superScoreSum})</p>
                      <div id="hero-answers">
                        {answers.map((a,i) => {
                          const imgSrc = getImgForAnswer(a);
                          const tier = getTierFromScore(a);
                          return (
                            <img src={imgSrc} key={i} className="hero-answer-icon" data-tier={tier} alt={tier} />
                        )})}
                      </div>
                      <p id="hero-answer-caption">Quality Dive ({answers.length})</p>
                      <div className="hero-stat-sampler-row">
                        {sampler.map(s => (
                          <div className="sampler-button-icon-stack">
                            {[100,85,60,30,10].map(r => {
                              const tier = getTierFromScore(r);
                              const hasAnswer = s.includes(r);
                              return <div className={`sampler-button-icon-bar ${hasAnswer ? 'revealed' : ''}`} data-tier={tier}></div>
                            })}
                          </div>
                        ))}
                      </div>
                      <p id="hero-answer-caption">Seafood Sampler ({samplerSize}/35)</p>
                      {day.reveal?.prompts?.length && (
                        <>
                          <div className="archive-puzzle-prompt-list">
                            {day.reveal.prompts.map((prompt, i) => {
                              const answers = day.answers.find(a => a.id === prompt.id)?.answers;
                              const topAnswer = answers ? answers.reduce((prev, curr) => prev.score > curr.score ? prev : curr) : null;
                              const topScore = topAnswer?.score ?? 0;
                              return (
                                <div key={i} className="archive-puzzle-prompt">
                                  <div className="archive-puzzle-prompt-title">
                                    <img src={getImgForAnswer(topScore)} className="archive-puzzle-prompt-icon" data-tier={getTierFromScore(topScore)} alt={getTierFromScore(topScore)} />
                                    <p className="archive-puzzle-prompt-text">{prompt.text}</p>
                                  </div>
                                  <div className="archive-puzzle-prompt-krillion-list hidden">
                                    {prompt.answers.map((answer, j) => {
                                      const imgSrc = getImgForAnswer(answer.score);
                                      const tier = getTierFromScore(answer.score);
                                      return (
                                        <div key={j} className="archive-puzzle-prompt-krillion">
                                          <img src={imgSrc} className="archive-puzzle-prompt-icon" data-tier={tier} alt={tier} />
                                          <p className="archive-puzzle-prompt-krillion-text">{answer.answer}</p>
                                        </div>
                                      );
                                    })}
                                    {prompt.answers.length === 0 && (
                                      <div className="archive-puzzle-prompt-krillion">
                                        <p className="archive-puzzle-prompt-krillion-text">This prompt had no Krillions</p>
                                      </div>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                          <div className="archive-puzzle-action-row">
                            {getISODate() !== day.date && (day.reveal?.prompts ?? []).some(p => p.answers.length) && (
                              <button onClick={() => handleToggleKrillions(day.date)}>{revealedKrillions.includes(day.date) ? "Hide" : "Reveal"} Krillions</button>
                            )}
                            <button className="primary-btn" onClick={() => handleOpenShareButton(day.date)}>Share This Day</button>
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              )}) 
            : <p>Previous dives will appear here</p>}
        </div>
      </div>
      <p className="footnote"><sup>*</sup>&nbsp;Among dives with a minimum of 10 answers</p>
      <button id="back-button" onClick={handleBack}>&#9664;</button>
    </main>
  )
}