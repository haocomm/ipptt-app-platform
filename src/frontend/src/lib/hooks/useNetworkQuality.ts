'use client';

import { useState, useEffect } from 'react';

type NetworkQuality = 'slow-2g' | '2g' | '3g' | '4g' | 'unknown';

export function useNetworkQuality(): NetworkQuality {
  const [quality, setQuality] = useState<NetworkQuality>('unknown');

  useEffect(() => {
    const conn = (navigator as any).connection;
    if (!conn) {
      setQuality('unknown');
      return;
    }

    const update = () => setQuality(conn.effectiveType as NetworkQuality);
    update();
    conn.addEventListener('change', update);

    return () => conn.removeEventListener('change', update);
  }, []);

  return quality;
}
