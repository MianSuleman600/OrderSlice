// src/features/banners/utils/dateHelpers.ts
export const formatCountdown = (endDate: string): string => {
  const now = new Date().getTime();
  const end = new Date(endDate).getTime();
  const distance = end - now;

  if (distance < 0) return 'Expired';

  const days = Math.floor(distance / (1000 * 60 * 60 * 24));
  const hours = Math.floor((distance % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
  const minutes = Math.floor((distance % (1000 * 60 * 60)) / (1000 * 60));
  const seconds = Math.floor((distance % (1000 * 60)) / 1000);

  if (days > 0) {
    return `${days}d ${hours}h ${minutes}m`;
  } else if (hours > 0) {
    return `${hours}h ${minutes}m ${seconds}s`;
  } else {
    return `${minutes}m ${seconds}s`;
  }
};

export const isScheduledForToday = (banner: {
  startDate?: string;
  endDate?: string;
}): boolean => {
  const now = new Date();
  
  if (banner.startDate) {
    const start = new Date(banner.startDate);
    if (start > now) return false;
  }
  
  if (banner.endDate) {
    const end = new Date(banner.endDate);
    if (end < now) return false;
  }
  
  return true;
};

export const getCurrentDay = (): string => {
  const days = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
  return days[new Date().getDay()];
};

export const formatDate = (dateString: string): string => {
  const date = new Date(dateString);
  return date.toLocaleDateString('en-US', { 
    month: 'short', 
    day: 'numeric', 
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
};