import type { GetServerSidePropsContext } from "next";
import { getAppStaticProps } from "../../_app.page";
import type { ConsentState } from "../../../proxy.page";
import { YearReport } from "../../../components/main/blocks/YearReport/YearReport";
import { getYearReportDemo, yearReportDemosAllowed } from "../../../util/yearReportDemos";

/** Demo of the year report with a made-up donor (util/yearReportDemos.ts); a 404 in production */
export default YearReport;

export const getServerSideProps = async (
  ctx: GetServerSidePropsContext<{ state: ConsentState; code: string }>,
) => {
  const demo = yearReportDemosAllowed(process.env.VERCEL_ENV, process.env.NODE_ENV)
    ? getYearReportDemo(ctx.params?.code ?? "")
    : null;
  if (!demo) return { notFound: true as const };
  ctx.res.setHeader("X-Robots-Tag", "noindex, nofollow");
  const appStaticProps = await getAppStaticProps({
    draftMode: false,
    consentState: ctx.params?.state ?? "undecided",
    showGiveButton: false,
  });
  // The demo donors leave optional fields undefined, which Next can't serialize
  return { props: { appStaticProps, donor: JSON.parse(JSON.stringify(demo.donor)) } };
};
