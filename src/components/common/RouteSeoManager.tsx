import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  resolveRouteSeoMeta,
  type SupportedLang,
} from '../../../shared/seo/routeMeta';

function upsertMetaTag(
  attrName: 'name' | 'property',
  attrValue: string,
  content: string
) {
  let tag = document.head.querySelector<HTMLMetaElement>(
    `meta[${attrName}="${attrValue}"]`
  );
  if (!tag) {
    tag = document.createElement('meta');
    tag.setAttribute(attrName, attrValue);
    document.head.appendChild(tag);
  }
  tag.setAttribute('content', content);
}

function upsertCanonical(href: string) {
  let link = document.head.querySelector<HTMLLinkElement>(
    'link[rel="canonical"]'
  );
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

export default function RouteSeoManager() {
  const { pathname } = useLocation();
  const { i18n } = useTranslation();
  const lang: SupportedLang = i18n.language?.startsWith('en') ? 'en' : 'tr';

  useEffect(() => {
    const meta = resolveRouteSeoMeta(pathname, lang);
    const origin =
      typeof window !== 'undefined' && window.location.origin
        ? window.location.origin
        : 'https://akinfitness.com';
    const canonicalUrl = `${origin}${meta.path}`;

    document.documentElement.lang = lang;
    document.title = meta.title;

    upsertMetaTag('name', 'description', meta.description);
    upsertMetaTag('name', 'robots', meta.robots);
    upsertMetaTag('property', 'og:title', meta.title);
    upsertMetaTag('property', 'og:description', meta.description);
    upsertMetaTag('property', 'og:type', meta.ogType);
    upsertMetaTag('property', 'og:url', canonicalUrl);
    upsertMetaTag('property', 'og:locale', lang === 'en' ? 'en_US' : 'tr_TR');
    upsertMetaTag('name', 'twitter:title', meta.title);
    upsertMetaTag('name', 'twitter:description', meta.description);
    upsertCanonical(canonicalUrl);
  }, [pathname, lang]);

  return null;
}
