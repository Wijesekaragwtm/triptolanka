import Head from 'next/head';
import dynamic from 'next/dynamic';

const LuxuryTourApp = dynamic(() => import('../../src/App'), { ssr: false });

const JSON_LD_DATA = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "TravelAgency",
      "@id": "https://pearlians.lk/#agency",
      "name": "Pearlians Luxury Safaris Sri Lanka",
      "url": "https://pearlians.lk",
      "logo": "https://pearlians.lk/images/logo.png",
      "image": "https://images.unsplash.com/photo-1544735716-392fe2489ffa?w=1200&q=80",
      "description": "Bespoke private luxury wildlife safaris, boutique heritage lodges, and private chauffeured expeditions across Sri Lanka.",
      "telephone": "+94701775656",
      "email": "hello@pearlians.lk",
      "address": {
        "@type": "PostalAddress",
        "addressLocality": "Colombo",
        "addressCountry": "LK"
      },
      "priceRange": "$$$$"
    },
    {
      "@type": "TouristTrip",
      "@id": "https://pearlians.lk/#trip",
      "name": "Sri Lanka Luxury Wildlife & Heritage Expedition",
      "description": "Multi-day bespoke private wildlife safaris in Udawalawe and Yala, Sigiriya Rock Fortress, Ceylon tea plantations in Ella, and Galle Dutch Fort.",
      "touristType": "Luxury Travelers",
      "provider": {
        "@id": "https://pearlians.lk/#agency"
      },
      "offers": {
        "@type": "Offer",
        "priceCurrency": "USD",
        "availability": "https://schema.org/InStock",
        "url": "https://pearlians.lk"
      }
    }
  ]
};

export default function Home() {
  return (
    <>
      <Head>
        <title>Pearlians - Luxury Sri Lanka Safaris & Tour Organizer</title>
        <meta
          name="description"
          content="Pearlians crafts bespoke private wildlife safaris, heritage stays, and chauffeured expeditions across Sri Lanka (Udawalawe, Yala, Sigiriya, Ella, Galle)."
        />
        <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=5" />
        <link rel="canonical" href="https://pearlians.lk/" />

        {/* OpenGraph Metadata */}
        <meta property="og:site_name" content="Pearlians Luxury Safaris" />
        <meta property="og:title" content="Pearlians - Bespoke Sri Lanka Safaris & Expeditions" />
        <meta
          property="og:description"
          content="Private naturalist game drives, five-star boutique lodges, and dedicated chauffeured travel in Sri Lanka."
        />
        <meta property="og:url" content="https://pearlians.lk/" />
        <meta property="og:type" content="website" />
        <meta
          property="og:image"
          content="https://images.unsplash.com/photo-1544735716-392fe2489ffa?w=1200&q=80"
        />

        {/* Twitter Card */}
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content="Pearlians - Luxury Sri Lanka Safaris & Expeditions" />
        <meta
          name="twitter:description"
          content="Private naturalist game drives, five-star boutique lodges, and dedicated chauffeured travel in Sri Lanka."
        />
        <meta
          name="twitter:image"
          content="https://images.unsplash.com/photo-1544735716-392fe2489ffa?w=1200&q=80"
        />

        {/* Structured Data JSON-LD */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD_DATA) }}
        />
      </Head>
      <LuxuryTourApp />
    </>
  );
}
