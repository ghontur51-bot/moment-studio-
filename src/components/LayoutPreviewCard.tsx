import React from 'react';
import { LayoutDefinition } from '../../shared/types';

interface LayoutPreviewCardProps {
  layout: LayoutDefinition;
  compact?: boolean;
}

export const LayoutPreviewCard: React.FC<LayoutPreviewCardProps> = ({ layout, compact = false }) => {
  const isDarkPaper = layout.paperColor.startsWith('#1');

  return (
    <div
      className="relative mx-auto overflow-hidden border transition-transform duration-200"
      style={{
        backgroundColor: layout.paperColor,
        borderColor: isDarkPaper ? 'rgba(255,255,255,0.14)' : 'rgba(74, 52, 54, 0.14)',
        aspectRatio: `${layout.canvasWidth} / ${layout.canvasHeight}`,
        height: compact ? '120px' : '168px',
        borderRadius: '4px',
        boxShadow: '0 4px 16px rgba(43, 35, 36, 0.08)',
      }}
    >
      {/* Film sprocket holes for Classic Vintage Film */}
      {layout.id === 'classic-vintage-film' && (
        <>
          <div className="absolute left-[4%] top-[4%] bottom-[4%] w-[4.5%] flex flex-col justify-between py-1">
            {Array.from({ length: 10 }).map((_, idx) => (
              <div key={idx} className="w-full h-[5%] rounded-[1px] bg-[#FAF5F5]/90" />
            ))}
          </div>
          <div className="absolute right-[4%] top-[4%] bottom-[4%] w-[4.5%] flex flex-col justify-between py-1">
            {Array.from({ length: 10 }).map((_, idx) => (
              <div key={idx} className="w-full h-[5%] rounded-[1px] bg-[#FAF5F5]/90" />
            ))}
          </div>
        </>
      )}

      {/* Newspaper Masthead */}
      {layout.id === 'vintage-newspaper' && (
        <div
          className="absolute left-[8%] right-[8%] top-[5%] text-center border-b pb-[3%]"
          style={{ borderColor: layout.inkColor }}
        >
          <div
            className="font-serif-editorial font-bold tracking-wider uppercase leading-none"
            style={{ color: layout.inkColor, fontSize: compact ? '6px' : '8px' }}
          >
            THE WEDDING TIMES
          </div>
        </div>
      )}

      {/* Photo Slots */}
      {layout.slots.map((slot, idx) => (
        <div
          key={idx}
          className="absolute overflow-hidden"
          style={{
            left: `${slot.x * 100}%`,
            top: `${slot.y * 100}%`,
            width: `${slot.w * 100}%`,
            height: `${slot.h * 100}%`,
            transform: slot.rotationDeg ? `rotate(${slot.rotationDeg}deg)` : undefined,
            backgroundColor: isDarkPaper ? '#322C2A' : '#E7DADA',
            border:
              layout.id === 'retro-polaroid' || layout.id === 'pinterest-scrapbook'
                ? '2px solid #FFFDFD'
                : `1px solid ${isDarkPaper ? 'rgba(255,255,255,0.16)' : 'rgba(74,52,54,0.14)'}`,
            boxShadow:
              layout.id === 'retro-polaroid' || layout.id === 'pinterest-scrapbook'
                ? '0 2px 6px rgba(43,35,36,0.14)'
                : undefined,
          }}
        >
          {/* Subtle architectural tonal interior */}
          <div
            className="w-full h-full"
            style={{
              background:
                layout.filterStyle === 'silver-gelatin' || layout.filterStyle === 'newsprint-bw'
                  ? 'linear-gradient(145deg, #D8D4D2 0%, #B4AEAC 100%)'
                  : layout.filterStyle === 'rose-halation'
                    ? 'linear-gradient(145deg, #EAD8DA 0%, #D5B6BA 100%)'
                    : 'linear-gradient(145deg, #EAE0DC 0%, #D3C1BC 100%)',
            }}
          />
          {layout.id === 'vintage-contact-sheet' && idx === 1 && (
            <div
              className="absolute inset-0 border-2"
              style={{ borderColor: layout.accentColor }}
            />
          )}
          {layout.id === 'date-stamp' && (
            <span
              className="absolute bottom-[6%] right-[6%] font-mono-tabular leading-none"
              style={{ color: '#FF8A2B', fontSize: compact ? '4px' : '5px' }}
            >
              &apos;26 12 06
            </span>
          )}
        </div>
      ))}

      {/* Footer editorial bar */}
      <div
        className="absolute bottom-[3.5%] left-[10%] right-[10%] text-center font-serif-editorial truncate"
        style={{
          color: layout.inkColor,
          fontSize: compact ? '5px' : '7px',
        }}
      >
        {layout.id === 'vintage-contact-sheet' ? '01A · 02A · 03A · 04A' : 'Clara & Julian'}
      </div>
    </div>
  );
};
