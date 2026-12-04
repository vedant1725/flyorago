import React, { useState, useEffect } from 'react';

const HERO_IMAGES = [
  {
    src: '/images/hero-mob-traveler.jpg',
    alt: 'Verified Flyorago international traveler at airport terminal',
  },
  {
    src: '/images/hero-mob-flight.jpg',
    alt: 'Flyorago global air corridor flight above clouds',
  },
  {
    src: '/images/hero-mob-handover.jpg',
    alt: 'Safe peer-to-peer package handover in arrival lounge',
  },
];

const MobileHeroShowcase: React.FC = () => {
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % HERO_IMAGES.length);
    }, 3500);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="lg:hidden relative w-full max-w-[380px] mx-auto px-5 mt-2 pb-10 z-20">
      <div className="relative w-full aspect-[4/5] rounded-[28px] overflow-hidden shadow-[0_20px_50px_rgba(10,22,40,0.12)] bg-slate-100">
        {HERO_IMAGES.map((item, idx) => {
          const isActive = idx === activeIndex;
          return (
            <img
              key={item.src}
              src={item.src}
              alt={item.alt}
              loading={idx === 0 ? 'eager' : 'lazy'}
              decoding="async"
              className={`absolute inset-0 w-full h-full object-cover object-center transition-all duration-1000 ease-in-out ${
                isActive
                  ? 'opacity-100 scale-105'
                  : 'opacity-0 scale-100 pointer-events-none'
              }`}
            />
          );
        })}
      </div>
    </div>
  );
};

export default MobileHeroShowcase;
