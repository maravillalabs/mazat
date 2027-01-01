// A narrow, antialiased edge in the measured drawing. All distances are
// in millimetres except the repeating knit, which follows the atlas grain.
export const clamp = t => t < 0 ? 0 : t > 1 ? 1 : t;
export const wave = t => Math.cos(t * 2 * Math.PI);
export function smooth(t) {
  const k = clamp(t);
  return k * k * (3 - 2 * k);
}

export class Ink {
  constructor(colors) {
    this.swatches = colors.map(c => c.match(/[0-9a-f]{2}/gi).map(x => parseInt(x, 16)));
  }

  fill(edge, tone, color = 0) {
    if (edge <= -0.5) return false;
    this.alpha = clamp(edge + 0.5);
    this.r = this.g = this.b = 0;
    this.mix(color, tone);
    return true;
  }

  mix(color, tone = 1, amount = 1) {
    if (amount <= 0) return;
    const rgb = this.swatches[color];
    const lift = Math.max(0, tone - 1) * 0.42;
    const value = Math.min(1, tone) - lift;
    this.r += (value * rgb[0] + 255 * lift - this.r) * amount;
    this.g += (value * rgb[1] + 255 * lift - this.g) * amount;
    this.b += (value * rgb[2] + 255 * lift - this.b) * amount;
  }

  line(distance, width, color, tone = 1) {
    this.mix(color, tone, clamp((width * 0.5 - Math.abs(distance)) * 1.4 + 0.5));
  }

  // A recessed seam, lip and topstitch. Keep highlights on the same
  // side as the light source, including when two panels meet at the back.
  welt(distance, color = 0, phase) {
    if (distance < -1.6 || distance > 4.5) return;
    this.line(distance, 1.35, color, 0.62);
    this.line(distance - 1.18, 0.76, color, 1.14);
    if (phase !== undefined && wave(phase / 3.6) < 0.47)
      this.line(distance - 3.15, 0.7, color, 0.8);
  }

  trim(distance, width, color = 0, tone = 0.94) {
    if (distance > width + 1.5) return;
    this.mix(color, tone, clamp(width - distance + 0.5));
    this.line(distance - 0.65, 1.4, color, 0.6);
    this.line(distance - 1.92, 0.85, color, 1.25);
    this.line(distance - width + 2.1, 0.72, color, 0.76);
    this.line(distance - width, 1.4, color, 0.62);
    this.line(distance - width - 1.06, 0.78, color, 1.16);
  }

  write(data, i) {
    data[i] = Math.round(this.r);
    data[i + 1] = Math.round(this.g);
    data[i + 2] = Math.round(this.b);
    data[i + 3] = Math.round(255 * this.alpha);
  }
}
