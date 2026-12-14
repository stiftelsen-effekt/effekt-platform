import { useEffect, useState } from "react";
import { fetchInterventionCosts, type InterventionCost } from "../InterventionWidget/impactCosts";
import { widgetTrpc } from "../../../shared/components/Widget/store/widgetApi";
import { ORG_INFO } from "./content";
import {
  FALLBACK_OPTIONS,
  ORG_KEYS,
  readWidgetOptions,
  type OrgKey,
  type WidgetOptions,
} from "./model";

/** The organizations with a cost estimate of their own (the others borrow one, see costKey) */
const COST_ORGS = ORG_KEYS.filter((org) => !ORG_INFO[org].costKey);

/**
 * The latest cost per output (myggnett, malariamedisin …) from the impact API, the same numbers the
 * intervention widget shows. An empty map while loading, or if the API does not answer: the
 * texts then use the fallback figures in content.ts.
 */
export const useImpactCosts = (locale = "no", currency = "NOK") => {
  const [costs, setCosts] = useState<Map<string, InterventionCost>>(new Map());
  useEffect(() => {
    let cancelled = false;
    fetchInterventionCosts({ abbreviations: [...COST_ORGS], locale, currency })
      .then((result) => {
        if (!cancelled) setCosts(result);
      })
      .catch(() => {
        // Keep the fallback figures
      });
    return () => {
      cancelled = true;
    };
  }, [locale, currency]);
  return costs;
};

/**
 * What the donation widget can take, read with the same API call as the widget itself
 * (widget.causeAreas): the ids of the cause areas and organizations, which organizations are
 * active, and the standard split ("Smart fordeling"). So the quiz only suggests organizations the
 * widget takes donations for, and the prefilled distribution is what the widget shows.
 * `status` says, once loaded, which organizations the quiz knows that the widget doesn't offer
 * now, or that the API didn't answer (the fallback ids are then used), so the page can warn while
 * testing.
 */
export type WidgetStatus = { missing: OrgKey[]; failed: boolean } | null;

export const useWidgetOptions = () => {
  const [state, setState] = useState<{ options: WidgetOptions; status: WidgetStatus }>({
    options: FALLBACK_OPTIONS,
    status: null,
  });
  useEffect(() => {
    let cancelled = false;
    widgetTrpc()
      .widget.causeAreas.query()
      .then((causeAreas) => {
        if (cancelled) return;
        const options = readWidgetOptions(causeAreas as Parameters<typeof readWidgetOptions>[0]);
        const missing = ORG_KEYS.filter((org) => !options.available.includes(org));
        setState({ options, status: { missing, failed: false } });
      })
      .catch(() => {
        if (!cancelled)
          setState({ options: FALLBACK_OPTIONS, status: { missing: [], failed: true } });
      });
    return () => {
      cancelled = true;
    };
  }, []);
  return state;
};
