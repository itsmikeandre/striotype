import { ErrorIcon } from './Icons';

export function FieldError({ id, message }: { id: string; message?: string | undefined }) {
  if (!message) return null;
  return (
    <p id={id} className="mt-1.5 flex gap-1.5 text-sm text-danger">
      <span className="mt-0.5">
        <ErrorIcon />
      </span>
      {message}
    </p>
  );
}
