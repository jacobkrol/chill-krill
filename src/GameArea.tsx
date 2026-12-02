import React from "react";
import type { Prompt, Reveal, Response } from "./types";
import { getImgForAnswer, getTierFromScore } from "./utils";

export default function GameArea({ 
  gameMode, 
  reveal, 
  answers, 
  responses, 
  isSubmitting, 
  samplerAnswers,
  handleAnswerSubmit 
}: { 
  gameMode: string; 
  reveal: Reveal; 
  answers: Prompt[]; 
  responses: Response[]; 
  isSubmitting: boolean; 
  samplerAnswers: number[][];
  handleAnswerSubmit: (evt: React.MouseEvent<HTMLButtonElement>) => void 
}) {
  const handleCollapseClick = (evt: any) => {
    [...document.querySelectorAll(".prompt-box-title")].forEach(btn => {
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

  return reveal.prompts.map((p: Prompt, promptIndex: number) => {
    const userAnswers = answers.find(a => a.id === p.id)?.answers;
    const topAnswer = (userAnswers ?? []).reduce((p, c) => (c.score > p.score ? c : p), { score: 0, tier: "" });
    const imgSrc = getImgForAnswer(topAnswer.score);
    const response = responses.find(r => r.promptId === p.id);
    return (
    <div key={p.id} className="prompt-box">
      <button className="prompt-box-title" onClick={handleCollapseClick}>
        {gameMode === "seafood-sampler"
          ? <div className="sampler-button-icon-stack">
            {[100,85,60,30,10].map(r => {
              const tier = getTierFromScore(r);
              const hasAnswer = samplerAnswers[promptIndex].includes(r);
              return <div className={`sampler-button-icon-bar ${hasAnswer ? 'revealed' : ''}`} data-tier={tier}></div>
            })}
          </div>
          : <img src={imgSrc} className="prompt-box-icon" data-tier={topAnswer.tier} alt={topAnswer.tier} />}
        <p>{p.text}</p>
        <i className="toggle"></i>
      </button>
      <div className="prompt-box-area" data-promptid={p.id}>
        <div className="prompt-box-content">
          {answers.find(a => a.id === p.id)?.answers.length
            ? (<div className="answer-result-list">
                {answers.find(a => a.id === p.id)?.answers.toSorted((a,b) => b.score - a.score || a.answer.localeCompare(b.answer)).map((a, i) => (
                  <React.Fragment key={i}>
                    <p>{a.answer}</p>
                    <p>+{a.score}</p>
                  </React.Fragment>
                ))}
            </div>)
            : (<p>Type an answer below to start earning points.</p>)
          }
          <div className="answer-response-row">
            <p className="answer-response">{response?.text?.length
              ? response.text
              : <>&nbsp;</>}</p>
          </div>
          <div className="answer-input-row">
            <input type="search" data-promptid={p.id} placeholder="type one answer..." disabled={isSubmitting} />
            <button data-promptid={p.id} onClick={handleAnswerSubmit} disabled={isSubmitting}>{isSubmitting ? <span className="loader"></span> : "SUBMIT"}</button>
          </div>
        </div>
      </div>
    </div>
  )});
}