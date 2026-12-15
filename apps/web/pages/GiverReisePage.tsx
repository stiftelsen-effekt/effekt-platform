import { groq } from "next-sanity";
import { pageBannersContentQuery } from "../_queries";
import styles from "../components/main/blocks/GiverReise/GiverReise.module.scss";
import { GiverReise } from "../components/main/blocks/GiverReise/GiverReise";
import { INTRO } from "../components/main/blocks/GiverReise/content";
import { PageHeader } from "../components/main/layout/PageHeader/PageHeader";
import { SectionContainer } from "../components/main/layout/SectionContainer/sectionContainer";
import { Navbar, PreviewNavbar } from "../components/shared/components/Navbar/Navbar";
import { MainHeader } from "../components/shared/layout/Header/Header";
import { SEO } from "../components/shared/seo/Seo";
import { getClient } from "../lib/sanity.client";
import { withStaticProps } from "../util/withStaticProps";
import { GeneralPageProps, getAppStaticProps } from "./_app.page";
import { token } from "../token";
import { ConsentState } from "../proxy.page";

/**
 * Giverreisen (prototype): the values quiz under "Hvordan gi", at /giverreisen.
 *
 * A page of its own rather than a Sanity block while it is being tried out, so that it can be
 * tested locally without changing the shared Sanity dataset. Should it go further, the quiz can
 * become a block (giver_reise) that editors place on any generic page; see FORSLAG.md.
 */
export const GIVER_REISE_PATH = ["giverreisen"];

export const GiverReisePage = withStaticProps(
  async ({
    consentState,
    draftMode = false,
  }: {
    consentState: ConsentState;
    draftMode: boolean;
  }) => {
    // No floating give button: it would open the widget without the suggested split, and covers
    // the options on small screens
    const appStaticProps = await getAppStaticProps({
      draftMode,
      consentState,
      showGiveButton: false,
    });
    const result = await getClient(draftMode ? token : undefined).fetch(fetchSettings);

    return {
      appStaticProps,
      draftMode,
      preview: draftMode,
      token: draftMode ? (token ?? null) : null,
      navbar: await Navbar.getStaticProps({ dashboard: false, draftMode }),
      data: {
        result,
        query: fetchSettings,
        queryParams: {},
      },
    } satisfies GeneralPageProps;
  },
)(({ data, navbar, draftMode }) => {
  const settings = data.result.settings[0];
  return (
    <>
      <SEO
        title="Din giverreise"
        description="Finn ut hva som betyr mest for deg, lær hva som virker, og få et forslag til hvordan du kan fordele givingen din."
        canonicalurl={`${process.env.NEXT_PUBLIC_SITE_URL}/${GIVER_REISE_PATH.join("/")}`}
        titleTemplate={`${settings.title} | %s`}
        siteName={settings.title}
        noIndex
      />

      <MainHeader hideOnScroll={true} generalBannerConfig={settings.general_banner}>
        {draftMode ? <PreviewNavbar {...navbar} /> : <Navbar {...navbar} />}
      </MainHeader>

      {/* Tighter than the hero elsewhere: the journey starts right below the introduction */}
      <div className={styles.pageHeader}>
        <PageHeader
          title="Gi med hjerte og hode."
          inngress={`${INTRO.question}\n${INTRO.lead}`}
          layout="hero"
        />
      </div>

      <SectionContainer nodivider>
        <GiverReise />
      </SectionContainer>
    </>
  );
});

const fetchSettings = groq`
{
  "settings": *[_type == "site_settings"] {
    title,
    ${pageBannersContentQuery}
  },
}
`;
