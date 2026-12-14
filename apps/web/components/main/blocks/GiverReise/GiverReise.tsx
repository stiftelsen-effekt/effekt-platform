import React, { useEffect, useMemo, useRef, useState } from "react";
import Image, { type ImageLoader } from "next/image";
import { usePlausible } from "next-plausible";
import {
  EffektButton,
  EffektButtonVariant,
} from "../../../shared/components/EffektButton/EffektButton";
import { GiverReiseResult, type ResultDraft } from "./GiverReiseResult";
import {
  FALLBACK_COSTS,
  INTRO,
  activeSteps,
  effectsOf,
  heartLabel,
  offeredOptions,
  type Answers,
  type Costs,
  type GuessStep,
  type Option,
  type Reveal,
  type Step,
} from "./content";
import { recommend, scoreAnswers } from "./model";
import { useImpactCosts, useWidgetOptions } from "./data";
import styles from "./GiverReise.module.scss";

/**
 * Giverreisen: a short journey of questions, stories and guesses that ends in a suggested split
 * between the organizations on the recommended list, which opens the donation widget prefilled.
 *
 * Answers stay in this component's state: nothing is stored or sent, apart from anonymous
 * Plausible events (step reached, finished, widget opened) to measure the journey.
 */
export const GiverReise: React.FC = () => {
  const plausible = usePlausible();
  const impactCosts = useImpactCosts();
  const costs: Required<Costs> = {
    AMF: impactCosts.get("AMF")?.costPerOutput ?? FALLBACK_COSTS.AMF,
    MC: impactCosts.get("MC")?.costPerOutput ?? FALLBACK_COSTS.MC,
  };
  const [phase, setPhase] = useState<"intro" | number | "result">("intro");
  const [answers, setAnswers] = useState<Answers>({});
  const [revealed, setRevealed] = useState<Record<string, boolean>>({});
  const [beat, setBeat] = useState(0);
  const [limitHint, setLimitHint] = useState(false);
  /** Steps already counted in Plausible, so going back and forth does not count them twice */
  const counted = useRef(new Set<string>());
  /** The result page's adjustments, kept when the donor goes back and returns unchanged */
  const [draft, setDraft] = useState<ResultDraft | null>(null);
  const topRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const questionRef = useRef<HTMLParagraphElement>(null);
  const revealRef = useRef<HTMLDivElement>(null);

  // The efficiency seeker skips the steps that only pick organizations
  // Only organizations the donation widget takes donations for, and only questions about them
  const { options: widget, status: widgetStatus } = useWidgetOptions();
  const steps = useMemo(() => activeSteps(answers, widget.available), [answers, widget]);
  const effects = useMemo(() => effectsOf(answers, widget.available), [answers, widget]);
  const scores = useMemo(() => scoreAnswers(effects), [effects]);
  const suggestion = useMemo(() => recommend(scores, widget.available), [scores, widget]);

  const go = (next: typeof phase) => {
    setPhase(next);
    setBeat(0);
    setLimitHint(false);
    const key = typeof next === "number" ? steps[next].id : next;
    if (next === "intro" || counted.current.has(key)) return;
    counted.current.add(key);
    if (next === "result") plausible("GiverReiseCompleted");
    else plausible("GiverReiseStep", { props: { step: key } });
  };

  // Keep the journey in view and move focus to the new heading, for screen readers too
  useEffect(() => {
    if (phase === "intro") return;
    const top = topRef.current?.getBoundingClientRect().top ?? 0;
    if (top < 0 || top > window.innerHeight / 3) {
      topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
    headingRef.current?.focus({ preventScroll: true });
  }, [phase]);

  if (phase === "intro") {
    return (
      <div className={styles.journey} ref={topRef} data-cy="giverreise">
        <div className={styles.intro}>
          <ul className={styles.facts}>
            {INTRO.facts.map((fact) => (
              <li key={fact}>{fact}</li>
            ))}
          </ul>
          <EffektButton onClick={() => go(0)} cy="giverreise-start">
            {INTRO.start}
          </EffektButton>
        </div>
      </div>
    );
  }

  if (phase === "result") {
    return (
      <div className={styles.journey} ref={topRef} data-cy="giverreise">
        <GiverReiseResult
          suggestion={suggestion}
          scores={scores}
          heart={heartLabel(answers)}
          costs={impactCosts}
          widget={widget}
          widgetStatus={widgetStatus}
          headingRef={headingRef}
          draft={draft}
          onDraft={setDraft}
          onRestart={() => {
            setAnswers({});
            setRevealed({});
            setDraft(null);
            counted.current.clear();
            go("intro");
          }}
          onBack={() => go(steps.length - 1)}
        />
      </div>
    );
  }

  const index = Math.min(phase, steps.length - 1);
  const step = steps[index];
  const chosen = answers[step.id] ?? [];
  const isRevealed = revealed[step.id] ?? false;
  const story = step.kind !== "dilemma" ? step.story : undefined;
  const storyDone = !story || beat >= story.beats.length;
  const complete = isComplete(step, chosen);
  const reveal = step.reveal;
  const needsReveal = Boolean(reveal) && !isRevealed;
  const multi = step.kind === "choice" && step.maxSelect > 1;
  const atLimit = step.kind === "choice" && multi && chosen.length >= step.maxSelect;
  const correct = step.kind === "guess" ? correctOf(step, costs) : undefined;

  const choose = (option: Option, pairIndex?: number) => {
    if (step.kind === "guess") {
      if (isRevealed) return;
      // A guess is answered as soon as the donor picks one; focus stays on the options
      setAnswers((prev) => ({ ...prev, [step.id]: [option.id] }));
      setRevealed((prev) => ({ ...prev, [step.id]: true }));
      requestAnimationFrame(() =>
        revealRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }),
      );
      return;
    }
    if (step.kind === "dilemma" && pairIndex !== undefined) {
      const next = [...chosen];
      next[pairIndex] = option.id;
      setAnswers((prev) => ({ ...prev, [step.id]: next }));
      return;
    }
    if (multi) {
      if (chosen.includes(option.id)) {
        setLimitHint(false);
        setAnswers((prev) => ({ ...prev, [step.id]: chosen.filter((id) => id !== option.id) }));
      } else if (atLimit) {
        setLimitHint(true);
      } else {
        setAnswers((prev) => ({ ...prev, [step.id]: [...chosen, option.id] }));
      }
      return;
    }
    setAnswers((prev) => ({ ...prev, [step.id]: [option.id] }));
  };

  const next = () => {
    if (needsReveal) {
      setRevealed((prev) => ({ ...prev, [step.id]: true }));
      // EffektButton lets go of focus on click, so move it to the answer that appeared
      requestAnimationFrame(() => {
        revealRef.current?.focus({ preventScroll: true });
        revealRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
      });
      return;
    }
    go(index + 1 < steps.length ? index + 1 : "result");
  };

  const back = () => {
    if (isRevealed && reveal && step.kind !== "guess") {
      setRevealed((prev) => ({ ...prev, [step.id]: false }));
      return;
    }
    go(index > 0 ? index - 1 : "intro");
  };

  const continueStory = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (!story) return;
    const button = e.currentTarget;
    const last = beat + 1 >= story.beats.length;
    setBeat((b) => b + 1);
    // Keep focus on the button, or move it to the question when the story is done
    requestAnimationFrame(() => (last ? questionRef.current?.focus() : button.focus()));
  };

  const skipStory = () => {
    if (!story) return;
    setBeat(story.beats.length);
    requestAnimationFrame(() => questionRef.current?.focus());
  };

  return (
    <div className={styles.journey} ref={topRef} data-cy="giverreise">
      <Progress current={index} total={steps.length} />
      <div className={styles.card} data-cy={`giverreise-step-${step.id}`}>
        <span className="detailheader">
          {index + 1} av {steps.length} · {step.eyebrow}
        </span>
        <h3 className={styles.stepTitle} ref={headingRef} tabIndex={-1}>
          {step.title}
        </h3>
        {step.body?.map((p) => (
          <p key={p} className={styles.body}>
            {p}
          </p>
        ))}

        {story && (
          <div className={styles.story}>
            {story.beats.slice(0, Math.max(1, beat + 1)).map((text, i) => (
              <p
                key={i}
                className={`${styles.beat} ${i === beat ? styles.beatNew : ""} ${storyDone ? styles.beatDone : ""}`}
              >
                {text}
              </p>
            ))}
            {storyDone && story.note && <p className={styles.note}>{story.note}</p>}
            {!storyDone && (
              <div className={styles.actions}>
                <EffektButton
                  variant={EffektButtonVariant.SECONDARY}
                  onClick={continueStory}
                  cy="giverreise-story-next"
                >
                  {beat + 1 < story.beats.length ? "Fortsett" : "Til spørsmålet"}
                </EffektButton>
                <button
                  type="button"
                  className={styles.skip}
                  onClick={skipStory}
                  data-cy="giverreise-story-skip"
                >
                  Hopp over historien
                </button>
              </div>
            )}
          </div>
        )}

        {storyDone && (
          <>
            {step.kind !== "dilemma" && step.question && (
              <p className={styles.question} ref={questionRef} tabIndex={-1}>
                {step.question}
              </p>
            )}

            {step.kind === "dilemma" ? (
              <div className={styles.pairs}>
                {step.pairs.map((pair, i) => (
                  <fieldset key={pair.id} className={styles.pair}>
                    <legend className="sr-only">Dilemma {i + 1}</legend>
                    {[pair.a, pair.b].map((option, j) => (
                      <React.Fragment key={option.id}>
                        {j === 1 && (
                          <span className={styles.or} aria-hidden="true">
                            eller
                          </span>
                        )}
                        <OptionButton
                          option={option}
                          selected={chosen[i] === option.id}
                          onClick={() => choose(option, i)}
                          inputRole="radio"
                        />
                      </React.Fragment>
                    ))}
                  </fieldset>
                ))}
              </div>
            ) : (
              <div
                className={styles.options}
                role={multi ? "group" : "radiogroup"}
                aria-label={step.question ?? step.title}
              >
                {offeredOptions(step, widget.available).map((option) => (
                  <OptionButton
                    key={option.id}
                    option={option}
                    selected={chosen.includes(option.id)}
                    onClick={() => choose(option)}
                    inputRole={multi ? "checkbox" : "radio"}
                    unavailable={atLimit && !chosen.includes(option.id)}
                    result={
                      step.kind === "guess" && isRevealed
                        ? option.id === correct
                          ? "correct"
                          : chosen.includes(option.id)
                            ? "wrong"
                            : undefined
                        : undefined
                    }
                  />
                ))}
              </div>
            )}
            {limitHint && (
              <p className={styles.hint} role="status">
                Du kan velge to. Fjern ett av valgene for å velge et annet.
              </p>
            )}

            {isRevealed && reveal && (
              <RevealBox
                reveal={reveal}
                costs={costs}
                prefix={replyFor(step, chosen)}
                verdict={step.kind === "guess" ? verdictOf(step, chosen[0], correct) : undefined}
                innerRef={revealRef}
              />
            )}

            <div className={styles.nav}>
              <button
                type="button"
                className={styles.textButton}
                onClick={back}
                data-cy="giverreise-back"
              >
                ← Tilbake
              </button>
              <EffektButton onClick={next} disabled={!complete} cy="giverreise-next">
                {needsReveal || index + 1 < steps.length ? "Neste" : "Se din fordeling"}
              </EffektButton>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

const Progress: React.FC<{ current: number; total: number }> = ({ current, total }) => (
  <div
    className={styles.progress}
    role="progressbar"
    aria-valuemin={1}
    aria-valuemax={total}
    aria-valuenow={current + 1}
    aria-label="Fremdrift"
  >
    {Array.from({ length: total }, (_, i) => (
      <span
        key={i}
        className={`${styles.progressStep} ${i <= current ? styles.progressDone : ""}`}
      />
    ))}
  </div>
);

const OptionButton: React.FC<{
  option: Option;
  selected: boolean;
  onClick: () => void;
  inputRole: "radio" | "checkbox";
  /** Past the limit of a multiple choice: shown as unavailable, and a click explains why */
  unavailable?: boolean;
  result?: "correct" | "wrong";
}> = ({ option, selected, onClick, inputRole, unavailable, result }) => (
  <button
    type="button"
    role={inputRole}
    aria-checked={selected}
    aria-disabled={unavailable || undefined}
    className={[
      styles.option,
      selected ? styles.selected : "",
      result === "correct" ? styles.correct : "",
      result === "wrong" ? styles.wrong : "",
      unavailable ? styles.unavailable : "",
    ].join(" ")}
    onClick={onClick}
    data-cy={`giverreise-option-${option.id}`}
  >
    <span className={styles.optionMark} aria-hidden="true">
      {result === "correct"
        ? "✓"
        : result === "wrong"
          ? "✕"
          : selected
            ? inputRole === "checkbox"
              ? "✓"
              : "●"
            : ""}
    </span>
    <span>{option.label}</span>
  </button>
);

/** Sanity's image CDN scales the photo, so it doesn't pass through Next.js' image optimizer */
const sanityLoader: ImageLoader = ({ src, width, quality }) =>
  `${src}?w=${width}&q=${quality ?? 75}&auto=format&fit=max`;

const RevealBox: React.FC<{
  reveal: Reveal;
  costs: Required<Costs>;
  prefix?: string;
  verdict?: string;
  innerRef: React.RefObject<HTMLDivElement | null>;
}> = ({ reveal, costs, prefix, verdict, innerRef }) => {
  const fill = (text: string) =>
    text.replaceAll("{MC}", formatKr(costs.MC)).replaceAll("{AMF}", formatKr(costs.AMF));
  return (
    <div
      className={styles.reveal}
      aria-live="polite"
      data-cy="giverreise-reveal"
      ref={innerRef}
      tabIndex={-1}
    >
      {verdict && <span className={styles.verdict}>{verdict}</span>}
      <h4 className={styles.revealTitle}>{fill(reveal.title)}</h4>
      {prefix && <p className={styles.body}>{prefix}</p>}
      {reveal.body.map((p) => (
        <p key={p} className={styles.body}>
          {fill(p)}
        </p>
      ))}
      {reveal.image && (
        <figure className={styles.figure}>
          <Image
            src={reveal.image.src}
            width={reveal.image.width}
            height={reveal.image.height}
            alt={reveal.image.alt}
            loader={sanityLoader}
            sizes="(min-width: 761px) 480px, 90vw"
            className={styles.figureImage}
          />
          <figcaption className={styles.source}>{reveal.image.caption}</figcaption>
        </figure>
      )}
      {reveal.link && (
        <p className={styles.body}>
          <a href={reveal.link.href} target="_blank" rel="noreferrer" className={styles.link}>
            {reveal.link.label} ↗
          </a>
        </p>
      )}
      {reveal.source && <p className={styles.source}>Kilde: {reveal.source}</p>}
    </div>
  );
};

const formatKr = (n: number) => Math.round(n).toLocaleString("nb-NO");

const correctOf = (step: GuessStep, costs: Required<Costs>) =>
  typeof step.correct === "function" ? step.correct(costs) : step.correct;

const verdictOf = (step: GuessStep, answer: string | undefined, correct: string | undefined) => {
  if (answer === correct) return step.verdicts.correct;
  if (answer && step.close?.includes(answer) && step.verdicts.close) return step.verdicts.close;
  return step.verdicts.wrong;
};

const isComplete = (step: Step, chosen: string[]) => {
  if (step.kind === "dilemma") {
    return step.pairs.every((_, i) => Boolean(chosen[i]));
  }
  return chosen.length > 0;
};

const replyFor = (step: Step, chosen: string[]) => {
  if (step.kind === "dilemma") return undefined;
  return step.options.find((o) => o.id === chosen[0])?.reply;
};
