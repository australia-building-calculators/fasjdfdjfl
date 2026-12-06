// State-wide, full-day public holidays that fall Monday–Friday in 2027.
// Source: Fair Work Ombudsman 2027 public holidays page (read 5 December 2026).
// Part-day, area-only and public-service-only days are left out and described in `note`.
const common = [['01-01', 'New Year’s Day'], ['01-26', 'Australia Day'], ['03-26', 'Good Friday'], ['03-29', 'Easter Monday']];
const xmas = [['12-27', 'Additional day for Christmas'], ['12-28', 'Additional day for Boxing Day']];
export const HOLIDAYS_2027 = {
  nsw: { name: 'New South Wales', days: [...common, ['04-26', 'Additional day for Anzac Day'], ['06-14', 'King’s Birthday'], ['10-04', 'Labour Day'], ...xmas], note: '' },
  vic: { name: 'Victoria', days: [...common, ['03-08', 'Labour Day'], ['06-14', 'King’s Birthday'], ['11-02', 'Melbourne Cup'], ...xmas], note: 'The Friday before the AFL Grand Final is also a holiday. Its date was not confirmed, so it is not subtracted: expect one fewer working day. Some regional areas swap Melbourne Cup for another date.' },
  qld: { name: 'Queensland', days: [...common, ['04-26', 'Anzac Day'], ['05-03', 'Labour Day'], ['10-04', 'King’s Birthday'], ...xmas], note: 'Show holidays (including the Brisbane show on 11 August) apply only in some areas. Christmas Eve has a part-day holiday.' },
  wa: { name: 'Western Australia', days: [...common, ['03-01', 'Labour Day'], ['04-26', 'Additional day for Anzac Day'], ['06-07', 'Western Australia Day'], ['09-27', 'King’s Birthday'], ...xmas], note: 'Some regional areas observe the King’s Birthday on a different date.' },
  sa: { name: 'South Australia', days: [...common, ['03-08', 'Adelaide Cup Day'], ['06-14', 'King’s Birthday'], ['10-04', 'Labour Day'], ['12-27', 'Additional day for Christmas'], ['12-28', 'Additional day for Proclamation Day']], note: 'Christmas Eve and New Year’s Eve have part-day holidays.' },
  tas: { name: 'Tasmania', days: [...common, ['03-08', 'Eight Hours Day'], ['06-14', 'King’s Birthday'], ['12-27', 'Additional day for Christmas'], ['12-28', 'Boxing Day']], note: 'Regatta, show and Recreation Day holidays apply only in some areas. Easter Tuesday is generally for the Tasmanian Public Service only.' },
  act: { name: 'Australian Capital Territory', days: [...common, ['03-08', 'Canberra Day'], ['04-26', 'Anzac Day'], ['05-31', 'Reconciliation Day'], ['06-14', 'King’s Birthday'], ['10-04', 'Labour Day'], ...xmas], note: '' },
  nt: { name: 'Northern Territory', days: [...common, ['04-26', 'Anzac Day'], ['05-03', 'May Day'], ['06-14', 'King’s Birthday'], ['08-02', 'Picnic Day'], ...xmas], note: 'Christmas Eve and New Year’s Eve have part-day holidays.' }
};

export function workingDays2027(code) {
  const off = new Set(HOLIDAYS_2027[code].days.map(([d]) => `2027-${d}`));
  const months = Array.from({ length: 12 }, () => ({ weekdays: 0, working: 0 }));
  for (let t = Date.UTC(2027, 0, 1); t < Date.UTC(2028, 0, 1); t += 86400000) {
    const date = new Date(t);
    if (date.getUTCDay() % 6 === 0) continue;
    const month = months[date.getUTCMonth()];
    month.weekdays += 1;
    if (!off.has(date.toISOString().slice(0, 10))) month.working += 1;
  }
  return { months, weekdays: months.reduce((a, m) => a + m.weekdays, 0), working: months.reduce((a, m) => a + m.working, 0) };
}
