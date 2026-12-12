import { ImageResponse } from 'next/og';

export const size = {
  width: 180,
  height: 180,
};

export const contentType = 'image/png';

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: '#0B5B37',
          borderRadius: 38,
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'baseline',
            color: '#FAF7F0',
            fontSize: 112,
            fontWeight: 900,
            letterSpacing: '-0.04em',
            lineHeight: 1,
          }}
        >
          <span>P</span>
          <span
            style={{
              width: 24,
              height: 22,
              borderRadius: 10,
              backgroundColor: '#F7C948',
              marginLeft: 4,
              display: 'flex',
            }}
          />
        </div>
      </div>
    ),
    { ...size }
  );
}
