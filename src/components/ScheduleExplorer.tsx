import { useMemo, useState, useEffect } from 'react';
import { Calendar, ChevronLeft, ChevronRight, Download, Printer } from 'lucide-react';
import {
  getMedeninePrayerTimes,
  TUNISIAN_MONTHS,
} from '../data/medeninePrayerTimes';
import {
  addDaysToDate,
  getArabicWeekday,
  getMedenineSolarTimes,
} from '../utils/solarMedenine';

export interface SimpleDate {
  year: number;
  month: number;
  day: number;
}

interface ScheduleExplorerProps {
  selectedDate: SimpleDate;
  todayDate: SimpleDate;
  onSelectDate: (date: SimpleDate) => void;
}

type ViewMode = 'week' | 'month';

interface ScheduleRow {
  year: number;
  month: number;
  day: number;
  monthName: string;
  weekday: string;
  fajr: string;
  sunrise: string;
  dhuhr: string;
  asr: string;
  maghrib: string;
  sunset: string;
  isha: string;
  isToday: boolean;
  isSelected: boolean;
  isFriday: boolean;
}

function isSameDate(a: SimpleDate, b: SimpleDate): boolean {
  return a.year === b.year && a.month === b.month && a.day === b.day;
}

function getStartOfWeekMonday(date: SimpleDate): SimpleDate {
  const utc = new Date(Date.UTC(date.year, date.month - 1, date.day, 12, 0, 0));
  const dayOfWeek = utc.getUTCDay(); // 0=Sun, 1=Mon, ...
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  return addDaysToDate(date.year, date.month, date.day, diffToMonday);
}

function getDaysInGregorianMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function ScheduleExplorer({
  selectedDate,
  todayDate,
  onSelectDate,
}: ScheduleExplorerProps) {
  const [viewMode, setViewMode] = useState<ViewMode>('week');
  const [activeMonth, setActiveMonth] = useState<number>(selectedDate.month);
  const [activeYear, setActiveYear] = useState<number>(selectedDate.year);
  const [weekAnchor, setWeekAnchor] = useState<SimpleDate>(selectedDate);

  // Sync schedule explorer when user changes the selected date from the top picker
  useEffect(() => {
    setActiveMonth(selectedDate.month);
    setActiveYear(selectedDate.year);
    setWeekAnchor(selectedDate);
  }, [selectedDate]);

  const rows: ScheduleRow[] = useMemo(() => {
    const buildRow = (y: number, m: number, d: number): ScheduleRow => {
      const prayers = getMedeninePrayerTimes(m, d);
      const solar = getMedenineSolarTimes(y, m, d);
      const monthName = TUNISIAN_MONTHS[m - 1]?.nameAr ?? '';
      const weekday = getArabicWeekday(y, m, d);
      return {
        year: y,
        month: m,
        day: d,
        monthName,
        weekday,
        fajr: prayers.fajr,
        sunrise: solar.sunrise,
        dhuhr: prayers.dhuhr,
        asr: prayers.asr,
        maghrib: prayers.maghrib,
        sunset: solar.sunset,
        isha: prayers.isha,
        isToday: isSameDate({ year: y, month: m, day: d }, todayDate),
        isSelected: isSameDate({ year: y, month: m, day: d }, selectedDate),
        isFriday: weekday === 'الجمعة',
      };
    };

    if (viewMode === 'week') {
      const monday = getStartOfWeekMonday(weekAnchor);
      const list: ScheduleRow[] = [];
      for (let i = 0; i < 7; i++) {
        const current = addDaysToDate(monday.year, monday.month, monday.day, i);
        list.push(buildRow(current.year, current.month, current.day));
      }
      return list;
    }

    const daysCount = getDaysInGregorianMonth(activeYear, activeMonth);
    const list: ScheduleRow[] = [];
    for (let d = 1; d <= daysCount; d++) {
      list.push(buildRow(activeYear, activeMonth, d));
    }
    return list;
  }, [viewMode, weekAnchor, activeYear, activeMonth, todayDate, selectedDate]);

  const weekRangeLabel = useMemo(() => {
    if (rows.length === 0) return '';
    const first = rows[0];
    const last = rows[rows.length - 1];
    if (first.month === last.month) {
      return `${first.day} – ${last.day} ${first.monthName} ${first.year}`;
    }
    return `${first.day} ${first.monthName} – ${last.day} ${last.monthName} ${last.year}`;
  }, [rows]);

  const handleExportCsv = () => {
    const header = [
      'اليوم',
      'التاريخ',
      'الصبح',
      'الشروق',
      'الظهر',
      'العصر',
      'المغرب',
      'الغروب',
      'العشاء',
    ];
    const csvRows = [
      header.join(','),
      ...rows.map((r) =>
        [
          r.weekday,
          `${r.day} ${r.monthName} ${r.year}`,
          r.fajr,
          r.sunrise,
          r.dhuhr,
          r.asr,
          r.maghrib,
          r.sunset,
          r.isha,
        ].join(',')
      ),
    ];
    const blob = new Blob(['\uFEFF' + csvRows.join('\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download =
      viewMode === 'week'
        ? `medenine-prayer-times-week-${rows[0]?.year}-${rows[0]?.month}-${rows[0]?.day}.csv`
        : `medenine-prayer-times-${activeYear}-${String(activeMonth).padStart(2, '0')}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleRowSelect = (row: ScheduleRow) => {
    onSelectDate({ year: row.year, month: row.month, day: row.day });
  };

  return (
    <section id="schedule" className="scroll-mt-24">
      <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between border-b border-[#E3DDD0] pb-6">
        <div>
          <p className="text-xs font-medium text-[#645E54] mb-1.5">
            الجدول الزمني التفصيلي · ولاية مدنين
          </p>
          <h2 className="font-display text-3xl md:text-4xl font-bold text-[#1C1B18]">
            {viewMode === 'week' ? 'مواقيت الأسبوع' : `إمساكية شهر ${TUNISIAN_MONTHS[activeMonth - 1]?.nameAr} ${activeYear}`}
          </h2>
          <p className="text-sm text-[#645E54] mt-1.5">
            {viewMode === 'week'
              ? `عرض سبعة أيام (${weekRangeLabel}) — انقر على أي يوم لعرض تفاصيله في الأعلى.`
              : 'مواقيت الشهر كاملة من الجدول المعتمد لمدنين مع أوقات الشروق والغروب الفلكية.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 no-print">
          {/* Segmented control for Week / Month */}
          <div
            className="inline-flex items-center p-1 bg-[#EFECE3] border border-[#E3DDD0] rounded-lg"
            role="tablist"
            aria-label="نمط عرض الجدول"
          >
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'week'}
              onClick={() => setViewMode('week')}
              className={`px-4 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                viewMode === 'week'
                  ? 'bg-[#FAF8F3] text-[#14532D] shadow-xs border border-[#E3DDD0]'
                  : 'text-[#645E54] hover:text-[#1C1B18]'
              }`}
            >
              عرض أسبوعي
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'month'}
              onClick={() => setViewMode('month')}
              className={`px-4 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                viewMode === 'month'
                  ? 'bg-[#FAF8F3] text-[#14532D] shadow-xs border border-[#E3DDD0]'
                  : 'text-[#645E54] hover:text-[#1C1B18]'
              }`}
            >
              عرض شهري
            </button>
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-[#1C1B18] bg-[#FAF8F3] border border-[#D6CEBE] rounded-lg hover:bg-[#F2EFE7] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-4 h-4 text-[#14532D]" />
            <span>تحميل CSV</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-[#1C1B18] bg-[#FAF8F3] border border-[#D6CEBE] rounded-lg hover:bg-[#F2EFE7] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Printer className="w-4 h-4 text-[#645E54]" />
            <span>طباعة</span>
          </button>
        </div>
      </div>

      {/* Navigation Toolbar for Week or Month */}
      <div className="mt-5 mb-6 no-print">
        {viewMode === 'week' ? (
          <div className="flex flex-wrap items-center justify-between gap-3 bg-[#F2EFE7] border border-[#E3DDD0] rounded-xl px-4 py-3">
            <div className="flex items-center gap-2 text-sm font-medium text-[#1C1B18]">
              <Calendar className="w-4 h-4 text-[#9A6B2F]" />
              <span className="tabular-nums">{weekRangeLabel}</span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setWeekAnchor((prev) =>
                    addDaysToDate(prev.year, prev.month, prev.day, -7)
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#1C1B18] bg-[#FAF8F3] border border-[#D6CEBE] rounded-lg hover:bg-[#EFECE3] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
                <span>الأسبوع السابق</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setWeekAnchor(todayDate);
                  onSelectDate(todayDate);
                }}
                className="px-3 py-2 text-xs font-medium text-[#14532D] bg-[#FAF8F3] border border-[#14532D]/30 rounded-lg hover:bg-[#14532D]/5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                الأسبوع الحالي
              </button>

              <button
                type="button"
                onClick={() =>
                  setWeekAnchor((prev) =>
                    addDaysToDate(prev.year, prev.month, prev.day, 7)
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#1C1B18] bg-[#FAF8F3] border border-[#D6CEBE] rounded-lg hover:bg-[#EFECE3] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>الأسبوع التالي</span>
                <ChevronLeft className="w-4 h-4" />
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-3 bg-[#F2EFE7] border border-[#E3DDD0] rounded-xl p-3">
            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
              <span className="text-xs font-medium text-[#645E54]">
                اختر الشهر لعرض الإمساكية الكاملة:
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setActiveYear((y) => y - 1)}
                  className="px-2.5 py-1.5 text-xs font-medium bg-[#FAF8F3] border border-[#D6CEBE] rounded-md hover:bg-[#EFECE3] cursor-pointer whitespace-nowrap shrink-0"
                  aria-label="السنة السابقة"
                >
                  السنة السابقة
                </button>
                <span className="font-mono tabular-nums text-sm font-semibold text-[#1C1B18] px-2">
                  {activeYear}
                </span>
                <button
                  type="button"
                  onClick={() => setActiveYear((y) => y + 1)}
                  className="px-2.5 py-1.5 text-xs font-medium bg-[#FAF8F3] border border-[#D6CEBE] rounded-md hover:bg-[#EFECE3] cursor-pointer whitespace-nowrap shrink-0"
                  aria-label="السنة التالية"
                >
                  السنة التالية
                </button>
              </div>
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-12 gap-1.5">
              {TUNISIAN_MONTHS.map((m) => {
                const isActive = m.month === activeMonth;
                return (
                  <button
                    key={m.month}
                    type="button"
                    onClick={() => setActiveMonth(m.month)}
                    className={`px-2.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isActive
                        ? 'bg-[#14532D] text-[#FAF8F3]'
                        : 'bg-[#FAF8F3] text-[#1C1B18] border border-[#E3DDD0] hover:bg-[#EFECE3]'
                    }`}
                  >
                    {m.nameAr}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Desktop Architectural Data Table */}
      <div className="hidden md:block overflow-x-auto bg-[#FAF8F3] border border-[#E3DDD0] rounded-xl">
        <table className="w-full text-right border-collapse">
          <thead>
            <tr className="bg-[#F2EFE7] border-b border-[#E3DDD0] text-xs font-semibold text-[#645E54]">
              <th scope="col" className="py-3.5 px-4">اليوم</th>
              <th scope="col" className="py-3.5 px-4">التاريخ</th>
              <th scope="col" className="py-3.5 px-4 text-[#14532D]">الصبح</th>
              <th scope="col" className="py-3.5 px-4 text-[#9A6B2F]">الشروق</th>
              <th scope="col" className="py-3.5 px-4">الظهر</th>
              <th scope="col" className="py-3.5 px-4">العصر</th>
              <th scope="col" className="py-3.5 px-4">المغرب</th>
              <th scope="col" className="py-3.5 px-4 text-[#9A6B2F]">الغروب</th>
              <th scope="col" className="py-3.5 px-4">العشاء</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E3DDD0] text-sm">
            {rows.map((row) => {
              const rowBg = row.isToday
                ? 'bg-[#14532D]/[0.07]'
                : row.isSelected
                  ? 'bg-[#9A6B2F]/[0.08]'
                  : row.isFriday
                    ? 'bg-[#F2EFE7]/60'
                    : 'hover:bg-[#F2EFE7]/70';

              return (
                <tr
                  key={`${row.year}-${row.month}-${row.day}`}
                  onClick={() => handleRowSelect(row)}
                  className={`transition-colors cursor-pointer ${rowBg}`}
                >
                  <td className="py-3 px-4 font-medium text-[#1C1B18] whitespace-nowrap">
                    <span>{row.weekday}</span>
                    {row.isToday && (
                      <span className="mr-2 text-xs font-semibold text-[#14532D]">
                        · اليوم
                      </span>
                    )}
                    {!row.isToday && row.isSelected && (
                      <span className="mr-2 text-xs font-medium text-[#9A6B2F]">
                        · محدد
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-4 text-[#645E54] whitespace-nowrap tabular-nums">
                    {row.day} {row.monthName}
                  </td>
                  <td className="py-3 px-4 font-mono tabular-nums font-medium text-[#1C1B18]">
                    {row.fajr}
                  </td>
                  <td className="py-3 px-4 font-mono tabular-nums text-[#9A6B2F]">
                    {row.sunrise}
                  </td>
                  <td className="py-3 px-4 font-mono tabular-nums font-medium text-[#1C1B18]">
                    {row.dhuhr}
                  </td>
                  <td className="py-3 px-4 font-mono tabular-nums font-medium text-[#1C1B18]">
                    {row.asr}
                  </td>
                  <td className="py-3 px-4 font-mono tabular-nums font-semibold text-[#14532D]">
                    {row.maghrib}
                  </td>
                  <td className="py-3 px-4 font-mono tabular-nums text-[#9A6B2F]">
                    {row.sunset}
                  </td>
                  <td className="py-3 px-4 font-mono tabular-nums font-medium text-[#1C1B18]">
                    {row.isha}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Mobile Stacked Day Cards */}
      <div className="md:hidden space-y-3">
        {rows.map((row) => (
          <button
            key={`mobile-${row.year}-${row.month}-${row.day}`}
            type="button"
            onClick={() => handleRowSelect(row)}
            className={`w-full text-right p-4 rounded-xl border transition-colors cursor-pointer ${
              row.isToday
                ? 'bg-[#14532D]/[0.06] border-[#14532D]'
                : row.isSelected
                  ? 'bg-[#9A6B2F]/[0.08] border-[#9A6B2F]'
                  : 'bg-[#FAF8F3] border-[#E3DDD0]'
            }`}
          >
            <div className="flex items-center justify-between pb-2.5 mb-2.5 border-b border-[#E3DDD0]">
              <div className="text-sm font-semibold text-[#1C1B18]">
                {row.weekday} · {row.day} {row.monthName}
              </div>
              {row.isToday ? (
                <span className="text-xs font-semibold text-[#14532D]">اليوم</span>
              ) : row.isSelected ? (
                <span className="text-xs font-medium text-[#9A6B2F]">محدد</span>
              ) : null}
            </div>

            <div className="grid grid-cols-4 gap-2 text-center">
              <div>
                <div className="text-[11px] text-[#645E54]">الصبح</div>
                <div className="font-mono tabular-nums text-xs font-semibold text-[#1C1B18] mt-0.5">
                  {row.fajr}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[#9A6B2F]">الشروق</div>
                <div className="font-mono tabular-nums text-xs font-medium text-[#9A6B2F] mt-0.5">
                  {row.sunrise}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[#645E54]">الظهر</div>
                <div className="font-mono tabular-nums text-xs font-semibold text-[#1C1B18] mt-0.5">
                  {row.dhuhr}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[#645E54]">العصر</div>
                <div className="font-mono tabular-nums text-xs font-semibold text-[#1C1B18] mt-0.5">
                  {row.asr}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[#14532D]">المغرب</div>
                <div className="font-mono tabular-nums text-xs font-semibold text-[#14532D] mt-0.5">
                  {row.maghrib}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[#9A6B2F]">الغروب</div>
                <div className="font-mono tabular-nums text-xs font-medium text-[#9A6B2F] mt-0.5">
                  {row.sunset}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[#645E54]">العشاء</div>
                <div className="font-mono tabular-nums text-xs font-semibold text-[#1C1B18] mt-0.5">
                  {row.isha}
                </div>
              </div>
            </div>
          </button>
        ))}
      </div>
    </section>
  );
}
