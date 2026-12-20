import type { SVGProps } from 'react';

function Icon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 16 16"
      width="16"
      height="16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="shrink-0"
      {...props}
    />
  );
}

export const DownloadIcon = () => (
  <Icon>
    <path d="M8 2v8M4.75 7 8 10.25 11.25 7M2.5 13.5h11" />
  </Icon>
);

export const PrintIcon = () => (
  <Icon>
    <path d="M4.5 6V2.5h7V6M4.5 11.5h-2V6h11v5.5h-2M4.5 9.5h7v4h-7z" />
  </Icon>
);

export const WarningIcon = () => (
  <Icon>
    <path d="M8 2.25 14.25 13.5H1.75zM8 6.5v3M8 11.6v.01" />
  </Icon>
);

export const ErrorIcon = () => (
  <Icon>
    <circle cx="8" cy="8" r="6" />
    <path d="M8 5v3.5M8 10.9v.01" />
  </Icon>
);

export const CheckIcon = () => (
  <Icon>
    <path d="m3 8.5 3.25 3.25L13 5" />
  </Icon>
);

export const ChevronIcon = ({ className = '' }: { className?: string }) => (
  <Icon className={`shrink-0 ${className}`}>
    <path d="m4 6 4 4 4-4" />
  </Icon>
);

export const UndoIcon = () => (
  <Icon>
    <path d="M5.5 3 2.5 6l3 3M2.5 6h7a4 4 0 0 1 0 8H6" />
  </Icon>
);

export const RedoIcon = () => (
  <Icon>
    <path d="m10.5 3 3 3-3 3M13.5 6h-7a4 4 0 0 0 0 8H10" />
  </Icon>
);

export const TemplateIcon = () => (
  <Icon>
    <path d="M2.5 2.5h11v11h-11zM2.5 6.5h11M7 6.5v7" />
  </Icon>
);

export const AddIcon = () => (
  <Icon>
    <path d="M8 3v10M3 8h10" />
  </Icon>
);

export const LayersIcon = () => (
  <Icon>
    <path d="m8 2.5 6 3.25L8 9 2 5.75zM2 9.25l6 3.25 6-3.25" />
  </Icon>
);

export const EditIcon = () => (
  <Icon>
    <path d="M2.5 4.5h6M11.5 4.5h2M2.5 11.5h2M7.5 11.5h6" />
    <circle cx="10" cy="4.5" r="1.5" />
    <circle cx="6" cy="11.5" r="1.5" />
  </Icon>
);

export const TextIcon = () => (
  <Icon>
    <path d="M3 4.5V3h10v1.5M8 3v10M6 13h4" />
  </Icon>
);

export const RectangleIcon = () => (
  <Icon>
    <path d="M2.5 4h11v8h-11z" />
  </Icon>
);

export const EllipseIcon = () => (
  <Icon>
    <ellipse cx="8" cy="8" rx="5.75" ry="4.5" />
  </Icon>
);

export const LineIcon = () => (
  <Icon>
    <path d="M2.5 8h11" />
  </Icon>
);

export const ImageIcon = () => (
  <Icon>
    <path d="M2.5 3h11v10h-11zM2.5 11l3.25-3.25L8.5 10.5l2-2 3 3" />
    <circle cx="10.5" cy="5.75" r=".75" />
  </Icon>
);

export const RotateIcon = () => (
  <Icon>
    <path d="M13 8a5 5 0 1 1-1.5-3.55M13 2v3h-3" />
  </Icon>
);

export const CopyIcon = () => (
  <Icon>
    <path d="M5.5 5.5h8v8h-8zM3 10.5h-.5v-8h8V3" />
  </Icon>
);

export const BinIcon = () => (
  <Icon>
    <path d="M2.5 4.5h11M6 4.5v-2h4v2M4 4.5l.5 9h7l.5-9" />
  </Icon>
);

export const UpIcon = () => (
  <Icon>
    <path d="M8 13V3M4 7l4-4 4 4" />
  </Icon>
);

export const DownIcon = () => (
  <Icon>
    <path d="M8 3v10M4 9l4 4 4-4" />
  </Icon>
);
