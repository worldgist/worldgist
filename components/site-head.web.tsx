import {
  absoluteUrl,
  pageTitle,
  SITE_DESCRIPTION,
  SITE_NAME,
} from '@/constants/seo';
import Head from 'expo-router/head';

type SiteHeadProps = {
  title?: string;
  description?: string;
  path?: string;
  noIndex?: boolean;
};

/** Per-route SEO tags for Expo web (updates after hydration; shell defaults live in +html.tsx). */
export function SiteHead({ title, description, path = '/', noIndex }: SiteHeadProps) {
  const fullTitle = title ? pageTitle(title) : pageTitle();
  const desc = description?.trim() || SITE_DESCRIPTION;
  const url = absoluteUrl(path);
  const image = absoluteUrl('/og.png');

  return (
    <Head>
      <title>{fullTitle}</title>
      <meta name="description" content={desc} />
      <meta name="application-name" content={SITE_NAME} />
      {noIndex ? <meta name="robots" content="noindex, nofollow" /> : null}
      <link rel="canonical" href={url} />

      <meta property="og:type" content="website" />
      <meta property="og:site_name" content={SITE_NAME} />
      <meta property="og:title" content={fullTitle} />
      <meta property="og:description" content={desc} />
      <meta property="og:url" content={url} />
      <meta property="og:image" content={image} />

      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={fullTitle} />
      <meta name="twitter:description" content={desc} />
      <meta name="twitter:image" content={image} />
    </Head>
  );
}
