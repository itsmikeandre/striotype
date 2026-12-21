import type { TextFont } from '../../lib/barcode/fonts';
import { EXTRA_PADDING, FORMATS, minimumBarHeight } from '../../lib/barcode/formats';
import type {
  BarcodeAppearance,
  BarcodeDocument,
  BarcodeIssue,
  BarcodeSize,
  ErrorCorrection,
  IssueField,
  TextSize,
} from '../../lib/barcode/types';
import { magnify, resetSettings } from '../../lib/design/edit';
import { ColourField } from '../ui/ColourField';
import { ChevronIcon } from '../ui/Icons';
import { RangeField } from '../ui/RangeField';
import { SegmentedControl } from '../ui/SegmentedControl';
import { Switch } from '../ui/Switch';
import { FontField } from './FontField';

const TEXT_SIZES = [
  { value: 'small', label: 'Small' },
  { value: 'standard', label: 'Standard' },
  { value: 'large', label: 'Large' },
] as const satisfies { value: TextSize; label: string }[];

/** Dark, low-red inks that stay dark under a scanner's red light. */
const INKS = [
  { name: 'Black', value: '#000000' },
  { name: 'Graphite', value: '#1b2430' },
  { name: 'Navy', value: '#12306b' },
  { name: 'Forest', value: '#0f4a2f' },
  { name: 'Violet', value: '#3b1d75' },
] as const;

const CORRECTION = [
  { value: 'L', label: 'Low', description: 'Recovers about 7% damage. The smallest code.' },
  { value: 'M', label: 'Medium', description: 'Recovers about 15% damage' },
  { value: 'Q', label: 'High', description: 'Recovers about 25% damage' },
  { value: 'H', label: 'Highest', description: 'Recovers about 30% damage. The largest code.' },
] as const satisfies { value: ErrorCorrection; label: string; description: string }[];

interface Props {
  document: BarcodeDocument;
  issue: BarcodeIssue | null;
  /** The last size that was valid, so half-typed percentages don't distort the result. */
  validSize: BarcodeSize;
  addedFonts: readonly TextFont[];
  onAddFont: (font: TextFont) => void;
  /** Changes with the same key in a row are undone together. */
  onChange: (document: BarcodeDocument, key: string) => void;
}

export function BarcodeSettings({
  document,
  issue,
  validSize,
  addedFonts,
  onAddFont,
  onChange,
}: Props) {
  const format = FORMATS[document.symbology];
  const { size, appearance } = document;
  const { nominal, moduleWidthMm: widths, barHeightMm: heights } = format;
  const matrix = format.kind === 'matrix';
  const linear = format.kind === 'linear';
  const lowestHeight = minimumBarHeight(document.symbology, size.moduleWidthMm);
  const setSize = (next: Partial<BarcodeSize>) => {
    onChange({ ...document, size: { ...size, ...next } }, 'size');
  };
  const setAppearance = (next: Partial<BarcodeAppearance>) => {
    onChange({ ...document, appearance: { ...appearance, ...next } }, Object.keys(next).join());
  };
  const errorFor = (field: IssueField) => (issue?.field === field ? issue.message : undefined);
  const preset = format.presets.find(
    ({ moduleWidthMm, barHeightMm }) =>
      moduleWidthMm === size.moduleWidthMm && barHeightMm === size.barHeightMm,
  );

  return (
    <>
      <div className="settings-group">
        <h2 className="settings-title">Size</h2>
        <SegmentedControl
          legend="Size"
          hideLegend
          options={format.presets.map(({ id, label, description }) => ({
            value: id,
            label,
            description,
          }))}
          value={preset?.id ?? null}
          onChange={(id) => {
            const next = format.presets.find((option) => option.id === id);
            if (!next) return;
            const { moduleWidthMm, barHeightMm } = next;
            setSize({ moduleWidthMm, barHeightMm });
          }}
        />
        {nominal ? (
          <RangeField
            key={`${format.id}-magnification`}
            label="Magnification"
            unit="%"
            value={Math.round((size.moduleWidthMm / nominal.moduleWidthMm) * 100)}
            min={Math.round((widths.min / nominal.moduleWidthMm) * 100)}
            max={Math.round((widths.max / nominal.moduleWidthMm) * 100)}
            step={1}
            hint={`Narrowest bar ${size.moduleWidthMm.toFixed(3)} mm`}
            error={errorFor('moduleWidth')}
            onChange={(percent) => {
              setSize(magnify(document.symbology, validSize, percent));
            }}
          />
        ) : (
          <RangeField
            key={`${format.id}-module`}
            label={matrix ? 'Square size' : 'Narrowest bar'}
            unit="mm"
            value={size.moduleWidthMm}
            min={widths.min}
            max={widths.max}
            step={0.01}
            error={errorFor('moduleWidth')}
            onChange={(moduleWidthMm) => {
              setSize({ moduleWidthMm });
            }}
          />
        )}
        {linear && (
          <RangeField
            key={`${format.id}-height`}
            label="Bar height"
            unit="mm"
            value={size.barHeightMm}
            min={Math.ceil(lowestHeight * 10) / 10}
            max={heights.max}
            step={nominal ? 0.05 : 0.5}
            hint={
              format.minBarHeightModules > 0
                ? `At least ${String(format.minBarHeightModules)} modules, ${lowestHeight.toFixed(2)} mm at this size`
                : undefined
            }
            error={errorFor('barHeight')}
            onChange={(barHeightMm) => {
              setSize({ barHeightMm });
            }}
          />
        )}
        {'errorCorrection' in document && (
          <SegmentedControl
            legend="Error correction"
            options={CORRECTION}
            value={document.errorCorrection}
            onChange={(errorCorrection) => {
              onChange({ ...document, errorCorrection }, 'errorCorrection');
            }}
          />
        )}
      </div>

      <div className="settings-group">
        <h2 className="settings-title">Colour</h2>
        <div className="grid grid-cols-2 gap-3">
          <ColourField
            label={matrix ? 'Squares' : 'Bars'}
            value={appearance.foreground}
            error={errorFor('foreground')}
            onChange={(foreground) => {
              setAppearance({ foreground });
            }}
          />
          <ColourField
            label="Background"
            value={appearance.background}
            disabled={appearance.transparent}
            error={errorFor('background')}
            onChange={(background) => {
              setAppearance({ background });
            }}
          />
        </div>
        <fieldset className="min-w-0">
          <legend className="sr-only">Suggested bar colours</legend>
          <div className="inks">
            {INKS.map(({ name, value }) => (
              <label key={value} title={name}>
                <input
                  type="radio"
                  name="ink"
                  className="sr-only"
                  checked={appearance.foreground.toLowerCase() === value}
                  onChange={() => {
                    setAppearance({ foreground: value });
                  }}
                />
                <span className="ink" style={{ backgroundColor: value }} />
                <span className="sr-only">{name}</span>
              </label>
            ))}
          </div>
        </fieldset>
      </div>

      {format.text !== 'none' && (
        <div className="settings-group">
          <h2 className="settings-title">Text</h2>
          <Switch
            label="Readable text"
            hint="Prints the data under the bars for people to read."
            checked={appearance.showText}
            onChange={(showText) => {
              setAppearance({ showText });
            }}
          />
          {appearance.showText && (
            <FontField
              value={appearance.font}
              added={addedFonts}
              error={errorFor('font')}
              onAdd={onAddFont}
              onChange={(font) => {
                setAppearance({ font });
              }}
            />
          )}
        </div>
      )}

      <details className="settings-group advanced">
        <summary>
          Advanced
          <ChevronIcon className="advanced-chevron" />
        </summary>
        <div className="mt-4 flex flex-col gap-5">
          {'textSize' in document && appearance.showText && (
            <SegmentedControl
              legend="Text size"
              options={TEXT_SIZES}
              value={document.textSize}
              onChange={(textSize) => {
                onChange({ ...document, textSize }, 'textSize');
              }}
            />
          )}
          {document.symbology === 'code39' && (
            <Switch
              label="Check character"
              hint="Adds an optional modulo 43 character. Your scanner must be set to expect it."
              checked={document.checkCharacter}
              onChange={(checkCharacter) => {
                onChange({ ...document, checkCharacter }, 'checkCharacter');
              }}
            />
          )}
          <RangeField
            label="Extra padding"
            unit={matrix ? 'sq' : 'bars'}
            value={appearance.extraPadding}
            min={EXTRA_PADDING.min}
            max={EXTRA_PADDING.max}
            step={1}
            hint={`In ${matrix ? 'squares' : 'widths of the narrowest bar'}, on top of the required quiet zones.`}
            error={errorFor('padding')}
            onChange={(extraPadding) => {
              setAppearance({ extraPadding });
            }}
          />
          <Switch
            label="Transparent background"
            checked={appearance.transparent}
            onChange={(transparent) => {
              setAppearance({ transparent });
            }}
          />
        </div>
      </details>

      <div className="settings-group">
        <button
          type="button"
          className="text-button"
          onClick={() => {
            onChange(resetSettings(document), 'reset');
          }}
        >
          Reset barcode settings
        </button>
      </div>

      <div className="settings-note">
        {(nominal !== null || format.group === 'gs1' || format.group === 'databar') && (
          <p>
            Striotype draws the number you enter. GTINs and SSCCs are issued through GS1, and a
            valid check digit doesn&rsquo;t mean a number is yours to use.
          </p>
        )}
        <p>
          Checks here cover your data and settings, not the printed result. Print a sample on the
          real material and scan it before a production run.
        </p>
      </div>
    </>
  );
}
