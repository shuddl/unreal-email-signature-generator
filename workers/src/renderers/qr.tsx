import qrcode from 'qrcode-generator';

interface QrConfig {
  data: string;
  size: number;
  foregroundColor: string;
  backgroundColor: string;
  errorCorrection: string;
}

export function createQrJsx(config: QrConfig): { jsx: React.ReactElement; width: number; height: number } {
  const {
    data,
    size = 200,
    foregroundColor = '#000000',
    backgroundColor = '#FFFFFF',
    errorCorrection = 'M',
  } = config;

  const ecLevel = (['L', 'M', 'Q', 'H'].includes(errorCorrection)
    ? errorCorrection
    : 'M') as 'L' | 'M' | 'Q' | 'H';

  const qr = qrcode(0, ecLevel);
  qr.addData(data);
  qr.make();

  const moduleCount = qr.getModuleCount();
  const cellSize = Math.floor(size / (moduleCount + 4)); // +4 for quiet zone
  const padding = cellSize * 2;
  const totalSize = moduleCount * cellSize;
  const imgSize = totalSize + padding * 2;

  // Build array of dark cells for rendering
  const cells: React.ReactElement[] = [];
  for (let row = 0; row < moduleCount; row++) {
    for (let col = 0; col < moduleCount; col++) {
      if (qr.isDark(row, col)) {
        cells.push(
          <div
            key={`${row}-${col}`}
            style={{
              position: 'absolute',
              left: padding + col * cellSize,
              top: padding + row * cellSize,
              width: cellSize,
              height: cellSize,
              backgroundColor: foregroundColor,
            }}
          />
        );
      }
    }
  }

  const jsx = (
    <div
      style={{
        display: 'flex',
        width: imgSize,
        height: imgSize,
        backgroundColor,
        position: 'relative',
      }}
    >
      {cells}
    </div>
  );

  return { jsx, width: imgSize, height: imgSize };
}
