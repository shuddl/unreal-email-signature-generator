export interface DataPoint {
  timestamp: number;
  value: number;
  meta?: Record<string, unknown>;
}

export interface Anomaly extends DataPoint {
  severity: number; // e.g., how many standard deviations from the mean
  description: string;
}

interface Stats {
  mean: number;
  stdDev: number;
}

/**
 * Calculates the mean and standard deviation of a set of data points.
 * @param dataPoints - The data points to analyze.
 * @returns The calculated mean and standard deviation.
 */
function calculateStats(dataPoints: DataPoint[]): Stats {
  if (dataPoints.length === 0) {
    return { mean: 0, stdDev: 0 };
  }

  const values = dataPoints.map((d) => d.value);
  const mean = values.reduce((acc, v) => acc + v, 0) / values.length;

  const variance =
    values.map((v) => (v - mean) ** 2).reduce((acc, v) => acc + v, 0) / values.length;
  const stdDev = Math.sqrt(variance);

  return { mean, stdDev };
}

/**
 * Detects anomalies in a new data point compared to a historical series.
 * An anomaly is defined as a data point that falls outside a specified number
 * of standard deviations from the historical mean.
 *
 * @param historicalData - An array of past data points to establish a baseline.
 * @param newDataPoint - The new data point to evaluate.
 * @param threshold - The number of standard deviations from the mean to be considered an anomaly.
 *                    Defaults to 3.
 * @returns An Anomaly object if the new data point is an anomaly, otherwise null.
 */
export function detectAnomaly(
  historicalData: DataPoint[],
  newDataPoint: DataPoint,
  threshold = 3
): Anomaly | null {
  if (historicalData.length < 2) {
    // Not enough data to establish a reliable baseline
    return null;
  }

  const { mean, stdDev } = calculateStats(historicalData);

  // If stdDev is 0, all historical points are the same.
  // Anomaly is any point that is different.
  if (stdDev === 0) {
    if (newDataPoint.value !== mean) {
      return {
        ...newDataPoint,
        severity: Infinity,
        description: `Value ${newDataPoint.value} deviates from the constant baseline of ${mean}.`,
      };
    }
    return null;
  }

  const deviation = Math.abs(newDataPoint.value - mean);
  const severity = deviation / stdDev;

  if (severity > threshold) {
    const direction = newDataPoint.value > mean ? 'above' : 'below';
    return {
      ...newDataPoint,
      severity,
      description: `Value is ${severity.toFixed(2)} std deviations ${direction} the mean.`,
    };
  }

  return null;
}

/**
 * Detects anomalies within a series of data points.
 *
 * @param dataPoints The full series of data to analyze.
 * @param threshold The number of standard deviations from the mean to be considered an anomaly.
 * @returns An array of detected anomalies.
 */
export function detectAnomalies(dataPoints: DataPoint[], threshold = 3): Anomaly[] {
  if (dataPoints.length < 2) {
    return [];
  }

  const { mean, stdDev } = calculateStats(dataPoints);
  const anomalies: Anomaly[] = [];

  // If stdDev is 0, there's no deviation, so no anomalies within the set.
  if (stdDev === 0) {
    return [];
  }

  for (const point of dataPoints) {
    const deviation = Math.abs(point.value - mean);
    const severity = deviation / stdDev;

    if (severity > threshold) {
      const direction = point.value > mean ? 'above' : 'below';
      anomalies.push({
        ...point,
        severity,
        description: `Value is ${severity.toFixed(2)} std deviations ${direction} the mean.`,
      });
    }
  }

  return anomalies;
}
