import { encode } from "uqr";

export function QrCode({ value, label }: { value: string; label: string }) {
  const qr = encode(value, { ecc: "M", border: 2 });
  const commands: string[] = [];
  qr.data.forEach((row, y) => {
    row.forEach((cell, x) => {
      if (cell) commands.push(`M${x} ${y}h1v1h-1z`);
    });
  });

  return (
    <svg
      viewBox={`0 0 ${qr.size} ${qr.size}`}
      className="h-48 w-48 rounded-2xl bg-cream p-2"
      role="img"
      aria-label={label}
    >
      <rect width={qr.size} height={qr.size} className="fill-cream" />
      <path d={commands.join("")} className="fill-ink" />
    </svg>
  );
}
