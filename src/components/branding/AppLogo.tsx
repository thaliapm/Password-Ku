import React from 'react';
import { useTheme } from '../../themes/ThemeProvider';

interface AppLogoProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export const AppLogo: React.FC<AppLogoProps> = ({ size = 'md', className = '' }) => {
  const { appearance } = useTheme();
  const dimensions =
    size === 'sm' ? 'w-8 h-8' : size === 'lg' ? 'w-14 h-14' : 'w-10 h-10';

  if (appearance.style === 'feminine') {
    // Heart & Shield Emblem (BP-PATCH-002 Sec 5)
    return (
      <div
        className={`${dimensions} inline-flex items-center justify-center rounded-2xl shrink-0 ${className}`}
        style={{
          background: 'linear-gradient(135deg, var(--accent-primary), var(--accent-highlight))',
          color: 'var(--accent-primary-text)',
        }}
        aria-hidden="true"
      >
        <svg
          viewBox="0 0 32 32"
          fill="none"
          className="w-[62%] h-[62%]"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M16 3L5.5 7.4V14.8C5.5 21.8 10 27.6 16 29.5C22 27.6 26.5 21.8 26.5 14.8V7.4L16 3Z"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          <path
            d="M16 21.2C16 21.2 11 18.1 11 14.5C11 12.8 12.3 11.5 13.8 11.5C14.8 11.5 15.6 12.1 16 12.9C16.4 12.1 17.2 11.5 18.2 11.5C19.7 11.5 21 12.8 21 14.5C21 18.1 16 21.2 16 21.2Z"
            fill="currentColor"
          />
        </svg>
      </div>
    );
  }

  // Classic Style: Lock & Shield Emblem
  return (
    <div
      className={`${dimensions} inline-flex items-center justify-center rounded-xl shrink-0 ${className}`}
      style={{
        backgroundColor: 'var(--accent-primary)',
        color: 'var(--accent-primary-text)',
      }}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 32 32"
        fill="none"
        className="w-[62%] h-[62%]"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          d="M16 3L5.5 7.4V14.8C5.5 21.8 10 27.6 16 29.5C22 27.6 26.5 21.8 26.5 14.8V7.4L16 3Z"
          stroke="currentColor"
          strokeWidth="2.1"
          strokeLinejoin="round"
        />
        <rect
          x="12"
          y="14.5"
          width="8"
          height="6"
          rx="1.2"
          fill="currentColor"
        />
        <path
          d="M13.5 14.5V12.5C13.5 11.12 14.62 10 16 10C17.38 10 18.5 11.12 18.5 12.5V14.5"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
};
