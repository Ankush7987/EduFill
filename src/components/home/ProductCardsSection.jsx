import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { productCards, toneMap } from '../../data/homeData';

export default function ProductCardsSection({ onGoToProduct }) {
  const navigate = useNavigate();

  const isBookSlotCard = (card) => {
    const title = String(card?.title || '').toLowerCase();
    const route = String(card?.route || '').toLowerCase();

    return (
      (title.includes('book') && title.includes('slot')) ||
      route.includes('book-slot') ||
      route.includes('slot-booking')
    );
  };

  const handleCardOpen = (card) => {
    if (isBookSlotCard(card)) {
      navigate('/book-slot');
      return;
    }

    if (typeof onGoToProduct === 'function') {
      onGoToProduct(card.route);
      return;
    }

    if (card?.route) {
      navigate(card.route);
    }
  };

  return (
    <section
      id="slot-booking"
      className="max-w-[1400px] mx-auto px-4 md:px-8 py-8 sm:py-12 md:py-16"
    >
      <div className="flex items-center justify-center gap-4 mb-6 sm:mb-10">
        <div className="hidden sm:block h-px bg-gradient-to-r from-transparent to-emerald-300 w-32" />
        <h2 className="text-xl sm:text-2xl md:text-3xl font-black text-gray-950 text-center leading-tight">
          Everything You Need, All in One Place
        </h2>
        <div className="hidden sm:block h-px bg-gradient-to-r from-emerald-300 to-transparent w-32" />
      </div>

      {/* Mobile: clean 2-col grid with full-width featured top card. Desktop: 5-col grid */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-2 xl:grid-cols-5 sm:gap-4">
        {productCards.map((card, index) => {
          const tone = toneMap[card.tone];
          const opensBookSlot = isBookSlotCard(card);
          const isFeaturedMobile = index === 0;

          return (
            <article
              key={card.title}
              onClick={() => handleCardOpen(card)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleCardOpen(card);
                }
              }}
              className={`relative cursor-pointer rounded-[1.35rem] sm:rounded-[1.7rem] border shadow-sm hover:shadow-xl transition-all duration-300 flex ${
                isFeaturedMobile
                  ? 'col-span-2 sm:col-span-1 flex-row sm:flex-col items-center sm:text-center gap-4 sm:gap-0 p-4 sm:p-6 min-h-0 sm:min-h-[285px]'
                  : 'flex-col items-center text-center p-4 sm:p-6 min-h-[210px] sm:min-h-[285px]'
              } ${tone.card}`}
            >
              {card.tag && (
                <span className={`absolute top-3 right-3 sm:top-4 sm:right-4 text-[9px] font-black uppercase px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-full ${tone.badge}`}>
                  {card.tag}
                </span>
              )}

              <div
                className={`rounded-2xl sm:rounded-full ${tone.icon} flex items-center justify-center shrink-0 shadow-sm ${
                  isFeaturedMobile
                    ? 'w-14 h-14 sm:w-24 sm:h-24 sm:mb-5'
                    : 'w-14 h-14 sm:w-24 sm:h-24 mb-3 sm:mb-5'
                }`}
              >
                {card.icon}
              </div>

              <div className={`flex flex-col flex-1 min-w-0 ${isFeaturedMobile ? 'items-start text-left sm:items-center sm:text-center' : 'items-center text-center'}`}>
                <h3 className={`text-sm sm:text-lg font-black mb-1 sm:mb-3 leading-snug ${tone.title}`}>
                  {card.title}
                </h3>
                <p className="text-[11px] sm:text-xs text-gray-600 font-medium leading-relaxed mb-3 sm:mb-6 flex-1 line-clamp-3">
                  {card.desc}
                </p>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleCardOpen(card);
                  }}
                  className={`rounded-full text-white flex items-center justify-center gap-1.5 shadow-md transition-transform active:scale-95 hover:scale-105 text-xs font-black px-3.5 py-2 sm:w-11 sm:h-11 sm:p-0 ${tone.button}`}
                  aria-label={opensBookSlot ? 'Open Book Your Slot page' : `Open ${card.title}`}
                  title={opensBookSlot ? 'Book Your Slot' : card.title}
                >
                  <span className="sm:hidden">Open</span>
                  <ArrowRight size={15} />
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
