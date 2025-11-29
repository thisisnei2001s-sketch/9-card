import React from 'react';
import type { Card as CardType } from '@shared/gameTypes';
import { getSuitSymbol, getSuitColor } from '@shared/gameLogic';

interface CardProps {
  card: CardType;
  selected?: boolean;
  onClick?: () => void;
  size?: 'small' | 'medium' | 'large';
  faceDown?: boolean;
}

export function Card({ card, selected = false, onClick, size = 'large', faceDown = false }: CardProps) {
  const suitColor = getSuitColor(card.suit);
  const suitSymbol = getSuitSymbol(card.suit);
  
  const sizeClasses = {
    small: 'w-14 h-20 text-sm',
    medium: 'w-20 h-28 text-lg',
    large: 'w-28 h-40 text-2xl'
  };

  const cornerSizes = {
    small: 'text-xs',
    medium: 'text-sm',
    large: 'text-lg'
  };

  if (faceDown) {
    return (
      <div 
        className={`${sizeClasses[size]} rounded-lg border-2 border-gray-400 bg-gradient-to-br from-blue-800 to-blue-900 shadow-lg flex items-center justify-center cursor-pointer transition-transform hover:scale-105`}
        onClick={onClick}
      >
        <div className="text-white opacity-30 text-4xl">♠</div>
      </div>
    );
  }

  return (
    <div 
      className={`
        ${sizeClasses[size]} 
        rounded-lg border-2 
        ${selected ? 'border-yellow-400 ring-4 ring-yellow-300 shadow-2xl scale-105' : 'border-gray-300 shadow-lg'}
        bg-white 
        cursor-pointer 
        transition-all duration-200 
        hover:shadow-xl hover:-translate-y-1
        flex flex-col justify-between p-1.5
        select-none
      `}
      onClick={onClick}
    >
      <div className={`${cornerSizes[size]} font-bold ${suitColor === 'red' ? 'text-red-600' : 'text-gray-900'}`}>
        <div>{card.rank}</div>
        <div>{suitSymbol}</div>
      </div>
      
      <div className={`flex-1 flex items-center justify-center ${suitColor === 'red' ? 'text-red-600' : 'text-gray-900'}`}>
        <span className={size === 'large' ? 'text-5xl' : size === 'medium' ? 'text-3xl' : 'text-xl'}>
          {suitSymbol}
        </span>
      </div>
      
      <div className={`${cornerSizes[size]} font-bold ${suitColor === 'red' ? 'text-red-600' : 'text-gray-900'} self-end rotate-180`}>
        <div>{card.rank}</div>
        <div>{suitSymbol}</div>
      </div>
    </div>
  );
}

interface CardPlaceholderProps {
  size?: 'small' | 'medium' | 'large';
  label?: string;
}

export function CardPlaceholder({ size = 'large', label }: CardPlaceholderProps) {
  const sizeClasses = {
    small: 'w-14 h-20',
    medium: 'w-20 h-28',
    large: 'w-28 h-40'
  };

  return (
    <div 
      className={`
        ${sizeClasses[size]} 
        rounded-lg border-2 border-dashed border-gray-400
        bg-gray-100
        flex items-center justify-center
        text-gray-400 text-sm text-center
      `}
    >
      {label || '+'}
    </div>
  );
}
