import dayjs from 'dayjs';
import { useNavigate } from 'react-router-dom';
import { useRef, useState, useEffect } from 'react';

import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import Table from '@mui/material/Table';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import { alpha } from '@mui/material/styles';
import Snackbar from '@mui/material/Snackbar';
import Checkbox from '@mui/material/Checkbox';
import TableRow from '@mui/material/TableRow';
import TableBody from '@mui/material/TableBody';
import TextField from '@mui/material/TextField';
import TableCell from '@mui/material/TableCell';
import Typography from '@mui/material/Typography';
import LoadingButton from '@mui/lab/LoadingButton';
import DialogTitle from '@mui/material/DialogTitle';
import Autocomplete from '@mui/material/Autocomplete';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import TableContainer from '@mui/material/TableContainer';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import TablePagination from '@mui/material/TablePagination';
import { TimePicker } from '@mui/x-date-pickers/TimePicker';
import FormControlLabel from '@mui/material/FormControlLabel';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import { MenuItem, IconButton, CircularProgress } from '@mui/material';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';

import { useAttendance } from 'src/hooks/useAttendance';

import { filterEmployeeOptions } from 'src/utils/filter-employees';
import {
    formatMinutesAsHHMM,
    parseShiftDurationMinutes,
    computeAttendanceElapsedMinutes,
} from 'src/utils/format-time';

import { getDoctypeList } from 'src/api/leads';
import { DashboardContent } from 'src/layouts/dashboard';
import { getApplicableShift } from 'src/api/shift-roster';
import { getHRDoc, getHRPermissions } from 'src/api/hr-management';
import { fetchAttendance, createAttendance, updateAttendance, deleteAttendance } from 'src/api/attendance';

import { Iconify } from 'src/components/iconify';
import { Scrollbar } from 'src/components/scrollbar';
import { EmptyContent } from 'src/components/empty-content';
import { ConfirmDialog } from 'src/components/confirm-dialog';

import { useAuth } from 'src/auth/auth-context';

import { TableNoData } from '../../lead/table-no-data';
import { TableEmptyRows } from '../../lead/table-empty-rows';
import { AttendanceTableRow } from '../attendance-table-row';
import { AttendanceSyncDialog } from '../attendance-sync-dialog';
import { BiometricPunchesTable } from '../biometric-punches-table';
import { AttendanceImportDialog } from '../attendance-import-dialog';
import { LeadTableHead as AttendanceTableHead } from '../../lead/lead-table-head';
import { AttendanceTableFiltersDrawer } from '../attendance-table-filters-drawer';
import { LeadTableToolbar as AttendanceTableToolbar } from '../../lead/lead-table-toolbar';
import { AttendanceDetailsDialog } from '../../report/attendance/attendance-details-dialog';
import {
    isTimeFilterActive,
    DEFAULT_TIME_FILTER,
    type TimeFilterValue,
} from '../../report/components/report-attribute-filters';

// ----------------------------------------------------------------------

export function AttendanceView() {
    const navigate = useNavigate();
    const { user } = useAuth();

    const hasCustomPerms = user?.permissions?.custom_permissions_assigned && user?.permissions?.actions?.attendance_list;
    const canCreateAttendace = hasCustomPerms && user?.permissions?.actions?.attendance_list ? !!user?.permissions?.actions?.attendance_list?.create : true;
    const canImportAttendace = hasCustomPerms && user?.permissions?.actions?.attendance_list ? !!user?.permissions?.actions?.attendance_list?.import : true;

    const [page, setPage] = useState(0);
    const [rowsPerPage, setRowsPerPage] = useState(10);
    const [filterName, setFilterName] = useState('');
    const [order, setOrder] = useState<'asc' | 'desc'>('desc');
    const [orderBy, setOrderBy] = useState('modified');
    const [selected, setSelected] = useState<string[]>([]);

    const [openCreate, setOpenCreate] = useState(false);
    const [openImport, setOpenImport] = useState(false);
    const [openSync, setOpenSync] = useState(false);
    const [creating, setCreating] = useState(false);
    const [currentAttendanceId, setCurrentAttendanceId] = useState<string | null>(null);
    const [formData, setFormData] = useState<Record<string, any>>({
        status: 'Present',
        attendance_date: dayjs().format('YYYY-MM-DD'),
    });
    const [touched, setTouched] = useState(false);
    const [loadingDoc, setLoadingDoc] = useState(false);

    const [employeeOptions, setEmployeeOptions] = useState<any[]>([]);
    const [shiftList, setShiftList] = useState<any[]>([]);
    const [existingAttendanceDates, setExistingAttendanceDates] = useState<string[]>([]);
    const [resolvedShiftMeta, setResolvedShiftMeta] = useState<Record<string, any> | null>(null);
    const [resolvingShift, setResolvingShift] = useState(false);
    const shiftResolveSeqRef = useRef(0);

    // Filter State
    const [filterStatus, setFilterStatus] = useState('all');
    const [startDate, setStartDate] = useState<string | null>(null);
    const [endDate, setEndDate] = useState<string | null>(null);
    const [filterEmployee, setFilterEmployee] = useState<string | null>(null);
    const [filterDepartment, setFilterDepartment] = useState<string[]>([]);
    const [filterDesignation, setFilterDesignation] = useState<string[]>([]);
    const [filterEmployeeType, setFilterEmployeeType] = useState<string[]>([]);
    const [filterLine, setFilterLine] = useState<string[]>([]);
    const [filterShift, setFilterShift] = useState<string[]>([]);
    const [inTimeFilter, setInTimeFilter] = useState<TimeFilterValue>(DEFAULT_TIME_FILTER);
    const [outTimeFilter, setOutTimeFilter] = useState<TimeFilterValue>(DEFAULT_TIME_FILTER);
    const [openFilters, setOpenFilters] = useState(false);

    // Alert & Dialog State
    const [confirmDelete, setConfirmDelete] = useState<{ open: boolean, id: string | null }>({ open: false, id: null });
    const [deleting, setDeleting] = useState(false);
    const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);
    const [bulkDeleting, setBulkDeleting] = useState(false);
    const [snackbar, setSnackbar] = useState<{ open: boolean; message: string; severity: 'success' | 'error' | 'info' | 'warning' }>({
        open: false,
        message: '',
        severity: 'success',
    });

    const [serverAlert, setServerAlert] = useState<{ message: string, severity: 'success' | 'error' | 'warning' | 'info' }>({
        message: '',
        severity: 'info'
    });

    const [openDetails, setOpenDetails] = useState(false);
    const [detailsId, setDetailsId] = useState<string | null>(null);
    const [statusChangeConfirm, setStatusChangeConfirm] = useState<{
        targetStatus: 'Absent' | 'Missing';
        hasPunches: boolean;
    } | null>(null);
    const [shortHoursAbsentConfirm, setShortHoursAbsentConfirm] = useState<{
        workingHours: string;
        minHours: number;
    } | null>(null);
    const [permissionAllocConfirm, setPermissionAllocConfirm] = useState<{
        employee: string;
        attendanceDate: string;
        forceStatusOverride?: 'Absent';
    } | null>(null);
    const [permissionAllocAction, setPermissionAllocAction] = useState<'deduct' | 'skip' | null>(null);
    const [existingMonthPermission, setExistingMonthPermission] = useState<{
        name: string;
        attendance_date: string;
    } | null>(null);

    useEffect(() => {
        let cancelled = false;
        if (!openCreate || !formData.employee || !formData.attendance_date) {
            setExistingMonthPermission(null);
            return undefined;
        }
        const monthStart = dayjs(formData.attendance_date).startOf('month').format('YYYY-MM-DD');
        const monthEnd = dayjs(formData.attendance_date).endOf('month').format('YYYY-MM-DD');
        fetchAttendance({
            page: 1,
            page_size: 10,
            filters: [
                ['Attendance', 'employee', '=', formData.employee],
                ['Attendance', 'attendance_date', 'between', [monthStart, monthEnd]],
                ['Attendance', 'is_permission', '=', 1],
                ['Attendance', 'docstatus', '!=', 2],
            ],
            fields: ['name', 'attendance_date'],
        })
            .then((res: any) => {
                if (cancelled) return;
                const match = (res?.data || []).find((r: any) => r.name !== currentAttendanceId);
                const found = match ? { name: match.name, attendance_date: match.attendance_date } : null;
                setExistingMonthPermission(found);
                if (found) {
                    setFormData((prev: Record<string, any>) => {
                        if (!prev.is_permission) return prev;
                        const next: Record<string, any> = { ...prev, is_permission: 0 };
                        const shiftDoc = getShiftDoc(next.employee, next.shift, next.attendance_date);
                        return applyWorkingHours(next, shiftDoc);
                    });
                }
            })
            .catch(() => {
                if (!cancelled) setExistingMonthPermission(null);
            });
        return () => {
            cancelled = true;
        };
    }, [openCreate, formData.employee, formData.attendance_date, currentAttendanceId]);

    // Permissions State
    const [permissions, setPermissions] = useState<{ read: boolean; write: boolean; delete: boolean }>({
        read: true,
        write: true,
        delete: true,
    });

    const isHR = user?.roles?.some((role: string) =>
        ['HR Manager', 'HR', 'System Manager', 'Administrator'].includes(role)
    );

    const isSystemManager = user?.roles?.some((role: string) =>
        ['System Manager', 'Administrator'].includes(role)
    );

    // Super Admin: User must have BOTH (HR or HR Manager) AND System Manager roles, OR be Administrator
    const hasHRRole = user?.roles?.some((role: string) => ['HR', 'HR Manager'].includes(role));
    const hasSMRole = user?.roles?.some((role: string) => ['System Manager', 'Administrator'].includes(role));
    const isSuperAdmin = (hasHRRole && hasSMRole) || user?.roles?.includes('Administrator');

    const effectiveEmployee = isHR ? filterEmployee : user?.employee;

    const { data, total, loading, refetch } = useAttendance(
        page + 1,
        rowsPerPage,
        filterName,
        orderBy,
        order,
        startDate || undefined,
        endDate || undefined,
        filterStatus,
        effectiveEmployee,
        filterDepartment,
        filterDesignation,
        filterEmployeeType,
        filterLine,
        filterShift,
        inTimeFilter,
        outTimeFilter
    );

    const notFound = !data.length && !!filterName;
    const empty = !data.length && !filterName && !loading;

    useEffect(() => {
        getHRPermissions('Attendance').then(setPermissions);
        getDoctypeList('Employee', ['name', 'employee_name', 'shift', 'employee_type']).then(setEmployeeOptions).catch(console.error);
        getDoctypeList('Shift', [
            'name',
            'shift_name',
            'start_time',
            'end_time',
            'lunch_hours',
            'break_hours',
            'allow_overtime',
            'overtime_hours',
            'min_overtime_minutes',
            'half_day_threshold_type',
            'min_hours_for_half_day',
            'half_day_working_hours',
            'present_grace_minutes',
            'half_day_cutoff_time',
            'include_lunch_for_half_day',
            'include_break_for_half_day',
            'enable_early_in_adjustment',
            'early_in_employee_types',
            'early_in_target_time',
            'enable_early_in_variation',
            'early_in_variation_minutes',
            'count_working_hours_from_adjusted_in',
        ]).then(setShiftList).catch(console.error);
    }, []);

    const handleOpenCreate = () => {
        shiftResolveSeqRef.current += 1;
        setResolvingShift(false);
        setResolvedShiftMeta(null);
        setFormData({
            status: 'Present',
            punching_status: 'No Punches',
            attendance_date: dayjs().format('YYYY-MM-DD'),
            attendance_punches: [],
            manual: 1,
            attendance_source: 'Manual',
        });
        setExistingAttendanceDates([]);
        setCurrentAttendanceId(null);
        setTouched(false);
        setOpenCreate(true);
    };

    const handleCloseCreate = () => {
        shiftResolveSeqRef.current += 1;
        setResolvingShift(false);
        setResolvedShiftMeta(null);
        setOpenCreate(false);
        setCurrentAttendanceId(null);
        setTouched(false);
        setLoadingDoc(false);
    };

    const handleOpenImport = () => {
        setOpenImport(true);
    };

    const handleCloseImport = () => {
        setOpenImport(false);
    };

    const getShiftDoc = (employeeId?: string, shiftId?: string, attendanceDate?: string) => {
        const cleanShiftId = shiftId?.trim();
        if (cleanShiftId) {
            const found = shiftList.find((s) => s.name === cleanShiftId || s.shift_name === cleanShiftId);
            if (found) return found;
            if (
                resolvedShiftMeta?.details &&
                (resolvedShiftMeta.shift === cleanShiftId || resolvedShiftMeta.shiftName === cleanShiftId)
            ) {
                return {
                    name: resolvedShiftMeta.shift,
                    shift_name: resolvedShiftMeta.shiftName,
                    ...resolvedShiftMeta.details,
                };
            }
        }
        // When resolution ran for the active employee & date and returned no shift, do not fall back to stale cache
        if (
            resolvedShiftMeta?.resolved &&
            resolvedShiftMeta.employee === employeeId &&
            resolvedShiftMeta.attendanceDate === attendanceDate &&
            !resolvedShiftMeta.shift
        ) {
            if (Boolean(formData.is_permission) && existingMonthPermission) {
            return `Employee already has a Permission marked on ${dayjs(existingMonthPermission.attendance_date).format('DD-MM-YYYY')} for this month.`;
        }

        return null;
        }
        if (employeeId) {
            const emp = employeeOptions.find((e) => e.name === employeeId);
            if (emp?.shift) {
                const found = shiftList.find((s) => s.name === emp.shift || s.shift_name === emp.shift);
                if (found) return found;
            }
        }
        if (Boolean(formData.is_permission) && existingMonthPermission) {
            return `Employee already has a Permission marked on ${dayjs(existingMonthPermission.attendance_date).format('DD-MM-YYYY')} for this month.`;
        }

        return null;
    };

    const clampInTimeToShift = (inTime?: string, outTime?: string, shiftObj?: any, employeeId?: string) => {
        if (!inTime || inTime === '00:00:00' || !shiftObj) return inTime || '';
        const inDt = dayjs(`2000-01-01 ${inTime}`);
        if (!inDt.isValid()) return inTime;

        if (shiftObj.enable_early_in_adjustment) {
            const empObj = employeeId ? employeeOptions.find((e) => e.name === employeeId) : null;
            const empType = (empObj?.employee_type || '').trim().toLowerCase();
            const allowedTypes = new Set(
                String(shiftObj.early_in_employee_types || '')
                    .replace(/\n/g, ',')
                    .split(',')
                    .map((t) => t.trim().toLowerCase())
                    .filter(Boolean)
            );
            if (empType && allowedTypes.has(empType)) {
                const targetStr = shiftObj.early_in_target_time || '08:15:00';
                const targetDt = dayjs(`2000-01-01 ${targetStr}`);
                if (targetDt.isValid() && inDt.isBefore(targetDt)) {
                    return targetDt.format('HH:mm:ss');
                }
            }
            return inTime;
        }

        if (!shiftObj.start_time) return inTime;
        const sStart = dayjs(`2000-01-01 ${shiftObj.start_time}`);
        if (!sStart.isValid()) return inTime;

        const normalizedStart = sStart.format('HH:mm:ss');
        if (shiftObj.end_time) {
            const sEnd = dayjs(`2000-01-01 ${shiftObj.end_time}`);
            if (sEnd.isValid()) {
                const isOvernight = sEnd.isBefore(sStart);
                if (!isOvernight) {
                    const outDt = outTime && outTime !== '00:00:00' ? dayjs(`2000-01-01 ${outTime}`) : null;
                    if (
                        inDt.isBefore(sStart) &&
                        (!outDt || !outDt.isValid() || outDt.isAfter(sStart) || outDt.isBefore(inDt))
                    ) {
                        return normalizedStart;
                    }
                } else if (inDt.isAfter(sEnd) && inDt.isBefore(sStart)) {
                    return normalizedStart;
                }
                return inTime;
            }
        }

        return inDt.isBefore(sStart) ? normalizedStart : inTime;
    };

    const calculateHoursAndOvertime = (
        inTime?: string,
        outTime?: string,
        shiftObj?: any,
        isPermission?: boolean,
        employeeId?: string
    ) => {
        if (!inTime || !outTime || inTime === '00:00:00' || outTime === '00:00:00') {
            return {
                workingHoursDisplay: '0:00',
                workingHoursDecimal: 0,
                officialOvertime: '0:00',
                unofficialOvertime: '0:00',
                computedStatus: undefined as string | undefined,
            };
        }

        const effectiveIn = clampInTimeToShift(inTime, outTime, shiftObj, employeeId);
        const start = dayjs(`2000-01-01 ${effectiveIn}`);
        let end = dayjs(`2000-01-01 ${outTime}`);

        if (!start.isValid() || !end.isValid()) {
            return {
                workingHoursDisplay: '0:00',
                workingHoursDecimal: 0,
                officialOvertime: '0:00',
                unofficialOvertime: '0:00',
                computedStatus: undefined as string | undefined,
            };
        }

        // Overnight shift support (matches Frappe Python & JS)
        if (end.isBefore(start)) {
            end = end.add(1, 'day');
        }

        const totalMinutes = end.diff(start, 'minute');
        if (totalMinutes <= 0) {
            return {
                workingHoursDisplay: '0:00',
                workingHoursDecimal: 0,
                officialOvertime: '0:00',
                unofficialOvertime: '0:00',
                computedStatus: undefined as string | undefined,
            };
        }

        // Deduct lunch & break hours from elapsed time
        const lunchMinutes = shiftObj ? parseShiftDurationMinutes(shiftObj.lunch_hours) : 0;
        const breakMinutes = shiftObj ? parseShiftDurationMinutes(shiftObj.break_hours) : 0;
        const totalBreakMinutes = lunchMinutes + breakMinutes;

        const netWorkingMinutes =
            totalMinutes > totalBreakMinutes ? totalMinutes - totalBreakMinutes : totalMinutes;

        const inclLunchHd = Boolean(shiftObj?.include_lunch_for_half_day);
        const inclBreakHd = Boolean(shiftObj?.include_break_for_half_day);
        const hdBreakMinutes = (inclLunchHd ? lunchMinutes : 0) + (inclBreakHd ? breakMinutes : 0);
        const hdNetMinutes = totalMinutes > hdBreakMinutes ? totalMinutes - hdBreakMinutes : totalMinutes;

        // Overtime calculation (matches Frappe backend logic)
        let officialOvertime = '0:00';
        let unofficialOvertime = '0:00';

        if (shiftObj && shiftObj.end_time) {
            let sEnd = dayjs(`2000-01-01 ${shiftObj.end_time}`);
            let shiftStandardMinutes = 9 * 60 - totalBreakMinutes;

            if (shiftObj.start_time) {
                const sStart = dayjs(`2000-01-01 ${shiftObj.start_time}`);
                if (sEnd.isBefore(sStart)) sEnd = sEnd.add(1, 'day');
                const shiftDurationMinutes = sEnd.diff(sStart, 'minute');
                shiftStandardMinutes = Math.max(0, shiftDurationMinutes - totalBreakMinutes);
            }

            const postShiftMinutes = Math.max(0, end.diff(sEnd, 'minute'));
            const excessWorkedMinutes = Math.max(0, netWorkingMinutes - shiftStandardMinutes);

            let extraMinutes = postShiftMinutes > 0 ? Math.min(postShiftMinutes, excessWorkedMinutes) : 0;
            const minThreshold = parseInt(shiftObj.min_overtime_minutes, 10) || 0;
            if (extraMinutes < minThreshold) {
                extraMinutes = 0;
            }

            const unoffH = Math.floor(extraMinutes / 60);
            const unoffM = extraMinutes % 60;
            unofficialOvertime = `${unoffH}:${unoffM.toString().padStart(2, '0')}`;

            let offMins = 0;
            if (shiftObj.allow_overtime) {
                const maxOff = (parseFloat(shiftObj.overtime_hours) || 0) * 60;
                offMins = Math.min(extraMinutes, maxOff);
            }
            const offH = Math.floor(offMins / 60);
            const offM = offMins % 60;
            officialOvertime = `${offH}:${offM.toString().padStart(2, '0')}`;
        } else {
            const overtimeMinutes = Math.max(0, netWorkingMinutes - 9 * 60);
            const otHours = Math.floor(overtimeMinutes / 60);
            const otMins = overtimeMinutes % 60;
            officialOvertime = `${otHours}:${otMins.toString().padStart(2, '0')}`;
            unofficialOvertime = `${otHours}:${otMins.toString().padStart(2, '0')}`;
        }

        let computedStatus: string = 'Present';
        let displayMinutes = netWorkingMinutes;
        const minHdHours = parseFloat(shiftObj?.min_hours_for_half_day) || 0;
        const minHdMinutes = Math.floor(minHdHours * 60);
        const hdType = shiftObj?.half_day_threshold_type || 'By Working Hours';

        if (hdType === 'By Timing' && shiftObj?.half_day_cutoff_time) {
            let cutoffDt = dayjs(`2000-01-01 ${shiftObj.half_day_cutoff_time}`);
            const sStartTmp = shiftObj?.start_time ? dayjs(`2000-01-01 ${shiftObj.start_time}`) : start;
            let sEndTmp = shiftObj?.end_time ? dayjs(`2000-01-01 ${shiftObj.end_time}`) : end;
            if (cutoffDt.isValid() && sStartTmp.isValid()) {
                if (cutoffDt.isBefore(sStartTmp)) {
                    cutoffDt = cutoffDt.add(1, 'day');
                }
                if (sEndTmp.isValid() && sEndTmp.isBefore(sStartTmp)) {
                    sEndTmp = sEndTmp.add(1, 'day');
                }
                const graceMinutes = Math.max(0, parseInt(shiftObj?.present_grace_minutes ?? 0, 10) || 0);
                const rawMaxHd = parseFloat(shiftObj?.half_day_working_hours);
                const maxHdHours = !Number.isNaN(rawMaxHd) && rawMaxHd > 0 ? rawMaxHd : 8.0;
                const effectivePresentMinutes = Math.max(minHdMinutes, Math.floor(maxHdHours * 60) - graceMinutes);

                if (!start.isAfter(sStartTmp) && !end.isBefore(sEndTmp)) {
                    computedStatus = 'Present';
                    displayMinutes = netWorkingMinutes;
                } else if (!start.isAfter(sStartTmp) && !end.isBefore(cutoffDt) && end.isBefore(sEndTmp)) {
                    if (
                        isPermission ||
                        (graceMinutes > 0 &&
                            (!end.isBefore(sEndTmp.subtract(graceMinutes, 'minute')) ||
                                netWorkingMinutes >= effectivePresentMinutes))
                    ) {
                        computedStatus = 'Present';
                        displayMinutes = netWorkingMinutes;
                    } else {
                        computedStatus = 'Half Day';
                        displayMinutes = hdNetMinutes;
                    }
                } else if (!start.isAfter(sStartTmp) && end.isBefore(cutoffDt)) {
                    computedStatus = 'Absent';
                    displayMinutes = hdNetMinutes;
                } else if (start.isAfter(sStartTmp) && !start.isAfter(cutoffDt) && !end.isBefore(sEndTmp)) {
                    if (
                        isPermission ||
                        (graceMinutes > 0 &&
                            (!start.isAfter(sStartTmp.add(graceMinutes, 'minute')) ||
                                netWorkingMinutes >= effectivePresentMinutes))
                    ) {
                        computedStatus = 'Present';
                        displayMinutes = netWorkingMinutes;
                    } else {
                        computedStatus = 'Half Day';
                        displayMinutes = hdNetMinutes;
                    }
                } else if (start.isAfter(sStartTmp) && !end.isBefore(cutoffDt) && end.isBefore(sEndTmp)) {
                    displayMinutes = hdNetMinutes;
                    computedStatus = minHdMinutes > 0 && hdNetMinutes < minHdMinutes ? 'Absent' : 'Half Day';
                } else if (start.isAfter(cutoffDt) && !end.isBefore(sEndTmp)) {
                    displayMinutes = hdNetMinutes;
                    computedStatus = minHdMinutes > 0 && hdNetMinutes < minHdMinutes ? 'Absent' : 'Half Day';
                } else {
                    computedStatus = 'Absent';
                    displayMinutes = hdNetMinutes;
                }
            }
        } else {
            const rawMaxHd = parseFloat(shiftObj?.half_day_working_hours);
            const maxHdHours = !Number.isNaN(rawMaxHd) && rawMaxHd > 0 ? rawMaxHd : 4.0;
            const maxHdMinutes = Math.floor(maxHdHours * 60);
            const graceMinutes = Math.max(0, parseInt(shiftObj?.present_grace_minutes ?? 0, 10) || 0);
            const effectivePresentMinutes = Math.max(minHdMinutes, maxHdMinutes - graceMinutes);
            if (netWorkingMinutes >= effectivePresentMinutes || isPermission) {
                displayMinutes = netWorkingMinutes;
                computedStatus = minHdMinutes > 0 && netWorkingMinutes < minHdMinutes ? 'Absent' : 'Present';
            } else {
                displayMinutes = hdNetMinutes >= maxHdMinutes ? netWorkingMinutes : hdNetMinutes;
                computedStatus = minHdMinutes > 0 && displayMinutes < minHdMinutes ? 'Absent' : 'Half Day';
            }
        }

        const regHours = Math.floor(displayMinutes / 60);
        const regMinutes = displayMinutes % 60;
        const workingHoursDecimal = parseFloat((displayMinutes / 60).toFixed(2));
        const workingHoursDisplay = `${regHours}:${regMinutes.toString().padStart(2, '0')}`;

        return {
            workingHoursDisplay,
            workingHoursDecimal,
            officialOvertime,
            unofficialOvertime,
            computedStatus,
        };
    };

    const applyWorkingHours = (targetForm: Record<string, any>, shiftDoc: any) => {
        const clampedInTime = targetForm.in_time
            ? clampInTimeToShift(targetForm.in_time, targetForm.out_time, shiftDoc, targetForm.employee)
            : targetForm.in_time;

        const hasIn = Boolean(clampedInTime && clampedInTime !== '00:00:00');
        const hasOut = Boolean(targetForm.out_time && targetForm.out_time !== '00:00:00');

        if (!hasIn || !hasOut) {
            const pStatus = hasIn ? 'Missing OUT' : hasOut ? 'Missing IN' : 'No Punches';
            return {
                ...targetForm,
                in_time: clampedInTime,
                punching_status: pStatus,
                working_hours_display: '0:00',
                working_hours_decimal: 0,
                official_overtime: '0:00',
                unofficial_overtime: '0:00',
                ...(!targetForm.leave_type && (hasIn || hasOut) ? { status: 'Present' } : {}),
            };
        }

        const { workingHoursDisplay, workingHoursDecimal, officialOvertime, unofficialOvertime, computedStatus } =
            calculateHoursAndOvertime(
                clampedInTime,
                targetForm.out_time,
                shiftDoc,
                Boolean(targetForm.is_permission),
                targetForm.employee
            );
        return {
            ...targetForm,
            in_time: clampedInTime,
            punching_status: 'Complete',
            working_hours_display: workingHoursDisplay,
            working_hours_decimal: workingHoursDecimal,
            official_overtime: officialOvertime,
            unofficial_overtime: unofficialOvertime,
            ...(!targetForm.leave_type && computedStatus
                ? { status: computedStatus }
                : {}),
        };
    };

    const resolveShiftForForm = async (employeeId: string, attendanceDate: string) => {
        const reqSeq = ++shiftResolveSeqRef.current;
        if (!employeeId || !attendanceDate) {
            setResolvingShift(false);
            setResolvedShiftMeta(null);
            return;
        }

        setResolvingShift(true);
        try {
            const resolved = await getApplicableShift(employeeId, attendanceDate);
            if (shiftResolveSeqRef.current !== reqSeq) return;

            const resolvedShiftId = resolved?.shift || '';
            const meta = {
                employee: employeeId,
                attendanceDate,
                resolved: true,
                shift: resolvedShiftId,
                shiftName: resolved?.shift_name || resolvedShiftId,
                source: resolved?.source,
                details: resolved?.details || null,
            };
            setResolvedShiftMeta(meta);

            const shiftObj =
                (resolvedShiftId &&
                    shiftList.find((s) => s.name === resolvedShiftId || s.shift_name === resolvedShiftId)) ||
                (resolved?.details
                    ? { name: resolvedShiftId, shift_name: resolved.shift_name, ...resolved.details }
                    : null);

            setFormData((prevForm: Record<string, any>) => {
                if (prevForm.employee !== employeeId || prevForm.attendance_date !== attendanceDate) {
                    return prevForm;
                }
                const updatedForm = { ...prevForm, shift: resolvedShiftId };
                return applyWorkingHours(updatedForm, shiftObj);
            });
        } catch (err) {
            if (shiftResolveSeqRef.current !== reqSeq) return;
            console.error('Failed to resolve applicable shift:', err);
            const fallbackEmp = employeeOptions.find((e) => e.name === employeeId);
            const fallbackShift = fallbackEmp?.shift || '';
            setResolvedShiftMeta(null);
            const fallbackShiftDoc = fallbackShift
                ? shiftList.find((s) => s.name === fallbackShift || s.shift_name === fallbackShift) || null
                : null;
            setFormData((prevForm: Record<string, any>) => {
                if (prevForm.employee !== employeeId || prevForm.attendance_date !== attendanceDate) {
                    return prevForm;
                }
                return applyWorkingHours({ ...prevForm, shift: fallbackShift }, fallbackShiftDoc);
            });
        } finally {
            if (shiftResolveSeqRef.current === reqSeq) {
                setResolvingShift(false);
            }
        }
    };

    const handleInputChange = (fieldname: string, value: any) => {
        const nextEmployee = fieldname === 'employee' ? value : formData.employee;
        const nextDate = fieldname === 'attendance_date' ? value : formData.attendance_date;

        const hasAnyTime = Boolean(formData.in_time || formData.out_time);
        const hasBothTimes = Boolean(formData.in_time && formData.out_time);
        const hasPunches = Boolean(formData.attendance_punches && formData.attendance_punches.length > 0);

        if (fieldname === 'status') {
            if (value === 'Absent' && (hasAnyTime || hasPunches)) {
                setStatusChangeConfirm({ targetStatus: 'Absent', hasPunches });
                return;
            }
            if (value === 'Missing' && hasBothTimes) {
                setStatusChangeConfirm({ targetStatus: 'Missing', hasPunches });
                return;
            }
        }

        setFormData((prev: Record<string, any>) => {
            const next = { ...prev, [fieldname]: value };

            if (fieldname === 'manual') {
                next.manual = value ? 1 : 0;
            }

            if (fieldname === 'is_permission') {
                next.is_permission = value ? 1 : 0;
            }

            if (fieldname === 'employee') {
                const emp = employeeOptions.find((e) => e.name === value);
                // Clear stale shift synchronously if newly selected employee has no default shift
                next.shift = emp?.shift || '';
            }

            // Recalculate working hours immediately on employee, date, time, or permission change
            if (
                fieldname === 'in_time' ||
                fieldname === 'out_time' ||
                fieldname === 'employee' ||
                fieldname === 'attendance_date' ||
                fieldname === 'is_permission'
            ) {
                const shiftDoc = getShiftDoc(next.employee, next.shift, next.attendance_date);
                return applyWorkingHours(next, shiftDoc);
            }
            return next;
        });

        if (fieldname === 'employee' || fieldname === 'attendance_date') {
            resolveShiftForForm(nextEmployee, nextDate);
        }

        // When employee is selected, fetch their existing attendance dates to disable in DatePicker
        if (fieldname === 'employee') {
            if (value) {
                fetchAttendance({
                    page: 1,
                    page_size: 100,
                    filters: [
                        ['Attendance', 'employee', '=', value],
                        ['Attendance', 'docstatus', '!=', 2]
                    ],
                    fields: ['attendance_date']
                }).then((res: any) => {
                    const dates = (res?.data || []).map((r: any) => r.attendance_date).filter(Boolean);
                    setExistingAttendanceDates(dates);
                    // If current attendance_date already exists for this employee, clear it in Add mode
                    if (!currentAttendanceId && formData.attendance_date && dates.includes(formData.attendance_date)) {
                        shiftResolveSeqRef.current += 1;
                        setResolvingShift(false);
                        setResolvedShiftMeta(null);
                        setFormData((prev: any) => ({
                            ...prev,
                            attendance_date: '',
                            shift: '',
                        }));
                    }
                }).catch(() => {
                    setExistingAttendanceDates([]);
                });
            } else {
                setExistingAttendanceDates([]);
            }
        }
    };

    const handleConfirmStatusChange = (action: 'clear_all' | 'keep_in' | 'keep_out') => {
        if (!statusChangeConfirm) return;
        setFormData((prev: Record<string, any>) => {
            if (action === 'clear_all') {
                return {
                    ...prev,
                    status: 'Absent',
                    in_time: '',
                    out_time: '',
                    attendance_punches: [],
                    working_hours_display: '0:00',
                    official_overtime: '0:00',
                    unofficial_overtime: '0:00',
                };
            }
            if (action === 'keep_in') {
                return {
                    ...prev,
                    status: 'Missing',
                    out_time: '',
                    working_hours_display: '0:00',
                    official_overtime: '0:00',
                    unofficial_overtime: '0:00',
                };
            }
            return {
                ...prev,
                status: 'Missing',
                in_time: '',
                working_hours_display: '0:00',
                official_overtime: '0:00',
                unofficial_overtime: '0:00',
            };
        });
        setStatusChangeConfirm(null);
    };

    const handleCloseSnackbar = () => {
        setSnackbar((prev: any) => ({ ...prev, open: false }));
    };

    const handleDeleteClick = (id: string) => {
        setConfirmDelete({ open: true, id });
    };

    const handleConfirmDelete = async () => {
        if (!confirmDelete.id) return;
        setDeleting(true);
        try {
            await deleteAttendance(confirmDelete.id);
            setSnackbar({ open: true, message: 'Attendance record deleted successfully', severity: 'success' });
            await refetch();
            setConfirmDelete({ open: false, id: null });
        } catch (e: any) {
            console.error(e);
            setSnackbar({ open: true, message: e.message || 'Failed to delete record', severity: 'error' });
            setConfirmDelete({ open: false, id: null });
        } finally {
            setDeleting(false);
        }
    };

    const validateForm = () => {
        if (!formData.employee) return 'Employee is required';
        if (!formData.attendance_date) return 'Attendance Date is required';
        if (!formData.status) return 'Status is required';

        // Time validation for Present / Half Day / Absent / Missing
        if (formData.status === 'Present') {
            const pStatus = formData.punching_status;
            if (pStatus === 'Missing OUT' || (formData.in_time && !formData.out_time && pStatus !== 'Complete')) {
                if (!formData.in_time) return 'In Time is required for Present (Missing OUT)';
            } else if (pStatus === 'Missing IN' || (formData.out_time && !formData.in_time && pStatus !== 'Complete')) {
                if (!formData.out_time) return 'Out Time is required for Present (Missing IN)';
            } else if (pStatus === 'Complete') {
                if (!formData.in_time) return 'In Time is required for Present';
                if (!formData.out_time) return 'Out Time is required for Present';
            } else if (!formData.in_time && !formData.out_time) {
                return 'Please enter In Time or Out Time for Present status';
            }
        }
        if (formData.status === 'Half Day') {
            if (!formData.in_time) return 'In Time is required for Half Day';
            if (!formData.out_time) return 'Out Time is required for Half Day';
        }
        if (formData.status === 'Absent' && (formData.in_time || formData.out_time)) {
            return 'In Time and Out Time must be empty for Absent status';
        }
        if (formData.status === 'Missing') {
            if (!formData.in_time && !formData.out_time) {
                return 'Please enter either In Time or Out Time for Missing status';
            }
            if (formData.in_time && formData.out_time) {
                return 'Missing status can only have one time (either In Time or Out Time, not both)';
            }
        }

        // Logical time check (allow overnight clock times where out_time < in_time)
        if (
            formData.in_time &&
            formData.out_time &&
            formData.in_time !== '00:00:00' &&
            formData.out_time !== '00:00:00'
        ) {
            const start = dayjs(`2000-01-01 ${formData.in_time}`);
            const end = dayjs(`2000-01-01 ${formData.out_time}`);
            if (!start.isValid() || !end.isValid()) {
                return 'Invalid In Time or Out Time';
            }
            if (end.isSame(start)) {
                return 'Out Time must differ from In Time';
            }
        }

        if (Boolean(formData.is_permission) && existingMonthPermission) {
            return `Employee already has a Permission marked on ${dayjs(existingMonthPermission.attendance_date).format('DD-MM-YYYY')} for this month.`;
        }

        return null;
    };

    const handleCreate = async (
        forceStatusOverride?: 'Absent',
        permissionAllocChoice?: 'deduct' | 'skip'
    ) => {
        setTouched(true);
        const error = validateForm();
        if (error) {
            setSnackbar({ open: true, message: error, severity: 'error' });
            return;
        }

        if (
            !forceStatusOverride &&
            !formData.leave_type &&
            formData.status !== 'Absent' &&
            formData.in_time &&
            formData.out_time &&
            formData.in_time !== '00:00:00' &&
            formData.out_time !== '00:00:00'
        ) {
            const activeShiftDoc = getShiftDoc(formData.employee, formData.shift, formData.attendance_date);
            const minHdHours = parseFloat(activeShiftDoc?.min_hours_for_half_day) || 0;
            const { workingHoursDisplay, computedStatus } = calculateHoursAndOvertime(
                formData.in_time,
                formData.out_time,
                activeShiftDoc,
                Boolean(formData.is_permission)
            );
            if (computedStatus === 'Absent') {
                setShortHoursAbsentConfirm({
                    workingHours: workingHoursDisplay,
                    minHours: minHdHours,
                });
                return;
            }
        }

        if (
            permissionAllocChoice === undefined &&
            Boolean(formData.is_permission) &&
            !formData.permission_allocation_ref &&
            forceStatusOverride !== 'Absent'
        ) {
            setPermissionAllocConfirm({
                employee: formData.employee,
                attendanceDate: formData.attendance_date,
                forceStatusOverride,
            });
            return;
        }

        try {
            setCreating(true);
            if (permissionAllocChoice) {
                setPermissionAllocAction(permissionAllocChoice);
            }
            setServerAlert({ message: '', severity: 'info' });

            // Duplicate Check: Check if attendance already exists for this employee on this date
            const existing = await fetchAttendance({
                page: 1,
                page_size: 1,
                filters: [
                    ['Attendance', 'employee', '=', formData.employee],
                    ['Attendance', 'attendance_date', '=', formData.attendance_date]
                ]
            });

            if (existing.data.length > 0 && existing.data[0].name !== currentAttendanceId) {
                setSnackbar({ open: true, message: `Attendance already marked for ${formData.employee} on ${formData.attendance_date}`, severity: 'error' });
                setCreating(false);
                return;
            }

            const sanitizedPunches = (formData.attendance_punches || []).filter(
                (p: any) => p.punch_time && dayjs(p.punch_time).isValid()
            );
            const payload = {
                ...formData,
                ...(forceStatusOverride ? { status: forceStatusOverride } : {}),
                ...(permissionAllocChoice === 'deduct'
                    ? { deduct_permission_allocation: 1, permission_deduct_minutes: 60 }
                    : {}),
                manual: 1,
                attendance_source: 'Manual',
                attendance_punches: sanitizedPunches,
            };

            if (currentAttendanceId) {
                await updateAttendance(currentAttendanceId, payload as any);
                setSnackbar({ open: true, message: 'Attendance updated successfully', severity: 'success' });
            } else {
                await createAttendance(payload as any);
                setSnackbar({ open: true, message: 'Attendance marked successfully', severity: 'success' });
            }

            await refetch();
            setPermissionAllocConfirm(null);
            handleCloseCreate();
        } catch (err: any) {
            console.error(err);
            setPermissionAllocConfirm(null);
            setServerAlert({ message: err.message || 'Error saving attendance', severity: 'error' });
        } finally {
            setCreating(false);
            setPermissionAllocAction(null);
        }
    };

    const handlePunchesChange = (updatedPunches: any[]) => {
        // Find valid punches with timestamp
        const validPunches = updatedPunches.filter((p) => p.punch_time && dayjs(p.punch_time).isValid());

        const extractTime = (val: string) => {
            if (!val) return null;
            const parts = String(val).trim().split(' ');
            let t = parts[parts.length - 1];
            if (t.length === 5) t += ':00';
            return t;
        };

        // Match Frappe Admin logic (attendance.py & attendance.js):
        // In Time is derived from the first 'IN' punch (or first valid punch)
        // Out Time is derived from the last 'OUT' punch (or last valid punch if > 1 punches)
        const inPunches = validPunches.filter((p) => p.punch_type === 'IN');
        const outPunches = validPunches.filter((p) => p.punch_type === 'OUT');

        const firstIn = inPunches.length > 0 ? inPunches[0] : validPunches[0];
        const lastOut = outPunches.length > 0 ? outPunches[outPunches.length - 1] : (validPunches.length > 1 ? validPunches[validPunches.length - 1] : null);

        setFormData((prev: any) => {
            const inTimeStr = (firstIn && extractTime(firstIn.punch_time)) || prev.in_time;
            const outTimeStr = (lastOut && extractTime(lastOut.punch_time)) || prev.out_time;
            const activeShift = getShiftDoc(prev.employee, prev.shift, prev.attendance_date);
            return applyWorkingHours(
                {
                    ...prev,
                    attendance_punches: updatedPunches,
                    manual: 1,
                    in_time: inTimeStr,
                    out_time: outTimeStr,
                    ...(validPunches.length > 0 && prev.status === 'Absent' ? { status: 'Present' } : {}),
                },
                activeShift
            );
        });
    };

    const handleEditRow = (id: string) => {
        shiftResolveSeqRef.current += 1;
        const editSeq = shiftResolveSeqRef.current;
        setResolvedShiftMeta(null);
        setResolvingShift(false);
        setCurrentAttendanceId(id);
        const fullRow = data.find((item: any) => item.name === id);
        if (fullRow) {
            setFormData({ ...fullRow, attendance_punches: [] });
        }
        setTouched(false);
        setLoadingDoc(true);
        setOpenCreate(true);

        getHRDoc('Attendance', id)
            .then(async (doc) => {
                if (!doc) return;

                let effectiveShift = (doc.shift || '').trim();
                let shiftDoc = effectiveShift
                    ? getShiftDoc(doc.employee, effectiveShift, doc.attendance_date)
                    : null;

                // Automatically resolve Shift when an existing Attendance row was saved with empty shift
                if (!effectiveShift && doc.employee && doc.attendance_date) {
                    try {
                        const resolved = await getApplicableShift(doc.employee, doc.attendance_date);
                        if (shiftResolveSeqRef.current !== editSeq) return;

                        effectiveShift = resolved?.shift || '';
                        setResolvedShiftMeta({
                            employee: doc.employee,
                            attendanceDate: doc.attendance_date,
                            resolved: true,
                            shift: effectiveShift,
                            shiftName: resolved?.shift_name || effectiveShift,
                            source: resolved?.source,
                            details: resolved?.details || null,
                        });
                        if (effectiveShift) {
                            shiftDoc =
                                shiftList.find(
                                    (s) => s.name === effectiveShift || s.shift_name === effectiveShift
                                ) ||
                                (resolved?.details
                                    ? {
                                          name: effectiveShift,
                                          shift_name: resolved.shift_name,
                                          ...resolved.details,
                                      }
                                    : null);
                        }
                    } catch (err) {
                        console.error('Failed to resolve shift during edit:', err);
                        shiftDoc = getShiftDoc(doc.employee, undefined, doc.attendance_date);
                        effectiveShift = shiftDoc?.name || '';
                    }
                } else if (effectiveShift) {
                    setResolvedShiftMeta({
                        employee: doc.employee,
                        attendanceDate: doc.attendance_date,
                        resolved: true,
                        shift: effectiveShift,
                        shiftName: shiftDoc?.shift_name || effectiveShift,
                        details: shiftDoc || null,
                    });
                }

                const nextForm = applyWorkingHours(
                    {
                        ...doc,
                        shift: effectiveShift,
                        attendance_punches: doc.attendance_punches || [],
                    },
                    shiftDoc
                );

                setFormData((prev: any) => ({
                    ...prev,
                    ...nextForm,
                }));
            })
            .catch(console.error)
            .finally(() => {
                setLoadingDoc(false);
            });
    };

    const handleOpenDetails = (id: string) => {
        setDetailsId(id);
        setOpenDetails(true);
    };

    const handleCloseDetails = () => {
        setOpenDetails(false);
        setDetailsId(null);
    };

    const handleOpenFilters = () => {
        setOpenFilters(true);
    };

    const handleCloseFilters = () => {
        setOpenFilters(false);
    };

    const handleFilters = (update: any) => {
        if (update.startDate !== undefined) setStartDate(update.startDate);
        if (update.endDate !== undefined) setEndDate(update.endDate);
        if (update.status !== undefined) setFilterStatus(update.status);
        if (update.employee !== undefined) setFilterEmployee(update.employee);
        if (update.department !== undefined) setFilterDepartment(update.department);
        if (update.designation !== undefined) setFilterDesignation(update.designation);
        if (update.employeeType !== undefined) setFilterEmployeeType(update.employeeType);
        if (update.line !== undefined) setFilterLine(update.line);
        if (update.shift !== undefined) setFilterShift(update.shift);
        if (update.inTimeFilter !== undefined) setInTimeFilter(update.inTimeFilter);
        if (update.outTimeFilter !== undefined) setOutTimeFilter(update.outTimeFilter);
        setPage(0);
    };

    const handleResetFilters = () => {
        setStartDate(null);
        setEndDate(null);
        setFilterStatus('all');
        setFilterEmployee(null);
        setFilterDepartment([]);
        setFilterDesignation([]);
        setFilterEmployeeType([]);
        setFilterLine([]);
        setFilterShift([]);
        setInTimeFilter(DEFAULT_TIME_FILTER);
        setOutTimeFilter(DEFAULT_TIME_FILTER);
        setFilterName('');
        setPage(0);
    };



    const handleSelectAllRows = (checked: boolean) => {
        const currentPageIds = data.map((n) => n.name);
        if (checked) {
            setSelected((prev) => Array.from(new Set([...prev, ...currentPageIds])));
        } else {
            const pageIdSet = new Set(currentPageIds);
            setSelected((prev) => prev.filter((id) => !pageIdSet.has(id)));
        }
    };

    const handleSelectRow = (id: string) => {
        setSelected((prev) =>
            prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
        );
    };

    const handleBulkDelete = async () => {
        if (!selected.length) return;
        try {
            setBulkDeleting(true);
            await Promise.all(selected.map((id) => deleteAttendance(id)));
            setSnackbar({ open: true, message: `${selected.length} records deleted successfully`, severity: 'success' });
            setSelected([]);
            await refetch();
        } catch (e: any) {
            setSnackbar({ open: true, message: e.message || 'Error during bulk delete', severity: 'error' });
        } finally {
            setBulkDeleting(false);
            setConfirmBulkDelete(false);
        }
    };

    const renderField = (fieldname: string, label: string, type: string = 'text', options: any[] = [], extraProps: any = {}, required: boolean = false) => {

        // ✅ HIDDEN FIELD HANDLING (ADD THIS)
        if (type === 'hidden' || extraProps?.hidden) {
            return (
                <input
                    type="hidden"
                    name={fieldname}
                    value={formData[fieldname] || ''}
                />
            );
        }

        let errorMsg = '';
        if (touched) {
            if (required && !formData[fieldname]) {
                errorMsg = `${label} is required`;
            } else if (fieldname === 'in_time' && !formData.in_time) {
                if (formData.status === 'Half Day') {
                    errorMsg = 'In Time is required for Half Day';
                } else if (
                    formData.status === 'Present' &&
                    (formData.punching_status === 'Complete' ||
                        formData.punching_status === 'Missing OUT' ||
                        (!formData.out_time && formData.punching_status !== 'Missing IN'))
                ) {
                    errorMsg = 'In Time is required for Present';
                }
            } else if (fieldname === 'out_time' && !formData.out_time) {
                if (formData.status === 'Half Day') {
                    errorMsg = 'Out Time is required for Half Day';
                } else if (
                    formData.status === 'Present' &&
                    formData.punching_status !== 'Missing OUT' &&
                    (!formData.in_time || formData.punching_status === 'Complete')
                ) {
                    errorMsg = 'Out Time is required for Present';
                }
            }
        }

        const commonProps = {
            fullWidth: true,
            label,
            value: formData[fieldname] || '',
            onChange: (e: any) => handleInputChange(fieldname, e.target.value),
            InputLabelProps: { shrink: true },
            required,
            error: !!errorMsg,
            helperText: errorMsg,
            ...extraProps,
            sx: {
                '& .MuiFormLabel-asterisk': {
                    color: 'red',
                },
                ...extraProps.sx
            }
        };

        if (type === 'select' || type === 'link') {
            return (
                <TextField {...commonProps} select>
                    <MenuItem value="" disabled>Select {label}</MenuItem>
                    {options.map((opt: any) => (
                        <MenuItem key={opt.name || opt} value={opt.name || opt}>
                            {opt.employee_name ? `${opt.employee_name} (${opt.name})` : (opt.name || opt)}
                        </MenuItem>
                    ))}
                </TextField>
            );
        }

        if (type === 'date') {
            return (
                <DatePicker
                    label={label}
                    value={formData[fieldname] ? dayjs(formData[fieldname]) : null}
                    onChange={(newValue) => handleInputChange(fieldname, newValue?.format('YYYY-MM-DD') || '')}
                    format="DD-MM-YYYY"
                    shouldDisableDate={(date) => {
                        if (!date) return false;
                        if (extraProps?.shouldDisableDate) {
                            return extraProps.shouldDisableDate(date);
                        }
                        return false;
                    }}
                    slotProps={{
                        textField: {
                            fullWidth: true,
                            required,
                            InputLabelProps: { shrink: true },
                            error: !!errorMsg,
                            helperText: errorMsg,
                            sx: commonProps.sx
                        }
                    }}
                />
            );
        }

        if (type === 'time') {
            return (
                <TimePicker
                    label={label}
                    disabled={Boolean(extraProps.disabled)}
                    value={formData[fieldname] ? dayjs(`2000-01-01 ${formData[fieldname]}`) : null}
                    onChange={(newValue) => handleInputChange(fieldname, newValue?.format('HH:mm:ss') || '')}
                    views={['hours', 'minutes', 'seconds']}
                    format="hh:mm:ss A"
                    timeSteps={{ hours: 1, minutes: 1, seconds: 1 }}
                    slotProps={{
                        textField: {
                            fullWidth: true,
                            required,
                            InputLabelProps: { shrink: true },
                            error: !!errorMsg,
                            helperText: errorMsg || extraProps.helperText,
                            sx: commonProps.sx
                        }
                    }}
                />
            );
        }

        if (type === 'checkbox') {
            return (
                <FormControlLabel
                    control={
                        <Checkbox
                            checked={!!formData[fieldname]}
                            onChange={(e) => handleInputChange(fieldname, e.target.checked)}
                        />
                    }
                    label={label}
                />
            );
        }

        return <TextField {...commonProps} />;
    };

    const sortOptions = [
        { value: 'newest', label: 'Newest First' },
        { value: 'oldest', label: 'Oldest First' },
        { value: 'date_asc', label: 'Date Asc' },
        { value: 'date_desc', label: 'Date Desc' },
        { value: 'employee_asc', label: 'Employee Asc' },
        { value: 'employee_desc', label: 'Employee Desc' },
    ];

    const getSortByValue = () => {
        if (orderBy === 'modified') {
            return order === 'desc' ? 'newest' : 'oldest';
        }
        if (orderBy === 'attendance_date') {
            return order === 'asc' ? 'date_asc' : 'date_desc';
        }
        if (orderBy === 'employee_name') {
            return order === 'asc' ? 'employee_asc' : 'employee_desc';
        }
        return 'newest';
    };

    const handleSortChange = (value: string) => {
        if (value === 'newest') {
            setOrderBy('modified');
            setOrder('desc');
        } else if (value === 'oldest') {
            setOrderBy('modified');
            setOrder('asc');
        } else if (value === 'date_asc') {
            setOrderBy('attendance_date');
            setOrder('asc');
        } else if (value === 'date_desc') {
            setOrderBy('attendance_date');
            setOrder('desc');
        } else if (value === 'employee_asc') {
            setOrderBy('employee_name');
            setOrder('asc');
        } else if (value === 'employee_desc') {
            setOrderBy('employee_name');
            setOrder('desc');
        }
    };

    const activeShiftDoc = getShiftDoc(formData.employee, formData.shift, formData.attendance_date);
    const activeShiftLabel = activeShiftDoc?.shift_name || formData.shift || '';
    const totalShiftBreakMinutes = activeShiftDoc
        ? parseShiftDurationMinutes(activeShiftDoc.lunch_hours) +
          parseShiftDurationMinutes(activeShiftDoc.break_hours)
        : 0;
    const elapsedAttendanceMinutes = computeAttendanceElapsedMinutes(formData.in_time, formData.out_time);
    const hasElapsedTimes = elapsedAttendanceMinutes > 0;
    const appliedBreakMinutes =
        hasElapsedTimes && elapsedAttendanceMinutes > totalShiftBreakMinutes
            ? totalShiftBreakMinutes
            : 0;
    const netCalculatedMinutes = hasElapsedTimes
        ? elapsedAttendanceMinutes - appliedBreakMinutes
        : 0;

    let shiftBreakdownText = 'No Shift assigned for this employee/date — Lunch/Break hours will not be deducted.';
    if (resolvingShift) {
        shiftBreakdownText = 'Resolving applicable shift...';
    } else if (activeShiftLabel && hasElapsedTimes) {
        shiftBreakdownText = `Shift: ${activeShiftLabel} • Elapsed: ${formatMinutesAsHHMM(elapsedAttendanceMinutes)} • Lunch/Break: -${formatMinutesAsHHMM(appliedBreakMinutes)} • Net Working: ${formatMinutesAsHHMM(netCalculatedMinutes)}`;
    } else if (activeShiftLabel) {
        shiftBreakdownText = `Shift: ${activeShiftLabel} • Lunch/Break deduction: ${formatMinutesAsHHMM(totalShiftBreakMinutes)}`;
    }

    return (
        <DashboardContent maxWidth={false} sx={{ mt: 2 }}>
            <Box sx={{ mb: 5, display: 'flex', alignItems: 'center' }}>
                <Typography variant="h4" sx={{ flexGrow: 1 }}>
                    Attendance
                </Typography>

                <Box sx={{ display: 'flex', gap: 1 }}>
                    {isSuperAdmin && (
                        <>
                            <Button
                                variant="contained"
                                startIcon={<Iconify icon={"solar:transfer-horizontal-bold-duotone" as any} />}
                                onClick={() => navigate('/attendance/transfer')}
                                sx={{
                                    borderRadius: 1.5,
                                    fontWeight: 600,
                                    textTransform: 'none',
                                    bgcolor: '#36b37e',
                                    color: 'common.white',
                                    '&:hover': { bgcolor: '#2b9065' }
                                }}
                            >
                                Transfer Attendance
                            </Button>

                            <Button
                                variant="outlined"
                                startIcon={<Iconify icon={"solar:history-bold-duotone" as any} />}
                                onClick={() => navigate('/attendance/transfer-history')}
                                sx={{
                                    borderRadius: 1.5,
                                    fontWeight: 600,
                                    textTransform: 'none',
                                }}
                            >
                                Transfer History
                            </Button>
                        </>
                    )}

                    {isHR && permissions.write && (
                        <>
                            <Button
                                variant="contained"
                                startIcon={<Iconify icon={"solar:restart-bold" as any} />}
                                onClick={() => setOpenSync(true)}
                                sx={{
                                    borderRadius: 1.5,
                                    fontWeight: 600,
                                    textTransform: 'none',
                                    bgcolor: '#36b37e',
                                    color: 'common.white',
                                    '&:hover': { bgcolor: '#2b9065' }
                                }}
                            >
                                Sync Attendance
                            </Button>

                            {canImportAttendace && (
                                <Button
                                    variant="outlined"
                                    startIcon={<Iconify icon="solar:import-bold-duotone" />}
                                    onClick={handleOpenImport}
                                >
                                    Import
                                </Button>
                            )}

                            {canCreateAttendace && (
                                <Button
                                    variant="contained"
                                    startIcon={<Iconify icon="mingcute:add-line" />}
                                    onClick={handleOpenCreate}
                                    sx={{ bgcolor: '#059669', color: 'common.white', '&:hover': { bgcolor: '#047857' } }}
                                >
                                    Mark Attendance
                                </Button>
                            )}
                        </>
                    )}
                </Box>
            </Box>

            <Card>
                <AttendanceTableToolbar
                    numSelected={selected.length}
                    filterName={filterName}
                    onFilterName={(e: React.ChangeEvent<HTMLInputElement>) => {
                        setFilterName(e.target.value);
                        setPage(0);
                    }}
                    onDelete={permissions.delete && selected.length > 0 ? () => setConfirmBulkDelete(true) : undefined}
                    searchPlaceholder="Search attendance..."
                    sortOptions={sortOptions}
                    sortBy={getSortByValue()}
                    onSortChange={handleSortChange}
                    onOpenFilter={handleOpenFilters}
                    canReset={
                        !!startDate ||
                        !!endDate ||
                        !!filterName ||
                        filterStatus !== 'all' ||
                        !!filterEmployee ||
                        filterDepartment.length > 0 ||
                        filterDesignation.length > 0 ||
                        filterEmployeeType.length > 0 ||
                        filterLine.length > 0 ||
                        filterShift.length > 0 ||
                        isTimeFilterActive(inTimeFilter) ||
                        isTimeFilterActive(outTimeFilter)
                    }
                />

                <AttendanceTableFiltersDrawer
                    open={openFilters}
                    onOpen={handleOpenFilters}
                    onClose={handleCloseFilters}
                    filters={{
                        startDate,
                        endDate,
                        status: filterStatus,
                        employee: filterEmployee,
                        department: filterDepartment,
                        designation: filterDesignation,
                        employeeType: filterEmployeeType,
                        line: filterLine,
                        shift: filterShift,
                        inTimeFilter,
                        outTimeFilter,
                    }}
                    onFilters={handleFilters}
                    canReset={
                        !!startDate ||
                        !!endDate ||
                        filterStatus !== 'all' ||
                        !!filterEmployee ||
                        !!filterName ||
                        filterDepartment.length > 0 ||
                        filterDesignation.length > 0 ||
                        filterEmployeeType.length > 0 ||
                        filterLine.length > 0 ||
                        filterShift.length > 0 ||
                        isTimeFilterActive(inTimeFilter) ||
                        isTimeFilterActive(outTimeFilter)
                    }
                    onResetFilters={handleResetFilters}
                    employeeOptions={employeeOptions}
                    isHR={isHR}
                />

                <Scrollbar>
                    <TableContainer sx={{ overflow: 'unset' }}>
                        <Table sx={{ minWidth: { xs: 300, md: 800 }, borderCollapse: 'collapse' }}>
                            <AttendanceTableHead
                                order={order}
                                orderBy={orderBy}
                                rowCount={data.length}
                                numSelected={data.filter((row) => selected.includes(row.name)).length}
                                onSelectAllRows={(checked: boolean) => handleSelectAllRows(checked)}
                                hideCheckbox={!permissions.delete}
                                showIndex
                                headLabel={[
                                    { id: 'employee_name', label: 'Employee', minWidth: { xs: 130, md: 150 }, sx: { maxWidth: 170, display: { xs: 'none', md: 'table-cell' } } },
                                    { id: 'attendance_date', label: 'Date', minWidth: 95 },
                                    { id: 'status', label: 'Status', minWidth: 80 },
                                    { id: 'punching_status', label: 'Punching Status', minWidth: 115, sx: { display: { xs: 'none', md: 'table-cell' } } },
                                    { id: 'attendance_source', label: 'Source', minWidth: 80 },
                                    { id: 'in_time', label: 'In Time', minWidth: 85, sx: { display: { xs: 'none', md: 'table-cell' } } },
                                    { id: 'out_time', label: 'Out Time', minWidth: 85, sx: { display: { xs: 'none', md: 'table-cell' } } },
                                    { id: 'working_hours_display', label: 'Working Hours', minWidth: 95, sx: { display: { xs: 'none', md: 'table-cell' } } },
                                    { id: 'official_overtime', label: 'Overtime', minWidth: 75, sx: { display: { xs: 'none', md: 'table-cell' } } },
                                    ...(isSystemManager ? [{ id: 'unofficial_overtime', label: 'Extra Overtime', minWidth: 90, sx: { display: { xs: 'none', md: 'table-cell' } } }] : []),
                                    { id: '', label: '', align: 'right', minWidth: 110 },
                                ]}
                            />

                            <TableBody>
                                {loading ? (
                                    <TableRow>
                                        <TableCell colSpan={permissions.delete ? (isSystemManager ? 12 : 11) : (isSystemManager ? 11 : 10)} align="center" sx={{ py: 10 }}>
                                            <CircularProgress sx={{ color: '#059669' }} />
                                        </TableCell>
                                    </TableRow>
                                ) : (
                                    <>
                                        {data.map((row, index) => (
                                            <AttendanceTableRow
                                                key={row.name}
                                                index={page * rowsPerPage + index}
                                                hideCheckbox={!permissions.delete}
                                                row={{
                                                    id: row.name,
                                                    employee: row.employee,
                                                    employeeName: row.employee_name,
                                                    attendanceDate: row.attendance_date,
                                                    status: row.status,
                                                    punching_status: row.punching_status,
                                                    inTime: row.in_time,
                                                    out_time: row.out_time,
                                                    working_hours_display: row.working_hours_display,
                                                    official_overtime: row.official_overtime,
                                                    unofficial_overtime: row.unofficial_overtime,
                                                    attendance_source: row.attendance_source,
                                                    manual: row.manual,
                                                    modified: row.modified,
                                                    is_transferred: row.is_transferred,
                                                    transfer_type: row.transfer_type,
                                                    transferred_from_date: row.transferred_from_date,
                                                    transferred_to_date: row.transferred_to_date,
                                                    attendance_transfer_ref: row.attendance_transfer_ref,
                                                }}
                                                canViewUnofficial={isSystemManager}
                                                selected={selected.includes(row.name)}
                                                onSelectRow={() => handleSelectRow(row.name)}
                                                onView={() => handleOpenDetails(row.name)}
                                                onEdit={() => handleEditRow(row.name)}
                                                onDelete={() => handleDeleteClick(row.name)}
                                                canEdit={permissions.write}
                                                canDelete={permissions.delete}
                                            />
                                        ))}

                                        {notFound && <TableNoData searchQuery={filterName} />}

                                        {empty && (
                                            <TableRow>
                                                <TableCell colSpan={permissions.delete ? (isSystemManager ? 12 : 11) : (isSystemManager ? 11 : 10)}>
                                                    <EmptyContent
                                                        title="No attendance records"
                                                        description="You haven't marked any attendance yet."
                                                        icon="solar:calendar-date-bold-duotone"
                                                    />
                                                </TableCell>
                                            </TableRow>
                                        )}

                                        {!empty && !notFound && (
                                            <TableEmptyRows
                                                height={68}
                                                emptyRows={data.length < 5 ? 5 - data.length : 0}
                                            />
                                        )}
                                    </>
                                )}
                            </TableBody>
                        </Table>
                    </TableContainer>
                </Scrollbar>

                <TablePagination
                    component="div"
                    count={total}
                    page={page}
                    rowsPerPage={rowsPerPage}
                    onPageChange={(_e, newPage) => setPage(newPage)}
                    rowsPerPageOptions={[10, 25, 50]}
                    onRowsPerPageChange={(e) => { setRowsPerPage(parseInt(e.target.value, 10)); setPage(0); }}
                />
            </Card>

            {/* CREATE/EDIT DIALOG */}
            <Dialog
                open={openCreate}
                onClose={handleCloseCreate}
                fullWidth
                maxWidth={currentAttendanceId ? 'md' : 'md'}
                PaperProps={{ sx: { borderRadius: 2, boxShadow: (themeVar) => themeVar.customShadows.z24 } }}
            >
                <DialogTitle sx={{ m: 0, p: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    {currentAttendanceId ? 'Edit Attendance' : 'Mark Attendance'}
                    <IconButton onClick={handleCloseCreate} sx={{ color: (theme) => theme.palette.grey[500] }}>
                        <Iconify icon="mingcute:close-line" />
                    </IconButton>
                </DialogTitle>

                <DialogContent dividers>
                    <LocalizationProvider dateAdapter={AdapterDayjs}>
                        <Box
                            display="grid"
                            margin={2}
                            gridTemplateColumns="1fr"
                            gap={3}
                        >
                            <Autocomplete
                                fullWidth
                                options={employeeOptions}
                                filterOptions={filterEmployeeOptions}
                                getOptionLabel={(option) => option.employee_name || option.name || ''}
                                value={employeeOptions.find((opt) => opt.name === formData.employee) || null}
                                onChange={(event, newValue) => {
                                    handleInputChange('employee', newValue?.name || '');
                                }}
                                renderInput={(params) => (
                                    <TextField
                                        {...params}
                                        label="Employee"
                                        required
                                        InputLabelProps={{ shrink: true }}
                                        error={touched && !formData.employee}
                                        helperText={touched && !formData.employee ? 'Employee is required' : ''}
                                        sx={{
                                            '& .MuiFormLabel-asterisk': {
                                                color: 'red',
                                            },
                                        }}
                                    />
                                )}
                                renderOption={(props, option) => (
                                    <li {...props}>
                                        <Box>
                                            <Typography variant="body2" sx={{ fontWeight: 600 }}>
                                                {option.employee_name || option.name}
                                            </Typography>
                                            {option.employee_name && (
                                                <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block' }}>
                                                    ID: {option.name}
                                                </Typography>
                                            )}
                                        </Box>
                                    </li>
                                )}
                            />
                            {renderField('attendance_date', 'Attendance Date', 'date', [], {
                                shouldDisableDate: (day: any) => {
                                    const dStr = day.format('YYYY-MM-DD');
                                    if (!currentAttendanceId && existingAttendanceDates.includes(dStr)) {
                                        return true;
                                    }
                                    return false;
                                }
                            }, true)}
                            <Box display="grid" gridTemplateColumns={{ xs: '1fr', sm: '1fr 1fr' }} gap={2}>
                                {renderField(
                                    'status',
                                    'Status',
                                    'select',
                                    formData.status && !['Present', 'Absent', 'Half Day', 'Missing'].includes(formData.status)
                                        ? ['Present', 'Absent', 'Half Day', 'Missing', formData.status]
                                        : ['Present', 'Absent', 'Half Day', 'Missing'],
                                    { hidden: false }
                                )}
                                {renderField(
                                    'punching_status',
                                    'Punching Status',
                                    'select',
                                    ['Complete', 'Missing OUT', 'Missing IN', 'No Punches'],
                                    { hidden: false }
                                )}
                            </Box>

                            <Box display="grid" gridTemplateColumns={{ xs: '1fr', sm: '1fr 1fr' }} gap={2}>
                                {renderField('in_time', 'In Time', 'time', [], {
                                    disabled:
                                        formData.status === 'Absent' &&
                                        !formData.in_time &&
                                        !formData.out_time &&
                                        !(formData.attendance_punches?.length > 0),
                                    helperText:
                                        formData.status === 'Absent' &&
                                        !formData.in_time &&
                                        !formData.out_time &&
                                        !(formData.attendance_punches?.length > 0)
                                            ? 'Not applicable for Absent'
                                            : formData.status === 'Missing' && !formData.in_time && !formData.out_time
                                            ? 'Enter In Time or Out Time'
                                            : undefined,
                                })}
                                {renderField('out_time', 'Out Time', 'time', [], {
                                    disabled:
                                        formData.status === 'Absent' &&
                                        !formData.in_time &&
                                        !formData.out_time &&
                                        !(formData.attendance_punches?.length > 0),
                                    helperText:
                                        formData.status === 'Absent' &&
                                        !formData.in_time &&
                                        !formData.out_time &&
                                        !(formData.attendance_punches?.length > 0)
                                            ? 'Not applicable for Absent'
                                            : formData.status === 'Missing' && !formData.in_time && !formData.out_time
                                            ? 'Enter In Time or Out Time'
                                            : undefined,
                                })}
                            </Box>

                            <Box display="grid" gridTemplateColumns={{ xs: '1fr', sm: isSystemManager ? '1fr 1fr 1fr' : '1fr 1fr' }} gap={1.5}>
                                {[
                                    {
                                        label: 'Working Hours',
                                        value: formData.working_hours_display || '0:00',
                                        icon: 'solar:clock-circle-bold' as const,
                                        colorKey: 'success' as const,
                                    },
                                    {
                                        label: 'Overtime',
                                        value: formData.official_overtime || '0:00',
                                        icon: 'solar:stopwatch-bold' as const,
                                        colorKey: 'warning' as const,
                                    },
                                    ...(isSystemManager
                                        ? [
                                              {
                                                  label: 'Extra Overtime',
                                                  value: formData.unofficial_overtime || '0:00',
                                                  icon: 'solar:info-circle-bold' as const,
                                                  colorKey: 'info' as const,
                                              },
                                          ]
                                        : []),
                                ].map((metric) => (
                                    <Box
                                        key={metric.label}
                                        sx={{
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: 1.5,
                                            px: 1.75,
                                            py: 1.25,
                                            borderRadius: 1.5,
                                            bgcolor: (theme) => alpha(theme.palette[metric.colorKey].main, 0.08),
                                            border: (theme) => `1px solid ${alpha(theme.palette[metric.colorKey].main, 0.24)}`,
                                        }}
                                    >
                                        <Box
                                            sx={{
                                                width: 38,
                                                height: 38,
                                                borderRadius: 1.25,
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                flexShrink: 0,
                                                bgcolor: (theme) => alpha(theme.palette[metric.colorKey].main, 0.14),
                                                color: `${metric.colorKey}.dark`,
                                            }}
                                        >
                                            <Iconify icon={metric.icon} width={20} />
                                        </Box>
                                        <Box sx={{ minWidth: 0 }}>
                                            <Typography
                                                variant="caption"
                                                sx={{
                                                    color: 'text.secondary',
                                                    fontWeight: 600,
                                                    display: 'block',
                                                    lineHeight: 1.8,
                                                }}
                                            >
                                                {metric.label}
                                            </Typography>
                                            <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 0.5 }}>
                                                <Typography
                                                    variant="subtitle1"
                                                    sx={{
                                                        fontWeight: 700,
                                                        color: 'text.primary',
                                                        fontVariantNumeric: 'tabular-nums',
                                                        lineHeight: 1.3,
                                                    }}
                                                >
                                                    {metric.value}
                                                </Typography>
                                                <Typography variant="caption" sx={{ color: 'text.disabled', fontWeight: 500 }}>
                                                    hrs
                                                </Typography>
                                            </Box>
                                        </Box>
                                    </Box>
                                ))}
                            </Box>

                            {formData.employee && (
                                <Box
                                    sx={{
                                        px: 1.75,
                                        py: 1,
                                        borderRadius: 1,
                                        bgcolor: (theme) =>
                                            activeShiftLabel || resolvingShift
                                                ? alpha(theme.palette.info.main, 0.08)
                                                : alpha(theme.palette.warning.main, 0.08),
                                        border: (theme) =>
                                            `1px solid ${
                                                activeShiftLabel || resolvingShift
                                                    ? alpha(theme.palette.info.main, 0.24)
                                                    : alpha(theme.palette.warning.main, 0.24)
                                            }`,
                                    }}
                                >
                                    <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', fontWeight: 500 }}>
                                        {shiftBreakdownText}
                                    </Typography>
                                </Box>
                            )}

                            {(() => {
                                if (
                                    !formData.leave_type &&
                                    formData.status !== 'Absent' &&
                                    formData.in_time &&
                                    formData.out_time &&
                                    formData.in_time !== '00:00:00' &&
                                    formData.out_time !== '00:00:00'
                                ) {
                                    const sDoc = getShiftDoc(formData.employee, formData.shift, formData.attendance_date);
                                    const minHd = parseFloat(sDoc?.min_hours_for_half_day) || 0;
                                    const { workingHoursDisplay, computedStatus } = calculateHoursAndOvertime(
                                        formData.in_time,
                                        formData.out_time,
                                        sDoc,
                                        Boolean(formData.is_permission)
                                    );
                                    if (computedStatus === 'Absent') {
                                        return (
                                            <Alert severity="warning" sx={{ py: 0.5, fontSize: '0.8rem' }}>
                                                Worked hours ({workingHoursDisplay}) are below the shift minimum ({minHd} hrs). Add remaining punches or confirm Absent on save.
                                            </Alert>
                                        );
                                    }
                                }
                                if (Boolean(formData.is_permission) && existingMonthPermission) {
            return `Employee already has a Permission marked on ${dayjs(existingMonthPermission.attendance_date).format('DD-MM-YYYY')} for this month.`;
        }

        return null;
                            })()}

                            {renderField('manual', 'Manual', 'checkbox')}
                            
                            <Box>
                                <FormControlLabel
                                    control={
                                        <Checkbox
                                            checked={Boolean(formData.is_permission)}
                                            disabled={Boolean(existingMonthPermission)}
                                            onChange={(e) => handleInputChange('is_permission', e.target.checked ? 1 : 0)}
                                        />
                                    }
                                    label="Is Permission (Prevent Half Day)"
                                    sx={{ mt: -1.5, mb: -1 }}
                                />
                                {existingMonthPermission && (
                                    <Typography
                                        variant="caption"
                                        sx={{ color: 'warning.main', display: 'block', ml: 4, mt: 0.25, fontWeight: 600 }}
                                    >
                                        Permission already marked for this month on{' '}
                                        {dayjs(existingMonthPermission.attendance_date).format('DD-MM-YYYY')}.
                                    </Typography>
                                )}
                            </Box>

                            {isSuperAdmin && (
                                <Box sx={{ mt: 1 }}>
                                    {loadingDoc ? (
                                        <Box sx={{ display: 'flex', justifyContent: 'center', py: 3 }}>
                                            <CircularProgress size={32} sx={{ color: '#059669' }} />
                                        </Box>
                                    ) : (
                                        <BiometricPunchesTable
                                            editable
                                            punches={formData.attendance_punches || []}
                                            attendanceDate={formData.attendance_date}
                                            onPunchesChange={handlePunchesChange}
                                        />
                                    )}
                                </Box>
                            )}
                        </Box>
                    </LocalizationProvider>
                </DialogContent>

                <DialogActions sx={{ p: 2 }}>
                    <Button variant="contained" onClick={() => handleCreate()} disabled={creating || resolvingShift} sx={{ bgcolor: '#059669', '&:hover': { bgcolor: '#047857' } }}>
                        {creating ? 'Saving...' : (currentAttendanceId ? 'Update Record' : 'Save Record')}
                    </Button>
                </DialogActions>
            </Dialog>

            <ConfirmDialog
                open={confirmDelete.open}
                onClose={() => { if (!deleting) setConfirmDelete({ open: false, id: null }); }}
                isLoading={deleting}
                title="Confirm Delete"
                content="Are you sure you want to delete this attendance record?"
                action={
                    <LoadingButton
                        onClick={handleConfirmDelete}
                        loading={deleting}
                        color="error"
                        variant="contained"
                        sx={{ borderRadius: 1.5, minWidth: 100 }}
                    >
                        Delete
                    </LoadingButton>
                }
            />

            <ConfirmDialog
                open={confirmBulkDelete}
                onClose={() => { if (!bulkDeleting) setConfirmBulkDelete(false); }}
                title="Confirm Bulk Delete"
                content={`Are you sure you want to delete ${selected.length} selected attendance record(s)?`}
                isLoading={bulkDeleting}
                action={
                    <LoadingButton
                        onClick={handleBulkDelete}
                        loading={bulkDeleting}
                        color="error"
                        variant="contained"
                        sx={{ borderRadius: 1.5, minWidth: 100 }}
                    >
                        Delete
                    </LoadingButton>
                }
            />

            <ConfirmDialog
                open={Boolean(shortHoursAbsentConfirm)}
                onClose={() => setShortHoursAbsentConfirm(null)}
                title="Confirm Status Change to Absent"
                content={
                    shortHoursAbsentConfirm
                        ? `Working hours (${shortHoursAbsentConfirm.workingHours}) are below the shift minimum (${shortHoursAbsentConfirm.minHours} hrs). Do you want to change the status to Absent and save, or continue editing punches?`
                        : ''
                }
                action={
                    <Button
                        onClick={() => {
                            setShortHoursAbsentConfirm(null);
                            setFormData((prev: Record<string, any>) => ({ ...prev, status: 'Absent' }));
                            handleCreate('Absent');
                        }}
                        color="error"
                        variant="contained"
                        sx={{ borderRadius: 1.5 }}
                    >
                        Change to Absent & Save
                    </Button>
                }
            />

            <Dialog
                open={Boolean(permissionAllocConfirm)}
                onClose={() => {
                    if (!creating) setPermissionAllocConfirm(null);
                }}
                disableEscapeKeyDown={creating}
                PaperProps={{
                    sx: { borderRadius: 2, width: '100%', maxWidth: 540 },
                }}
            >
                <DialogTitle sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1.5, pt: 4, pb: 1 }}>
                    <Iconify icon={"solar:danger-bold" as any} sx={{ color: 'error.main', width: 48, height: 48 }} />
                    <Typography variant="h6" sx={{ textAlign: 'center' }}>
                        Deduct 60 Mins from Leave Allocation?
                    </Typography>
                </DialogTitle>

                <DialogContent sx={{ py: 2, px: 4, textAlign: 'center' }}>
                    <Typography variant="body1" color="text.secondary">
                        {permissionAllocConfirm
                            ? `Is Permission is checked for ${permissionAllocConfirm.employee} on ${dayjs(permissionAllocConfirm.attendanceDate).format('DD-MM-YYYY')}. Do you want to add 60 minutes to Taken in their Permission Leave Allocation?`
                            : ''}
                    </Typography>
                </DialogContent>

                <DialogActions sx={{ px: 3, pb: 4, pt: 1.5, justifyContent: 'center', gap: 1.5, flexWrap: 'wrap' }}>
                    <Button
                        variant="outlined"
                        color="error"
                        disabled={creating}
                        onClick={() => setPermissionAllocConfirm(null)}
                        sx={{ borderRadius: 1.5, minWidth: 100, whiteSpace: 'nowrap' }}
                    >
                        Cancel
                    </Button>
                    <LoadingButton
                        variant="outlined"
                        color="error"
                        loading={creating && permissionAllocAction === 'skip'}
                        disabled={creating}
                        onClick={() => handleCreate(permissionAllocConfirm?.forceStatusOverride, 'skip')}
                        sx={{ borderRadius: 1.5, px: 2.25, whiteSpace: 'nowrap' }}
                    >
                        Save Without Allocation
                    </LoadingButton>
                    <LoadingButton
                        variant="contained"
                        color="error"
                        loading={creating && permissionAllocAction === 'deduct'}
                        disabled={creating}
                        onClick={() => handleCreate(permissionAllocConfirm?.forceStatusOverride, 'deduct')}
                        sx={{ borderRadius: 1.5, px: 2.25, whiteSpace: 'nowrap' }}
                    >
                        Deduct 60 Mins & Save
                    </LoadingButton>
                </DialogActions>
            </Dialog>

            <Snackbar
                open={snackbar.open}
                autoHideDuration={6000}
                onClose={handleCloseSnackbar}
                anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
            >
                <Alert onClose={handleCloseSnackbar} severity={snackbar.severity} sx={{ width: '100%' }}>
                    {snackbar.message}
                </Alert>
            </Snackbar>

            <AttendanceDetailsDialog
                open={openDetails}
                onClose={handleCloseDetails}
                attendanceId={detailsId}
            />

            <ConfirmDialog
                open={Boolean(statusChangeConfirm)}
                onClose={() => setStatusChangeConfirm(null)}
                title={
                    statusChangeConfirm?.targetStatus === 'Absent'
                        ? 'Clear Times for Absent Status?'
                        : 'Select Time to Keep for Missing Status'
                }
                content={
                    statusChangeConfirm?.targetStatus === 'Absent'
                        ? `Changing status to Absent requires clearing In Time, Out Time${
                              statusChangeConfirm.hasPunches ? ', and Biometric Punches' : ''
                          } so the backend does not recalculate it as Present. Continue?`
                        : 'Missing status allows only one punch time (either In Time or Out Time). Which time do you want to keep?'
                }
                action={
                    statusChangeConfirm?.targetStatus === 'Absent' ? (
                        <Button
                            onClick={() => handleConfirmStatusChange('clear_all')}
                            color="error"
                            variant="contained"
                            sx={{ borderRadius: 1.5, minWidth: 100 }}
                        >
                            Clear & Set Absent
                        </Button>
                    ) : (
                        <>
                            <Button
                                onClick={() => handleConfirmStatusChange('keep_in')}
                                variant="contained"
                                sx={{ borderRadius: 1.5, bgcolor: '#059669', '&:hover': { bgcolor: '#047857' } }}
                            >
                                Keep In Time
                            </Button>
                            <Button
                                onClick={() => handleConfirmStatusChange('keep_out')}
                                color="warning"
                                variant="contained"
                                sx={{ borderRadius: 1.5 }}
                            >
                                Keep Out Time
                            </Button>
                        </>
                    )
                }
            />

            <ConfirmDialog
                open={Boolean(statusChangeConfirm)}
                onClose={() => setStatusChangeConfirm(null)}
                title={
                    statusChangeConfirm?.targetStatus === 'Absent'
                        ? 'Clear Times for Absent Status?'
                        : 'Select Time to Keep for Missing Status'
                }
                content={
                    statusChangeConfirm?.targetStatus === 'Absent'
                        ? `Changing status to Absent requires clearing In Time, Out Time${
                              statusChangeConfirm.hasPunches ? ', and Biometric Punches' : ''
                          } so the backend does not recalculate it as Present. Continue?`
                        : 'Missing status allows only one punch time (either In Time or Out Time). Which time do you want to keep?'
                }
                action={
                    statusChangeConfirm?.targetStatus === 'Absent' ? (
                        <Button
                            onClick={() => handleConfirmStatusChange('clear_all')}
                            color="error"
                            variant="contained"
                            sx={{ borderRadius: 1.5, minWidth: 100 }}
                        >
                            Clear & Set Absent
                        </Button>
                    ) : (
                        <>
                            <Button
                                onClick={() => handleConfirmStatusChange('keep_in')}
                                variant="contained"
                                sx={{ borderRadius: 1.5, bgcolor: '#059669', '&:hover': { bgcolor: '#047857' } }}
                            >
                                Keep In Time
                            </Button>
                            <Button
                                onClick={() => handleConfirmStatusChange('keep_out')}
                                color="warning"
                                variant="contained"
                                sx={{ borderRadius: 1.5 }}
                            >
                                Keep Out Time
                            </Button>
                        </>
                    )
                }
            />

            <ConfirmDialog
                open={Boolean(shortHoursAbsentConfirm)}
                onClose={() => setShortHoursAbsentConfirm(null)}
                title="Confirm Status Change to Absent"
                content={
                    shortHoursAbsentConfirm
                        ? `Working hours (${shortHoursAbsentConfirm.workingHours}) are below the shift minimum (${shortHoursAbsentConfirm.minHours} hrs). Do you want to change the status to Absent and save, or continue editing punches?`
                        : ''
                }
                action={
                    <Button
                        onClick={() => {
                            setShortHoursAbsentConfirm(null);
                            setFormData((prev: Record<string, any>) => ({ ...prev, status: 'Absent' }));
                            handleCreate('Absent');
                        }}
                        color="error"
                        variant="contained"
                        sx={{ borderRadius: 1.5 }}
                    >
                        Change to Absent & Save
                    </Button>
                }
            />

            <Dialog
                open={Boolean(permissionAllocConfirm)}
                onClose={() => {
                    if (!creating) setPermissionAllocConfirm(null);
                }}
                disableEscapeKeyDown={creating}
                PaperProps={{
                    sx: { borderRadius: 2, width: '100%', maxWidth: 540 },
                }}
            >
                <DialogTitle sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1.5, pt: 4, pb: 1 }}>
                    <Iconify icon={"solar:danger-bold" as any} sx={{ color: 'error.main', width: 48, height: 48 }} />
                    <Typography variant="h6" sx={{ textAlign: 'center' }}>
                        Deduct 60 Mins from Leave Allocation?
                    </Typography>
                </DialogTitle>

                <DialogContent sx={{ py: 2, px: 4, textAlign: 'center' }}>
                    <Typography variant="body1" color="text.secondary">
                        {permissionAllocConfirm
                            ? `Is Permission is checked for ${permissionAllocConfirm.employee} on ${dayjs(permissionAllocConfirm.attendanceDate).format('DD-MM-YYYY')}. Do you want to add 60 minutes to Taken in their Permission Leave Allocation?`
                            : ''}
                    </Typography>
                </DialogContent>

                <DialogActions sx={{ px: 3, pb: 4, pt: 1.5, justifyContent: 'center', gap: 1.5, flexWrap: 'wrap' }}>
                    <Button
                        variant="outlined"
                        color="error"
                        disabled={creating}
                        onClick={() => setPermissionAllocConfirm(null)}
                        sx={{ borderRadius: 1.5, minWidth: 100, whiteSpace: 'nowrap' }}
                    >
                        Cancel
                    </Button>
                    <LoadingButton
                        variant="outlined"
                        color="error"
                        loading={creating && permissionAllocAction === 'skip'}
                        disabled={creating}
                        onClick={() => handleCreate(permissionAllocConfirm?.forceStatusOverride, 'skip')}
                        sx={{ borderRadius: 1.5, px: 2.25, whiteSpace: 'nowrap' }}
                    >
                        Save Without Allocation
                    </LoadingButton>
                    <LoadingButton
                        variant="contained"
                        color="error"
                        loading={creating && permissionAllocAction === 'deduct'}
                        disabled={creating}
                        onClick={() => handleCreate(permissionAllocConfirm?.forceStatusOverride, 'deduct')}
                        sx={{ borderRadius: 1.5, px: 2.25, whiteSpace: 'nowrap' }}
                    >
                        Deduct 60 Mins & Save
                    </LoadingButton>
                </DialogActions>
            </Dialog>

            <Snackbar
                open={!!serverAlert.message}
                autoHideDuration={6000}
                onClose={() => setServerAlert({ ...serverAlert, message: '' })}
                anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
            >
                <Alert
                    onClose={() => setServerAlert({ ...serverAlert, message: '' })}
                    severity={serverAlert.severity}
                    sx={{ width: '100%', whiteSpace: 'pre-line' }}
                >
                    {serverAlert.message}
                </Alert>
            </Snackbar>

            <AttendanceImportDialog
                open={openImport}
                onClose={handleCloseImport}
                onRefresh={refetch}
            />

            <AttendanceSyncDialog
                open={openSync}
                onClose={() => setOpenSync(false)}
                onSuccess={refetch}
            />
        </DashboardContent>
    );
}
