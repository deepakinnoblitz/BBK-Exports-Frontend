import type {
  OvertimeReportSummary,
  OvertimeDetailedLogRow,
  OvertimeEmployeeSummaryRow,
} from 'src/api/reports';

import jsPDF from 'jspdf';
import dayjs from 'dayjs';
import ExcelJS from 'exceljs';
import { saveAs } from 'file-saver';
import autoTable from 'jspdf-autotable';
import { useSnackbar } from 'notistack';
import { useMemo, useState, useEffect, useCallback } from 'react';

import Box from '@mui/material/Box';
import Chip from '@mui/material/Chip';
import Card from '@mui/material/Card';
import Table from '@mui/material/Table';
import Stack from '@mui/material/Stack';
import Button from '@mui/material/Button';
import Select from '@mui/material/Select';
import Divider from '@mui/material/Divider';
import Popover from '@mui/material/Popover';
import Tooltip from '@mui/material/Tooltip';
import MenuItem from '@mui/material/MenuItem';
import TableRow from '@mui/material/TableRow';
import TextField from '@mui/material/TextField';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import Typography from '@mui/material/Typography';
import IconButton from '@mui/material/IconButton';
import FormControl from '@mui/material/FormControl';
import Autocomplete from '@mui/material/Autocomplete';
import { alpha, useTheme } from '@mui/material/styles';
import TableContainer from '@mui/material/TableContainer';
import TablePagination from '@mui/material/TablePagination';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import { TimePicker } from '@mui/x-date-pickers/TimePicker';
import CircularProgress from '@mui/material/CircularProgress';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';

import { filterEmployeeOptions } from 'src/utils/filter-employees';

import { getDoctypeList } from 'src/api/leads';
import { fetchOvertimeReport } from 'src/api/reports';
import { DashboardContent } from 'src/layouts/dashboard';

import { Label } from 'src/components/label';
import { Iconify } from 'src/components/iconify';
import { Scrollbar } from 'src/components/scrollbar';

import { useAuth } from 'src/auth/auth-context';

import { AttendanceDetailsDialog } from '../../attendance/attendance-details-dialog';

// ----------------------------------------------------------------------

const parseHHMMToDayjs = (val?: string | null): dayjs.Dayjs | null => {
  if (!val) return null;
  const parts = val.split(':');
  const h = parseInt(parts[0] || '0', 10);
  const m = parseInt(parts[1] || '0', 10);
  if (Number.isNaN(h) || Number.isNaN(m)) return null;
  return dayjs().hour(h).minute(m).second(0);
};

const formatDayjsToHHMM = (d: dayjs.Dayjs | null): string => {
  if (!d || !d.isValid()) return '';
  return `${d.hour().toString().padStart(2, '0')}:${d.minute().toString().padStart(2, '0')}`;
};

const DEFAULT_SUMMARY: OvertimeReportSummary = {
  total_employees_with_ot: 0,
  ot_records_count: 0,
  total_official_ot_minutes: 0,
  total_extra_ot_minutes: 0,
  total_official_ot_display: '0:00',
  total_extra_ot_display: '0:00',
};

const formatTime12h = (val?: string | null) => {
  if (!val) return '-';
  const s = String(val).trim();
  if (!s) return '-';
  const parsed = dayjs(`2000-01-01 ${s}`);
  return parsed.isValid() ? parsed.format('hh:mm A') : s;
};

export function OvertimeReportView() {
  const theme = useTheme();
  const { user } = useAuth();
  const { enqueueSnackbar } = useSnackbar();

  const isSystemManager = Boolean(user?.roles?.includes('System Manager'));
  const actionPerms =
    user?.permissions?.actions?.my_attendance_report ||
    user?.permissions?.actions?.attendance_report ||
    user?.permissions?.actions?.report_attendance;
  const hasCustomPerms = !!user?.permissions?.custom_permissions_assigned && !!actionPerms;
  const canExport = hasCustomPerms ? !!actionPerms?.export : true;

  const [loading, setLoading] = useState(false);
  const [exportingExcel, setExportingExcel] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);

  const [summary, setSummary] = useState<OvertimeReportSummary>(DEFAULT_SUMMARY);
  const [employeeSummary, setEmployeeSummary] = useState<OvertimeEmployeeSummaryRow[]>([]);
  const [detailedLogs, setDetailedLogs] = useState<OvertimeDetailedLogRow[]>([]);
  const [selectedAttendanceId, setSelectedAttendanceId] = useState<string | null>(null);

  // Filters (default Yesterday)
  const [fromDate, setFromDate] = useState<dayjs.Dayjs | null>(() => dayjs().subtract(1, 'day'));
  const [toDate, setToDate] = useState<dayjs.Dayjs | null>(() => dayjs().subtract(1, 'day'));
  const [minOt, setMinOt] = useState<string>('');
  const [maxOt, setMaxOt] = useState<string>('');
  const [otAnchorEl, setOtAnchorEl] = useState<HTMLElement | null>(null);
  const [draftMinOt, setDraftMinOt] = useState<dayjs.Dayjs | null>(null);
  const [draftMaxOt, setDraftMaxOt] = useState<dayjs.Dayjs | null>(null);
  const [sortBy, setSortBy] = useState<string>('ot_desc');
  const [employee, setEmployee] = useState<string[]>([]);
  const [employeeType, setEmployeeType] = useState<string | null>(null);
  const [department, setDepartment] = useState<string | null>(null);
  const [lineOrder, setLineOrder] = useState<string | null>(null);
  const [shift, setShift] = useState<string | null>(null);

  // Pagination
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(25);

  // Master Options
  const [employeeOptions, setEmployeeOptions] = useState<any[]>([]);
  const [employeeTypeOptions, setEmployeeTypeOptions] = useState<string[]>([]);
  const [departmentOptions, setDepartmentOptions] = useState<string[]>([]);
  const [lineOptions, setLineOptions] = useState<string[]>([]);
  const [shiftOptions, setShiftOptions] = useState<string[]>([]);

  useEffect(() => {
    getDoctypeList('Employee', ['name', 'employee_name', 'employee_type', 'department', 'line_order'])
      .then((list) => {
        const rows = list || [];
        setEmployeeOptions(rows);
        setEmployeeTypeOptions(
          Array.from(new Set(rows.map((r: any) => r.employee_type).filter(Boolean))).sort() as string[]
        );
        setDepartmentOptions(
          Array.from(new Set(rows.map((r: any) => r.department).filter(Boolean))).sort() as string[]
        );
        setLineOptions(
          Array.from(new Set(rows.map((r: any) => r.line_order).filter(Boolean))).sort() as string[]
        );
      })
      .catch(console.error);

    getDoctypeList('Shift', ['name', 'shift_name'])
      .then((list) => {
        setShiftOptions((list || []).map((s: any) => s.name).filter(Boolean).sort());
      })
      .catch(console.error);
  }, []);

  const fetchReport = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchOvertimeReport({
        from_date: fromDate ? fromDate.format('YYYY-MM-DD') : undefined,
        to_date: toDate ? toDate.format('YYYY-MM-DD') : undefined,
        employee,
        employee_type: employeeType || 'all',
        department: department || 'all',
        line_order: lineOrder || 'all',
        shift: shift || 'all',
        min_ot: minOt.trim() || undefined,
        max_ot: maxOt.trim() || undefined,
      });
      setSummary(res?.summary || DEFAULT_SUMMARY);
      setEmployeeSummary(res?.employee_summary || []);
      setDetailedLogs(res?.detailed_logs || []);
      setPage(0);
    } catch (error: any) {
      console.error('Failed to fetch overtime report:', error);
      enqueueSnackbar(error?.message || 'Failed to fetch overtime report', { variant: 'error' });
    } finally {
      setLoading(false);
    }
  }, [fromDate, toDate, employee, employeeType, department, lineOrder, shift, minOt, maxOt, enqueueSnackbar]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  const handlePreset = (preset: 'today' | 'yesterday' | 'last7' | 'thisMonth' | 'lastMonth') => {
    const today = dayjs();
    if (preset === 'today') {
      setFromDate(today);
      setToDate(today);
    } else if (preset === 'yesterday') {
      const y = today.subtract(1, 'day');
      setFromDate(y);
      setToDate(y);
    } else if (preset === 'last7') {
      setFromDate(today.subtract(6, 'day'));
      setToDate(today);
    } else if (preset === 'thisMonth') {
      setFromDate(today.startOf('month'));
      setToDate(today);
    } else if (preset === 'lastMonth') {
      const prev = today.subtract(1, 'month');
      setFromDate(prev.startOf('month'));
      setToDate(prev.endOf('month'));
    }
  };

  const isPresetActive = useCallback(
    (preset: string) => {
      if (!fromDate || !toDate) return false;
      const today = dayjs();
      if (preset === 'today') return fromDate.isSame(today, 'day') && toDate.isSame(today, 'day');
      if (preset === 'yesterday') {
        const y = today.subtract(1, 'day');
        return fromDate.isSame(y, 'day') && toDate.isSame(y, 'day');
      }
      if (preset === 'last7') {
        return fromDate.isSame(today.subtract(6, 'day'), 'day') && toDate.isSame(today, 'day');
      }
      if (preset === 'thisMonth') {
        return fromDate.isSame(today.startOf('month'), 'day') && toDate.isSame(today, 'day');
      }
      if (preset === 'lastMonth') {
        const prev = today.subtract(1, 'month');
        return fromDate.isSame(prev.startOf('month'), 'day') && toDate.isSame(prev.endOf('month'), 'day');
      }
      return false;
    },
    [fromDate, toDate]
  );

  const handleReset = () => {
    const yesterday = dayjs().subtract(1, 'day');
    setFromDate(yesterday);
    setToDate(yesterday);
    setMinOt('');
    setMaxOt('');
    setSortBy('ot_desc');
    setEmployee([]);
    setEmployeeType(null);
    setDepartment(null);
    setLineOrder(null);
    setShift(null);
    setPage(0);
  };

  const sortedLogs = useMemo(() => {
    const list = [...detailedLogs];
    if (sortBy === 'ot_desc') {
      list.sort((a, b) => {
        const diff = b.extra_ot_minutes + b.official_ot_minutes - (a.extra_ot_minutes + a.official_ot_minutes);
        return diff !== 0 ? diff : b.attendance_date.localeCompare(a.attendance_date);
      });
    } else if (sortBy === 'ot_asc') {
      list.sort((a, b) => {
        const diff = a.extra_ot_minutes + a.official_ot_minutes - (b.extra_ot_minutes + b.official_ot_minutes);
        return diff !== 0 ? diff : b.attendance_date.localeCompare(a.attendance_date);
      });
    } else if (sortBy === 'name_asc') {
      list.sort((a, b) => a.employee_name.localeCompare(b.employee_name) || b.attendance_date.localeCompare(a.attendance_date));
    } else if (sortBy === 'name_desc') {
      list.sort((a, b) => b.employee_name.localeCompare(a.employee_name) || b.attendance_date.localeCompare(a.attendance_date));
    }
    return list;
  }, [detailedLogs, sortBy]);

  const paginatedRows = useMemo(
    () => sortedLogs.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage),
    [sortedLogs, page, rowsPerPage]
  );

  const handleExportExcel = async () => {
    if (sortedLogs.length === 0) return;
    setExportingExcel(true);
    try {
      const workbook = new ExcelJS.Workbook();
      const sheet = workbook.addWorksheet('Overtime Report');
      sheet.views = [{ state: 'frozen', ySplit: 1 }];

      const headers = [
        'S.No',
        'Date',
        'Employee ID',
        'Employee Name',
        'Employee Type',
        'Department',
        'Line',
        'Shift',
        'In Time',
        'Out Time',
        'Working Hours',
        'Official OT (hrs)',
        ...(isSystemManager ? ['Extra OT (hrs)'] : []),
        'Status',
      ];
      const headerRow = sheet.addRow(headers);
      headerRow.height = 28;
      headerRow.eachCell((cell) => {
        cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 };
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0ea5e9' } };
        cell.alignment = { vertical: 'middle', horizontal: 'center' };
        cell.border = {
          top: { style: 'thin', color: { argb: 'FF000000' } },
          left: { style: 'thin', color: { argb: 'FF000000' } },
          bottom: { style: 'thin', color: { argb: 'FF000000' } },
          right: { style: 'thin', color: { argb: 'FF000000' } },
        };
      });

      const centeredCols = new Set([1, 2, 3, 9, 10, 11, 12, ...(isSystemManager ? [13, 14] : [13])]);
      sortedLogs.forEach((r, idx) => {
        const row = sheet.addRow([
          idx + 1,
          r.attendance_date ? dayjs(r.attendance_date).format('DD-MM-YYYY') : '-',
          r.employee,
          r.employee_name,
          r.employee_type || '-',
          r.department || '-',
          r.line_order || '-',
          r.shift || '-',
          r.in_time ? formatTime12h(r.in_time) : '-',
          r.out_time ? formatTime12h(r.out_time) : '-',
          r.working_hours_display || '0:00',
          r.official_overtime,
          ...(isSystemManager ? [r.unofficial_overtime] : []),
          r.status || '-',
        ]);
        row.height = 21;
        row.eachCell((cell, colNumber) => {
          cell.alignment = {
            vertical: 'middle',
            horizontal: centeredCols.has(colNumber) ? 'center' : 'left',
          };
          if (idx % 2 === 1) {
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } };
          }
          cell.border = {
            top: { style: 'thin', color: { argb: 'FF000000' } },
            left: { style: 'thin', color: { argb: 'FF000000' } },
            bottom: { style: 'thin', color: { argb: 'FF000000' } },
            right: { style: 'thin', color: { argb: 'FF000000' } },
          };
        });
      });

      const colWidths = [8, 14, 16, 26, 16, 18, 12, 18, 12, 12, 15, 16, ...(isSystemManager ? [16] : []), 12];
      colWidths.forEach((w, i) => {
        sheet.getColumn(i + 1).width = w;
      });

      const buffer = await workbook.xlsx.writeBuffer();
      saveAs(new Blob([buffer]), `Overtime_Report_${dayjs().format('YYYYMMDD')}.xlsx`);
      enqueueSnackbar('Excel exported successfully', { variant: 'success' });
    } catch (error) {
      console.error('Excel export failed:', error);
      enqueueSnackbar('Failed to export Excel', { variant: 'error' });
    } finally {
      setExportingExcel(false);
    }
  };

  const handleExportPdf = async () => {
    if (sortedLogs.length === 0) return;
    setExportingPdf(true);
    try {
      const doc = new jsPDF({ orientation: 'landscape' });
      doc.setFontSize(14);
      doc.text('Overtime Report', 14, 15);
      doc.setFontSize(10);
      doc.text(
        `Period: ${fromDate ? fromDate.format('DD-MM-YYYY') : '-'} to ${toDate ? toDate.format('DD-MM-YYYY') : '-'}`,
        14,
        22
      );

      autoTable(doc, {
        startY: 28,
        head: [[
          'S.No',
          'Date',
          'Employee ID',
          'Employee Name',
          'Shift',
          'In Time',
          'Out Time',
          'Work Hrs',
          'Official OT',
          ...(isSystemManager ? ['Extra OT'] : []),
          'Status',
        ]],
        body: sortedLogs.map((r, idx) => [
          idx + 1,
          r.attendance_date ? dayjs(r.attendance_date).format('DD-MM-YYYY') : '-',
          r.employee,
          r.employee_name,
          r.shift || '-',
          r.in_time ? formatTime12h(r.in_time) : '-',
          r.out_time ? formatTime12h(r.out_time) : '-',
          r.working_hours_display || '0:00',
          r.official_overtime,
          ...(isSystemManager ? [r.unofficial_overtime] : []),
          r.status || '-',
        ]),
        styles: { fontSize: 8 },
      });

      doc.save(`Overtime_Report_${dayjs().format('YYYYMMDD')}.pdf`);
      enqueueSnackbar('PDF exported successfully', { variant: 'success' });
    } catch (error) {
      console.error('PDF export failed:', error);
      enqueueSnackbar('Failed to export PDF', { variant: 'error' });
    } finally {
      setExportingPdf(false);
    }
  };

  return (
    <DashboardContent maxWidth={false} sx={{ mt: 2 }}>
      <Stack spacing={2.5}>
        {/* Header Row */}
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          alignItems={{ xs: 'flex-start', sm: 'center' }}
          justifyContent="space-between"
          spacing={2}
        >
          <Box>
            <Typography variant="h4" sx={{ fontWeight: 800, letterSpacing: -0.5 }}>
              Overtime Report
            </Typography>
            <Typography variant="body2" sx={{ color: 'text.secondary', mt: 0.25 }}>
              Employee-wise overtime summary, official overtime, and extra overtime hours
            </Typography>
          </Box>
          <Stack direction="row" spacing={1.25}>
            <Button
              variant="outlined"
              startIcon={<Iconify icon={'solar:refresh-bold' as any} />}
              onClick={fetchReport}
              disabled={loading}
              sx={{
                borderRadius: 1.5,
                fontWeight: 700,
                borderColor: alpha(theme.palette.grey[500], 0.24),
                '&:hover': {
                  borderColor: 'primary.main',
                  bgcolor: alpha(theme.palette.primary.main, 0.04),
                },
              }}
            >
              Refresh
            </Button>
            <Button
              variant="outlined"
              color="error"
              startIcon={<Iconify icon={'solar:restart-bold' as any} />}
              onClick={handleReset}
              sx={{
                borderRadius: 1.5,
                fontWeight: 700,
                borderColor: alpha(theme.palette.error.main, 0.24),
                '&:hover': {
                  borderColor: 'error.main',
                  bgcolor: alpha(theme.palette.error.main, 0.04),
                },
              }}
            >
              Reset
            </Button>
          </Stack>
        </Stack>

        {/* Filter & Action Card */}
        <Card
          sx={{
            p: 2.5,
            display: 'flex',
            flexDirection: 'column',
            gap: 2,
            borderRadius: 2,
            bgcolor: alpha('#10b981', 0.04),
            border: `1px solid ${alpha('#10b981', 0.18)}`,
            boxShadow: 'none',
          }}
        >
          {/* Top Action Bar: Quick Presets & Export Buttons */}
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            alignItems={{ xs: 'flex-start', sm: 'center' }}
            justifyContent="space-between"
            gap={1.5}
            flexWrap="wrap"
          >
            <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" sx={{ gap: 0.75 }}>
              <Typography
                variant="caption"
                sx={{
                  color: 'text.secondary',
                  fontWeight: 700,
                  mr: 0.5,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 0.5,
                  textTransform: 'uppercase',
                  letterSpacing: 0.5,
                  fontSize: '0.7rem',
                }}
              >
                <Iconify icon={'solar:calendar-linear' as any} width={15} />
                Quick Range:
              </Typography>
              {[
                { key: 'today', label: 'Today' },
                { key: 'yesterday', label: 'Yesterday' },
                { key: 'last7', label: 'Last 7 Days' },
                { key: 'thisMonth', label: 'This Month' },
                { key: 'lastMonth', label: 'Last Month' },
              ].map((p) => {
                const active = isPresetActive(p.key);
                return (
                  <Chip
                    key={p.key}
                    label={p.label}
                    size="small"
                    clickable
                    onClick={() => handlePreset(p.key as any)}
                    sx={{
                      fontWeight: active ? 700 : 500,
                      fontSize: '0.75rem',
                      height: 26,
                      bgcolor: active ? 'primary.main' : 'background.paper',
                      color: active ? '#fff' : 'text.primary',
                      border: (t) => `1px solid ${active ? t.palette.primary.main : t.palette.divider}`,
                      boxShadow: active ? (t) => `0 2px 8px ${alpha(t.palette.primary.main, 0.28)}` : 'none',
                      '&:hover': {
                        bgcolor: active ? 'primary.dark' : 'action.hover',
                      },
                    }}
                  />
                );
              })}
            </Stack>

            {canExport && (
              <Stack direction="row" spacing={1.25} alignItems="center" sx={{ ml: { xs: 0, sm: 'auto' } }}>
                <Button
                  variant="contained"
                  startIcon={
                    exportingExcel ? (
                      <CircularProgress size={16} color="inherit" />
                    ) : (
                      <Iconify icon={'solar:export-bold' as any} width={18} />
                    )
                  }
                  onClick={handleExportExcel}
                  disabled={sortedLogs.length === 0 || exportingExcel}
                  sx={{
                    background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                    color: '#fff',
                    fontWeight: 700,
                    fontSize: '0.825rem',
                    height: 36,
                    px: 2.25,
                    borderRadius: 1.5,
                    boxShadow: '0 4px 12px rgba(16, 185, 129, 0.28)',
                    '&:hover': {
                      background: 'linear-gradient(135deg, #059669 0%, #047857 100%)',
                      boxShadow: '0 6px 16px rgba(16, 185, 129, 0.38)',
                      transform: 'translateY(-1px)',
                    },
                    '&.Mui-disabled': {
                      background: 'none !important',
                      bgcolor: (t) => `${alpha(t.palette.grey[500], 0.08)} !important`,
                      color: (t) => `${alpha(t.palette.text.disabled, 0.8)} !important`,
                      border: (t) => `1px solid ${alpha(t.palette.grey[500], 0.16)}`,
                      boxShadow: 'none !important',
                    },
                  }}
                >
                  {exportingExcel ? 'Exporting...' : 'Export Excel'}
                </Button>

                <Button
                  variant="contained"
                  startIcon={
                    exportingPdf ? (
                      <CircularProgress size={16} color="inherit" />
                    ) : (
                      <Iconify icon={'solar:file-download-bold' as any} width={18} />
                    )
                  }
                  onClick={handleExportPdf}
                  disabled={sortedLogs.length === 0 || exportingPdf}
                  sx={{
                    background: 'linear-gradient(135deg, #f43f5e 0%, #e11d48 100%)',
                    color: '#fff',
                    fontWeight: 700,
                    fontSize: '0.825rem',
                    height: 36,
                    px: 2.25,
                    borderRadius: 1.5,
                    boxShadow: '0 4px 12px rgba(244, 63, 94, 0.28)',
                    '&:hover': {
                      background: 'linear-gradient(135deg, #e11d48 0%, #be123c 100%)',
                      boxShadow: '0 6px 16px rgba(244, 63, 94, 0.38)',
                      transform: 'translateY(-1px)',
                    },
                    '&.Mui-disabled': {
                      background: 'none !important',
                      bgcolor: (t) => `${alpha(t.palette.grey[500], 0.08)} !important`,
                      color: (t) => `${alpha(t.palette.text.disabled, 0.8)} !important`,
                      border: (t) => `1px solid ${alpha(t.palette.grey[500], 0.16)}`,
                      boxShadow: 'none !important',
                    },
                  }}
                >
                  {exportingPdf ? 'Exporting...' : 'Export PDF'}
                </Button>
              </Stack>
            )}
          </Stack>

          <Divider sx={{ borderStyle: 'dashed', borderColor: alpha('#10b981', 0.16) }} />

          {/* Filter Inputs Grid Row 1 */}
          <Box
            sx={{
              pt: 0.5,
              display: 'grid',
              gap: 1.5,
              gridTemplateColumns: {
                xs: 'repeat(1, 1fr)',
                sm: 'repeat(2, 1fr)',
                md: '165px 165px 200px 180px 1fr',
              },
              alignItems: 'center',
            }}
          >
            <LocalizationProvider dateAdapter={AdapterDayjs}>
              <DatePicker
                label="From Date"
                format="DD-MM-YYYY"
                value={fromDate}
                onChange={(newValue) => setFromDate(newValue)}
                slotProps={{
                  textField: {
                    size: 'small',
                    fullWidth: true,
                    sx: {
                      bgcolor: 'background.paper',
                      borderRadius: 1.5,
                      '& .MuiOutlinedInput-root': { bgcolor: 'background.paper', borderRadius: 1.5 },
                    },
                  },
                }}
              />
              <DatePicker
                label="To Date"
                format="DD-MM-YYYY"
                value={toDate}
                onChange={(newValue) => setToDate(newValue)}
                slotProps={{
                  textField: {
                    size: 'small',
                    fullWidth: true,
                    sx: {
                      bgcolor: 'background.paper',
                      borderRadius: 1.5,
                      '& .MuiOutlinedInput-root': { bgcolor: 'background.paper', borderRadius: 1.5 },
                    },
                  },
                }}
              />
            </LocalizationProvider>

            <Box>
              <Button
                fullWidth
                variant="outlined"
                onClick={(e) => {
                  setDraftMinOt(parseHHMMToDayjs(minOt));
                  setDraftMaxOt(parseHHMMToDayjs(maxOt));
                  setOtAnchorEl(e.currentTarget);
                }}
                startIcon={<Iconify icon={'solar:clock-circle-linear' as any} width={18} />}
                endIcon={
                  minOt || maxOt ? (
                    <Box
                      component="span"
                      onClick={(e) => {
                        e.stopPropagation();
                        setMinOt('');
                        setMaxOt('');
                      }}
                      sx={{ display: 'inline-flex', alignItems: 'center', cursor: 'pointer', color: 'text.secondary' }}
                    >
                      <Iconify icon={'mingcute:close-line' as any} width={16} />
                    </Box>
                  ) : (
                    <Iconify icon={'eva:arrow-ios-downward-fill' as any} width={16} />
                  )
                }
                sx={{
                  height: 40,
                  justifyContent: 'space-between',
                  bgcolor: 'background.paper',
                  borderRadius: 1.5,
                  borderColor: minOt || maxOt ? 'primary.main' : alpha(theme.palette.grey[500], 0.32),
                  color: minOt || maxOt ? 'primary.main' : 'text.primary',
                  fontWeight: minOt || maxOt ? 700 : 500,
                  px: 1.5,
                }}
              >
                <Box component="span" sx={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {minOt && maxOt
                    ? `OT: ${minOt} – ${maxOt}`
                    : minOt
                      ? `OT ≥ ${minOt}`
                      : maxOt
                        ? `OT ≤ ${maxOt}`
                        : 'OT Time: All'}
                </Box>
              </Button>

              <Popover
                open={Boolean(otAnchorEl)}
                anchorEl={otAnchorEl}
                onClose={() => setOtAnchorEl(null)}
                anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
                transformOrigin={{ vertical: 'top', horizontal: 'left' }}
                slotProps={{ paper: { sx: { p: 2, width: 320, borderRadius: 2, mt: 0.75 } } }}
              >
                <Stack spacing={2}>
                  <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                    Filter by Overtime Duration (HH:mm)
                  </Typography>

                  <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
                    {[
                      { label: '< 0:30', min: '00:00', max: '00:30' },
                      { label: '0:30 – 1:00', min: '00:30', max: '01:00' },
                      { label: '1:00 – 2:00', min: '01:00', max: '02:00' },
                      { label: '2:00+', min: '02:00', max: '' },
                    ].map((preset) => (
                      <Chip
                        key={preset.label}
                        label={preset.label}
                        size="small"
                        clickable
                        onClick={() => {
                          setDraftMinOt(parseHHMMToDayjs(preset.min));
                          setDraftMaxOt(parseHHMMToDayjs(preset.max));
                        }}
                        variant="outlined"
                      />
                    ))}
                  </Stack>

                  <LocalizationProvider dateAdapter={AdapterDayjs}>
                    <Stack direction="row" spacing={1.5}>
                      <TimePicker
                        label="OT From"
                        ampm={false}
                        format="HH:mm"
                        views={['hours', 'minutes']}
                        value={draftMinOt}
                        onChange={(val) => setDraftMinOt(val)}
                        slotProps={{ textField: { size: 'small', fullWidth: true } }}
                      />
                      <TimePicker
                        label="OT To"
                        ampm={false}
                        format="HH:mm"
                        views={['hours', 'minutes']}
                        value={draftMaxOt}
                        onChange={(val) => {
                          setDraftMaxOt(val);
                          if (val && !draftMinOt) {
                            setDraftMinOt(parseHHMMToDayjs('00:00'));
                          }
                        }}
                        slotProps={{ textField: { size: 'small', fullWidth: true } }}
                      />
                    </Stack>
                  </LocalizationProvider>

                  <Stack direction="row" justifyContent="space-between" spacing={1}>
                    <Button
                      size="small"
                      color="inherit"
                      onClick={() => {
                        setDraftMinOt(null);
                        setDraftMaxOt(null);
                        setMinOt('');
                        setMaxOt('');
                        setOtAnchorEl(null);
                      }}
                    >
                      Clear
                    </Button>
                    <Button
                      size="small"
                      variant="contained"
                      onClick={() => {
                        let start = draftMinOt;
                        let end = draftMaxOt;
                        if (start && end && start.isValid() && end.isValid()) {
                          const sMins = start.hour() * 60 + start.minute();
                          const eMins = end.hour() * 60 + end.minute();
                          if (eMins < sMins) {
                            [start, end] = [end, start];
                          }
                        }
                        setMinOt(formatDayjsToHHMM(start));
                        setMaxOt(formatDayjsToHHMM(end));
                        setOtAnchorEl(null);
                      }}
                    >
                      Apply
                    </Button>
                  </Stack>
                </Stack>
              </Popover>
            </Box>

            <FormControl
              size="small"
              fullWidth
              sx={{ '& .MuiOutlinedInput-root': { bgcolor: 'background.paper', borderRadius: 1.5 } }}
            >
              <Select value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
                <MenuItem value="ot_desc">Overtime ↓ (Highest)</MenuItem>
                <MenuItem value="ot_asc">Overtime ↑ (Lowest)</MenuItem>
                <MenuItem value="name_asc">Name: A to Z</MenuItem>
                <MenuItem value="name_desc">Name: Z to A</MenuItem>
              </Select>
            </FormControl>

            <Autocomplete
              multiple
              disableCloseOnSelect
              size="small"
              fullWidth
              sx={{ '& .MuiOutlinedInput-root': { bgcolor: 'background.paper', borderRadius: 1.5 } }}
              options={employeeOptions}
              filterOptions={filterEmployeeOptions}
              getOptionLabel={(option) => `${option.employee_name} (${option.name})`}
              isOptionEqualToValue={(option, value) => option.name === value.name}
              value={employeeOptions.filter((opt) => employee.includes(opt.name))}
              onChange={(_, newValue) => setEmployee(newValue.map((opt) => opt.name))}
              renderOption={(props, option, { selected: isSelected }) => (
                <li {...props} key={option.name}>
                  <Box sx={{ flexGrow: 1 }}>
                    <Typography variant="subtitle2" sx={{ fontWeight: 800 }}>
                      {option.employee_name}
                    </Typography>
                    <Typography variant="caption" sx={{ color: 'text.disabled', fontWeight: 600 }}>
                      ID: {option.name}
                    </Typography>
                  </Box>
                  {isSelected && (
                    <Iconify icon={'solar:check-circle-bold' as any} width={20} sx={{ color: 'primary.main', ml: 1 }} />
                  )}
                </li>
              )}
              renderInput={(params) => (
                <TextField
                  {...params}
                  label="Employee"
                  placeholder={employee.length === 0 ? 'Filter employee(s)' : undefined}
                />
              )}
            />
          </Box>

          {/* Filter Inputs Grid Row 2 (All Autocomplete) */}
          <Box
            sx={{
              display: 'grid',
              gap: 1.5,
              gridTemplateColumns: {
                xs: 'repeat(1, 1fr)',
                sm: 'repeat(2, 1fr)',
                md: 'repeat(4, 1fr)',
              },
            }}
          >
            <Autocomplete
              size="small"
              fullWidth
              options={employeeTypeOptions}
              value={employeeType}
              onChange={(_, val) => setEmployeeType(val)}
              sx={{ '& .MuiOutlinedInput-root': { bgcolor: 'background.paper', borderRadius: 1.5 } }}
              renderInput={(params) => (
                <TextField {...params} label="Employee Type" placeholder="All Employee Types" />
              )}
            />

            <Autocomplete
              size="small"
              fullWidth
              options={departmentOptions}
              value={department}
              onChange={(_, val) => setDepartment(val)}
              sx={{ '& .MuiOutlinedInput-root': { bgcolor: 'background.paper', borderRadius: 1.5 } }}
              renderInput={(params) => (
                <TextField {...params} label="Department" placeholder="All Departments" />
              )}
            />

            <Autocomplete
              size="small"
              fullWidth
              options={lineOptions}
              value={lineOrder}
              onChange={(_, val) => setLineOrder(val)}
              sx={{ '& .MuiOutlinedInput-root': { bgcolor: 'background.paper', borderRadius: 1.5 } }}
              renderInput={(params) => (
                <TextField {...params} label="Line" placeholder="All Lines" />
              )}
            />

            <Autocomplete
              size="small"
              fullWidth
              options={shiftOptions}
              value={shift}
              onChange={(_, val) => setShift(val)}
              sx={{ '& .MuiOutlinedInput-root': { bgcolor: 'background.paper', borderRadius: 1.5 } }}
              renderInput={(params) => (
                <TextField {...params} label="Shift" placeholder="All Shifts" />
              )}
            />
          </Box>
        </Card>

        {/* Summary Cards */}
        <Box
          sx={{
            display: 'grid',
            gap: 2,
            gridTemplateColumns: {
              xs: 'repeat(1, 1fr)',
              sm: 'repeat(2, 1fr)',
              md: isSystemManager ? 'repeat(3, 1fr)' : 'repeat(2, 1fr)',
            },
          }}
        >
          <SummaryCard item={{ label: 'Employees with OT', value: summary.total_employees_with_ot, indicator: 'blue' }} />
          <SummaryCard item={{ label: 'Official Overtime', value: summary.total_official_ot_display, suffix: 'hrs', indicator: 'purple' }} />
          {isSystemManager && (
            <SummaryCard item={{ label: 'Extra Overtime', value: summary.total_extra_ot_display, suffix: 'hrs', indicator: 'orange' }} />
          )}
        </Box>

        {/* List UI Table Card (matching Attendance Report List UI) */}
        <Card>
          <TableContainer sx={{ position: 'relative', overflow: 'unset' }}>
            <Scrollbar>
              <Table
                size="medium"
                stickyHeader
                sx={{
                  borderCollapse: 'collapse',
                  '& .MuiTableCell-root': {
                    borderBottom: (t) => `1px solid ${t.palette.divider}`,
                  },
                }}
              >
                <TableHead>
                  <TableRow sx={{ bgcolor: '#f4f6f8' }}>
                    <TableCell sx={{ fontWeight: 700, color: 'text.secondary' }}>S.No</TableCell>
                    <TableCell sx={{ fontWeight: 700, color: 'text.secondary' }}>Date</TableCell>
                    <TableCell sx={{ fontWeight: 700, color: 'text.secondary' }}>Employee</TableCell>
                    <TableCell sx={{ fontWeight: 700, color: 'text.secondary' }}>Employee Type</TableCell>
                    <TableCell sx={{ fontWeight: 700, color: 'text.secondary' }}>Line</TableCell>
                    <TableCell sx={{ fontWeight: 700, color: 'text.secondary' }}>Shift</TableCell>
                    <TableCell sx={{ fontWeight: 700, color: 'text.secondary' }}>In Time</TableCell>
                    <TableCell sx={{ fontWeight: 700, color: 'text.secondary' }}>Out Time</TableCell>
                    <TableCell sx={{ fontWeight: 700, color: 'text.secondary' }}>Working Hours</TableCell>
                    <TableCell align="right" sx={{ fontWeight: 700, color: 'text.secondary' }}>Official OT</TableCell>
                    {isSystemManager && (
                      <TableCell align="right" sx={{ fontWeight: 700, color: 'text.secondary' }}>Extra OT</TableCell>
                    )}
                    <TableCell align="center" sx={{ fontWeight: 700, color: 'text.secondary' }}>Action</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {loading ? (
                    <TableRow>
                      <TableCell colSpan={isSystemManager ? 12 : 11} align="center" sx={{ py: 10 }}>
                        <CircularProgress sx={{ color: '#059669' }} />
                      </TableCell>
                    </TableRow>
                  ) : paginatedRows.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={isSystemManager ? 12 : 11} align="center" sx={{ py: 8 }}>
                        <Typography variant="body2" color="text.secondary">
                          No overtime records found for the selected filters.
                        </Typography>
                      </TableCell>
                    </TableRow>
                  ) : (
                    paginatedRows.map((row, idx) => (
                      <TableRow key={row.name} hover>
                        <TableCell>
                          <Box
                            sx={{
                              width: 28,
                              height: 28,
                              display: 'flex',
                              borderRadius: '50%',
                              alignItems: 'center',
                              justifyContent: 'center',
                              bgcolor: (t) => alpha(t.palette.primary.main, 0.08),
                              color: 'primary.main',
                              typography: 'subtitle2',
                              fontWeight: 700,
                            }}
                          >
                            {page * rowsPerPage + idx + 1}
                          </Box>
                        </TableCell>
                        <TableCell sx={{ whiteSpace: 'nowrap' }}>
                          {row.attendance_date ? dayjs(row.attendance_date).format('DD-MM-YYYY') : '-'}
                        </TableCell>
                        <TableCell>
                          <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                            {row.employee_name}
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            {row.employee}
                          </Typography>
                        </TableCell>
                        <TableCell>{row.employee_type || '-'}</TableCell>
                        <TableCell>{row.line_order || '-'}</TableCell>
                        <TableCell>{row.shift || '-'}</TableCell>
                        <TableCell sx={{ whiteSpace: 'nowrap' }}>{formatTime12h(row.in_time)}</TableCell>
                        <TableCell sx={{ whiteSpace: 'nowrap' }}>{formatTime12h(row.out_time)}</TableCell>
                        <TableCell sx={{ whiteSpace: 'nowrap' }}>{row.working_hours_display || '0:00'} hrs</TableCell>
                        <TableCell align="right">
                          <Label color="secondary" variant="soft">
                            {row.official_overtime} hrs
                          </Label>
                        </TableCell>
                        {isSystemManager && (
                          <TableCell align="right">
                            <Label color="warning" variant="soft">
                              {row.unofficial_overtime} hrs
                            </Label>
                          </TableCell>
                        )}
                        <TableCell align="center">
                          <Tooltip title="View Attendance Details">
                            <IconButton
                              size="small"
                              color="primary"
                              onClick={() => setSelectedAttendanceId(row.name)}
                            >
                              <Iconify icon={'solar:eye-bold' as any} />
                            </IconButton>
                          </Tooltip>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </Scrollbar>
          </TableContainer>

          <TablePagination
            component="div"
            count={sortedLogs.length}
            page={page}
            onPageChange={(_, newPage) => setPage(newPage)}
            rowsPerPage={rowsPerPage}
            onRowsPerPageChange={(e) => {
              setRowsPerPage(parseInt(e.target.value, 10));
              setPage(0);
            }}
            rowsPerPageOptions={[10, 25, 50, 100]}
          />
        </Card>
      </Stack>

      <AttendanceDetailsDialog
        open={Boolean(selectedAttendanceId)}
        attendanceId={selectedAttendanceId}
        onClose={() => setSelectedAttendanceId(null)}
      />
    </DashboardContent>
  );
}

// ----------------------------------------------------------------------

function SummaryCard({ item }: { item: { label: string; value: any; suffix?: string; indicator: string } }) {
  const theme = useTheme();

  const getIndicatorColor = (indicator: string) => {
    switch (indicator) {
      case 'green':
        return theme.palette.success.main;
      case 'red':
        return theme.palette.error.main;
      case 'orange':
        return theme.palette.warning.main;
      case 'purple':
        return '#8b5cf6';
      default:
        return theme.palette.primary.main;
    }
  };

  const getIcon = (label: string) => {
    const t = label.toLowerCase();
    if (t.includes('extra')) return 'solar:fire-bold-duotone';
    if (t.includes('overtime')) return 'solar:clock-circle-bold-duotone';
    if (t.includes('employees')) return 'solar:users-group-rounded-bold-duotone';
    return 'solar:list-bold-duotone';
  };

  const color = getIndicatorColor(item.indicator);

  return (
    <Card
      sx={{
        p: 1.5,
        boxShadow: 'none',
        position: 'relative',
        overflow: 'hidden',
        bgcolor: alpha(color, 0.04),
        border: `1px solid ${alpha(color, 0.1)}`,
        transition: theme.transitions.create(['transform', 'box-shadow']),
        '&:hover': {
          transform: 'translateY(-4px)',
          boxShadow: `0 12px 24px -4px ${alpha(color, 0.12)}`,
        },
      }}
    >
      <Stack direction="row" alignItems="center" spacing={1}>
        <Box
          sx={{
            width: 30,
            height: 30,
            flexShrink: 0,
            display: 'flex',
            borderRadius: 1.5,
            alignItems: 'center',
            justifyContent: 'center',
            color,
            bgcolor: alpha(color, 0.1),
          }}
        >
          <Iconify icon={getIcon(item.label) as any} width={18} />
        </Box>

        <Box sx={{ flexGrow: 1, pl: 1 }}>
          <Typography variant="subtitle2" sx={{ color: 'text.secondary', fontWeight: 700, mb: 0.2 }}>
            {item.label}
          </Typography>
          <Typography variant="h4" sx={{ color: 'text.primary', fontWeight: 800 }}>
            {item.value?.toLocaleString()}{item.suffix ? ` ${item.suffix}` : ''}
          </Typography>
        </Box>
      </Stack>

      <Box
        sx={{
          top: -16,
          right: -16,
          width: 80,
          height: 80,
          opacity: 0.08,
          position: 'absolute',
          borderRadius: '50%',
          bgcolor: color,
        }}
      />
    </Card>
  );
}
