/**
 * SEO & Structured Metadata Engine (Blueprint §8.5)
 * Generates Schema.org compliant JSON-LD for TouristTrip, Organization, and Breadcrumbs.
 */

import { getSiteUrl } from "./config";

export interface OrganizationSchema {
  '@context': 'https://schema.org';
  '@type': 'TravelAgency';
  name: string;
  url: string;
  logo: string;
  description: string;
  telephone: string;
  address: {
    '@type': 'PostalAddress';
    addressCountry: string;
    addressLocality: string;
  };
}

export interface TouristTripSchema {
  '@context': 'https://schema.org';
  '@type': 'TouristTrip';
  name: string;
  description: string;
  touristType: string;
  itinerary: {
    '@type': 'ItemList';
    numberOfItems: number;
    itemListElement: {
      '@type': 'ListItem';
      position: number;
      name: string;
    }[];
  };
  offers: {
    '@type': 'Offer';
    priceCurrency: 'USD';
    price: number;
    availability: 'https://schema.org/InStock';
  };
}

export function generateOrganizationJsonLd(): OrganizationSchema {
  const siteUrl = getSiteUrl();
  return {
    '@context': 'https://schema.org',
    '@type': 'TravelAgency',
    name: 'TripToLanka',
    url: siteUrl,
    logo: `${siteUrl}/images/logo.png`,
    description: 'Premier Destination Management Company (DMC) crafting bespoke private chauffeur journeys across Sri Lanka.',
    telephone: '+94 11 234 5678',
    address: {
      '@type': 'PostalAddress',
      addressCountry: 'LK',
      addressLocality: 'Colombo',
    },
  };
}

export function generateTouristTripJsonLd(
  tripName: string,
  description: string,
  destinations: string[],
  estimatedTotalUsd: number
): TouristTripSchema {
  return {
    '@context': 'https://schema.org',
    '@type': 'TouristTrip',
    name: tripName,
    description,
    touristType: 'International Travelers',
    itinerary: {
      '@type': 'ItemList',
      numberOfItems: destinations.length,
      itemListElement: destinations.map((d, idx) => ({
        '@type': 'ListItem',
        position: idx + 1,
        name: d,
      })),
    },
    offers: {
      '@type': 'Offer',
      priceCurrency: 'USD',
      price: estimatedTotalUsd,
      availability: 'https://schema.org/InStock',
    },
  };
}
