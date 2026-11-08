import { DynamicVehicle } from "./types";

/**
 * DEV_ONLY in-memory fallback vehicle fleet store used when PostgreSQL is offline in local dev or unit tests.
 */
export const INITIAL_DYNAMIC_VEHICLES: DynamicVehicle[] = [
  {
    id: "veh-hiace-01",
    name: "Toyota HiAce Super GL Luxury",
    vehicle_type: "van",
    category_label: "Luxury Passenger Van",
    max_passengers: 7, // Configurable seats for tourists
    max_luggage: 5,
    max_cabin_bags: 5,
    plate_number: "WP NC-4819",
    driver_name: "Priyantha Silva",
    driver_phone: "+94 77 009 0077",
    sltda_license_no: "SLTDA/CG/2024/0912",
    insurance_expiry_date: "2027-08-31",
    is_active: true,
    owner_user_id: "owner-v1",
    owner_name: "Lanka Chauffeur & Fleet Co.",
    features: ["Dual A/C", "WiFi Hotspot", "Reclining Leather Seats", "Cool Box"],
    daily_rate_usd: 95,
  },
  {
    id: "veh-prius-02",
    name: "Toyota Prius Premium Hybrid",
    vehicle_type: "car",
    category_label: "Sedan / Car",
    max_passengers: 3, // Configurable seats for tourists
    max_luggage: 2,
    max_cabin_bags: 2,
    plate_number: "WP CAA-1290",
    driver_name: "Kasun Jayawardena",
    driver_phone: "+94 71 884 1122",
    sltda_license_no: "SLTDA/CG/2023/1842",
    insurance_expiry_date: "2027-05-15",
    is_active: true,
    owner_user_id: "owner-v1",
    owner_name: "Lanka Chauffeur & Fleet Co.",
    features: ["Climate Control", "Bluetooth Audio", "USB Charging"],
    daily_rate_usd: 70,
  },
  {
    id: "veh-coaster-03",
    name: "Toyota Coaster Executive Mini-Coach",
    vehicle_type: "minibus",
    category_label: "Tourist Minibus",
    max_passengers: 14, // Configurable seats for tourists
    max_luggage: 12,
    max_cabin_bags: 10,
    plate_number: "WP NA-9904",
    driver_name: "Sunil Wickramasinghe",
    driver_phone: "+94 77 345 6789",
    sltda_license_no: "SLTDA/CG/2022/0451",
    insurance_expiry_date: "2027-11-30",
    is_active: true,
    owner_user_id: "owner-v2",
    owner_name: "Ceylon Vista Coaches",
    features: ["PA Microphone System", "High-Deck Panoramic Windows", "Luggage Boot", "A/C"],
    daily_rate_usd: 155,
  },
  {
    id: "veh-jeep-04",
    name: "Toyota Land Cruiser 70-Series 4x4",
    vehicle_type: "jeep",
    category_label: "4x4 Safari Vehicle",
    max_passengers: 6, // Configurable seats for tourists
    max_luggage: 3,
    max_cabin_bags: 4,
    plate_number: "SP JE-5521",
    driver_name: "Dinesh Ranatunga",
    driver_phone: "+94 76 123 9876",
    sltda_license_no: "DWC/SAF/2024/0088",
    insurance_expiry_date: "2027-04-20",
    is_active: true,
    owner_user_id: "owner-v3",
    owner_name: "Ruhuna Safari Trackers",
    features: ["Open Canopy", "Tiered Elevated Seating", "Heavy Duty Suspension", "Binoculars"],
    daily_rate_usd: 120,
  },
  {
    id: "veh-bus-05",
    name: "Yutong Luxury 33-Seater Touring Coach",
    vehicle_type: "bus",
    category_label: "Large Tourist Coach",
    max_passengers: 32, // Configurable seats for tourists
    max_luggage: 30,
    max_cabin_bags: 30,
    plate_number: "WP ND-3011",
    driver_name: "Ananda Perera",
    driver_phone: "+94 71 556 7788",
    sltda_license_no: "SLTDA/CG/2021/0112",
    insurance_expiry_date: "2027-12-10",
    is_active: true,
    owner_user_id: "owner-v2",
    owner_name: "Ceylon Vista Coaches",
    features: ["Onboard Restroom", "Reclining Seats", "Overhead Racks", "Dual TV Screens"],
    daily_rate_usd: 240,
  },
];

// In-memory runtime cache for server/client operations
let vehicleInventory: DynamicVehicle[] = [...INITIAL_DYNAMIC_VEHICLES];

export function getDynamicVehicles(): DynamicVehicle[] {
  return vehicleInventory;
}

export function getDynamicVehicleById(id: string): DynamicVehicle | undefined {
  return vehicleInventory.find((v) => v.id === id);
}

export function getDynamicVehiclesByOwner(ownerId: string): DynamicVehicle[] {
  return vehicleInventory.filter((v) => v.owner_user_id === ownerId);
}

export function upsertDynamicVehicle(vehicle: DynamicVehicle): DynamicVehicle {
  const index = vehicleInventory.findIndex((v) => v.id === vehicle.id);
  if (index >= 0) {
    vehicleInventory[index] = { ...vehicle };
  } else {
    vehicleInventory.push({ ...vehicle });
  }
  return vehicle;
}

export function deleteDynamicVehicle(id: string): boolean {
  const initialLength = vehicleInventory.length;
  vehicleInventory = vehicleInventory.filter((v) => v.id !== id);
  return vehicleInventory.length < initialLength;
}
