export type VehicleType = "car" | "van" | "jeep" | "minibus" | "bus" | "coach";

export interface DynamicVehicle {
  id: string;
  name: string;
  vehicle_type: VehicleType;
  category_label: string;
  max_passengers: number; // Configurable tourist seats
  max_luggage: number; // Large suitcases
  max_cabin_bags: number; // Small/cabin bags
  plate_number: string;
  driver_name: string;
  driver_phone: string;
  sltda_license_no: string;
  insurance_expiry_date: string;
  is_active: boolean;
  owner_user_id: string;
  owner_name: string;
  features: string[];
  daily_rate_usd: number;
}
