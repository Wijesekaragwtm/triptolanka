import '../styles/globals.css';
import Head from 'next/head';
import { Plus_Jakarta_Sans } from 'next/font/google';

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['300', '400', '500', '600', '700', '800'],
  variable: '--font-plus-jakarta',
  display: 'swap',
});

export default function MyApp({ Component, pageProps }) {
  return (
    <div className={`${plusJakartaSans.variable} font-sans antialiased text-white selection:bg-[#D4AF37] selection:text-[#07140B]`}>
      <Head>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="description" content="Pearlians Luxury Safaris - Bespoke elephant encounters, private naturalist game drives, and nature lodges in Sri Lanka." />
        <link rel="icon" href="data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 100 100%22><text y=%22.9em%22 font-size=%2290%22>🐘</text></svg>" />
      </Head>
      <Component {...pageProps} />
    </div>
  );
}
