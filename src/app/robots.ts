import { MetadataRoute } from 'next';
import { getSiteUrl } from '@/lib/seo/config';

export function isNonProductionRobots(): boolean {
  if (process.env.DISALLOW_ROBOTS === 'true') {
    return true;
  }
  const netlifyContext = process.env.CONTEXT || process.env.NETLIFY_CONTEXT;
  if (netlifyContext === 'deploy-preview' || netlifyContext === 'branch-deploy') {
    return true;
  }
  return false;
}

export default function robots(): MetadataRoute.Robots {
  if (isNonProductionRobots()) {
    return {
      rules: [
        {
          userAgent: '*',
          disallow: '/',
        },
      ],
    };
  }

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
