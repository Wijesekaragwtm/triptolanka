# Media Assets Specification & Production Media Requirements (docs/MEDIA_NEEDED.md)

> **Document Status:** Authoritative Launch Asset Specification  
> **Production Status:** **BLOCKER** — Zero production assets currently exist on disk.  
> **Directory Status:** `<REPO_ROOT>/public/images/catalog/` contains **0 real files**.  
> **Staging Guard:** Visible "SAMPLE / PLACEHOLDER" badge rendered in non-production.  
> **Production Guard:** `scripts/check-media-gate.mjs` strictly fails closed (`exit 1`) when `APP_ENV=production` if sample hosts (`images.unsplash.com`) remain.

---

## 1. Directory & Storage Architecture

1. **Local Filesystem:** `<REPO_ROOT>/public/images/catalog/`  
   - Currently **empty** (does not exist yet on disk).
   - In development and staging, temporary Unsplash placeholders are used with non-production allowlists.
2. **Production Storage:**
   - Production assets must be uploaded to an authenticated private Supabase Storage bucket (`catalog-media`) or a verified CDN distribution specified in `NEXT_PUBLIC_CDN_URL`.
   - Never reference third-party stock photo domains directly in production.

---

## 2. Comprehensive Catalog Image Slot Inventory

### A. Signature Destinations (Cover & Detail Gallery)
| Destination Slug | Name | Slot / Purpose | Dimensions (px) | Aspect Ratio | Format | File Target |
|---|---|---|---|---|---|---|
| `udawalawe` | Udawalawe National Park | Main Cover Photo | 1200 x 800 | 3:2 | WebP/AVIF | `/images/catalog/destinations/udawalawe-cover.webp` |
| `udawalawe` | Udawalawe National Park | Gallery 1: Elephant Herd | 1200 x 800 | 3:2 | WebP/AVIF | `/images/catalog/destinations/udawalawe-gallery-1.webp` |
| `udawalawe` | Udawalawe National Park | Gallery 2: Reservoir Sunset | 1200 x 800 | 3:2 | WebP/AVIF | `/images/catalog/destinations/udawalawe-gallery-2.webp` |
| `ella` | Ella Highlands | Main Cover Photo | 1200 x 800 | 3:2 | WebP/AVIF | `/images/catalog/destinations/ella-cover.webp` |
| `ella` | Ella Highlands | Gallery 1: Nine Arch Bridge | 1200 x 800 | 3:2 | WebP/AVIF | `/images/catalog/destinations/ella-gallery-1.webp` |
| `ella` | Ella Highlands | Gallery 2: Little Adam's Peak | 1200 x 800 | 3:2 | WebP/AVIF | `/images/catalog/destinations/ella-gallery-2.webp` |
| `kandy` | Kandy Sacred City | Main Cover Photo | 1200 x 800 | 3:2 | WebP/AVIF | `/images/catalog/destinations/kandy-cover.webp` |
| `kandy` | Kandy Sacred City | Gallery 1: Temple of the Tooth | 1200 x 800 | 3:2 | WebP/AVIF | `/images/catalog/destinations/kandy-gallery-1.webp` |
| `kandy` | Kandy Sacred City | Gallery 2: Peradeniya Gardens | 1200 x 800 | 3:2 | WebP/AVIF | `/images/catalog/destinations/kandy-gallery-2.webp` |
| `sigiriya` | Sigiriya Ancient Citadel | Main Cover Photo | 1200 x 800 | 3:2 | WebP/AVIF | `/images/catalog/destinations/sigiriya-cover.webp` |
| `sigiriya` | Sigiriya Ancient Citadel | Gallery 1: Lion Rock Summit | 1200 x 800 | 3:2 | WebP/AVIF | `/images/catalog/destinations/sigiriya-gallery-1.webp` |
| `sigiriya` | Sigiriya Ancient Citadel | Gallery 2: Water Gardens | 1200 x 800 | 3:2 | WebP/AVIF | `/images/catalog/destinations/sigiriya-gallery-2.webp` |
| `galle` | Galle Dutch Fort | Main Cover Photo | 1200 x 800 | 3:2 | WebP/AVIF | `/images/catalog/destinations/galle-cover.webp` |
| `galle` | Galle Dutch Fort | Gallery 1: Fort Lighthouse | 1200 x 800 | 3:2 | WebP/AVIF | `/images/catalog/destinations/galle-gallery-1.webp` |
| `galle` | Galle Dutch Fort | Gallery 2: Cobblestone Streets | 1200 x 800 | 3:2 | WebP/AVIF | `/images/catalog/destinations/galle-gallery-2.webp` |
| `mirissa` | Mirissa Coastal Haven | Main Cover Photo | 1200 x 800 | 3:2 | WebP/AVIF | `/images/catalog/destinations/mirissa-cover.webp` |
| `mirissa` | Mirissa Coastal Haven | Gallery 1: Whale Safari | 1200 x 800 | 3:2 | WebP/AVIF | `/images/catalog/destinations/mirissa-gallery-1.webp` |
| `mirissa` | Mirissa Coastal Haven | Gallery 2: Coconut Tree Hill | 1200 x 800 | 3:2 | WebP/AVIF | `/images/catalog/destinations/mirissa-gallery-2.webp` |

### B. Curated Packages (`/packages`)
| Package ID | Package Name | Slot | Dimensions (px) | Aspect Ratio | Target Path |
|---|---|---|---|---|---|
| `pkg-wildlife` | 7-Day Wild Sri Lanka Safari | Card Hero Banner | 960 x 540 | 16:9 | `/images/catalog/packages/wild-safari.webp` |
| `pkg-cultural` | 8-Day Ancient Kingdoms & Tea | Card Hero Banner | 960 x 540 | 16:9 | `/images/catalog/packages/cultural-triangle.webp` |
| `pkg-coastal` | 6-Day Southern Coastline Escapes | Card Hero Banner | 960 x 540 | 16:9 | `/images/catalog/packages/southern-coast.webp` |
| `pkg-honeymoon`| 10-Day Island Romance & Wellness | Card Hero Banner | 960 x 540 | 16:9 | `/images/catalog/packages/island-romance.webp` |

### C. Partner Hotel Accommodations
| Destination | Property Name | Tier | Slot | Dimensions (px) | Target Path |
|---|---|---|---|---|---|
| Udawalawe | Grand Safari Lodge | Premium | Facade / Pool Cover | 1000 x 667 | `/images/catalog/hotels/grand-safari-cover.webp` |
| Udawalawe | Grand Safari Lodge | Premium | Deluxe Room | 800 x 533 | `/images/catalog/hotels/grand-safari-deluxe.webp` |
| Ella | 98 Acres Mountain Resort | Luxury | Panorama Cover | 1000 x 667 | `/images/catalog/hotels/98-acres-cover.webp` |
| Ella | 98 Acres Mountain Resort | Luxury | Chalet Suite | 800 x 533 | `/images/catalog/hotels/98-acres-suite.webp` |
| Kandy | Earl's Regency | Luxury | Riverfront View | 1000 x 667 | `/images/catalog/hotels/earls-regency-cover.webp` |
| Sigiriya | Jetwing Vil Uyana | Ultra-Luxury | Paddy Dwelling Cover | 1000 x 667 | `/images/catalog/hotels/vil-uyana-cover.webp` |
| Galle | Amangalla Historic Manor | Heritage | Colonial Verandah | 1000 x 667 | `/images/catalog/hotels/amangalla-cover.webp` |
| Mirissa | Mandara Resort | Coastal | Beachfront Villa | 1000 x 667 | `/images/catalog/hotels/mandara-cover.webp` |

### D. Vehicle Fleet
| Category | Vehicle Model | Slot | Dimensions (px) | Target Path |
|---|---|---|---|---|
| `car` | Toyota Prius / Axio Hybrid | Exterior 3/4 Front | 960 x 540 | `/images/catalog/vehicles/sedan-exterior.webp` |
| `car` | Toyota Prius / Axio Hybrid | Cabin / Seating / Luggage | 960 x 540 | `/images/catalog/vehicles/sedan-interior.webp` |
| `van` | Toyota KDH High-Roof Commuter | Exterior 3/4 Front | 960 x 540 | `/images/catalog/vehicles/van-exterior.webp` |
| `van` | Toyota KDH High-Roof Commuter | Passenger Seating & Recline | 960 x 540 | `/images/catalog/vehicles/van-interior.webp` |
| `jeep` | Safari 4x4 Toyota Land Cruiser | Exterior Safari Setup | 960 x 540 | `/images/catalog/vehicles/jeep-exterior.webp` |
| `jeep` | Safari 4x4 Toyota Land Cruiser | Elevated Tiered Seating | 960 x 540 | `/images/catalog/vehicles/jeep-interior.webp` |
| `bus` | Luxury Mini Coach (28-Seater) | Exterior Profile | 960 x 540 | `/images/catalog/vehicles/coach-exterior.webp` |
| `train` | Sri Lanka Railways 1st Class | Observation Saloon | 960 x 540 | `/images/catalog/vehicles/scenic-train.webp` |

### E. Homepage Hero Banner & Gallery Showcase
| Surface | Placement | Required Dimensions | Format | Fallback Target |
|---|---|---|---|---|
| Homepage Hero Desktop | Hero Background Banner | 1920 x 1080 | WebP / AVIF (< 180 KB) | `/images/hero/hero-desktop.webp` |
| Homepage Hero Mobile | Hero Background (Portrait) | 1080 x 1920 | WebP / AVIF (< 120 KB) | `/images/hero/hero-mobile.webp` |
| Homepage Hero Video | Optional Background Loop | 1080p, 24fps, H.264/WebM (< 4 MB, muted, loop) | MP4/WebM | `/videos/hero-loop.mp4` |
| Showcase Gallery (`/gallery`)| 12 Curated Visuals | 1200 x 800 each | WebP / AVIF | `/images/gallery/item-01.webp` through `item-12.webp` |

---

## 3. Production Release Checklist for Media
1. [ ] High-resolution photographs captured / licensed with commercial rights for Sri Lanka tourism marketing.
2. [ ] Optimized to WebP format using `cwebp` or Sharp at quality 82-85.
3. [ ] Uploaded to private cloud bucket or placed under `public/images/catalog/`.
4. [ ] `src/data/catalog.ts` updated to reference `/images/catalog/...` local paths.
5. [ ] `APP_ENV=production node scripts/check-media-gate.mjs` returns `0` (clean pass).
