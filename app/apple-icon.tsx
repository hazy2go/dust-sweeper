import { ImageResponse } from 'next/og';

export const size = { width: 180, height: 180 };
export const contentType = 'image/png';

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f2dc5d' }}>
        <div style={{ width: 150, height: 150, borderRadius: 75, border: '10px solid #5636a3', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div style={{ display: 'flex', background: '#5636a3', color: '#f2dc5d', fontSize: 34, fontWeight: 900, padding: '2px 8px' }}>SWEPT</div>
        </div>
      </div>
    ),
    size,
  );
}
