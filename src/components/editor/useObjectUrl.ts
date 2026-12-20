import { useEffect, useState } from 'react';
import { svgBlob } from '../../lib/design/export';

const REVOKE_DELAY_MS = 1000;

/** A URL for generated SVG. Image elements never execute the content they show. */
export function useObjectUrl(svg: string | null): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (svg === null) return;
    const next = URL.createObjectURL(svgBlob(svg));
    // eslint-disable-next-line react-hooks/set-state-in-effect -- The URL is an external resource that must be created and revoked with the effect.
    setUrl(next);
    return () => {
      // When typing quickly, the image may still be loading this URL. Revoking it at once would
      // fail that request.
      setTimeout(() => {
        URL.revokeObjectURL(next);
      }, REVOKE_DELAY_MS);
    };
  }, [svg]);
  return svg === null ? null : url;
}
