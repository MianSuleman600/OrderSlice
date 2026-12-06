import type { ReactNode } from 'react';

const launchScript = `
  try {
    const key = 'orderslice-customer-splash-seen-v4';
    if (!sessionStorage.getItem(key)) {
      sessionStorage.setItem(key, 'true');
      document.documentElement.dataset.orderSliceLaunch = '';
    }
  } catch {
    // The storefront still opens when session storage is unavailable.
  }
`;

export default function SplashScreenGate({ children }: { children: ReactNode }) {
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: launchScript }} />
      <div className="orderslice-launch" aria-hidden="true">
        {/* Use the same raster icon as the installed app. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/icons/icon-192.png" width={36} height={36} alt="" className="rounded-[9px]" />
        <span className="text-[29px] font-extrabold leading-none tracking-[-0.055em] text-foreground">
          Order<span className="text-[#b4470e] dark:text-[#ff9758]">Slice</span>
        </span>
      </div>
      {children}
    </>
  );
}
