interface CountdownConfig {
  targetDate: string;
  label?: string;
  expiredText?: string;
  backgroundColor?: string;
  textColor?: string;
  accentColor?: string;
  width?: number;
  height?: number;
}

function TimeUnit({
  value,
  label,
  textColor,
  accentColor,
}: {
  value: number;
  label: string;
  textColor: string;
  accentColor: string;
}): React.ReactElement {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        padding: '0 12px',
      }}
    >
      <div
        style={{
          fontSize: 32,
          fontWeight: 700,
          color: accentColor,
          lineHeight: 1,
        }}
      >
        {String(value).padStart(2, '0')}
      </div>
      <div
        style={{
          fontSize: 10,
          color: textColor,
          opacity: 0.7,
          marginTop: 4,
          textTransform: 'uppercase' as const,
          letterSpacing: 1,
        }}
      >
        {label}
      </div>
    </div>
  );
}

function Separator({ color }: { color: string }): React.ReactElement {
  return (
    <div
      style={{
        fontSize: 28,
        fontWeight: 700,
        color,
        opacity: 0.5,
        lineHeight: 1,
        paddingBottom: 14,
      }}
    >
      :
    </div>
  );
}

export function createCountdownJsx(config: CountdownConfig): {
  jsx: React.ReactElement;
  width: number;
  height: number;
} {
  const {
    targetDate,
    label,
    expiredText = 'LIVE NOW',
    backgroundColor = '#1E293B',
    textColor = '#FFFFFF',
    accentColor = '#3B82F6',
    width = 400,
    height = 80,
  } = config;

  const now = Date.now();
  const target = new Date(targetDate).getTime();
  const diff = Math.max(0, target - now);
  const expired = diff === 0;

  if (expired) {
    const jsx = (
      <div
        style={{
          display: 'flex',
          width,
          height,
          backgroundColor,
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: 8,
        }}
      >
        <div style={{ fontSize: 24, fontWeight: 700, color: accentColor }}>
          {expiredText}
        </div>
      </div>
    );
    return { jsx, width, height };
  }

  const days = Math.floor(diff / 86400000);
  const hours = Math.floor((diff % 86400000) / 3600000);
  const minutes = Math.floor((diff % 3600000) / 60000);
  const seconds = Math.floor((diff % 60000) / 1000);

  const jsx = (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        width,
        height,
        backgroundColor,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 8,
      }}
    >
      {label && (
        <div
          style={{
            fontSize: 11,
            color: textColor,
            opacity: 0.8,
            marginBottom: 4,
            textTransform: 'uppercase' as const,
            letterSpacing: 2,
          }}
        >
          {label}
        </div>
      )}
      <div style={{ display: 'flex', alignItems: 'center' }}>
        <TimeUnit
          value={days}
          label="Days"
          textColor={textColor}
          accentColor={accentColor}
        />
        <Separator color={textColor} />
        <TimeUnit
          value={hours}
          label="Hrs"
          textColor={textColor}
          accentColor={accentColor}
        />
        <Separator color={textColor} />
        <TimeUnit
          value={minutes}
          label="Min"
          textColor={textColor}
          accentColor={accentColor}
        />
        <Separator color={textColor} />
        <TimeUnit
          value={seconds}
          label="Sec"
          textColor={textColor}
          accentColor={accentColor}
        />
      </div>
    </div>
  );

  return { jsx, width, height };
}
