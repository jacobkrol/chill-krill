import { getImgForAnswer, getTierFromScore } from "./utils";
import BubbleGroup from "./BubbleGroup";
import { useMemo } from "react";

const superScoreTrackMilestones = [210, 420, 520, 570, 595, 625, 700];
const qualityDiveScoreTrackMilestones = [30, 24, 18, 12, 9, 7];
const deepDiveScoreTrackMilestones = [300, 700, 1000, 2000, 4000, 7000, 10000];
const seafoodSamplerScoreTrackMilestones = [5, 10, 15, 20, 25, 30, 35];

export default function GameHero({ 
  gameMode, 
  hasQualifiedScore, 
  scoringAnswers, 
  promptDiversity, 
  score, 
  goalScore, 
  superScore, 
  samplerAnswers 
}: { 
  gameMode: string; 
  hasQualifiedScore: boolean; 
  scoringAnswers: number[]; 
  promptDiversity: number; 
  score: number; 
  goalScore: number; 
  superScore: number[]; 
  samplerAnswers: number[][] 
}) {
  const superScoreSum = useMemo(() => superScore.reduce((p,c) => p + c, 0), [superScore]);
  const superScoreHero = (
    <>
      <div id="score-track">
        {superScoreTrackMilestones.map((val, i) => (
          <span key={i} className="score-track-block">
            {i > 0 && <div className={`score-track-line ${superScoreSum >= val ? "complete" : ""}`}></div>}
            <BubbleGroup filled={superScoreSum >= val} label={val.toString()} />
          </span>
        ))}
      </div>

      <div id="hero-score-row" className="super-score-hero-score-row">
        <p id="hero-score">
          <span className="hero-user-score">{superScoreSum}</span>
          <span className="hero-score-label">points</span>
        </p>
      </div>
      
      <div id="hero-answers">
        {superScore.map((a,i) => {
          const imgSrc = getImgForAnswer(a);
          const tier = getTierFromScore(a);
          return (
            <img src={imgSrc} key={i} className="hero-answer-icon super-score-hero-answer-icon" data-tier={tier} alt={tier} />
        )})}
      </div>
      <p id="hero-answer-caption">Your best answer scores for each prompt</p>
    </>
  )

  const deepDiveHero = (
    <>
      <div id="score-track">
        {deepDiveScoreTrackMilestones.map((val, i) => (
          <span key={i} className="score-track-block">
            {i > 0 && <div className={`score-track-line ${score >= val ? "complete" : ""}`}></div>}
            <BubbleGroup filled={score >= val} label={val % 1000 === 0 ? `${val / 1000}k` : val.toString()} />
          </span>
        ))}
      </div>
      <div id="hero-score-row" className="deep-dive-hero-score-row">
        <p id="hero-points">
          <span className="hero-user-score primary">{score}</span>
          <span className="hero-score-label primary">points</span>
        </p>
        <p id="hero-diversity">
          <span className="hero-user-score primary">{Math.floor(promptDiversity)}<span className="hero-user-score-unit">%</span></span>
          <span className="hero-score-label primary">diversity</span>
        </p>
      </div>
    </>
  );
  
  const qualityDiveHero = (
    <>
      {hasQualifiedScore && <div id="score-track">
        {qualityDiveScoreTrackMilestones.map((val, i) => (
          <span key={i} className="score-track-block">
            {i > 0 && <div className={`score-track-line ${scoringAnswers.length <= val ? "complete" : ""}`}></div>}
            <BubbleGroup filled={scoringAnswers.length <= val} label={val.toString()} />
          </span>
        ))}
      </div>}
      <div id="hero-score-row">
        {hasQualifiedScore && <p id="hero-diversity">
          <span className="hero-user-score">{Math.floor(promptDiversity)}<span className="hero-user-score-unit">%</span></span>
          <span className="hero-score-label">diversity</span>
        </p>}
        <p id="hero-score">
          {hasQualifiedScore
            ? <><span className="hero-user-score">{scoringAnswers.length}</span><span className="hero-score-label">answers</span></>
            : <span><span className="hero-user-score">{scoringAnswers.reduce((p,c) => p + c, 0)}</span> / {goalScore}</span>
          }
        </p>
        {hasQualifiedScore && <p id="hero-points">
          <span className="hero-user-score">{score}</span>
          <span className="hero-score-label">points</span>
        </p>}
      </div>
      {hasQualifiedScore
        ? <div id="hero-answers">
            {scoringAnswers.map((a,i) => {
              const imgSrc = getImgForAnswer(a);
              const tier = getTierFromScore(a);
              return (
                <img src={imgSrc} key={i} className="hero-answer-icon" data-tier={tier} alt={tier} />
            )})}
          </div>
        : <p id="unqualified-note">Not yet qualified. Reach the goal score first and then improve your answer score efficiency!</p>}
      {hasQualifiedScore && <p id="hero-answer-caption">Reached {goalScore} points using only {scoringAnswers.length} answers</p>}
    </>
  );

  const seafoodSamplerHero = (
    <>
      <div id="score-track">
        {seafoodSamplerScoreTrackMilestones.map((val, i) => (
          <span key={i} className="score-track-block">
            {i > 0 && <div className={`score-track-line ${samplerAnswers.flat().length >= val ? "complete" : ""}`}></div>}
            <BubbleGroup filled={samplerAnswers.flat().length >= val} label={val.toString()} />
          </span>
        ))}
      </div>
      <div id="hero-score-row" className="seafood-sampler-hero-score-row">
        <p id="hero-score">
          <span className="hero-user-score">{samplerAnswers.flat().length}<span className="hero-user-score-unit">/35</span></span>
          <span className="hero-score-label">samples found</span>
        </p>
      </div>
      <div id="sampler-score-grid">
      {[100, 85, 60, 30, 10].map(r => new Array(7).fill(r)).flat().map((r, i) => {
        const hasAnswer = samplerAnswers[i % 7].includes(r);
        const imgSrc = getImgForAnswer(hasAnswer ? r : 0);
        const tier = getTierFromScore(hasAnswer ? r : 0);
        return (
          <img src={imgSrc} key={i} className={`hero-answer-icon ${hasAnswer ? 'revealed' : ''}`} alt={tier} data-tier={tier} />
        )
      })}
      </div>
      <p id="hero-answer-caption">One answer of each rarity found on each prompt</p>
    </>
  );

  return (
    <div id="hero-section">
      {gameMode === "super-score" ? superScoreHero : null}
      {gameMode === "deep-dive" ? deepDiveHero : null}
      {gameMode === "quality-dive" ? qualityDiveHero : null}
      {gameMode === "seafood-sampler" ? seafoodSamplerHero : null}
    </div>
  );
}