import { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/', '/plan', '/verify'],
        disallow: ['/admin', '/partner', '/account', '/checkout'],
      },
    ],
    sitemap: 'https://pearlians.lk/sitemap.xml',
  };
}
