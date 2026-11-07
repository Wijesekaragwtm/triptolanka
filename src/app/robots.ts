import { MetadataRoute } from 'next';
import { getSiteUrl } from '@/lib/seo/config';

export default function robots(): MetadataRoute.Robots {
  const siteUrl = getSiteUrl();

  return {
    rules: [
      {
        userAgent: '*',
        allow: [
          '/',
          '/packages',
          '/plan',
          '/gallery',
          '/policies',
          '/places/',
        ],
        disallow: [
          '/admin',
          '/admin/*',
          '/partner',
          '/partner/*',
          '/account',
          '/account/*',
          '/influencer',
          '/influencer/*',
          '/auth',
          '/auth/*',
          '/checkout',
          '/checkout/*',
          '/verify',
          '/verify/*',
          '/api',
          '/api/*',
        ],
      },
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
