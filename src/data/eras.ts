import { NOW, ago, bce } from '../time';

// Broad eras shown in the strip under the axis. These follow the usual periods used in
// world-history teaching; the boundaries are conventions, not exact events, and vary by region.
export interface Era {
  name: string;
  start: number;
  end: number;
  color: string;
}

export const ERAS: Era[] = [
  { name: 'Before stone tools', start: ago(7_500_000), end: ago(3_300_000), color: '#3b2f22' },
  { name: 'Paleolithic (Old Stone Age)', start: ago(3_300_000), end: bce(10_000), color: '#4a3a28' },
  { name: 'Neolithic (New Stone Age)', start: bce(10_000), end: bce(3300), color: '#4f4a2a' },
  { name: 'Bronze Age', start: bce(3300), end: bce(1200), color: '#5a4320' },
  { name: 'Iron Age & Classical antiquity', start: bce(1200), end: 476, color: '#3d3550' },
  { name: 'Middle Ages', start: 476, end: 1500, color: '#2f3f52' },
  { name: 'Early modern period', start: 1500, end: 1800, color: '#2c4a45' },
  { name: 'Late modern period', start: 1800, end: 1945, color: '#3a4a2c' },
  { name: 'Contemporary era', start: 1945, end: NOW, color: '#4a2c3a' },
];
