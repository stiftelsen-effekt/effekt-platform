import type { GetServerSidePropsContext, InferGetServerSidePropsType } from "next";
import Link from "next/link";
import { getAppStaticProps } from "../../_app.page";
import type { ConsentState } from "../../../proxy.page";
import { SEO } from "../../../components/shared/seo/Seo";
import styles from "../../../components/main/blocks/YearReport/YearReport.module.scss";
import {
  getYearReportDemo,
  YEAR_REPORT_DEMO_CODES,
  yearReportDemosAllowed,
} from "../../../util/yearReportDemos";

/** The demo year reports to choose from; a 404 in production */
export default function YearReportDemos({
  demos,
}: InferGetServerSidePropsType<typeof getServerSideProps>) {
  return (
    <main className={styles.index}>
      <SEO title="Årsrapport, demo" description="Demo" siteName="Gi Effektivt" noIndex />
      <h1>Årsrapport, demo</h1>
      <p>Alle giverne er oppdiktet. Tekstene er utkast.</p>
      <ul>
        {demos.map((demo) => (
          <li key={demo.code}>
            <Link href={`/aaret-ditt/${demo.code}`}>
              <strong>{demo.name}</strong>
              {demo.description}
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}

export const getServerSideProps = async (
  ctx: GetServerSidePropsContext<{ state: ConsentState }>,
) => {
  if (!yearReportDemosAllowed(process.env.VERCEL_ENV, process.env.NODE_ENV))
    return { notFound: true as const };
  const demos = YEAR_REPORT_DEMO_CODES.map((code) => {
    const demo = getYearReportDemo(code)!;
    return { code, name: demo.donor.name, description: demo.description };
  });
  const appStaticProps = await getAppStaticProps({
    draftMode: false,
    consentState: ctx.params?.state ?? "undecided",
    showGiveButton: false,
  });
  return { props: { appStaticProps, demos } };
};
