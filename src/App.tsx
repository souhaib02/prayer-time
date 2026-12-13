import { useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  FileText,
  RotateCcw,
  Sun,
  Sunrise,
  Sunset,
} from 'lucide-react';
import { IslamicDivider, IslamicStarIcon } from './components/IslamicDivider';
import { ScheduleExplorer, SimpleDate } from './components/ScheduleExplorer';
import { SolarArcChart } from './components/SolarArcChart';
import {
  getMedeninePrayerTimes,
  TUNISIAN_MONTHS,
} from './data/medeninePrayerTimes';
import {
  addDaysToDate,
  formatDurationArabic,
  formatIsoDate,
  getArabicWeekday,
  getHijriDateArabic,
  getMedenineSolarTimes,
  getTunisNowParts,
  parseIsoDate,
  timeStringToMinutes,
} from './utils/solarMedenine';

interface DailySlot {
  id: 'fajr' | 'sunrise' | 'dhuhr' | 'asr' | 'sunset' | 'maghrib' | 'isha';
  label: string;
  time: string;
  kind: 'prayer' | 'solar';
  sublabel: string;
}

export default function App() {
  const [tunisNow, setTunisNow] = useState(() => getTunisNowParts());
  const [selectedDate, setSelectedDate] = useState<SimpleDate>(() => {
    const now = getTunisNowParts();
    return { year: now.year, month: now.month, day: now.day };
  });

  // Update Tunis live clock every second
  useEffect(() => {
    const timer = window.setInterval(() => {
      setTunisNow(getTunisNowParts());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const todayDate: SimpleDate = useMemo(
    () => ({
      year: tunisNow.year,
      month: tunisNow.month,
      day: tunisNow.day,
    }),
    [tunisNow.year, tunisNow.month, tunisNow.day]
  );

  const isViewingToday =
    selectedDate.year === todayDate.year &&
    selectedDate.month === todayDate.month &&
    selectedDate.day === todayDate.day;

  const isFeb29 = selectedDate.month === 2 && selectedDate.day === 29;

  const prayers = useMemo(
    () => getMedeninePrayerTimes(selectedDate.month, selectedDate.day),
    [selectedDate.month, selectedDate.day]
  );

  const solar = useMemo(
    () => getMedenineSolarTimes(selectedDate.year, selectedDate.month, selectedDate.day),
    [selectedDate.year, selectedDate.month, selectedDate.day]
  );

  const dailySlots: DailySlot[] = useMemo(
    () => [
      {
        id: 'fajr',
        label: 'الصبح',
        time: prayers.fajr,
        kind: 'prayer',
        sublabel: 'الجدول المعتمد',
      },
      {
        id: 'sunrise',
        label: 'الشروق',
        time: solar.sunrise,
        kind: 'solar',
        sublabel: 'شروق الشمس بمدنين',
      },
      {
        id: 'dhuhr',
        label: 'الظهر',
        time: prayers.dhuhr,
        kind: 'prayer',
        sublabel: 'الجدول المعتمد',
      },
      {
        id: 'asr',
        label: 'العصر',
        time: prayers.asr,
        kind: 'prayer',
        sublabel: 'الجدول المعتمد',
      },
      {
        id: 'sunset',
        label: 'الغروب',
        time: solar.sunset,
        kind: 'solar',
        sublabel: 'غروب الشمس بمدنين',
      },
      {
        id: 'maghrib',
        label: 'المغرب',
        time: prayers.maghrib,
        kind: 'prayer',
        sublabel: 'الجدول المعتمد',
      },
      {
        id: 'isha',
        label: 'العشاء',
        time: prayers.isha,
        kind: 'prayer',
        sublabel: 'الجدول المعتمد',
      },
    ],
    [prayers, solar.sunrise, solar.sunset]
  );

  // Next event & live countdown (based on real-time Tunis clock for Today)
  const countdownInfo = useMemo(() => {
    const todayPrayers = getMedeninePrayerTimes(todayDate.month, todayDate.day);
    const todaySolar = getMedenineSolarTimes(
      todayDate.year,
      todayDate.month,
      todayDate.day
    );
    const orderedEvents: Array<{
      id: DailySlot['id'];
      label: string;
      time: string;
      seconds: number;
    }> = [
      {
        id: 'fajr',
        label: 'الصبح',
        time: todayPrayers.fajr,
        seconds: timeStringToMinutes(todayPrayers.fajr) * 60,
      },
      {
        id: 'sunrise',
        label: 'الشروق',
        time: todaySolar.sunrise,
        seconds: timeStringToMinutes(todaySolar.sunrise) * 60,
      },
      {
        id: 'dhuhr',
        label: 'الظهر',
        time: todayPrayers.dhuhr,
        seconds: timeStringToMinutes(todayPrayers.dhuhr) * 60,
      },
      {
        id: 'asr',
        label: 'العصر',
        time: todayPrayers.asr,
        seconds: timeStringToMinutes(todayPrayers.asr) * 60,
      },
      {
        id: 'maghrib',
        label: 'المغرب',
        time: todayPrayers.maghrib,
        seconds: timeStringToMinutes(todayPrayers.maghrib) * 60,
      },
      {
        id: 'isha',
        label: 'العشاء',
        time: todayPrayers.isha,
        seconds: timeStringToMinutes(todayPrayers.isha) * 60,
      },
    ];

    const nowSec = tunisNow.totalSecondsSinceMidnight;
    let nextIdx = orderedEvents.findIndex((ev) => ev.seconds > nowSec);

    if (nextIdx === -1) {
      // After Isha: next event is tomorrow's Fajr
      const tomorrow = addDaysToDate(
        todayDate.year,
        todayDate.month,
        todayDate.day,
        1
      );
      const tomorrowPrayers = getMedeninePrayerTimes(tomorrow.month, tomorrow.day);
      const tomorrowFajrSec = timeStringToMinutes(tomorrowPrayers.fajr) * 60 + 86400;
      const ishaSec = orderedEvents[orderedEvents.length - 1].seconds;
      const remaining = Math.max(0, tomorrowFajrSec - nowSec);
      const span = Math.max(1, tomorrowFajrSec - ishaSec);
      const progress = Math.min(100, Math.max(0, ((nowSec - ishaSec) / span) * 100));

      return {
        nextId: 'fajr' as DailySlot['id'],
        nextLabel: 'صلاة الصبح (غداً)',
        nextTime: tomorrowPrayers.fajr,
        remainingSeconds: remaining,
        progressPercent: progress,
      };
    }

    const nextEvent = orderedEvents[nextIdx];
    const prevSec =
      nextIdx === 0
        ? timeStringToMinutes(
            getMedeninePrayerTimes(
              ...(() => {
                const yest = addDaysToDate(
                  todayDate.year,
                  todayDate.month,
                  todayDate.day,
                  -1
                );
                return [yest.month, yest.day] as const;
              })()
            ).isha
          ) *
            60 -
          86400
        : orderedEvents[nextIdx - 1].seconds;

    const remaining = Math.max(0, nextEvent.seconds - nowSec);
    const span = Math.max(1, nextEvent.seconds - prevSec);
    const progress = Math.min(100, Math.max(0, ((nowSec - prevSec) / span) * 100));

    return {
      nextId: nextEvent.id,
      nextLabel: nextEvent.id === 'sunrise' ? 'شروق الشمس' : `صلاة ${nextEvent.label}`,
      nextTime: nextEvent.time,
      remainingSeconds: remaining,
      progressPercent: progress,
    };
  }, [tunisNow.totalSecondsSinceMidnight, todayDate]);

  const formatCountdown = (totalSeconds: number) => {
    const h = Math.floor(totalSeconds / 3600);
    const m = Math.floor((totalSeconds % 3600) / 60);
    const s = totalSeconds % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const selectedWeekday = getArabicWeekday(
    selectedDate.year,
    selectedDate.month,
    selectedDate.day
  );
  const selectedMonthName = TUNISIAN_MONTHS[selectedDate.month - 1]?.nameAr ?? '';
  const selectedHijri = getHijriDateArabic(
    selectedDate.year,
    selectedDate.month,
    selectedDate.day
  );

  const tunisClockText = `${String(tunisNow.hour).padStart(2, '0')}:${String(
    tunisNow.minute
  ).padStart(2, '0')}:${String(tunisNow.second).padStart(2, '0')}`;

  const handleJumpToToday = () => {
    setSelectedDate(todayDate);
    document.getElementById('today')?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleSelectFromTable = (date: SimpleDate) => {
    setSelectedDate(date);
    document.getElementById('today')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div id="top" className="min-h-screen flex flex-col bg-[#FAF8F3] text-[#1C1B18]">
      {/* Sticky Header — Strictly 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-30 bg-[#FAF8F3]/95 backdrop-blur-sm border-b border-[#E3DDD0] no-print">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-3.5 flex items-center justify-between gap-8">
          <a
            href="#today"
            className="font-display text-2xl font-bold text-[#14532D] whitespace-nowrap shrink-0"
          >
            مواقيت مدنين
          </a>

          <nav
            aria-label="التنقل الرئيسي"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-[#645E54]"
          >
            <a
              href="#today"
              className="hover:text-[#14532D] hover:underline underline-offset-8 transition-colors whitespace-nowrap shrink-0"
            >
              مواقيت اليوم
            </a>
            <a
              href="#solar"
              className="hover:text-[#14532D] hover:underline underline-offset-8 transition-colors whitespace-nowrap shrink-0"
            >
              الشروق والغروب
            </a>
            <a
              href="#schedule"
              className="hover:text-[#14532D] hover:underline underline-offset-8 transition-colors whitespace-nowrap shrink-0"
            >
              الأسبوع والشهر
            </a>
            <a
              href="#source"
              className="hover:text-[#14532D] hover:underline underline-offset-8 transition-colors whitespace-nowrap shrink-0"
            >
              المرجع المعتمد
            </a>
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={handleJumpToToday}
              className="px-4 py-2 text-sm font-medium text-[#FAF8F3] bg-[#14532D] rounded-lg hover:bg-[#166534] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              توقيت اليوم
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
        {/* Section 1: Hero & Selected Day Prayer Times */}
        <section id="today" className="scroll-mt-24">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm text-[#645E54] mb-3">
                <span>ولاية مدنين، الجمهورية التونسية</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">خط العرض 33.35° شمالاً</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">خط الطول 10.51° شرقاً</span>
              </div>

              <h1
                className="font-display text-4xl sm:text-5xl font-bold text-[#1C1B18] leading-tight"
                style={{ textWrap: 'balance' }}
              >
                مواقيت الصلاة والشروق والغروب بمدينة مدنين
              </h1>
            </div>

            {/* Live Tunis Clock & Date Display */}
            <div className="flex flex-col sm:items-end gap-1 bg-[#F2EFE7] border border-[#E3DDD0] rounded-xl px-5 py-4 shrink-0">
              <div className="flex items-center gap-2 text-xs text-[#645E54]">
                <Clock className="w-3.5 h-3.5 text-[#9A6B2F]" />
                <span>التوقيت المحلي لمدينة مدنين (UTC+1)</span>
              </div>
              <div className="font-mono tabular-nums text-2xl sm:text-3xl font-semibold text-[#1C1B18] tracking-tight">
                {tunisClockText}
              </div>
              <div className="text-xs text-[#645E54] tabular-nums">
                {selectedWeekday} {selectedDate.day} {selectedMonthName} {selectedDate.year}
                {selectedHijri ? ` · ${selectedHijri}` : ''}
              </div>
            </div>
          </div>

          {/* Focal Anchor: Next Prayer Countdown + Date Selector */}
          <div className="mt-8 bg-[#F2EFE7] border border-[#E3DDD0] rounded-2xl p-5 sm:p-7">
            <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <div className="flex items-center gap-2 text-xs font-medium text-[#14532D] mb-1.5">
                  <IslamicStarIcon className="w-4 h-4 text-[#9A6B2F]" />
                  <span>
                    {isViewingToday
                      ? 'الحدث القادم حسب التوقيت الحالي لمدنين'
                      : `معاينة مواقيت يوم ${selectedWeekday} ${selectedDate.day} ${selectedMonthName} ${selectedDate.year}`}
                  </span>
                </div>

                {isViewingToday ? (
                  <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
                    <span className="font-display text-3xl sm:text-4xl font-bold text-[#1C1B18]">
                      {countdownInfo.nextLabel}
                    </span>
                    <span className="font-mono tabular-nums text-xl sm:text-2xl font-semibold text-[#14532D]">
                      {countdownInfo.nextTime}
                    </span>
                    <span className="text-sm text-[#645E54]">
                      متبقي{' '}
                      <strong className="font-mono tabular-nums text-[#1C1B18] font-semibold">
                        {formatCountdown(countdownInfo.remainingSeconds)}
                      </strong>
                    </span>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="font-display text-2xl sm:text-3xl font-bold text-[#1C1B18]">
                      {selectedWeekday} {selectedDate.day} {selectedMonthName} {selectedDate.year}
                    </span>
                    <button
                      type="button"
                      onClick={handleJumpToToday}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#14532D] bg-[#FAF8F3] border border-[#14532D]/30 rounded-lg hover:bg-[#14532D]/5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>العودة إلى اليوم</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Date Stepper & Date Picker */}
              <div className="flex flex-wrap items-center gap-2 no-print">
                <button
                  type="button"
                  onClick={() =>
                    setSelectedDate((prev) =>
                      addDaysToDate(prev.year, prev.month, prev.day, -1)
                    )
                  }
                  className="inline-flex items-center gap-1 px-3 py-2 text-xs sm:text-sm font-medium text-[#1C1B18] bg-[#FAF8F3] border border-[#D6CEBE] rounded-lg hover:bg-[#EFECE3] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <ChevronRight className="w-4 h-4" />
                  <span>اليوم السابق</span>
                </button>

                <label className="sr-only" htmlFor="medenine-date-picker">
                  اختر التاريخ
                </label>
                <input
                  id="medenine-date-picker"
                  type="date"
                  value={formatIsoDate(
                    selectedDate.year,
                    selectedDate.month,
                    selectedDate.day
                  )}
                  onChange={(e) => {
                    const parsed = parseIsoDate(e.target.value);
                    if (parsed) setSelectedDate(parsed);
                  }}
                  className="px-3 py-2 text-xs sm:text-sm font-mono tabular-nums text-[#1C1B18] bg-[#FAF8F3] border border-[#D6CEBE] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#14532D]/40"
                />

                <button
                  type="button"
                  onClick={() =>
                    setSelectedDate((prev) =>
                      addDaysToDate(prev.year, prev.month, prev.day, 1)
                    )
                  }
                  className="inline-flex items-center gap-1 px-3 py-2 text-xs sm:text-sm font-medium text-[#1C1B18] bg-[#FAF8F3] border border-[#D6CEBE] rounded-lg hover:bg-[#EFECE3] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <span>اليوم التالي</span>
                  <ChevronLeft className="w-4 h-4" />
                </button>
              </div>
            </div>

            {isViewingToday && (
              <div className="mt-5">
                <div
                  className="h-1.5 w-full bg-[#E3DDD0] rounded-full overflow-hidden"
                  role="progressbar"
                  aria-valuenow={Math.round(countdownInfo.progressPercent)}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label="التقدم الزمني نحو الصلاة القادمة"
                >
                  <div
                    className="h-full bg-[#14532D] transition-[width] duration-500"
                    style={{ width: `${countdownInfo.progressPercent}%` }}
                  />
                </div>
              </div>
            )}

            {isFeb29 && (
              <p className="mt-4 text-xs text-[#78350F] bg-[#FAF8F3] border border-[#D6CEBE] rounded-lg px-3.5 py-2">
                ملاحظة: يوم 29 فيفري غير مملوء في الوثيقة المرفقة؛ تم عرض مواقيت 28 فيفري تلقائياً مع حساب فلكي دقيق للشروق والغروب لهذا التاريخ.
              </p>
            )}
          </div>

          {/* Daily 7-Slot Timetable Grid (5 PDF Prayers + Astronomical Sunrise & Sunset) */}
          <div className="mt-6 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-3">
            {dailySlots.map((slot) => {
              const isNext = isViewingToday && countdownInfo.nextId === slot.id;
              const isSolar = slot.kind === 'solar';

              return (
                <div
                  key={slot.id}
                  className={`flex flex-col justify-between p-4 rounded-xl border transition-colors ${
                    isNext
                      ? 'bg-[#14532D] text-[#FAF8F3] border-[#14532D]'
                      : isSolar
                        ? 'bg-[#F2EFE7] text-[#1C1B18] border-[#D6CEBE]'
                        : 'bg-[#FAF8F3] text-[#1C1B18] border-[#E3DDD0]'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`font-display text-xl font-bold ${
                          isNext
                            ? 'text-[#FAF8F3]'
                            : isSolar
                              ? 'text-[#78350F]'
                              : 'text-[#1C1B18]'
                        }`}
                      >
                        {slot.label}
                      </span>
                      {isNext && (
                        <span className="text-[11px] font-medium text-[#FAF8F3]/90 whitespace-nowrap">
                          القادم
                        </span>
                      )}
                    </div>
                    <p
                      className={`text-[11px] mt-0.5 ${
                        isNext ? 'text-[#FAF8F3]/80' : 'text-[#645E54]'
                      }`}
                    >
                      {slot.sublabel}
                    </p>
                  </div>

                  <div
                    className={`mt-4 font-mono tabular-nums text-2xl font-semibold tracking-tight ${
                      isNext
                        ? 'text-[#FAF8F3]'
                        : isSolar
                          ? 'text-[#9A6B2F]'
                          : 'text-[#14532D]'
                    }`}
                  >
                    {slot.time}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <IslamicDivider />

        {/* Section 2: Sunrise, Sunset & Solar Cycle for Medenine */}
        <section id="solar" className="scroll-mt-24">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between mb-6">
            <div>
              <p className="text-xs font-medium text-[#645E54] mb-1">
                الحساب الفلكي الشمسي · مدنين (33.3549° شمالاً، 10.5055° شرقاً)
              </p>
              <h2 className="font-display text-3xl md:text-4xl font-bold text-[#1C1B18]">
                مواعيد الشروق والغروب ومسار الشمس
              </h2>
            </div>
            <p className="text-xs text-[#645E54] tabular-nums">
              {selectedWeekday} {selectedDate.day} {selectedMonthName} {selectedDate.year}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
            <div className="p-4 bg-[#F2EFE7] border border-[#E3DDD0] rounded-xl">
              <div className="flex items-center justify-between text-xs text-[#645E54]">
                <span>وقت الشروق</span>
                <Sunrise className="w-4 h-4 text-[#9A6B2F]" />
              </div>
              <div className="mt-2 font-mono tabular-nums text-2xl font-semibold text-[#1C1B18]">
                {solar.sunrise}
              </div>
              <p className="mt-1 text-xs text-[#645E54]">بزوغ قرص الشمس في أفق مدنين</p>
            </div>

            <div className="p-4 bg-[#F2EFE7] border border-[#E3DDD0] rounded-xl">
              <div className="flex items-center justify-between text-xs text-[#645E54]">
                <span>وقت الغروب</span>
                <Sunset className="w-4 h-4 text-[#9A6B2F]" />
              </div>
              <div className="mt-2 font-mono tabular-nums text-2xl font-semibold text-[#1C1B18]">
                {solar.sunset}
              </div>
              <p className="mt-1 text-xs text-[#645E54]">
                الغروب الفلكي (أذان المغرب المعتمد: {prayers.maghrib})
              </p>
            </div>

            <div className="p-4 bg-[#F2EFE7] border border-[#E3DDD0] rounded-xl">
              <div className="flex items-center justify-between text-xs text-[#645E54]">
                <span>الزوال الفلكي</span>
                <Sun className="w-4 h-4 text-[#9A6B2F]" />
              </div>
              <div className="mt-2 font-mono tabular-nums text-2xl font-semibold text-[#1C1B18]">
                {solar.solarNoon}
              </div>
              <p className="mt-1 text-xs text-[#645E54]">
                منتصف النهار الشمسي (الظهر: {prayers.dhuhr})
              </p>
            </div>

            <div className="p-4 bg-[#F2EFE7] border border-[#E3DDD0] rounded-xl">
              <div className="flex items-center justify-between text-xs text-[#645E54]">
                <span>طول النهار والليل</span>
                <Clock className="w-4 h-4 text-[#14532D]" />
              </div>
              <div className="mt-2 font-sans tabular-nums text-xl font-semibold text-[#14532D]">
                {formatDurationArabic(solar.daylightMinutes)}
              </div>
              <p className="mt-1 text-xs text-[#645E54] tabular-nums">
                الليل: {formatDurationArabic(solar.nightMinutes)}
              </p>
            </div>
          </div>

          <div className="bg-[#FAF8F3] border border-[#E3DDD0] rounded-2xl p-4 sm:p-6">
            <SolarArcChart
              solar={solar}
              prayers={prayers}
              currentMinutes={
                isViewingToday ? tunisNow.hour * 60 + tunisNow.minute : null
              }
            />
          </div>
        </section>

        <IslamicDivider />

        {/* Section 3: Weekly & Monthly Schedule Explorer */}
        <ScheduleExplorer
          selectedDate={selectedDate}
          todayDate={todayDate}
          onSelectDate={handleSelectFromTable}
        />

        <IslamicDivider />

        {/* Section 4: Source & Methodology */}
        <section
          id="source"
          className="scroll-mt-24 bg-[#F2EFE7] border border-[#E3DDD0] rounded-2xl p-6 sm:p-8"
        >
          <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
            <div className="max-w-2xl">
              <p className="text-xs font-medium text-[#645E54] mb-1.5">
                التوثيق والمنهجية
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#1C1B18]">
                المرجع المعتمد لمواقيت مدينة مدنين
              </h2>
              <p className="mt-2.5 text-sm leading-relaxed text-[#4A453D]">
                تعتمد أوقات الصلوات الخمس (الصبح، الظهر، العصر، المغرب، العشاء) في هذا الموقع
                بشكل كامل على جدول مواقيت الصلاة الرسمي المرفق الخاص بمدينة مدنين على مدار
                اثني عشر شهراً. أما أوقات الشروق والغروب والزوال الفلكي فيتم احتسابها فلكياً
                بدقة للإحداثيات الجغرافية لمدينة مدنين (33.3549° شمالاً، 10.5055° شرقاً)
                وفق التوقيت التونسي القياسي (UTC+1).
              </p>
            </div>

            <div className="shrink-0 no-print">
              <a
                href="/assets/aistudio/Copy_of_prayerTime-ar_4151b31f.pdf"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-[#14532D] bg-[#FAF8F3] border border-[#14532D]/35 rounded-lg hover:bg-[#14532D] hover:text-[#FAF8F3] transition-colors whitespace-nowrap shrink-0"
              >
                <FileText className="w-4 h-4" />
                <span>عرض الوثيقة الأصلية (PDF)</span>
              </a>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#E3DDD0] bg-[#F2EFE7]/60 mt-12">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#645E54]">
          <span>مواقيت الصلاة لمدينة مدنين · الجمهورية التونسية</span>
          <span>الأوقات بالصيغة المعتمدة (24 ساعة) حسب توقيت تونس</span>
        </div>
      </footer>
    </div>
  );
}
