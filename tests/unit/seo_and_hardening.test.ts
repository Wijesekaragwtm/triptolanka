import { describe, it, expect } from 'vitest';
import { generateOrganizationJsonLd, generateTouristTripJsonLd } from '@/lib/seo/metadata';
import robots from '@/app/robots';
import sitemap from '@/app/sitemap';

describe('SEO, Metadata & Hardening (Phase 10 & 11)', () => {
  it('generates Schema.org compliant TravelAgency JSON-LD', () => {
    const org = generateOrganizationJsonLd();
    expect(org['@context']).toBe('https://schema.org');
    expect(org['@type']).toBe('TravelAgency');
    expect(org.name).toBe('Pearlians');
    expect(org.address.addressCountry).toBe('LK');
  });

  it('generates Schema.org compliant TouristTrip JSON-LD with itinerary elements', () => {
    const trip = generateTouristTripJsonLd(
      '7-Day Cultural Triangle & Hill Country',
      'Private chauffeured expedition',
      ['Sigiriya', 'Kandy', 'Ella', 'Galle'],
      1615
    );

    expect(trip['@context']).toBe('https://schema.org');
    expect(trip['@type']).toBe('TouristTrip');
    expect(trip.itinerary.numberOfItems).toBe(4);
    expect(trip.itinerary.itemListElement[0].name).toBe('Sigiriya');
    expect(trip.offers.price).toBe(1615);
    expect(trip.offers.priceCurrency).toBe('USD');
  });

  it('configures robots.txt to shield private portals and allow public indexing', () => {
    const r = robots();
    const rules = Array.isArray(r.rules) ? r.rules[0] : r.rules;
    expect(rules.allow).toContain('/');
    expect(rules.allow).toContain('/plan');
    expect(rules.disallow).toContain('/admin');
    expect(rules.disallow).toContain('/partner');
    expect(rules.disallow).toContain('/account');
  });

  it('generates sitemap with root and planner routes', () => {
    const s = sitemap();
    const urls = s.map((entry) => entry.url);
    expect(urls).toContain('https://pearlians.lk');
    expect(urls).toContain('https://pearlians.lk/plan');
  });
});
