import type { Ref } from 'react';
import { createPortal } from 'react-dom';
import type { PrintPlan } from '../../lib/design/output';
import type { RenderedDesign } from '../../lib/design/render';
import { useObjectUrl } from './useObjectUrl';

interface Props {
  rendered: RenderedDesign;
  plan: PrintPlan;
  image: Ref<HTMLImageElement>;
}

/**
 * The only thing on the page when it is printed. It is always in place, so the browser's own
 * print command gives the same result as the button.
 */
export function PrintSheet({ rendered, plan, image }: Props) {
  const url = useObjectUrl(rendered.svg);
  if (!url) return null;
  return createPortal(
    <div className="print-sheet">
      <style>{`@page { size: ${plan.page}; margin: ${String(plan.marginMm)}mm; }`}</style>
      <img
        ref={image}
        src={url}
        alt=""
        style={{ width: `${String(rendered.width)}mm`, height: `${String(rendered.height)}mm` }}
      />
    </div>,
    document.body,
  );
}
