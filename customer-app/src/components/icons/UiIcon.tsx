'use client';

import type { SVGProps } from 'react';
import { cn } from '@/lib/utils';

export type UiIconName =
  | 'back'
  | 'menu'
  | 'car'
  | 'star'
  | 'watch'
  | 'search'
  | 'filter'
  | 'polygon'
  | 'heart'
  | 'home'
  | 'user'
  | 'plus'
  | 'minus'
  | 'chevronDown'
  | 'bell'
  | 'check'
  | 'cross'
  | 'more'
  | 'tag'
  | 'share'
  | 'logout'
  | 'bag';

interface UiIconProps extends SVGProps<SVGSVGElement> {
  name: UiIconName;
  filled?: boolean;
}

/**
 * Vector icon set ported from `public/ui/Food Delivery App (Community)/*.svg`
 * using `currentColor` so icons adapt cleanly across light/dark surfaces.
 */
export function UiIcon({ name, filled = false, className, ...props }: UiIconProps) {
  const base = cn('inline-block shrink-0', className);

  switch (name) {
    case 'back':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={base} aria-hidden="true" {...props}>
          <path d="M15.6113 18.8184L8.61133 11.8184L15.6113 4.81836" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'menu':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={base} aria-hidden="true" {...props}>
          <path d="M4 18H14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M4 12L20 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M4 6H10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'car':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={base} aria-hidden="true" {...props}>
          <path
            d="M2.4375 5V6.75H14.6875V14.625H9.63062C9.15017 14.0918 8.4618 13.75 7.6875 13.75C6.9132 13.75 6.22483 14.0918 5.74438 14.625H5.0625V13.75L6.8125 12H3.3125V16.375H5.0625C5.0625 17.8249 6.23763 19 7.6875 19C9.13737 19 10.3125 17.8249 10.3125 16.375H15.5625C15.5625 17.8249 16.7376 19 18.1875 19C19.6374 19 20.8125 17.8249 20.8125 16.375H22.5625V12L20.1785 7.23364C20.0306 6.93702 19.7291 6.75 19.3975 6.75H16.4375V5H2.4375ZM3.3125 8.5V10.25H9.4375V8.5H3.3125ZM16.4375 8.5H18.8557L19.7307 10.25H16.4375V8.5ZM16.4375 12H20.6057L20.8125 12.4136V14.625H20.1306C19.6502 14.0918 18.9618 13.75 18.1875 13.75C17.5119 13.75 16.9027 14.0127 16.4375 14.4319V12ZM7.6875 15.2812C8.29038 15.2812 8.78125 15.7721 8.78125 16.375C8.78125 16.9779 8.29038 17.4688 7.6875 17.4688C7.08462 17.4688 6.59375 16.9779 6.59375 16.375C6.59375 15.7721 7.08462 15.2812 7.6875 15.2812ZM18.1875 15.2812C18.7904 15.2812 19.2812 15.7721 19.2812 16.375C19.2812 16.9779 18.7904 17.4688 18.1875 17.4688C17.5846 17.4688 17.0938 16.9779 17.0938 16.375C17.0938 15.7721 17.5846 15.2812 18.1875 15.2812Z"
            fill="currentColor"
          />
        </svg>
      );
    case 'star':
      return (
        <svg viewBox="0 0 24 24" fill={filled ? 'currentColor' : 'none'} className={base} aria-hidden="true" {...props}>
          <path
            d="M9.62044 8.92542L3.10958 8.91119C2.91539 8.91076 2.83459 9.15945 2.99194 9.27325L8.2677 13.0887C8.33817 13.1397 8.36763 13.2303 8.34057 13.313L6.31507 19.5008C6.25466 19.6854 6.4662 19.839 6.62306 19.7246L11.8821 15.8861C11.9523 15.8348 12.0477 15.8348 12.1179 15.8861L17.3769 19.7246C17.5338 19.839 17.7453 19.6854 17.6849 19.5008L15.6594 13.313C15.6324 13.2303 15.6618 13.1397 15.7323 13.0887L21.0081 9.27325C21.1654 9.15945 21.0846 8.91076 20.8904 8.91119L14.3796 8.92542C14.2926 8.92561 14.2155 8.86957 14.1888 8.7868L12.1903 2.59021C12.1307 2.40539 11.8693 2.40539 11.8097 2.59021L9.81122 8.7868C9.78453 8.86957 9.70741 8.92561 9.62044 8.92542Z"
            stroke="currentColor"
            strokeWidth="2"
          />
        </svg>
      );
    case 'watch':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={base} aria-hidden="true" {...props}>
          <path d="M21 12C21 16.9706 16.9706 21 12 21C7.02944 21 3 16.9706 3 12C3 7.02944 7.02944 3 12 3C16.9706 3 21 7.02944 21 12Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M12 6.6V12L15.6 13.8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'search':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={base} aria-hidden="true" {...props}>
          <path d="M18.2222 11.1111C18.2222 15.0385 15.0385 18.2222 11.1111 18.2222C7.18375 18.2222 4 15.0385 4 11.1111C4 7.18375 7.18375 4 11.1111 4C15.0385 4 18.2222 7.18375 18.2222 11.1111Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M20 20L16.1333 16.1333" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'filter':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={base} aria-hidden="true" {...props}>
          <path d="M5.45454 19.3636V13.6364" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M5.45454 10.3636V4.63636" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M12 19.3636V12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M12 8.72727V4.63636" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M18.5455 19.3636V15.2727" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M18.5455 12V4.63636" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M3 13.6364H7.90909" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M9.54546 8.72727H14.4545" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M16.0909 15.2727H21" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'polygon':
      return (
        <svg viewBox="0 0 25 24" fill="none" className={base} aria-hidden="true" {...props}>
          <path d="M12.4589 19.348C12.2588 19.5956 11.8813 19.5956 11.6812 19.348L3.78778 9.58248C3.52349 9.25551 3.75621 8.76818 4.17664 8.76818L19.9634 8.76818C20.3838 8.76818 20.6166 9.25552 20.3523 9.58249L12.4589 19.348Z" fill="currentColor" />
        </svg>
      );
    case 'heart':
      return (
        <svg viewBox="0 0 24 24" fill={filled ? 'currentColor' : 'none'} className={base} aria-hidden="true" {...props}>
          <path d="M20.84 4.61C20.3292 4.09901 19.7228 3.69365 19.0554 3.41709C18.3879 3.14052 17.6725 2.99818 16.95 2.99818C16.2275 2.99818 15.5121 3.14052 14.8446 3.41709C14.1772 3.69365 13.5708 4.09901 13.06 4.61L12 5.67L10.94 4.61C9.9083 3.57831 8.50903 2.99871 7.05 2.99871C5.59096 2.99871 4.19169 3.57831 3.16 4.61C2.1283 5.64169 1.54871 7.04097 1.54871 8.5C1.54871 9.95903 2.1283 11.3583 3.16 12.39L4.22 13.45L12 21.23L19.78 13.45L20.84 12.39C21.351 11.8792 21.7563 11.2728 22.0329 10.6054C22.3095 9.9379 22.4518 9.22249 22.4518 8.5C22.4518 7.77751 22.3095 7.06211 22.0329 6.39465C21.7563 5.72719 21.351 5.12076 20.84 4.61Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'home':
      return (
        <svg viewBox="0 0 25 24" fill="none" className={base} aria-hidden="true" {...props}>
          <path d="M3 9L12 2L21 9V20C21 20.5304 20.7893 21.0391 20.4142 21.4142C20.0391 21.7893 19.5304 22 19 22H5C4.46957 22 3.96086 21.7893 3.58579 21.4142C3.21071 21.0391 3 20.5304 3 20V9Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M9 22V12H15V22" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'user':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={base} aria-hidden="true" {...props}>
          <path d="M20 21V19C20 17.9391 19.5786 16.9217 18.8284 16.1716C18.0783 15.4214 17.0609 15 16 15H8C6.93913 15 5.92172 15.4214 5.17157 16.1716C4.42143 16.9217 4 17.9391 4 19V21" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M16 7C16 9.20914 14.2091 11 12 11C9.79086 11 8 9.20914 8 7C8 4.79086 9.79086 3 12 3C14.2091 3 16 4.79086 16 7Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'plus':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={base} aria-hidden="true" {...props}>
          <path d="M12 5V19" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M5 12H19" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'minus':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={base} aria-hidden="true" {...props}>
          <path d="M5 12H19" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'chevronDown':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={base} aria-hidden="true" {...props}>
          <path d="M6 9L12 15L18 9" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'bell':
      return (
        <svg viewBox="0 0 25 24" fill="none" className={base} aria-hidden="true" {...props}>
          <path d="M18.4922 8.08301C18.4922 6.49171 17.86 4.96559 16.7348 3.84037C15.6096 2.71515 14.0835 2.08301 12.4922 2.08301C10.9009 2.08301 9.37477 2.71515 8.24955 3.84037C7.12433 4.96559 6.49219 6.49171 6.49219 8.08301C6.49219 15.083 3.49219 17.083 3.49219 17.083H21.4922C21.4922 17.083 18.4922 15.083 18.4922 8.08301Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M14.2222 21.083C14.0464 21.3861 13.794 21.6377 13.4904 21.8125C13.1868 21.9874 12.8426 22.0795 12.4922 22.0795C12.1418 22.0795 11.7976 21.9874 11.4939 21.8125C11.1903 21.6377 10.938 21.3861 10.7622 21.083" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'check':
      return (
        <svg viewBox="0 0 25 24" fill="none" className={base} aria-hidden="true" {...props}>
          <path d="M18.1212 8L9.78788 16.3333L6 12.5455" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'cross':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={base} aria-hidden="true" {...props}>
          <path d="M17.2949 6L6 17.2949" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M6 6L17.2949 17.2949" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'more':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={base} aria-hidden="true" {...props}>
          <circle cx="12" cy="12" r="1.3" fill="currentColor" />
          <circle cx="12" cy="5" r="1.3" fill="currentColor" />
          <circle cx="12" cy="19" r="1.3" fill="currentColor" />
        </svg>
      );
    case 'tag':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={base} aria-hidden="true" {...props}>
          <path d="M2.58157 13.41L9.75157 20.58C9.93732 20.766 10.1579 20.9135 10.4007 21.0141C10.6435 21.1148 10.9037 21.1666 11.1666 21.1666C11.4294 21.1666 11.6897 21.1148 11.9325 21.0141C12.1752 20.9135 12.3958 20.766 12.5816 20.58L21.1716 12V2H11.1716L2.58157 10.59C2.20907 10.9647 1.99998 11.4716 1.99998 12C1.99998 12.5284 2.20907 13.0353 2.58157 13.41Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M16.1716 7H16.1616" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'share':
      return (
        <svg viewBox="0 0 25 24" fill="none" className={base} aria-hidden="true" {...props}>
          <circle cx="16.7383" cy="6.83109" r="2.25" stroke="currentColor" strokeWidth="2" />
          <circle cx="7.73827" cy="12.0811" r="2.25" stroke="currentColor" strokeWidth="2" />
          <circle cx="16.7383" cy="17.3311" r="2.25" stroke="currentColor" strokeWidth="2" />
          <path d="M9.68083 13.2135L14.8033 16.1985" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <path d="M14.7958 7.96352L9.68083 10.9485" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'logout':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={base} aria-hidden="true" {...props}>
          <path d="M9 21H5C4.46957 21 3.96086 20.7893 3.58579 20.4142C3.21071 20.0391 3 19.5304 3 19V5C3 4.46957 3.21071 3.96086 3.58579 3.58579C3.96086 3.21071 4.46957 3 5 3H9" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M16 17L21 12L16 7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M21 12H9" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'bag':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={base} aria-hidden="true" {...props}>
          <path d="M6 7L4 20H20L18 7H6Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M9 10V6C9 4.34315 10.3431 3 12 3C13.6569 3 15 4.34315 15 6V10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
  }
}
