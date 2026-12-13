import { SolarTimes, timeStringToMinutes } from '../utils/solarMedenine';
import { PrayerDayEntry } from '../data/medeninePrayerTimes';

interface SolarArcChartProps {
  solar: SolarTimes;
  prayers: PrayerDayEntry;
  currentMinutes: number | null; // null if not viewing today
}

export function SolarArcChart({ solar, prayers, currentMinutes }: SolarArcChartProps) {
  // SVG coordinate system: width 760, height 230
  // Horizontal axis: 00:00 (x=700, right in RTL feel) -> 24:00 (x=60, left)
  // Actually let's map time linearly from right (00:00 -> x=710) to left (24:00 -> x=50)
  // so East/Morning is on the right and West/Evening is on the left, natural for RTL reading!
  const width = 760;
  const height = 220;
  const xStart = 710; // 00:00 (Right)
  const xEnd = 50; // 24:00 (Left)
  const horizonY = 148;
  const amplitude = 96;

  const timeToX = (minutes: number) => {
    const clamped = Math.max(0, Math.min(1440, minutes));
    return xStart - (clamped / 1440) * (xStart - xEnd);
  };

  // Smooth elevation curve: peaks at solarNoon, crosses horizonY at sunrise & sunset
  const sunriseM = solar.sunriseMinutes;
  const sunsetM = solar.sunsetMinutes;
  const noonM = solar.solarNoonMinutes;
  const halfDay = Math.max(60, (sunsetM - sunriseM) / 2);

  const elevationY = (minutes: number) => {
    // Cosine wave scaled so it crosses 0 at sunrise and sunset
    const phase = ((minutes - noonM) / halfDay) * (Math.PI / 2);
    if (minutes >= sunriseM && minutes <= sunsetM) {
      return horizonY - Math.cos(phase) * amplitude;
    }
    // Gentle dip below horizon at night
    const nightOffset =
      minutes < sunriseM ? sunriseM - minutes : minutes - sunsetM;
    const nightHalf = (1440 - (sunsetM - sunriseM)) / 2;
    const nightPhase = Math.min(1, nightOffset / Math.max(60, nightHalf));
    return horizonY + Math.sin(nightPhase * Math.PI * 0.5) * 34;
  };

  // Build full 24h path and daytime filled arc path
  const fullPoints: string[] = [];
  for (let m = 0; m <= 1440; m += 15) {
    fullPoints.push(`${timeToX(m).toFixed(1)},${elevationY(m).toFixed(1)}`);
  }

  const dayPoints: string[] = [`${timeToX(sunriseM).toFixed(1)},${horizonY}`];
  for (let m = sunriseM; m <= sunsetM; m += 10) {
    dayPoints.push(`${timeToX(m).toFixed(1)},${elevationY(m).toFixed(1)}`);
  }
  dayPoints.push(`${timeToX(sunsetM).toFixed(1)},${horizonY}`);

  const sunX = currentMinutes !== null ? timeToX(currentMinutes) : timeToX(noonM);
  const sunY = currentMinutes !== null ? elevationY(currentMinutes) : elevationY(noonM);
  const isDaytimeNow =
    currentMinutes !== null
      ? currentMinutes >= sunriseM && currentMinutes <= sunsetM
      : true;

  const markers = [
    { label: 'الصبح', time: prayers.fajr, min: timeStringToMinutes(prayers.fajr), accent: '#14532D' },
    { label: 'الشروق', time: solar.sunrise, min: sunriseM, accent: '#9A6B2F' },
    { label: 'الظهر', time: prayers.dhuhr, min: timeStringToMinutes(prayers.dhuhr), accent: '#14532D' },
    { label: 'العصر', time: prayers.asr, min: timeStringToMinutes(prayers.asr), accent: '#14532D' },
    { label: 'الغروب', time: solar.sunset, min: sunsetM, accent: '#9A6B2F' },
    { label: 'العشاء', time: prayers.isha, min: timeStringToMinutes(prayers.isha), accent: '#14532D' },
  ];

  return (
    <div className="w-full overflow-hidden">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto select-none"
        role="img"
        aria-label="المسار اليومي للشمس ومواقيت الصلاة في مدينة مدنين"
      >
        <defs>
          <linearGradient id="medenineDayFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#9A6B2F" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#9A6B2F" stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {/* Subtle daylight fill under the solar arc */}
        <polygon points={dayPoints.join(' ')} fill="url(#medenineDayFill)" />

        {/* Horizon line */}
        <line
          x1={xEnd}
          y1={horizonY}
          x2={xStart}
          y2={horizonY}
          stroke="#D6CEBE"
          strokeWidth="1"
          strokeDasharray="4 4"
        />

        {/* Full 24h solar curve */}
        <polyline
          fill="none"
          stroke="#9A6B2F"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={fullPoints.join(' ')}
        />

        {/* Key prayer & solar markers */}
        {markers.map((marker) => {
          const cx = timeToX(marker.min);
          const cy = elevationY(marker.min);
          const isSolarEdge = marker.label === 'الشروق' || marker.label === 'الغروب';
          const isNight = marker.label === 'الصبح' || marker.label === 'العشاء';
          const labelY = isSolarEdge
            ? horizonY - 28
            : isNight
              ? horizonY + 42
              : cy - 24;

          return (
            <g key={marker.label}>
              <line
                x1={cx}
                y1={cy}
                x2={cx}
                y2={horizonY}
                stroke={marker.accent}
                strokeOpacity="0.25"
                strokeWidth="1"
              />
              <circle
                cx={cx}
                cy={cy}
                r="3.5"
                fill="#FAF8F3"
                stroke={marker.accent}
                strokeWidth="1.75"
              />
              <text
                x={cx}
                y={labelY}
                textAnchor="middle"
                fill="#1C1B18"
                fontSize="12"
                fontWeight="600"
              >
                {marker.label}
              </text>
              <text
                x={cx}
                y={labelY + 14}
                textAnchor="middle"
                fill="#645E54"
                fontSize="11"
                fontFamily="IBM Plex Mono, monospace"
              >
                {marker.time}
              </text>
            </g>
          );
        })}

        {/* Current Sun / Moon Position Indicator */}
        <g>
          <circle
            cx={sunX}
            cy={sunY}
            r="11"
            fill={isDaytimeNow ? '#9A6B2F' : '#14532D'}
            fillOpacity="0.16"
          />
          <circle
            cx={sunX}
            cy={sunY}
            r="5.5"
            fill={isDaytimeNow ? '#9A6B2F' : '#14532D'}
          />
        </g>

        {/* Horizon direction cues */}
        <text x={xStart - 4} y={horizonY - 8} textAnchor="end" fill="#645E54" fontSize="11">
          الشرق
        </text>
        <text x={xEnd + 4} y={horizonY - 8} textAnchor="start" fill="#645E54" fontSize="11">
          الغرب
        </text>
      </svg>
    </div>
  );
}
