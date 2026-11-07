import { MetadataRoute } from 'next';
import { getSiteUrl } from '@/lib/seo/config';

export default function sitemap(): MetadataRoute.Sitemap {
  const siteUrl = getSiteUrl();
  const now = new Date();

  const destinationSlugs = [
    'sigiriya',
    'kandy',
    'nuwara-eliya',
    'yala',
    'galle',
  ];

  const destinationEntries: MetadataRoute.Sitemap = destinationSlugs.map((slug) => ({
    url: `${siteUrl}/places/${slug}`,
    lastModified: now,
    changeFrequency: 'weekly',
    priority: 0.8,
  }));

  return [
    {
      url: `${siteUrl}`,
      lastModified: now,
      changeFrequency: 'daily',
      priority: 1.0,
    },
    {
      url: `${siteUrl}/packages`,
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 0.9,
    },
    {
      url: `${siteUrl}/plan`,
      lastModified: now,
      changeFrequency: 'daily',
      priority: 0.9,
    },
    {
      url: `${siteUrl}/gallery`,
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 0.8,
    },
    {
      url: `${siteUrl}/policies`,
      lastModified: now,
      changeFrequency: 'monthly',
      priority: 0.5,
    },
    ...destinationEntries,
  ];
}
