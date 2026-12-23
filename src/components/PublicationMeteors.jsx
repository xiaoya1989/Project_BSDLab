import { useEffect, useRef, useState } from "react";
import records from "../publication_doi_overrides.json";
import "./PublicationMeteors.css";

// Curate by DOI, keeping the citation and author order in the archive's own
// records. This small selection is available while the full list loads.
const papers = [
  {
    doi: "10.1038/s42003-026-11359-6",
    zh: "同一段画面可以让人看到两种不同的运动。人们看到哪一种，与画面出现前视觉皮层的低频振荡相位有关。",
    en: "The same display can evoke two different kinds of motion. What people saw was linked to the phase of slow rhythms in visual cortex just before the display appeared.",
  },
  {
    doi: "10.1371/journal.pbio.3000025",
    zh: "连续看到两帧圆点时，你会看到一个点跳动，还是一组点一起移动？画面出现前的 α 节律快慢能预测这两种知觉。",
    en: "Do you see one dot jump or a whole group move? The speed of the brain’s alpha rhythm before two frames appeared helped predict which motion people saw.",
  },
  {
    doi: "10.1523/jneurosci.0263-23.2023",
    zh: "一旦认出黑白斑点中藏着的斑点狗，就很难再看不见它。研究发现，图片再次出现之前，脑电的 α 频段已经携带了隐藏物体的信息。",
    en: "Once you spot the Dalmatian in a field of black and white patches, it’s hard to unsee it. Even before the picture returned, patterns of alpha activity carried information about the hidden object.",
  },
  {
    doi: "10.1016/j.neuroimage.2019.06.033",
    zh: "听到一对声音时，如果第二个音符合预期，听觉皮层的反应就会减弱，研究者也更难从脑信号中辨认出这个音。",
    en: "When the second tone in a pair matched what listeners expected, auditory cortex responded more weakly. It was also harder to tell which tone they heard from their brain signals.",
  },
].map(paper => ({ ...paper, record: records.find(item => item.doi === paper.doi) }))
  .filter(paper => paper.record);

export default function PublicationMeteors({ lang }) {
  const dialog = useRef(null);
  const [flight, setFlight] = useState(0);
  const [selected, setSelected] = useState(null);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (selected !== null && !dialog.current.open) dialog.current.showModal();
  }, [selected]);
  if (!papers.length) return null;

  const zh = lang === "zh";
  const current = papers[flight].record;
  const paper = papers[selected];
  const label = zh ? "代表作" : "Selected papers";
  const toggle = paused
    ? (zh ? "继续流星动画" : "Play shooting stars")
    : (zh ? "暂停流星动画" : "Pause shooting stars");

  function openPaper() {
    setSelected(flight);
  }

  function turn(direction) {
    setSelected(index => (index + direction + papers.length) % papers.length);
  }

  return (
    <div className="meteors" data-paused={paused || !!paper}>
      <div className="meteors__sky">
        <div className="meteors__flight" data-index={flight}
          onAnimationIteration={event => {
            if (event.target === event.currentTarget) setFlight(index => (index + 1) % papers.length);
          }}>
          <button type="button" className="meteor" aria-haspopup="dialog" onClick={openPaper}
            aria-label={`${label} · ${current.venue} · ${current.year}`}>
            <span className="meteor__trail" aria-hidden="true" />
            <svg viewBox="-24 -24 48 48" fill="currentColor" aria-hidden="true">
              <path d="M0 -22 Q1 -2 3 -1 L17 0 L3 1 Q1 2 0 22 Q-1 2 -3 1 L-17 0 L-3 -1 Q-1 -2 0 -22" />
              <circle r="3.5" />
            </svg>
          </button>
        </div>
      </div>
      <div className="meteors__tools">
        <button type="button" className="meteors__hint" onClick={openPaper} aria-haspopup="dialog">
          {zh ? "点击流星，查看代表作" : "Catch a star to read a paper"}
        </button>
        <button type="button" className="meteors__pause" aria-label={toggle}
          title={toggle} onClick={() => setPaused(value => !value)}>
          <svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
            <path d={paused ? "M5 3 17 10 5 17Z" : "M5 4h3v12H5zm7 0h3v12h-3z"} />
          </svg>
        </button>
      </div>
      <dialog ref={dialog} className="meteor-paper" aria-labelledby="meteor-title"
        onClose={() => setSelected(null)}
        onClick={event => { if (event.target === dialog.current) dialog.current.close(); }}
        onKeyDown={event => {
          if (event.key === "ArrowLeft") turn(-1);
          if (event.key === "ArrowRight") turn(1);
        }}>
        <div className="meteor-paper__body">
          <div className="meteor-paper__header">
            <span>{label}</span>
            <button type="button" onClick={() => dialog.current.close()} aria-label={zh ? "关闭" : "Close"}>
              <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 4l12 12M4 16 16 4"/></svg>
            </button>
          </div>
          {paper && (
            <div aria-live="polite" aria-atomic="true">
              <div className="meteor-paper__journal">{paper.record.venue} · {paper.record.year}</div>
              <h2 id="meteor-title">{paper.record.title}</h2>
              <div className="meteor-paper__authors">
                {paper.record.authors.split(/(Lu Shen|Biao Han)/).map((part, i) =>
                  i % 2 ? <strong key={i}>{part}</strong> : part)}
              </div>
              <p>{paper[lang]}</p>
            </div>
          )}
          <div className="meteor-paper__footer">
            {paper && <a href={`https://doi.org/${paper.record.doi}`} target="_blank" rel="noreferrer noopener">
              {zh ? "阅读原文" : "Read paper"} <span aria-hidden="true">↗</span>
            </a>}
            <button type="button" onClick={() => turn(-1)} aria-label={zh ? "上一篇" : "Previous paper"}>
              <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M17 10H3m6-6-6 6 6 6"/></svg>
            </button>
            <span>{selected + 1} / {papers.length}</span>
            <button type="button" onClick={() => turn(1)} aria-label={zh ? "下一篇" : "Next paper"}>
              <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 10h14m-6-6 6 6-6 6"/></svg>
            </button>
          </div>
        </div>
      </dialog>
    </div>
  );
}
