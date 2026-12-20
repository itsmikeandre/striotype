import type { BarcodeAdvisory } from '../../lib/barcode/types';
import { WarningIcon } from '../ui/Icons';

export function Advisories({ advisories }: { advisories: readonly BarcodeAdvisory[] }) {
  return (
    <div role="status" aria-label="Scanning advice">
      {advisories.length > 0 && (
        <ul className="advisories">
          {advisories.map(({ id, severity, message }) => (
            <li key={id} data-severity={severity}>
              <span className="mt-0.5">
                <WarningIcon />
              </span>
              <span>
                {severity === 'serious' && <strong>Likely to fail. </strong>}
                {message}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
