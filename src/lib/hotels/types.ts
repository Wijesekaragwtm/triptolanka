export type HotelTier = "BOUTIQUE_HERITAGE" | "ECO_LUXURY" | "CLASSIC_COMFORT";

export interface HotelRoomType {
  id: string;
  name: string;
  extraRateUsd: number;
  maxAdults: number;
  maxChildren: number;
}

export interface HotelMealPlanOption {
  id: "bb" | "hb" | "fb" | "none";
  label: string;
  pricePerAdultUsd: number;
  pricePerChildUsd: number;
}

export interface DestinationHotel {
  id: string;
  destinationId: string;
  name: string;
  starRating: number;
  tier: HotelTier;
  tierLabel: string;
  baseRateUsd: number; // Double room per night
  description: string;
  features: string[];
  roomTypes: HotelRoomType[];
  mealPlans: HotelMealPlanOption[];
}
