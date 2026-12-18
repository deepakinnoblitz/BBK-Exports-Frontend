import type { Dayjs } from 'dayjs';
import type { CardProps } from '@mui/material/Card';
import type { ChartOptions } from 'src/components/chart';
import type { FactoryManpowerData } from 'src/api/dashboard';

import dayjs from 'dayjs';
import { useMemo, useState, useEffect } from 'react';

import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import Grid from '@mui/material/Grid';
import Stack from '@mui/material/Stack';
import Divider from '@mui/material/Divider';
import Checkbox from '@mui/material/Checkbox';
import Skeleton from '@mui/material/Skeleton';
import TextField from '@mui/material/TextField';
import CardHeader from '@mui/material/CardHeader';
import IconButton from '@mui/material/IconButton';
import Typography from '@mui/material/Typography';
import Autocomplete from '@mui/material/Autocomplete';
import { alpha, useTheme } from '@mui/material/styles';
import LinearProgress from '@mui/material/LinearProgress';

import { fNumber } from 'src/utils/format-number';

import { Label } from 'src/components/label';
import { Iconify } from 'src/components/iconify';
import { Chart, useChart } from 'src/components/chart';

import { DateRangeFilterButton } from './date-range-filter-button';

// ----------------------------------------------------------------------

const EMERALD_GREEN = '#10b981';
const CHERRY_RED = '#e11d48';
const LINES_PER_PAGE = 5;

type Props = CardProps & {
  title?: string;
  subheader?: string;
  data?: FactoryManpowerData;
  loading?: boolean;
  startDate?: Dayjs;
  endDate?: Dayjs;
  selectedLines?: string[];
  selectedSkills?: string[];
  selectedEmployeeTypes?: string[];
  onDateChange?: (start: Dayjs, end: Dayjs, presetKey?: string) => void;
  onResetDate?: () => void;
  onLineChange?: (lines: string[]) => void;
  onSkillChange?: (skills: string[]) => void;
  onEmployeeTypeChange?: (employeeTypes: string[]) => void;
};

const SKILL_COLOR_MAP: Record<string, string> = {
  'highly skilled': '#10b981',
  skilled: '#3b82f6',
  'semi skilled': '#f59e0b',
  'semi-skilled': '#f59e0b',
  unskilled: '#64748b',
};

const FALLBACK_COLORS = ['#3b82f6', '#f59e0b', '#64748b', '#8b5cf6', '#06b6d4', '#ec4899'];

function getClassificationColor(label: string, index: number): string {
  const key = (label || '').trim().toLowerCase();
  return SKILL_COLOR_MAP[key] || FALLBACK_COLORS[index % FALLBACK_COLORS.length];
}

export function FactoryManpowerCard({
  title = 'Overall Factory Manpower Details',
  subheader,
  data,
  loading = false,
  startDate,
  endDate,
  selectedLines = [],
  selectedSkills = [],
  selectedEmployeeTypes = [],
  onDateChange,
  onResetDate,
  onLineChange,
  onSkillChange,
  onEmployeeTypeChange,
  sx,
  ...other
}: Props) {
  const theme = useTheme();

  const [internalStart, setInternalStart] = useState<Dayjs>(dayjs());
  const [internalEnd, setInternalEnd] = useState<Dayjs>(dayjs());
  const [linePage, setLinePage] = useState(0);

  const activeStart = startDate || internalStart;
  const activeEnd = endDate || internalEnd;

  const classifications = useMemo(() => data?.classifications || [], [data?.classifications]);
  const lineWise = useMemo(() => data?.line_wise || [], [data?.line_wise]);
  const availableLines = useMemo(() => data?.lines || [], [data?.lines]);
  const availableEmployeeTypes = useMemo(() => data?.employee_types || [], [data?.employee_types]);

  // Keep a stable list of available skill options even when a single skill is filtered
  const [knownSkills, setKnownSkills] = useState<string[]>([]);
  useEffect(() => {
    if (selectedSkills.length === 0 && classifications.length > 0) {
      setKnownSkills(classifications.map((c) => c.label));
    }
  }, [classifications, selectedSkills.length]);

  const totalLinePages = Math.max(1, Math.ceil(lineWise.length / LINES_PER_PAGE));

  useEffect(() => {
    setLinePage(0);
  }, [selectedLines, selectedSkills, selectedEmployeeTypes, data?.filter_start_date, data?.filter_end_date]);

  useEffect(() => {
    if (linePage >= totalLinePages) {
      setLinePage(Math.max(0, totalLinePages - 1));
    }
  }, [linePage, totalLinePages]);

  const pagedLineWise = useMemo(() => {
    const startIdx = linePage * LINES_PER_PAGE;
    return lineWise.slice(startIdx, startIdx + LINES_PER_PAGE);
  }, [lineWise, linePage]);

  const skillOptions = knownSkills.length > 0 ? knownSkills : classifications.map((c) => c.label);

  const totalAssignedManpower =
    data?.assigned_manpower ?? classifications.reduce((acc, item) => acc + (item.total || 0), 0);
  const overallPresent =
    data?.overall_present ?? classifications.reduce((acc, item) => acc + (item.present || 0), 0);
  const overallAbsent =
    data?.overall_absent ?? classifications.reduce((acc, item) => acc + (item.absent || 0), 0);
  const otherGroup = data?.other;

  const handleDateChange = (start: Dayjs, end: Dayjs, presetKey?: string) => {
    setInternalStart(start);
    setInternalEnd(end);
    onDateChange?.(start, end, presetKey);
  };

  const handleResetDate = () => {
    const today = dayjs();
    setInternalStart(today);
    setInternalEnd(today);
    if (onResetDate) {
      onResetDate();
    } else if (onDateChange) {
      onDateChange(today, today, 'Today');
    }
  };

  // Skills Attendance Bar Chart options
  const skillChartCategories = useMemo(() => classifications.map((c) => c.label), [classifications]);
  const skillChartSeries = useMemo(
    () => [
      { name: 'Present', data: classifications.map((c) => c.present) },
      { name: 'Absent', data: classifications.map((c) => c.absent) },
    ],
    [classifications]
  );

  const skillChartOptions: ChartOptions = useChart({
    colors: [EMERALD_GREEN, CHERRY_RED],
    chart: { toolbar: { show: false }, parentHeightOffset: 0 },
    plotOptions: {
      bar: {
        columnWidth: '46%',
        borderRadius: 4,
        dataLabels: { position: 'top' },
      },
    },
    dataLabels: {
      enabled: true,
      offsetY: -18,
      style: {
        fontSize: '11px',
        fontWeight: 600,
        colors: [theme.palette.text.primary],
      },
    },
    stroke: { show: true, width: 2, colors: ['transparent'] },
    xaxis: {
      categories: skillChartCategories,
      axisBorder: { show: false },
      axisTicks: { show: false },
      labels: { style: { fontSize: '12px', fontWeight: 600 } },
    },
    yaxis: {
      labels: { formatter: (val: number) => `${Math.round(val)}` },
    },
    legend: { show: true, position: 'top', horizontalAlign: 'right' },
    tooltip: {
      shared: true,
      intersect: false,
      y: { formatter: (val: number) => `${fNumber(val)} employees` },
    },
  });

  // Line-Wise Attendance Bar Chart options (paginated)
  const lineChartCategories = useMemo(() => pagedLineWise.map((l) => l.line), [pagedLineWise]);
  const lineChartSeries = useMemo(
    () => [
      { name: 'Present', data: pagedLineWise.map((l) => l.present) },
      { name: 'Absent', data: pagedLineWise.map((l) => l.absent) },
    ],
    [pagedLineWise]
  );

  const lineChartOptions: ChartOptions = useChart({
    colors: [EMERALD_GREEN, CHERRY_RED],
    chart: { toolbar: { show: false }, parentHeightOffset: 0 },
    plotOptions: {
      bar: {
        columnWidth: '48%',
        borderRadius: 4,
        dataLabels: { position: 'top' },
      },
    },
    dataLabels: {
      enabled: true,
      offsetY: -18,
      style: {
        fontSize: '11px',
        fontWeight: 600,
        colors: [theme.palette.text.primary],
      },
    },
    stroke: { show: true, width: 2, colors: ['transparent'] },
    xaxis: {
      categories: lineChartCategories,
      axisBorder: { show: false },
      axisTicks: { show: false },
      labels: { style: { fontSize: '11px', fontWeight: 600 } },
    },
    yaxis: {
      labels: { formatter: (val: number) => `${Math.round(val)}` },
    },
    legend: { show: true, position: 'top', horizontalAlign: 'right' },
    tooltip: {
      shared: true,
      intersect: false,
      y: { formatter: (val: number) => `${fNumber(val)} employees` },
    },
  });

  const colMd = classifications.length >= 4 ? 3 : classifications.length === 2 ? 6 : 4;

  return (
    <Card sx={{ ...sx }} {...other}>
      <CardHeader
        title={title}
        subheader={subheader}
        action={
          <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap alignItems="center">
            <Autocomplete
              multiple
              size="small"
              disableCloseOnSelect
              limitTags={1}
              options={availableEmployeeTypes}
              value={selectedEmployeeTypes}
              onChange={(_, value) => onEmployeeTypeChange?.(value)}
              renderOption={(props, option, { selected }) => {
                const { key, ...rest } = props;
                return (
                  <li key={key} {...rest}>
                    <Checkbox size="small" checked={selected} sx={{ mr: 0.75, p: 0.25 }} />
                    {option}
                  </li>
                );
              }}
              renderInput={(params) => (
                <TextField
                  {...params}
                  label="Employee Type"
                  placeholder={selectedEmployeeTypes.length === 0 ? 'All Types' : ''}
                />
              )}
              sx={{ minWidth: 200, maxWidth: 260 }}
            />

            <Autocomplete
              multiple
              size="small"
              disableCloseOnSelect
              limitTags={1}
              options={availableLines}
              value={selectedLines}
              onChange={(_, value) => onLineChange?.(value)}
              renderOption={(props, option, { selected }) => {
                const { key, ...rest } = props;
                return (
                  <li key={key} {...rest}>
                    <Checkbox size="small" checked={selected} sx={{ mr: 0.75, p: 0.25 }} />
                    {option}
                  </li>
                );
              }}
              renderInput={(params) => (
                <TextField
                  {...params}
                  label="Line"
                  placeholder={selectedLines.length === 0 ? 'All Lines' : ''}
                />
              )}
              sx={{ minWidth: 185, maxWidth: 250 }}
            />

            <Autocomplete
              multiple
              size="small"
              disableCloseOnSelect
              limitTags={1}
              options={skillOptions}
              value={selectedSkills}
              onChange={(_, value) => onSkillChange?.(value)}
              renderOption={(props, option, { selected }) => {
                const { key, ...rest } = props;
                return (
                  <li key={key} {...rest}>
                    <Checkbox size="small" checked={selected} sx={{ mr: 0.75, p: 0.25 }} />
                    {option}
                  </li>
                );
              }}
              renderInput={(params) => (
                <TextField
                  {...params}
                  label="Skill"
                  placeholder={selectedSkills.length === 0 ? 'All Skills' : ''}
                />
              )}
              sx={{ minWidth: 190, maxWidth: 250 }}
            />

            <DateRangeFilterButton
              startDate={activeStart}
              endDate={activeEnd}
              onChange={handleDateChange}
              onReset={handleResetDate}
            />
          </Stack>
        }
        sx={{
          flexDirection: { xs: 'column', lg: 'row' },
          alignItems: { xs: 'flex-start', lg: 'center' },
          gap: 1.5,
        }}
      />

      <Box sx={{ px: 3, pt: 3.5, pb: 3 }}>
        {/* Summary Badges Below Filter (Right-Aligned) */}
        {loading ? (
          <Box sx={{ display: 'flex', justifyContent: { xs: 'flex-start', lg: 'flex-end' }, mb: 2.5 }}>
            <Skeleton variant="rounded" width={340} height={28} />
          </Box>
        ) : (
          <Stack
            direction="row"
            spacing={1}
            flexWrap="wrap"
            useFlexGap
            alignItems="center"
            justifyContent={{ xs: 'flex-start', lg: 'flex-end' }}
            sx={{ mb: 2.5 }}
          >
            <Label color="info" variant="soft" sx={{ px: 1.5, py: 0.75, fontSize: '0.8rem' }}>
              Total Assigned Manpower: {fNumber(totalAssignedManpower)}
            </Label>
            <Label color="success" variant="soft" sx={{ px: 1.5, py: 0.75, fontSize: '0.8rem' }}>
              Overall Present: {fNumber(overallPresent)}
            </Label>
            <Label color="error" variant="soft" sx={{ px: 1.5, py: 0.75, fontSize: '0.8rem' }}>
              Overall Absent: {fNumber(overallAbsent)}
            </Label>
          </Stack>
        )}

        {/* Dynamic Skill Summary Cards */}
        {loading ? (
          <Grid container spacing={2.5} sx={{ mb: 3 }}>
            {[0, 1, 2].map((idx) => (
              <Grid key={idx} size={{ xs: 12, sm: 6, md: 4 }}>
                <Skeleton variant="rounded" height={124} />
              </Grid>
            ))}
          </Grid>
        ) : classifications.length === 0 ? (
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            No active skill classifications found.
          </Typography>
        ) : (
          <Grid container spacing={2.5} sx={{ mb: 3 }}>
            {classifications.map((item, idx) => {
              const accent = getClassificationColor(item.label, idx);
              const pct = item.total > 0 ? Math.round((item.present / item.total) * 100) : 0;

              return (
                <Grid key={item.label} size={{ xs: 12, sm: 6, md: colMd }}>
                  <Box
                    sx={{
                      p: 2,
                      borderRadius: 1.5,
                      border: `1px solid ${alpha(accent, 0.24)}`,
                      bgcolor: alpha(accent, 0.04),
                      height: '100%',
                    }}
                  >
                    <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 1.5 }}>
                      <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                        {item.label}
                      </Typography>
                      <Typography variant="caption" sx={{ fontWeight: 700, color: 'text.secondary' }}>
                        Total: {fNumber(item.total)}
                      </Typography>
                    </Stack>

                    <Stack direction="row" spacing={2} sx={{ mb: 1.5 }}>
                      <Box
                        sx={{
                          flex: 1,
                          p: 1,
                          borderRadius: 1,
                          bgcolor: alpha(EMERALD_GREEN, 0.1),
                          textAlign: 'center',
                        }}
                      >
                        <Typography variant="h6" sx={{ color: '#059669', fontWeight: 700, lineHeight: 1.2 }}>
                          {fNumber(item.present)}
                        </Typography>
                        <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600 }}>
                          Present
                        </Typography>
                      </Box>

                      <Box
                        sx={{
                          flex: 1,
                          p: 1,
                          borderRadius: 1,
                          bgcolor: alpha(CHERRY_RED, 0.08),
                          textAlign: 'center',
                        }}
                      >
                        <Typography variant="h6" sx={{ color: CHERRY_RED, fontWeight: 700, lineHeight: 1.2 }}>
                          {fNumber(item.absent)}
                        </Typography>
                        <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600 }}>
                          Absent
                        </Typography>
                      </Box>
                    </Stack>

                    <Stack direction="row" alignItems="center" spacing={1}>
                      <LinearProgress
                        variant="determinate"
                        value={pct}
                        sx={{
                          flex: 1,
                          height: 6,
                          borderRadius: 3,
                          bgcolor: alpha(theme.palette.grey[500], 0.16),
                          '& .MuiLinearProgress-bar': {
                            borderRadius: 3,
                            bgcolor: EMERALD_GREEN,
                          },
                        }}
                      />
                      <Typography variant="caption" sx={{ fontWeight: 600, color: 'text.secondary', minWidth: 36, textAlign: 'right' }}>
                        {pct}%
                      </Typography>
                    </Stack>
                  </Box>
                </Grid>
              );
            })}
          </Grid>
        )}

        {/* Bar Charts: Skills Attendance & Line-Wise Attendance */}
        <Grid container spacing={2.5}>
          <Grid size={{ xs: 12, lg: 5 }}>
            <Box
              sx={{
                p: 2,
                borderRadius: 1.5,
                border: `1px solid ${theme.palette.divider}`,
                height: '100%',
                overflow: 'hidden',
              }}
            >
              <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>
                Skills Attendance (Present vs Absent)
              </Typography>
              {loading ? (
                <Skeleton variant="rounded" height={270} />
              ) : classifications.length === 0 ? (
                <Box sx={{ height: 270, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Typography variant="body2" color="text.secondary">
                    No skill attendance data
                  </Typography>
                </Box>
              ) : (
                <Box sx={{ overflow: 'hidden' }}>
                  <Chart type="bar" series={skillChartSeries} options={skillChartOptions} sx={{ height: 270 }} />
                </Box>
              )}
            </Box>
          </Grid>

          <Grid size={{ xs: 12, lg: 7 }}>
            <Box
              sx={{
                p: 2,
                borderRadius: 1.5,
                border: `1px solid ${theme.palette.divider}`,
                height: '100%',
                overflow: 'hidden',
              }}
            >
              <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 1 }}>
                <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                  Line-Wise Attendance (Present vs Absent)
                </Typography>

                {totalLinePages > 1 && (
                  <Stack direction="row" spacing={0.75} alignItems="center">
                    <IconButton
                      size="small"
                      aria-label="Previous lines"
                      disabled={linePage === 0 || loading}
                      onClick={() => setLinePage((p) => Math.max(0, p - 1))}
                      sx={{
                        width: 28,
                        height: 28,
                        color: 'text.primary',
                        bgcolor: 'background.paper',
                        border: (t) => `1px solid ${alpha(t.palette.grey[500], 0.36)}`,
                        boxShadow: (t) => t.customShadows?.z8,
                        '&:hover': { bgcolor: 'action.hover' },
                        '&.Mui-disabled': {
                          opacity: 0.55,
                          color: 'text.disabled',
                          borderColor: (t) => alpha(t.palette.grey[500], 0.28),
                          bgcolor: 'background.paper',
                        },
                      }}
                    >
                      <Iconify icon="eva:arrow-ios-forward-fill" width={16} sx={{ transform: 'rotate(180deg)' }} />
                    </IconButton>

                    <Typography variant="caption" sx={{ fontWeight: 600, color: 'text.secondary', minWidth: 32, textAlign: 'center' }}>
                      {linePage + 1} / {totalLinePages}
                    </Typography>

                    <IconButton
                      size="small"
                      aria-label="Next lines"
                      disabled={linePage >= totalLinePages - 1 || loading}
                      onClick={() => setLinePage((p) => Math.min(totalLinePages - 1, p + 1))}
                      sx={{
                        width: 28,
                        height: 28,
                        color: 'text.primary',
                        bgcolor: 'background.paper',
                        border: (t) => `1px solid ${alpha(t.palette.grey[500], 0.36)}`,
                        boxShadow: (t) => t.customShadows?.z8,
                        '&:hover': { bgcolor: 'action.hover' },
                        '&.Mui-disabled': {
                          opacity: 0.55,
                          color: 'text.disabled',
                          borderColor: (t) => alpha(t.palette.grey[500], 0.28),
                          bgcolor: 'background.paper',
                        },
                      }}
                    >
                      <Iconify icon="eva:arrow-ios-forward-fill" width={16} />
                    </IconButton>
                  </Stack>
                )}
              </Stack>

              {loading ? (
                <Skeleton variant="rounded" height={270} />
              ) : pagedLineWise.length === 0 ? (
                <Box sx={{ height: 270, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Typography variant="body2" color="text.secondary">
                    No line attendance data
                  </Typography>
                </Box>
              ) : (
                <Box sx={{ overflow: 'hidden' }}>
                  <Chart type="bar" series={lineChartSeries} options={lineChartOptions} sx={{ height: 270 }} />
                </Box>
              )}
            </Box>
          </Grid>
        </Grid>

        {!loading && otherGroup && otherGroup.total > 0 && (
          <>
            <Divider sx={{ my: 2, borderStyle: 'dashed' }} />
            <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={1}>
              <Typography variant="caption" color="text.secondary">
                Other / Unassigned Skill (Staff, North Indian Worker, Unassigned)
              </Typography>
              <Typography variant="caption" sx={{ fontWeight: 600, color: 'text.secondary' }}>
                Total: {fNumber(otherGroup.total)} · Present: {fNumber(otherGroup.present)} · Absent: {fNumber(otherGroup.absent)}
              </Typography>
            </Stack>
          </>
        )}
      </Box>
    </Card>
  );
}
