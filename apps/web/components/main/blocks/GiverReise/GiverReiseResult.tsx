import React, { useContext, useEffect, useMemo, useRef, useState } from "react";
import { usePlausible } from "next-plausible";
import {
  EffektButton,
  EffektButtonVariant,
} from "../../../shared/components/EffektButton/EffektButton";
import { RecurringDonation } from "../../../shared/components/Widget/types/Enums";
import type { InterventionCost } from "../InterventionWidget/impactCosts";
import { WidgetContext } from "../../layout/layout";
import { preloadDonationWidgetProps } from "../../layout/WidgetPane/loadWidget";
import { CAUSE_LABELS, ORG_INFO, RESULT, VALUE_LABELS } from "./content";
import type { WidgetStatus } from "./data";
import {
  ORG_CAUSE,
  ORG_KEYS,
  byCause,
  explain,
  outputsFor,
  rebalance,
  toDistributionParam,
  toPrefilled,
  type CauseKey,
  type OrgKey,
  type OrgShares,
  type Scores,
  type WidgetOptions,
} from "./model";
import styles from "./GiverReise.module.scss";

const AMOUNTS = [200, 500, 1000, 2500];

/** What the donor chose on the result page, kept while they go back to change an answer */
export type ResultDraft = {
  /** The suggestion it was made for: a changed answer starts over */
  key: string;
  shares: OrgShares;
  preset: number;
  custom: string;
  monthly: boolean | null;
};

/**
 * Colours by place within the cause area, so the organizations next to each other in the bar are
 * always told apart: greys for global health, greens for animals, blue for climate. Each with the
 * text colour that reads on it (4.5:1 or more).
 */
const PALETTE: Record<CauseKey, [string, string][]> = {
  health: [
    ["#000000", "#ffffff"],
    ["#666666", "#ffffff"],
    ["#b0b0b0", "#000000"],
    ["#333333", "#ffffff"],
    ["#8a8a8a", "#000000"],
    ["#d0d0d0", "#000000"],
    ["#4d4d4d", "#ffffff"],
  ],
  animals: [
    ["#2f6b4f", "#ffffff"],
    ["#8fbfa6", "#000000"],
  ],
  climate: [["#2c5d8a", "#ffffff"]],
};

const coloursFor = (orgs: OrgKey[]) => {
  const used: Record<CauseKey, number> = { health: 0, animals: 0, climate: 0 };
  const colours: Partial<Record<OrgKey, { background: string; color: string }>> = {};
  for (const org of orgs) {
    const cause = ORG_CAUSE[org];
    const palette = PALETTE[cause];
    const [background, color] = palette[used[cause]++ % palette.length];
    colours[org] = { background, color };
  }
  return colours;
};

export const GiverReiseResult: React.FC<{
  suggestion: OrgShares;
  scores: Scores;
  /** The heart cause, as in "Hjertesaken din – kampen mot malaria – …" */
  heart?: string;
  costs: Map<string, InterventionCost>;
  /** What the donation widget takes (useWidgetOptions) */
  widget: WidgetOptions;
  /** For a warning while testing: organizations the widget doesn't offer, or no answer from the API */
  widgetStatus: WidgetStatus;
  headingRef: React.RefObject<HTMLHeadingElement | null>;
  draft: ResultDraft | null;
  onDraft: (draft: ResultDraft) => void;
  onRestart: () => void;
  onBack: () => void;
}> = ({
  suggestion,
  scores,
  heart,
  costs,
  widget,
  widgetStatus,
  headingRef,
  draft,
  onDraft,
  onRestart,
  onBack,
}) => {
  const plausible = usePlausible();
  const [, setWidgetContext] = useContext(WidgetContext);
  const key = JSON.stringify(suggestion);
  const saved = draft?.key === key ? draft : null;
  const [shares, setShares] = useState<OrgShares>(saved?.shares ?? suggestion);
  const [preset, setPreset] = useState(saved?.preset ?? 500);
  const [custom, setCustom] = useState(saved?.custom ?? "");
  // No default: research on pre-ticked recurring donations shows more refunds, so the donor
  // chooses actively (FORSLAG.md, Posner mfl. 2023)
  const [monthly, setMonthly] = useState<boolean | null>(saved?.monthly ?? null);
  const [missing, setMissing] = useState<{ frequency?: boolean; amount?: boolean }>({});
  const [showAll, setShowAll] = useState(false);
  const [copied, setCopied] = useState(false);
  const frequencyRef = useRef<HTMLButtonElement>(null);
  const customRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    onDraft({ key, shares, preset, custom, monthly });
  }, [onDraft, key, shares, preset, custom, monthly]);

  // An emptied field falls back to the amount chosen before it
  const amount = custom ? parseInt(custom, 10) : preset;
  const orgs = (Object.keys(shares) as OrgKey[]).sort(
    (a, b) => ORG_KEYS.indexOf(a) - ORG_KEYS.indexOf(b),
  );
  const colours = coloursFor(orgs);
  const notIncluded = widget.available.filter((o) => shares[o] === undefined);
  const yearly = monthly === true ? amount * 12 : amount;
  const adjusted = JSON.stringify(shares) !== key;
  const prefilled = useMemo(
    () => toPrefilled(shares, widget.ids, widget.standard),
    [shares, widget],
  );
  const values = useMemo(() => explain(scores, suggestion), [scores, suggestion]);

  // "Klima", "Dyrevelferd og klima": the cause areas besides global health, in a sentence
  const otherCauses = capitalize(
    joinNorwegian(
      byCause(suggestion)
        .filter((c) => c.cause !== "health")
        .map((c) => CAUSE_LABELS[c.cause].toLowerCase()),
    ),
  );
  const lead = scores.efficient
    ? [RESULT.efficient, otherCauses.length > 0 ? `${otherCauses} ${RESULT.efficientOther}` : ""]
    : [
        values.length > 0
          ? `Du legger vekt på ${joinNorwegian(values.map((v) => VALUE_LABELS[v]))}.`
          : "",
        heart ? `Hjertesaken din – ${heart} – har fått en fast plass.` : "",
        RESULT.listOnly,
      ];

  const reasonFor = (org: OrgKey) => {
    const why = ORG_INFO[org].why;
    if (scores.efficient && why.effect) return why.effect;
    const own = scores.reasons[org];
    if (own && why[own]) return why[own];
    for (const value of values) if (why[value]) return why[value];
    return Object.values(why)[0];
  };

  const openWidget = () => {
    const next = { frequency: monthly === null, amount: !(amount > 0) };
    if (next.frequency || next.amount) {
      setMissing(next);
      (next.frequency ? frequencyRef : customRef).current?.focus();
      return;
    }
    plausible("GiverReiseOpenWidget", {
      props: {
        adjusted: String(adjusted),
        monthly: String(monthly),
        amount: String(amount),
        efficient: String(scores.efficient),
        heart: String(Boolean(heart)),
      },
    });
    setWidgetContext({
      open: true,
      prefilled,
      prefilledSum: amount,
      prefilledRecurring: monthly ? RecurringDonation.RECURRING : RecurringDonation.NON_RECURRING,
    });
  };

  const copyLink = async () => {
    const url = new URL(window.location.href);
    url.search = "";
    url.searchParams.set("distribution", toDistributionParam(prefilled));
    if (monthly !== null) url.searchParams.set("recurring", monthly ? "1" : "0");
    try {
      await navigator.clipboard.writeText(url.toString());
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      window.prompt("Kopier lenken:", url.toString());
    }
  };

  return (
    <div className={styles.result} data-cy="giverreise-result">
      <span className="detailheader">{RESULT.eyebrow}</span>
      <h3 className={styles.stepTitle} ref={headingRef} tabIndex={-1}>
        {RESULT.title}
      </h3>
      <p className="inngress">{lead.filter(Boolean).join(" ")}</p>

      <StackedBar shares={shares} orgs={orgs} colours={colours} />
      <ul className={styles.legend}>
        {byCause(shares).map(({ cause, percent }) => (
          <li key={cause}>
            <strong>{percent} %</strong> {CAUSE_LABELS[cause]}
          </li>
        ))}
      </ul>

      <p className={styles.hint}>{RESULT.adjustHint}</p>

      <ul className={styles.orgList}>
        {orgs.map((org) => {
          const info = ORG_INFO[org];
          const share = shares[org] ?? 0;
          const impact = costs.get(info.costKey ?? org);
          const cost = impact?.costPerOutput ?? info.fallbackCost;
          const unit = info.unit ?? impact?.shortDescription.toLowerCase();
          const outputs = cost && unit ? outputsFor(yearly, share, cost) : 0;
          const reason = reasonFor(org);
          return (
            <li key={org} className={styles.org} data-cy={`giverreise-org-${org}`}>
              <div className={styles.orgHead}>
                <span
                  className={styles.swatch}
                  style={{ background: colours[org]?.background }}
                  aria-hidden="true"
                />
                <div className={styles.orgText}>
                  <span>
                    <a href={info.href} target="_blank" rel="noreferrer" className={styles.orgName}>
                      {info.name}
                    </a>
                    {scores.heart.includes(org) && (
                      <span className={styles.badge}>{RESULT.heartBadge}</span>
                    )}
                  </span>
                  <span className={styles.orgWhat}>
                    {info.what} · {CAUSE_LABELS[ORG_CAUSE[org]]}
                  </span>
                </div>
                <span className={styles.orgPercent}>{share} %</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                step={1}
                value={share}
                aria-label={`Andel til ${info.name}`}
                aria-valuetext={`${share} prosent`}
                className={styles.slider}
                style={{
                  ["--fill" as string]: `${share}%`,
                  ["--color" as string]: colours[org]?.background,
                }}
                onChange={(e) => setShares((s) => rebalance(s, org, Number(e.target.value)))}
                data-cy={`giverreise-slider-${org}`}
              />
              <div className={styles.orgFoot}>
                {reason && <span className={styles.reason}>{reason}</span>}
                {outputs > 0 && (
                  <span className={styles.impact}>
                    ≈ {outputs.toLocaleString("nb-NO")} {unit}
                    {monthly === true ? " per år" : ""}
                  </span>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      <div className={styles.resultTools}>
        {adjusted && (
          <button type="button" className={styles.textButton} onClick={() => setShares(suggestion)}>
            {RESULT.reset}
          </button>
        )}
        {notIncluded.length > 0 && (
          <button
            type="button"
            className={styles.textButton}
            onClick={() => setShowAll((v) => !v)}
            data-cy="giverreise-show-all"
          >
            {showAll ? "Skjul" : `+ ${RESULT.showAll}`}
          </button>
        )}
      </div>
      {showAll && notIncluded.length > 0 && (
        <ul className={styles.addList}>
          {notIncluded.map((org) => (
            <li key={org}>
              <button
                type="button"
                className={styles.addButton}
                onClick={() => setShares((s) => ({ ...s, [org]: 0 }))}
                data-cy={`giverreise-add-${org}`}
              >
                + {ORG_INFO[org].name}
                <span className={styles.orgWhat}>{ORG_INFO[org].what}</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className={styles.amountBox}>
        <h4 className={styles.revealTitle}>{RESULT.amountTitle}</h4>
        <div
          className={`${styles.toggle} ${missing.frequency ? styles.invalid : ""}`}
          role="radiogroup"
          aria-label={RESULT.frequencyLabel}
          aria-describedby={missing.frequency ? "giverreise-frequency-missing" : undefined}
        >
          {[
            { label: RESULT.monthly, value: true },
            { label: RESULT.once, value: false },
          ].map((o, i) => (
            <button
              key={o.label}
              ref={i === 0 ? frequencyRef : undefined}
              type="button"
              role="radio"
              aria-checked={monthly === o.value}
              className={`${styles.toggleOption} ${monthly === o.value ? styles.selected : ""}`}
              onClick={() => {
                setMonthly(o.value);
                setMissing((m) => ({ ...m, frequency: false }));
              }}
              data-cy={`giverreise-frequency-${o.value ? "monthly" : "once"}`}
            >
              {o.label}
            </button>
          ))}
        </div>
        {missing.frequency && (
          <p className={styles.error} id="giverreise-frequency-missing" role="alert">
            {RESULT.frequencyMissing}
          </p>
        )}
        <div className={styles.amounts} role="radiogroup" aria-label="Beløp">
          {AMOUNTS.map((a) => (
            <button
              key={a}
              type="button"
              role="radio"
              aria-checked={preset === a && custom === ""}
              className={`${styles.amount} ${preset === a && custom === "" ? styles.selected : ""}`}
              onClick={() => {
                setPreset(a);
                setCustom("");
                setMissing((m) => ({ ...m, amount: false }));
              }}
              data-cy={`giverreise-amount-${a}`}
            >
              {a.toLocaleString("nb-NO")} kr
            </button>
          ))}
          <label className={`${styles.customAmount} ${missing.amount ? styles.invalid : ""}`}>
            <span className="sr-only">Annet beløp</span>
            <input
              ref={customRef}
              type="text"
              inputMode="numeric"
              placeholder="Annet"
              value={custom}
              onChange={(e) => {
                setCustom(e.target.value.replace(/\D/g, "").slice(0, 7));
                setMissing((m) => ({ ...m, amount: false }));
              }}
              data-cy="giverreise-amount-custom"
            />
            <span aria-hidden="true">kr</span>
          </label>
        </div>
        {missing.amount && (
          <p className={styles.error} role="alert">
            {RESULT.amountMissing}
          </p>
        )}
        <p className={styles.hint}>
          {monthly === true ? `${RESULT.recurringNudge} ` : ""}Lurer du på hva som er riktig for
          deg?{" "}
          <a href="/rikdomskalkulator" target="_blank" rel="noreferrer" className={styles.link}>
            Prøv rikdomskalkulatoren ↗
          </a>
        </p>
        <p className={styles.source}>{RESULT.impactNote}</p>
      </div>

      <div className={styles.cta}>
        <EffektButton onClick={openWidget} cy="giverreise-give" {...preloadDonationWidgetProps}>
          {RESULT.give} →
        </EffektButton>
        <EffektButton variant={EffektButtonVariant.SECONDARY} onClick={copyLink} noMinWidth>
          {copied ? RESULT.copied : RESULT.copy}
        </EffektButton>
      </div>
      {widgetStatus && process.env.NODE_ENV !== "production" && (
        <>
          {widgetStatus.failed && (
            <p className={styles.warning} role="status">
              Fikk ikke svar fra API-et, så fordelingen bruker id-ene fra testdataene. Sjekk at
              API-et kjører på {process.env.NEXT_PUBLIC_EFFEKT_API ?? "localhost:5050"}.
            </p>
          )}
          {widgetStatus.missing.length > 0 && (
            <p className={styles.warning} role="status">
              Widgeten tar ikke imot gaver til {widgetStatus.missing.join(", ")} nå (inaktive eller
              ikke funnet i API-et), så de er holdt utenfor forslaget.
            </p>
          )}
        </>
      )}

      <div className={styles.nav}>
        <button type="button" className={styles.textButton} onClick={onBack}>
          ← Tilbake
        </button>
        <button
          type="button"
          className={styles.textButton}
          onClick={onRestart}
          data-cy="giverreise-restart"
        >
          ↺ {RESULT.restart}
        </button>
      </div>
      <p className={styles.source}>{RESULT.privacy}</p>
    </div>
  );
};

const StackedBar: React.FC<{
  shares: OrgShares;
  orgs: OrgKey[];
  colours: Partial<Record<OrgKey, { background: string; color: string }>>;
}> = ({ shares, orgs, colours }) => (
  <div className={styles.bar} aria-hidden="true">
    {orgs
      .filter((org) => (shares[org] ?? 0) > 0)
      .map((org) => (
        <span
          key={org}
          className={styles.barSegment}
          style={{ width: `${shares[org]}%`, ...colours[org] }}
          title={`${ORG_INFO[org].name}: ${shares[org]} %`}
        >
          {(shares[org] ?? 0) >= 9 ? `${shares[org]} %` : ""}
        </span>
      ))}
  </div>
);

const joinNorwegian = (items: string[]) =>
  items.length <= 1 ? items.join("") : `${items.slice(0, -1).join(", ")} og ${items.at(-1)}`;

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
