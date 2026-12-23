import { useEffect, useRef, useState } from "react";
import { createCortex } from "./cortex";

const copy = {
  en: {
    topics: ["Traveling waves", "Neuromodulation", "Temporal expectation"],
    questions: ["How does activity travel?", "When should a pulse arrive?", "Can you predict the next beat?"],
    model: "Interactive model",
    notes: [
      "In a traveling wave, nearby points reach their peaks at slightly different times. Tap anywhere and follow the crest as it spreads from that point.",
      "In closed-loop stimulation, a signal helps determine when to deliver a pulse. Both rings spread outward. The orange ring starts at the peak and travels farther than the teal ring at the trough. The ranges are illustrative and do not predict how the brain will respond.",
      "Three evenly spaced beats set up an expectation. Tap when the silent fourth beat should occur. The difference is calculated on this device and is never uploaded.",
    ],
    lecture: "Read the lecture recap",
    stimulation: "Read about closed-loop research",
    close: "Close",
    fallback: "Tap the signal to send a wave",
    credit: "Cortical model source and license",
    pause: "Pause motion",
    play: "Play motion",
    wave: "Tap the brain to send a wave",
    phase: ["Pulse at peak · Wider spread · Tap for trough", "Pulse at trough · Local spread · Tap for peak"],
    begin: "Tap to start. Watch three beats, then tap on four.",
    count: "Tap on the missing fourth beat",
    retry: "Tap to retry",
    missed: "Beat missed",
    early: "early",
    late: "late",
    exact: "Right on the beat",
  },
  zh: {
    topics: ["行波", "神经调控", "时间预期"],
    questions: ["脑活动如何在皮层上传播？", "在哪个时刻施加脉冲？", "你能预判下一拍吗？"],
    model: "互动示意",
    notes: [
      "行波经过时，相邻位置会先后到达波峰。轻点任意位置，跟着橙色波峰，看它如何从指尖向外传播。",
      "在闭环刺激中，系统根据信号选择刺激时机。轻点画面切换相位，观察光环从刺激点向外扩散。波峰触发的橙色光环传得更远，波谷触发的青色光环只在附近传播。传播范围仅作示意，不代表实际的生理效应。",
      "前三拍间隔相同，第四拍会留空。试着在你预期它出现的那一刻点按。时间差只在你的设备上计算，不会上传。",
    ],
    lecture: "阅读讲座回顾",
    stimulation: "了解闭环脑机接口研究",
    close: "关闭",
    fallback: "轻点波形，让行波从指尖出发",
    credit: "皮层模型来源与许可",
    pause: "暂停动画",
    play: "播放动画",
    wave: "轻点大脑，让行波从指尖出发",
    phase: ["波峰触发，扩散较远 · 轻点切换到波谷", "波谷触发，局部扩散 · 轻点切换到波峰"],
    begin: "点按开始，看完三拍，在第四拍点一下",
    count: "在空缺的第四拍点一下",
    retry: "点按重试",
    missed: "错过了这一拍",
    early: "提前",
    late: "晚了",
    exact: "正好踩中节拍",
  },
};

const interval = 800;
const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)");

// Start each comparison at the selected extremum. Both renderers share the
// same two-second cycle, including the frozen frame when motion is reduced.
function pulseAt(elapsed, target) {
  const age = elapsed % 2;
  const progress = Math.min(1, age / 1.25);
  const trough = target === 1;
  // Both fronts move outward. Scale only the spatial extent of the response.
  const range = trough ? .5 : 1;
  return {
    trough,
    range,
    radius: (6 + 55 * progress) * range,
    strength: 1 - progress ** 4,
    flash: Math.exp(-age * 5),
    phase: (age + target) * Math.PI,
  };
}

function TopicMark({ index }) {
  return (
    <svg viewBox="0 0 68 44" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
      {index === 0 && [0, 1, 2].map(i => (
        <path key={i} transform={`translate(0 ${i * 7})`} opacity={1 - i*.24}
          d="M2 15 C10 15 10 4 18 4 S26 26 34 26 42 4 50 4 58 15 66 15" />
      ))}
      {index === 1 && <>
        <path d="M2 22h14l5-8 6 14 7-25 7 38 6-26 5 7h14" strokeLinejoin="round" />
        <circle cx="34" cy="22" r="18" opacity=".4" strokeDasharray="2 3" />
      </>}
      {index === 2 && [10, 26, 42, 58].map(x => (
        <circle key={x} cx={x} cy="22" r="5.5" fill={x === 58 ? "none" : "currentColor"}
          strokeDasharray={x === 58 ? "2 2" : undefined} />
      ))}
    </svg>
  );
}

function timingMessage(result, lang, t) {
  if (result === null) return t.begin;
  let message = t.missed;
  if (typeof result === "number") {
    const offset = Math.abs(result);
    const direction = result < 0 ? t.early : t.late;
    message = offset === 0 ? t.exact : lang === "zh" ? `${direction} ${offset} 毫秒` : `${offset} ms ${direction}`;
  }
  return `${message} · ${t.retry}`;
}

function position(event) {
  const rect = event.currentTarget.getBoundingClientRect();
  return [
    ((event.clientX - rect.left) / rect.width - .5) * 204,
    ((event.clientY - rect.top) / rect.height - .5) * 150,
  ];
}

export function BrainExplorer({ lang, dark, lectureHref, stimulationHref }) {
  const t = copy[lang];
  const [topic, setTopic] = useState(0);
  const [paused, setPaused] = useState(() => reducedMotion().matches);
  const [target, setTarget] = useState(0);
  const [count, setCount] = useState(0);
  const [result, setResult] = useState(null);
  const [ready, setReady] = useState(false);
  const [trial, setTrial] = useState(null);
  const [origin, setOrigin] = useState([0, 0]);
  const [visible, setVisible] = useState(false);
  const [width, setWidth] = useState(0);
  const canvas = useRef(null);
  const trace = useRef(null);
  const renderer = useRef(null);
  const info = useRef(null);
  const scene = useRef({
    x: 0, y: 0, cursorX: 0, cursorY: 0, hover: 0, over: false, time: 0, start: -5,
  });

  useEffect(() => {
    const media = reducedMotion();
    const onChange = () => setPaused(media.matches);
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const node = canvas.current;
    function fallback() {
      renderer.current = null;
      setReady(false);
    }
    node.addEventListener("webglcontextlost", fallback);
    async function load() {
      try {
        const res = await fetch(`${import.meta.env.BASE_URL}cortex.bin`, { signal: controller.signal });
        if (!res.ok) return;
        const buffer = await res.arrayBuffer();
        if (controller.signal.aborted || !buffer.byteLength || buffer.byteLength % 4) return;
        renderer.current = createCortex(node, buffer);
        setReady(Boolean(renderer.current));
      } catch {
        // The signal trace stays interactive without WebGL or the point cloud.
      }
    }
    load();
    return () => {
      node.removeEventListener("webglcontextlost", fallback);
      controller.abort();
      renderer.current?.dispose();
    };
  }, []);

  useEffect(() => {
    const node = canvas.current;
    let onScreen = false;
    function visibility() {
      const active = onScreen && !document.hidden;
      setVisible(active);
      if (!active) {
        setTrial(null);
        setCount(0);
      }
    }
    const observer = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      visibility();
    });
    const resize = new ResizeObserver(() => {
      setWidth(Math.min(1540, Math.round(node.clientWidth * Math.max(1.5, devicePixelRatio))));
    });
    observer.observe(node);
    resize.observe(node);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      resize.disconnect();
      observer.disconnect();
      document.removeEventListener("visibilitychange", visibility);
    };
  }, []);

  // Run the clock independently of the illustration, including with motion off.
  useEffect(() => {
    if (trial === null) return;
    // At index 3, leave the fourth beat silent and accept taps for one beat longer.
    const timers = [0, 1, 2, 4].map(i => setTimeout(() => {
      if (i === 4) {
        setTrial(null);
        setCount(0);
        setResult("missed");
      } else {
        setCount(i + 1);
      }
    }, trial + i * interval - performance.now()));
    return () => timers.forEach(clearTimeout);
  }, [trial]);

  useEffect(() => {
    if (!visible || !width) return;
    const state = scene.current;
    let frame, last = 0, clearTrace = true;
    function draw(now) {
      if (!paused) frame = requestAnimationFrame(draw);
      if (last && now - last < 30) return;
      if (last) state.time += (now - last) / 1000;
      last = now;
      state.x += (state.cursorX - state.x) * .2;
      state.y += (state.cursorY - state.y) * .2;
      state.hover = paused ? 0 : state.hover + ((state.over ? 1 : 0) - state.hover) * .18;
      const elapsed = now - trial;
      const beat = !paused && trial !== null && elapsed >= 0 && elapsed < 3 * interval
        ? Math.exp(-(elapsed % interval) / 180) : 0;
      const scroll = paused ? 0 : Math.min(1, window.scrollY / window.innerHeight);
      const pulse = topic === 1 ? pulseAt(state.time - state.start, target) : null;
      const model = { ...state, topic, dark, pulse, origin, beat, scroll };
      renderer.current?.draw(model);
      // Avoid clearing a transparent full-size overlay on every idle frame.
      const showTrace = !ready || topic === 1 || (topic === 0 && state.time - state.start < 2.9);
      if (showTrace || clearTrace) drawTrace(trace.current, model, ready);
      clearTrace = showTrace;
    }
    draw(performance.now());
    return () => cancelAnimationFrame(frame);
  }, [visible, width, topic, paused, target, dark, ready, trial, origin]);

  function resetTrial() {
    setTrial(null);
    setCount(0);
    setResult(null);
  }

  function choose(index) {
    if (index === topic) return;
    resetTrial();
    setTarget(0);
    scene.current.start = index === 1 ? scene.current.time : -5;
    setOrigin([0, 0]);
    setTopic(index);
  }

  function interact(point) {
    const state = scene.current;
    if (topic === 0) {
      setOrigin(point ?? [0, 0]);
      state.start = state.time - (paused ? .55 : 0);
    } else if (topic === 1) {
      if (point) setOrigin([point[0] * .75, point[1] * .7]);
      state.start = state.time;
      setTarget(previous => 1 - previous);
    } else if (trial === null) {
      setTrial(performance.now() + 500);
      setResult(null);
    } else {
      const offset = Math.round(performance.now() - trial - 3 * interval);
      setTrial(null);
      setResult(offset >= interval ? "missed" : offset);
      setCount(0);
    }
  }

  const hint = topic === 0 ? (ready ? t.wave : t.fallback) : topic === 1 ? t.phase[target]
    : trial !== null ? t.count : timingMessage(result, lang, t);
  const height = Math.round(width * 150 / 204);

  return (
    <>
      <section className="explorer" aria-label={t.topics[topic]} data-topic={topic}>
        <dialog ref={info} aria-labelledby="model-title" onClick={event => {
          if (event.target === info.current) info.current.close();
        }}>
          <div>
            <button type="button" onClick={() => info.current.close()} aria-label={t.close}>
              <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 4l12 12M4 16 16 4" /></svg>
            </button>
            <h2 id="model-title">{t.topics[topic]}</h2>
            <p>{t.notes[topic]}</p>
            <a href={topic === 1 ? stimulationHref : lectureHref} target="_blank" rel="noreferrer">
              {topic === 1 ? t.stimulation : t.lecture} ↗
            </a>
            <a href={`${import.meta.env.BASE_URL}cortex-license.txt`} target="_blank" rel="noreferrer">{t.credit} ↗</a>
          </div>
        </dialog>
        <div className="explorer__tools">
          <button type="button" aria-haspopup="dialog" onClick={() => {
            resetTrial();
            info.current.showModal();
          }}>{t.model}
            <svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.5"/><path d="M8 7v5M8 4v1.5"/></svg>
          </button>
          <button type="button" className="explorer__pause" onClick={() => {
            if (trial !== null) resetTrial();
            setPaused(!paused);
          }} aria-label={paused ? t.play : t.pause}
            title={paused ? t.play : t.pause}>
            <svg viewBox="0 0 20 20" aria-hidden="true">
              <path fill="currentColor" d={paused ? "M5 3 17 10 5 17Z" : "M5 4h3v12H5zm7 0h3v12h-3z"} />
            </svg>
          </button>
        </div>
        <button type="button" className="explorer__surface" aria-label={hint}
          onPointerMove={event => {
            if (event.pointerType === "touch") return;
            const [x,y] = position(event);
            Object.assign(scene.current, { cursorX: x, cursorY: y, over: true });
          }}
          onPointerLeave={() => { scene.current.over = false; }}
          onClick={event => interact(event.detail ? position(event) : null)}>
          <canvas ref={canvas} width={width} height={height} aria-hidden="true" />
          <canvas ref={trace} width={width} height={height} aria-hidden="true" />
          {topic === 2 && <span className="explorer__beats" aria-hidden="true">
            {[1, 2, 3, 4].map(i => <span key={i} data-active={count >= i}>{i === 4 ? "?" : i}</span>)}
          </span>}
        </button>
        <button className="explorer__hint" type="button" onClick={() => interact(null)}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M10 10 20 14 15 15 14 20Z M4 4l2 2m4-4v3M2 10h3m9-4 2-2M6 14l-2 2"/>
          </svg>
          <span role="status">{count ? count + " · " : ""}{hint}</span>
        </button>
      </section>
      <div className="topics" role="group" aria-label={t.model}>
        {t.topics.map((name, i) => (
          <button key={i} type="button" aria-pressed={topic === i} onClick={() => choose(i)}>
            <TopicMark index={i} />
            <span>{name}<small>{t.questions[i]}</small></span>
          </button>
        ))}
      </div>
    </>
  );
}

// A trace also provides a lightweight version of each interaction without WebGL.
function drawTrace(canvas, { time, dark, start, origin, pulse, topic, beat }, ready) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const scale = canvas.width / 612;
  ctx.setTransform(scale, 0, 0, scale, canvas.width / 2, canvas.height / 2);
  ctx.clearRect(-306, -225, 612, 450);
  const ink = dark ? "#c8dfda" : "#284a46";
  const accent = pulse?.trough ? (dark ? "#63e1d3" : "#007b83") : (dark ? "#ffab68" : "#cb5228");
  const age = time - start;
  if (!ready || topic === 1) {
    const center = ready ? 196 : 0;
    const length = ready ? 155 : 295;
    const height = ready ? 16 : 78;
    const lines = ready ? 1 : 36;
    const radius = pulse ? pulse.radius * 3 * .88 : 0;
    for (let i = 0; i < lines; i++) {
      ctx.beginPath();
      ctx.strokeStyle = i % 4 ? ink : accent;
      ctx.lineWidth = ready ? 1.6 : .8;
      ctx.globalAlpha = ready ? .95 : .55;
      for (let x = -length; x < length; x += 2) {
        let y = pulse ? Math.cos(x * .05 - pulse.phase) : 0;
        let spacing = 4;
        if (pulse && !ready) {
          // Vary the spacing without shifting the center trace off its marker.
          const distance = (Math.abs(x) - radius) / (40 * pulse.range);
          spacing *= 1 + .65 * pulse.strength * Math.exp(-distance * distance);
        }
        if (topic === 0) y = Math.sin(x*.026 - time*1.6 + i*.1) + .6*Math.sin(Math.abs(x-origin[0]*3)*.05-age*5)*Math.max(0,1-age*.3);
        if (topic === 2) y = Math.cos(.025*x + i*.1) * (.5 + beat);
        ctx.lineTo(x, center + (i - (lines - 1)/2)*spacing - height*y*Math.cos(x/length*1.57));
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    if (pulse) {
      ctx.strokeStyle = ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.moveTo(0, center - height - 8);
      ctx.lineTo(0, center + height + 8);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, center - height*Math.cos(pulse.phase), 4+6*pulse.flash, 0, Math.PI*2);
      ctx.fill();
      if (pulse.strength > 0) {
        // Match the scale and vertical offset of the cortical canvas.
        const x = ready ? origin[0] * 3 * .88 : 0;
        const y = ready ? origin[1] * 3 * .88 - 450 * .03 : 0;
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.globalAlpha = .8 * pulse.strength;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
    }
  }
  if (topic === 0 && age < 2.9) {
    ctx.beginPath();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = accent;
    ctx.globalAlpha = Math.max(0, .9 - age*.38);
    ctx.arc(origin[0]*3, origin[1]*3, age*192, 0, 2*Math.PI);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
}
