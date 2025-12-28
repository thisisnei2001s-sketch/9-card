import React from 'react';
import { motion } from 'framer-motion';
import type { Card as CardType } from '@shared/gameTypes';
import { getSuitSymbol, getSuitColor } from '@shared/gameLogic';

interface CardProps {
  card: CardType;
  selected?: boolean;
  onClick?: () => void;
  size?: 'xs' | 'small' | 'medium' | 'large';
  faceDown?: boolean;
  animationDelay?: number;
  animationType?: 'deal' | 'place' | 'none';
}

export function Card({ 
  card, 
  selected = false, 
  onClick, 
  size = 'large', 
  faceDown = false,
  animationDelay = 0,
  animationType = 'none'
}: CardProps) {
  const suitColor = getSuitColor(card.suit);
  const suitSymbol = getSuitSymbol(card.suit);
  
  const sizeClasses = {
    xs: 'w-[clamp(2.5rem,5vw,3.5rem)] h-[clamp(3.5rem,7vw,5rem)] text-[clamp(0.625rem,1.5vw,0.875rem)]',
    small: 'w-[clamp(3.5rem,7vw,4.5rem)] h-[clamp(5rem,10vw,6.5rem)] text-[clamp(0.75rem,2vw,1rem)]',
    medium: 'w-[clamp(4.5rem,9vw,5.5rem)] h-[clamp(6.5rem,12vw,8rem)] text-[clamp(0.875rem,2vw,1.125rem)]',
    large: 'w-[clamp(6rem,12vw,7rem)] h-[clamp(8.5rem,16vw,10rem)] text-[clamp(1.25rem,2.5vw,1.5rem)]'
  };

  const cornerSizes = {
    xs: 'text-[clamp(0.25rem,0.75vw,0.375rem)]',
    small: 'text-[clamp(0.5rem,1vw,0.625rem)]',
    medium: 'text-[clamp(0.625rem,1.25vw,0.75rem)]',
    large: 'text-[clamp(0.75rem,1.5vw,0.875rem)]'
  };

  const dealAnimation = {
    initial: { opacity: 0, y: -100, scale: 0.8 },
    animate: { opacity: 1, y: 0, scale: 1 },
    transition: { duration: 0.4, delay: animationDelay, ease: 'easeOut' }
  };

  const placeAnimation = {
    initial: { scale: 0.8, opacity: 0 },
    animate: { scale: 1, opacity: 1 },
    transition: { duration: 0.2, ease: 'easeOut' }
  };

  const noAnimation = {
    initial: {},
    animate: {},
    transition: {}
  };

  const animationProps = 
    animationType === 'deal' ? dealAnimation :
    animationType === 'place' ? placeAnimation : noAnimation;

  if (faceDown) {
    return (
      <motion.div 
        className={`${sizeClasses[size]} rounded-lg border-2 border-gray-400 bg-gradient-to-br from-blue-800 to-blue-900 shadow-lg flex items-center justify-center cursor-pointer`}
        onClick={onClick}
        whileHover={{ scale: 1.05 }}
        {...animationProps}
      >
        <div className="text-white opacity-30 text-4xl">♠</div>
      </motion.div>
    );
  }

  return (
    <motion.div 
      className={`
        ${sizeClasses[size]} 
        rounded-lg border-2 
        ${selected ? 'border-yellow-400 ring-4 ring-yellow-300 shadow-2xl' : 'border-gray-300 shadow-lg'}
        bg-white 
        cursor-pointer 
        flex flex-col justify-between p-1.5
        select-none
      `}
      onClick={onClick}
      initial={animationProps.initial}
      animate={{ 
        ...animationProps.animate as object,
        scale: selected ? 1.05 : 1
      }}
      transition={animationProps.transition}
      whileHover={{ y: -4, boxShadow: '0 20px 25px -5px rgb(0 0 0 / 0.1)' }}
      layout
    >
      <div className={`${cornerSizes[size]} font-bold ${suitColor === 'red' ? 'text-red-600' : 'text-gray-900'} leading-none`}>
        <div>{card.rank}</div>
        <div>{suitSymbol}</div>
      </div>
      
      <div className={`flex-1 flex items-center justify-center ${suitColor === 'red' ? 'text-red-600' : 'text-gray-900'}`}>
        <span className={`text-[clamp(1.5rem,${size === 'large' ? '10vw' : size === 'medium' ? '8vw' : '6vw'},3.75rem)]`}>
          {suitSymbol}
        </span>
      </div>
      
      <div className={`${cornerSizes[size]} font-bold ${suitColor === 'red' ? 'text-red-600' : 'text-gray-900'} self-end rotate-180 leading-none`}>
        <div>{card.rank}</div>
        <div>{suitSymbol}</div>
      </div>
    </motion.div>
  );
}

interface CardPlaceholderProps {
  size?: 'xs' | 'small' | 'medium' | 'large';
  label?: string;
}

export function CardPlaceholder({ size = 'large', label }: CardPlaceholderProps) {
  const sizeClasses = {
    xs: 'w-10 h-14',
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
