import {
  detectAnomaly,
  detectAnomalies,
  DataPoint,
} from '../../lib/agent/anomaly-detector';

describe('Anomaly Detector', () => {
  const historicalData: DataPoint[] = [
    { timestamp: 1, value: 10 },
    { timestamp: 2, value: 12 },
    { timestamp: 3, value: 11 },
    { timestamp: 4, value: 9 },
    { timestamp: 5, value: 10.5 },
    { timestamp: 6, value: 11.5 },
    { timestamp: 7, value: 8 },
    { timestamp: 8, value: 13 },
  ];
  // Mean: 10.625, StdDev: ~1.59

  describe('detectAnomaly (single new point)', () => {
    it('should return null if the new data point is not an anomaly', () => {
      const newDataPoint: DataPoint = { timestamp: 9, value: 12 }; // Within 3 std devs
      const anomaly = detectAnomaly(historicalData, newDataPoint);
      expect(anomaly).toBeNull();
    });

    it('should detect a high-value anomaly', () => {
      const newDataPoint: DataPoint = { timestamp: 9, value: 20 }; // Far above the mean
      const anomaly = detectAnomaly(historicalData, newDataPoint, 3);
      expect(anomaly).not.toBeNull();
      expect(anomaly?.value).toBe(20);
      expect(anomaly?.severity).toBeGreaterThan(3);
      expect(anomaly?.description).toContain('above the mean');
    });

    it('should detect a low-value anomaly', () => {
      const newDataPoint: DataPoint = { timestamp: 9, value: 1 }; // Far below the mean
      const anomaly = detectAnomaly(historicalData, newDataPoint, 3);
      expect(anomaly).not.toBeNull();
      expect(anomaly?.value).toBe(1);
      expect(anomaly?.severity).toBeGreaterThan(3);
      expect(anomaly?.description).toContain('below the mean');
    });

    it('should return null if there is not enough historical data', () => {
      const shortHistory: DataPoint[] = [{ timestamp: 1, value: 10 }];
      const newDataPoint: DataPoint = { timestamp: 2, value: 100 };
      const anomaly = detectAnomaly(shortHistory, newDataPoint);
      expect(anomaly).toBeNull();
    });

    it('should detect an anomaly if historical data has zero standard deviation', () => {
      const flatHistory: DataPoint[] = [
        { timestamp: 1, value: 10 },
        { timestamp: 2, value: 10 },
      ];
      const newDataPoint: DataPoint = { timestamp: 3, value: 11 };
      const anomaly = detectAnomaly(flatHistory, newDataPoint);
      expect(anomaly).not.toBeNull();
      expect(anomaly?.severity).toBe(Infinity);
    });

    it('should not detect an anomaly if new point matches zero std dev history', () => {
        const flatHistory: DataPoint[] = [
          { timestamp: 1, value: 10 },
          { timestamp: 2, value: 10 },
        ];
        const newDataPoint: DataPoint = { timestamp: 3, value: 10 };
        const anomaly = detectAnomaly(flatHistory, newDataPoint);
        expect(anomaly).toBeNull();
      });
  });

  describe('detectAnomalies (in a series)', () => {
    it('should return an empty array if no anomalies are found', () => {
      const normalSeries: DataPoint[] = [
        { timestamp: 1, value: 10 },
        { timestamp: 2, value: 11 },
        { timestamp: 3, value: 10.5 },
      ];
      const anomalies = detectAnomalies(normalSeries);
      expect(anomalies).toHaveLength(0);
    });

    it('should detect high and low anomalies in a series', () => {
      // 8 normal points keep the baseline tight; 100 and -70 produce z-scores ~2.34 and ~2.13
      const seriesWithAnomalies: DataPoint[] = [
        { timestamp: 1, value: 10 },
        { timestamp: 2, value: 10 },
        { timestamp: 3, value: 10 },
        { timestamp: 4, value: 10 },
        { timestamp: 5, value: 10 },
        { timestamp: 6, value: 10 },
        { timestamp: 7, value: 10 },
        { timestamp: 8, value: 10 },
        { timestamp: 9, value: 100 }, // High anomaly
        { timestamp: 10, value: -70 }, // Low anomaly
      ];
      const anomalies = detectAnomalies(seriesWithAnomalies, 2);
      expect(anomalies).toHaveLength(2);
      expect(anomalies.map((a) => a.value)).toEqual([100, -70]);
    });

    it('should return an empty array for a series with zero standard deviation', () => {
        const flatSeries: DataPoint[] = [
          { timestamp: 1, value: 10 },
          { timestamp: 2, value: 10 },
          { timestamp: 3, value: 10 },
        ];
        const anomalies = detectAnomalies(flatSeries);
        expect(anomalies).toHaveLength(0);
      });

    it('should not find anomalies for points exactly on the threshold', () => {
      // With a threshold of 2, std dev is ~1.15, mean is 10.
      // 10 + 2 * 1.15 = 12.3. So 12 should be fine.
      const series: DataPoint[] = [
        { timestamp: 1, value: 10 },
        { timestamp: 2, value: 11 },
        { timestamp: 3, value: 9 },
        { timestamp: 4, value: 12 },
        { timestamp: 5, value: 8 },
      ];
      const anomalies = detectAnomalies(series, 2);
      expect(anomalies).toHaveLength(0);
    });
  });
});
