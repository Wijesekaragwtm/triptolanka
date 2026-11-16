import { create, StateCreator } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { DestinationStop, SelectedAttractionPackage } from "@/lib/route-engine";

export interface BuilderStop {
  destination: DestinationStop;
  packages: SelectedAttractionPackage[];
  hotelId?: string;
  roomTypeId?: string;
  roomQty: number;
  mealPlan: "bb" | "hb" | "fb" | "none";
  vehicleType?: "car" | "van" | "jeep" | "bus" | "minibus" | "coach" | "train" | "own";
  vehicleQty: number;
}

export interface BuilderState {
  // Step 1: Travelers & Logistics
  adults: number;
  children: number;
  childAges: number[];
  infants: number;
  residencyTier: "FOREIGN" | "SAARC" | "LOCAL_NIC";
  startDate: string;
  pickupMode: "BIA_AIRPORT" | "LOCAL_HOTEL";
  dropoffMode: "BIA_AIRPORT" | "LOCAL_HOTEL";

  // Step 2-4: Itinerary Stops
  stops: BuilderStop[];
  useWholeTourVehicle: boolean;
  wholeTourVehicleType: "car" | "van" | "jeep" | "bus" | "minibus" | "coach" | "train" | "own";
  wholeTourVehicleQty: number;

  // Selected Currency
  currency: string;

  // Actions
  setTravelers: (adults: number, children: number, childAges: number[], infants: number) => void;
  setResidencyTier: (tier: "FOREIGN" | "SAARC" | "LOCAL_NIC") => void;
  setStartDate: (date: string) => void;
  addStop: (destination: DestinationStop) => void;
  removeStop: (destinationId: string) => void;
  togglePackage: (destinationId: string, pkg: SelectedAttractionPackage) => void;
  setStopHotel: (destinationId: string, hotelId: string, roomTypeId: string, roomQty: number, mealPlan: "bb" | "hb" | "fb" | "none") => void;
  setCurrency: (code: string) => void;
  setUseWholeTourVehicle: (use: boolean) => void;
  setWholeTourVehicle: (type: "car" | "van" | "jeep" | "bus" | "minibus" | "coach" | "train" | "own", qty?: number) => void;
  setLegVehicle: (destinationId: string, vehicleType: "car" | "van" | "jeep" | "bus" | "minibus" | "coach" | "train" | "own", vehicleQty?: number) => void;
  resetBuilder: () => void;
}

const DEFAULT_STATE = {
  adults: 2,
  children: 0,
  childAges: [],
  infants: 0,
  residencyTier: "FOREIGN" as const,
  startDate: "2026-12-01",
  pickupMode: "BIA_AIRPORT" as const,
  dropoffMode: "BIA_AIRPORT" as const,
  stops: [],
  useWholeTourVehicle: true,
  wholeTourVehicleType: "van" as const,
  wholeTourVehicleQty: 1,
  currency: "USD",
};

export const useBuilderStore = create<BuilderState>()(
  (typeof window === "undefined"
    ? ((config: StateCreator<BuilderState>) => config) as unknown as typeof persist
    : persist)(
    (set) => ({
      ...DEFAULT_STATE,

      setTravelers: (adults, children, childAges, infants) =>
        set({ adults, children, childAges, infants }),

      setResidencyTier: (residencyTier) => set({ residencyTier }),

      setStartDate: (startDate) => set({ startDate }),

      addStop: (destination) =>
        set((state) => {
          if (state.stops.some((s) => s.destination.id === destination.id)) {
            return state;
          }
          const newStop: BuilderStop = {
            destination,
            packages: [],
            roomQty: 1,
            mealPlan: "bb",
            vehicleQty: 1,
          };
          return { stops: [...state.stops, newStop] };
        }),

      removeStop: (destinationId) =>
        set((state) => ({
          stops: state.stops.filter((s) => s.destination.id !== destinationId),
        })),

      togglePackage: (destinationId, pkg) =>
        set((state) => ({
          stops: state.stops.map((s) => {
            if (s.destination.id !== destinationId) return s;
            const exists = s.packages.some((p) => p.packageId === pkg.packageId);
            const packages = exists
              ? s.packages.filter((p) => p.packageId !== pkg.packageId)
              : [...s.packages, pkg];
            return { ...s, packages };
          }),
        })),

      setStopHotel: (destinationId, hotelId, roomTypeId, roomQty, mealPlan) =>
        set((state) => ({
          stops: state.stops.map((s) => {
            if (s.destination.id !== destinationId) return s;
            return { ...s, hotelId, roomTypeId, roomQty, mealPlan };
          }),
        })),

      setCurrency: (currency) => set({ currency }),

      setUseWholeTourVehicle: (useWholeTourVehicle) => set({ useWholeTourVehicle }),

      setWholeTourVehicle: (wholeTourVehicleType, qty) =>
        set((state) => ({
          wholeTourVehicleType,
          wholeTourVehicleQty: qty !== undefined ? qty : state.wholeTourVehicleQty,
        })),

      setLegVehicle: (destinationId, vehicleType, vehicleQty) =>
        set((state) => ({
          stops: state.stops.map((s) => {
            if (s.destination.id !== destinationId) return s;
            return {
              ...s,
              vehicleType,
              vehicleQty: vehicleQty !== undefined ? vehicleQty : s.vehicleQty,
            };
          }),
        })),

      resetBuilder: () => set(DEFAULT_STATE),
    }),
    {
      name: "tl_builder_state",
      storage: createJSONStorage(() => sessionStorage),
    }
  )
);

