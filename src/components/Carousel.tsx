import React, { useState, useRef, useEffect, useCallback, memo } from "react";
import { CarouselCardItem, CarouselStep } from "../types/tour";
import { DEST } from "../data/catalog";
import { useIsMobile } from "../hooks/usePerf";

export interface CarouselProps<T extends CarouselCardItem = CarouselCardItem> {
  items?: T[];
  selectedItemId?: string | number;
  assignedItemIds?: (string | number)[];
  activeDayNumber?: number;
  carouselStep?: CarouselStep;
  isLocked?: boolean;
  onLockChange?: (locked: boolean) => void;
  isTourPaidLocked?: boolean;
  externalPaused?: boolean;
  playTik?: () => void;
  onActiveChange?: (item: T, index: number) => void;
  onAssignItem?: (item: T) => void;
  onMapClick?: (item: T) => void;
  onCardClick?: (item: T) => void;
}

/**
 * Modern, Effortless Safari & Service Selector
 * Displays curated options with transparent prices and 1-tap assignment.
 */
function CarouselInner<T extends CarouselCardItem = CarouselCardItem>({
  items = DEST as unknown as T[],
  selectedItemId,
  assignedItemIds = [],
  activeDayNumber = 1,
  carouselStep,
  isLocked = false,
  onLockChange,
  isTourPaidLocked = false,
  playTik,
  onActiveChange,
  onAssignItem,
  onMapClick,
  onCardClick,
}: CarouselProps<T>) {
  const [activeIdx, setActiveIdx] = useState(0);
  const mob = useIsMobile();
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

  // Sync activeIdx when selectedItemId changes
  useEffect(() => {
    if (selectedItemId !== undefined) {
      const foundIdx = items.findIndex((it) => it.id === selectedItemId);
      if (foundIdx >= 0) {
        setActiveIdx(foundIdx);
        scrollToIndex(foundIdx);
      }
    }
  }, [selectedItemId, items]);

  const scrollToIndex = useCallback((index: number) => {
    if (!scrollContainerRef.current) return;
    const container = scrollContainerRef.current;
    const cardEl = container.children[index] as HTMLElement | undefined;
    if (cardEl) {
      const scrollLeft =
        cardEl.offsetLeft - container.offsetWidth / 2 + cardEl.offsetWidth / 2;
      container.scrollTo({
        left: Math.max(0, scrollLeft),
        behavior: "smooth",
      });
    }
  }, []);

  const handleSelectCard = useCallback(
    (item: T, index: number) => {
      setActiveIdx(index);
      if (onActiveChange) {
        onActiveChange(item, index);
      }
      if (playTik) playTik();
      scrollToIndex(index);
    },
    [onActiveChange, playTik, scrollToIndex]
  );

  const handleAssign = useCallback(
    (item: T, e: React.MouseEvent) => {
      e.stopPropagation();
      if (isTourPaidLocked) return;
      if (onLockChange) onLockChange(true);
      if (onAssignItem) {
        onAssignItem(item);
      }
      if (playTik) playTik();
    },
    [isTourPaidLocked, onLockChange, onAssignItem, playTik]
  );

  const handlePrev = useCallback(() => {
    const nextIdx = Math.max(0, activeIdx - 1);
    if (nextIdx !== activeIdx) {
      const nextItem = items[nextIdx];
      handleSelectCard(nextItem, nextIdx);
    }
  }, [activeIdx, items, handleSelectCard]);

  const handleNext = useCallback(() => {
    const nextIdx = Math.min(items.length - 1, activeIdx + 1);
    if (nextIdx !== activeIdx) {
      const nextItem = items[nextIdx];
      handleSelectCard(nextItem, nextIdx);
    }
  }, [activeIdx, items, handleSelectCard]);

  const stepLabel =
    carouselStep === "DESTINATION"
      ? "Select Destination"
      : carouselStep === "ATTRACTIONS"
      ? "Select Safari & Activities"
      : carouselStep === "TRANSPORT"
      ? "Select Private Vehicle"
      : "Select Boutique Lodge & Dining";

  return (
    <div className="relative w-full max-w-7xl mx-auto px-4 md:px-8 py-2">
      {/* Step header indicator */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold tracking-wider text-safari-gold uppercase">
            Day {activeDayNumber} : {stepLabel}
          </span>
          <span className="text-xs text-safari-goldLight/60">
            ({items.length} options available)
          </span>
        </div>

        {/* Carousel Prev/Next Buttons */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handlePrev}
            disabled={activeIdx === 0}
            className={`w-9 h-9 rounded-full flex items-center justify-center border transition-all ${
              activeIdx === 0
                ? "border-white/10 text-white/30 cursor-not-allowed bg-transparent"
                : "border-safari-border text-safari-gold hover:bg-safari-gold/15 bg-safari-dark/60"
            }`}
            aria-label="Previous option"
          >
            ‹
          </button>
          <span className="text-xs font-medium text-safari-goldLight/80 px-1 tabular-nums">
            {activeIdx + 1} / {items.length}
          </span>
          <button
            type="button"
            onClick={handleNext}
            disabled={activeIdx === items.length - 1}
            className={`w-9 h-9 rounded-full flex items-center justify-center border transition-all ${
              activeIdx === items.length - 1
                ? "border-white/10 text-white/30 cursor-not-allowed bg-transparent"
                : "border-safari-border text-safari-gold hover:bg-safari-gold/15 bg-safari-dark/60"
            }`}
            aria-label="Next option"
          >
            ›
          </button>
        </div>
      </div>

      {/* Horizontal Scrollable Card Track */}
      <div
        ref={scrollContainerRef}
        className="flex gap-4 md:gap-6 overflow-x-auto pb-4 pt-1 snap-x snap-mandatory scroll-smooth no-scrollbar"
        style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
      >
        {items.map((item, idx) => {
          const isSelected = selectedItemId !== undefined && item.id === selectedItemId;
          const isAssigned = isSelected || assignedItemIds.includes(item.id);
          const isActive = idx === activeIdx;

          return (
            <div
              key={item.id}
              onClick={() => handleSelectCard(item, idx)}
              className={`flex-shrink-0 snap-center transition-all duration-300 cursor-pointer rounded-2xl overflow-hidden flex flex-col ${
                mob ? "w-[280px]" : "w-[320px]"
              } ${
                isAssigned
                  ? "ring-2 ring-safari-gold shadow-lg shadow-safari-gold/15 bg-safari-card"
                  : isActive
                  ? "ring-1 ring-safari-gold/50 bg-safari-card/95"
                  : "border border-safari-border/60 hover:border-safari-gold/40 bg-safari-card/70"
              }`}
            >
              {/* Card Image Cover */}
              <div className="relative h-48 md:h-52 w-full overflow-hidden bg-safari-dark/60">
                <img
                  src={item.img}
                  alt={item.n}
                  loading={idx < 3 ? "eager" : "lazy"}
                  className="w-full h-full object-cover transition-transform duration-500 hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-safari-dark via-safari-dark/40 to-transparent pointer-events-none" />

                {/* Top Badge: Category & Emoji */}
                <div className="absolute top-3 left-3 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-safari-dark/80 backdrop-blur-md border border-safari-border/40 text-[11px] font-semibold text-white">
                  <span>{item.e}</span>
                  <span>{item.tag}</span>
                </div>

                {/* Top Right: Price tag or status */}
                {item.priceLabel && (
                  <div className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-safari-dark/80 backdrop-blur-md border border-safari-gold/40 text-[11px] font-bold text-safari-gold tabular-nums">
                    {item.priceLabel}
                  </div>
                )}

                {/* Assigned indicator badge */}
                {isAssigned && (
                  <div className="absolute bottom-3 right-3 px-2.5 py-1 rounded-full bg-safari-gold text-safari-dark text-[10.5px] font-bold shadow-md flex items-center gap-1">
                    <span>✓</span>
                    <span>Selected</span>
                  </div>
                )}

                {/* Card Title on Image */}
                <div className="absolute bottom-3 left-3 right-16">
                  <h3 className="text-lg md:text-xl font-bold text-white leading-tight drop-shadow-md truncate">
                    {item.n}
                  </h3>
                </div>
              </div>

              {/* Card Body */}
              <div className="p-4 flex-1 flex flex-col justify-between gap-3 bg-safari-card">
                <p className="text-xs text-safari-goldLight/80 leading-relaxed line-clamp-2">
                  {item.d}
                </p>

                {/* Actions Row */}
                <div className="flex items-center gap-2 pt-2 border-t border-safari-border/30 mt-auto">
                  {/* Primary Selection Action */}
                  {isTourPaidLocked ? (
                    <div className="flex-1 py-2 text-center rounded-full bg-white/5 border border-safari-border/30 text-xs text-white/50 font-semibold">
                      Locked
                    </div>
                  ) : isAssigned ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (onCardClick) onCardClick(item);
                      }}
                      className="flex-1 py-2 px-3 rounded-full bg-safari-gold/20 border border-safari-gold text-safari-gold text-xs font-semibold hover:bg-safari-gold/30 transition-colors flex items-center justify-center gap-1.5"
                    >
                      <span>✓ In Tour</span>
                      <span className="text-[10px] text-safari-goldLight/70">· Options</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={(e) => handleAssign(item, e)}
                      className="flex-1 py-2 px-3 rounded-full bg-safari-gold text-safari-dark text-xs font-bold hover:bg-safari-goldLight transition-colors shadow-md shadow-safari-gold/20"
                    >
                      + Add to Day {activeDayNumber}
                    </button>
                  )}

                  {/* Secondary Details Action */}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (onCardClick) onCardClick(item);
                    }}
                    title="View full details and photos"
                    className="p-2 rounded-full border border-safari-border/60 text-safari-goldLight hover:text-white hover:border-safari-gold/50 transition-colors text-xs flex items-center justify-center w-8 h-8 flex-shrink-0"
                    aria-label={`Details for ${item.n}`}
                  >
                    ℹ
                  </button>

                  {/* Map Pin Action (if coordinates available) */}
                  {typeof (item as any).lat === "number" && onMapClick && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onMapClick(item);
                      }}
                      title="View location on map"
                      className="p-2 rounded-full border border-safari-border/60 text-safari-goldLight hover:text-safari-gold hover:border-safari-gold/50 transition-colors text-xs flex items-center justify-center w-8 h-8 flex-shrink-0"
                      aria-label={`Map location for ${item.n}`}
                    >
                      📍
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Progress Dots Indicator */}
      <div className="flex justify-center items-center gap-1.5 mt-3">
        {items.map((item, idx) => {
          const isSelected = selectedItemId !== undefined && item.id === selectedItemId;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelectCard(item, idx)}
              className={`h-1.5 rounded-full transition-all duration-300 ${
                idx === activeIdx
                  ? "w-6 bg-safari-gold"
                  : isSelected
                  ? "w-2 bg-safari-gold/60"
                  : "w-1.5 bg-white/20 hover:bg-white/40"
              }`}
              aria-label={`Go to slide ${idx + 1}`}
            />
          );
        })}
      </div>
    </div>
  );
}

export const Carousel = memo(CarouselInner) as typeof CarouselInner;
export default Carousel;
