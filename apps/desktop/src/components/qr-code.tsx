import QRCode from "qrcode";

export async function QrCode({
  value,
  size = 220,
}: {
  value: string;
  size?: number;
}) {
  const dataUrl = await QRCode.toDataURL(value, {
    margin: 1,
    width: size * 2,
    color: { dark: "#0f0f14", light: "#ffffff" },
  });
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={dataUrl}
      alt="QR code"
      width={size}
      height={size}
      style={{ width: size, height: size, imageRendering: "pixelated" }}
    />
  );
}
