import type { Dayjs } from 'dayjs';
import type { Shift } from 'src/api/masters';

import dayjs from 'dayjs';
import { useState, useEffect } from 'react';

import Box from '@mui/material/Box';
import Alert from '@mui/material/Alert';
import Stack from '@mui/material/Stack';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import Popover from '@mui/material/Popover';
import MenuItem from '@mui/material/MenuItem';
import Snackbar from '@mui/material/Snackbar';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import IconButton from '@mui/material/IconButton';
import DialogTitle from '@mui/material/DialogTitle';
import Autocomplete from '@mui/material/Autocomplete';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import InputAdornment from '@mui/material/InputAdornment';
import { TimePicker } from '@mui/x-date-pickers/TimePicker';
import FormControlLabel from '@mui/material/FormControlLabel';
import CircularProgress from '@mui/material/CircularProgress';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';

import { getDoctypeList } from 'src/api/leads';
import { getShift, createShift, updateShift, renameShift } from 'src/api/masters';

import { Iconify } from 'src/components/iconify';

import { CustomSwitch } from 'src/sections/email-settings/view/email-settings-view';

import { useAuth } from 'src/auth/auth-context';

// ----------------------------------------------------------------------

type Props = {
    open: boolean;
    onClose: () => void;
    onSuccess: () => void;
    id?: string | null;
    initialName?: string;
    onCreated?: (createdName: string) => void;
};

export function ShiftDialog({ open, onClose, onSuccess, id, initialName, onCreated }: Props) {
    const { user } = useAuth();
    const hasHRRole = user?.roles?.some((role: string) => ['HR', 'HR Manager'].includes(role));
    const hasSMRole = user?.roles?.some((role: string) => ['System Manager', 'Administrator'].includes(role));
    const isSuperAdmin = Boolean((hasHRRole && hasSMRole) || user?.roles?.includes('Administrator'));

    const [shiftName, setShiftName] = useState('');
    const [startTime, setStartTime] = useState<Dayjs | null>(null);
    const [endTime, setEndTime] = useState<Dayjs | null>(null);
    const [lunchHours, setLunchHours] = useState<Dayjs | null>(null);
    const [breakHours, setBreakHours] = useState<Dayjs | null>(null);
    const [status, setStatus] = useState('Active');
    const [allowOvertime, setAllowOvertime] = useState(false);
    const [overtimeHours, setOvertimeHours] = useState<number | string>('');
    const [minOvertimeMinutes, setMinOvertimeMinutes] = useState<number | string>(0);
    const [halfDayThresholdType, setHalfDayThresholdType] = useState<'By Working Hours' | 'By Timing'>('By Working Hours');
    const [minHoursForHalfDay, setMinHoursForHalfDay] = useState<number | string>(0);
    const [halfDayWorkingHours, setHalfDayWorkingHours] = useState<number | string>(4);
    const [presentGraceMinutes, setPresentGraceMinutes] = useState<number | string>(10);
    const [halfDayCutoffTime, setHalfDayCutoffTime] = useState<Dayjs | null>(null);
    const [includeLunchForHalfDay, setIncludeLunchForHalfDay] = useState(false);
    const [includeBreakForHalfDay, setIncludeBreakForHalfDay] = useState(false);
    const [enableEarlyInAdjustment, setEnableEarlyInAdjustment] = useState(false);
    const [earlyInEmployeeTypes, setEarlyInEmployeeTypes] = useState('');
    const [employeeTypeOptions, setEmployeeTypeOptions] = useState<string[]>([]);
    const [earlyInTargetTime, setEarlyInTargetTime] = useState<Dayjs | null>(() => dayjs('2000-01-01T08:15:00'));
    const [enableVariation, setEnableVariation] = useState(false);
    const [variationEndTime, setVariationEndTime] = useState<Dayjs | null>(() => dayjs('2000-01-01T08:22:00'));
    const [variationAnchorEl, setVariationAnchorEl] = useState<HTMLElement | null>(null);
    const [countWorkingHoursFromAdjustedIn, setCountWorkingHoursFromAdjustedIn] = useState(true);
    const [description, setDescription] = useState('');

    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [snackbar, setSnackbar] = useState<{ open: boolean; message: string; severity: 'success' | 'error' }>({
        open: false,
        message: '',
        severity: 'success',
    });

    const parseTimeString = (timeStr?: string) => {
        if (!timeStr) return null;
        const normalized = timeStr.includes(':') && timeStr.split(':')[0].length === 1 ? `0${timeStr}` : timeStr;
        const parsed = dayjs(`2000-01-01T${normalized}`);
        return parsed.isValid() ? parsed : null;
    };

    useEffect(() => {
        if (!open) return;
        getDoctypeList('Employee Type', ['name'], {}, 200)
            .then((list) => {
                const names = (list || []).map((r: any) => r.name).filter(Boolean);
                setEmployeeTypeOptions(Array.from(new Set(names)).sort() as string[]);
            })
            .catch(console.error);
    }, [open]);

    useEffect(() => {
        const fetchData = async () => {
            if (open) {
                if (id) {
                    try {
                        setLoading(true);
                        const data = await getShift(id);
                        setShiftName(data.shift_name || data.name || '');
                        setStartTime(parseTimeString(data.start_time));
                        setEndTime(parseTimeString(data.end_time));
                        setLunchHours(parseTimeString(data.lunch_hours));
                        setBreakHours(parseTimeString(data.break_hours));
                        setStatus(data.status || 'Active');
                        setAllowOvertime(!!data.allow_overtime);
                        setOvertimeHours(data.overtime_hours ?? '');
                        setMinOvertimeMinutes(data.min_overtime_minutes ?? 0);
                        setHalfDayThresholdType(data.half_day_threshold_type === 'By Timing' ? 'By Timing' : 'By Working Hours');
                        setMinHoursForHalfDay(data.min_hours_for_half_day ?? 0);
                        setHalfDayWorkingHours(data.half_day_working_hours ?? 4);
                        setPresentGraceMinutes(data.present_grace_minutes ?? 10);
                        setHalfDayCutoffTime(parseTimeString(data.half_day_cutoff_time));
                        setIncludeLunchForHalfDay(!!data.include_lunch_for_half_day);
                        setIncludeBreakForHalfDay(!!data.include_break_for_half_day);
                        setEnableEarlyInAdjustment(!!data.enable_early_in_adjustment);
                        setEarlyInEmployeeTypes(data.early_in_employee_types || '');
                        const targetTimeParsed = parseTimeString(data.early_in_target_time || '08:15:00') || dayjs('2000-01-01T08:15:00');
                        setEarlyInTargetTime(targetTimeParsed);
                        const loadedVar = Math.max(0, Number(data.early_in_variation_minutes || 0));
                        const hasVarFlag =
                            data.enable_early_in_variation !== undefined
                                ? Boolean(data.enable_early_in_variation)
                                : loadedVar > 0;
                        setEnableVariation(hasVarFlag && loadedVar > 0);
                        setVariationEndTime(targetTimeParsed.add(loadedVar > 0 ? loadedVar : 7, 'minute'));
                        setCountWorkingHoursFromAdjustedIn(
                            data.count_working_hours_from_adjusted_in !== undefined
                                ? !!data.count_working_hours_from_adjusted_in
                                : true
                        );
                        setDescription(data.description || '');
                    } catch (err) {
                        console.error('Failed to fetch shift:', err);
                        setSnackbar({ open: true, message: 'Failed to fetch details', severity: 'error' });
                    } finally {
                        setLoading(false);
                    }
                } else {
                    setShiftName(initialName || '');
                    setStartTime(null);
                    setEndTime(null);
                    setLunchHours(null);
                    setBreakHours(null);
                    setStatus('Active');
                    setAllowOvertime(false);
                    setOvertimeHours('');
                    setMinOvertimeMinutes(0);
                    setHalfDayThresholdType('By Working Hours');
                    setMinHoursForHalfDay(0);
                    setHalfDayWorkingHours(4);
                    setPresentGraceMinutes(10);
                    setHalfDayCutoffTime(null);
                    setIncludeLunchForHalfDay(false);
                    setIncludeBreakForHalfDay(false);
                    setEnableEarlyInAdjustment(false);
                    setEarlyInEmployeeTypes('');
                    setEarlyInTargetTime(dayjs('2000-01-01T08:15:00'));
                    setEnableVariation(false);
                    setVariationEndTime(dayjs('2000-01-01T08:22:00'));
                    setCountWorkingHoursFromAdjustedIn(true);
                    setDescription('');
                }
                setError('');
            }
        };

        fetchData();
    }, [open, id, initialName]);

    const handleSubmit = async () => {
        const trimmedName = shiftName.trim();
        if (!trimmedName) {
            setError('required');
            setSnackbar({ open: true, message: 'Shift Name is required', severity: 'error' });
            return;
        }

        try {
            setLoading(true);
            setError('');

            if (id) {
                let currentId = id;
                if (trimmedName !== id) {
                    await renameShift(id, trimmedName);
                    currentId = trimmedName;
                }

                const data: any = {
                    shift_name: trimmedName,
                    start_time: startTime ? startTime.format('HH:mm:ss') : null,
                    end_time: endTime ? endTime.format('HH:mm:ss') : null,
                    lunch_hours: lunchHours ? lunchHours.format('HH:mm:ss') : null,
                    break_hours: breakHours ? breakHours.format('HH:mm:ss') : null,
                    status,
                    allow_overtime: allowOvertime ? 1 : 0,
                    overtime_hours: allowOvertime && overtimeHours !== '' ? Number(overtimeHours) : 0,
                    min_overtime_minutes: allowOvertime && minOvertimeMinutes !== '' ? Number(minOvertimeMinutes) : 0,
                    half_day_threshold_type: halfDayThresholdType,
                    min_hours_for_half_day: minHoursForHalfDay !== '' ? Number(minHoursForHalfDay) : 0,
                    half_day_working_hours: halfDayThresholdType === 'By Working Hours' && halfDayWorkingHours !== '' ? Number(halfDayWorkingHours) : 4,
                    present_grace_minutes: presentGraceMinutes !== '' ? Math.max(0, Number(presentGraceMinutes)) : 0,
                    half_day_cutoff_time: halfDayThresholdType === 'By Timing' && halfDayCutoffTime ? halfDayCutoffTime.format('HH:mm:ss') : null,
                    include_lunch_for_half_day: includeLunchForHalfDay ? 1 : 0,
                    include_break_for_half_day: includeBreakForHalfDay ? 1 : 0,
                    enable_early_in_adjustment: enableEarlyInAdjustment ? 1 : 0,
                    early_in_employee_types: earlyInEmployeeTypes.trim(),
                    early_in_target_time: earlyInTargetTime ? earlyInTargetTime.format('HH:mm:ss') : '08:15:00',
                    enable_early_in_variation: enableVariation ? 1 : 0,
                    early_in_variation_minutes:
                        enableVariation && earlyInTargetTime && variationEndTime
                            ? Math.max(0, variationEndTime.diff(earlyInTargetTime, 'minute'))
                            : 0,
                    count_working_hours_from_adjusted_in: countWorkingHoursFromAdjustedIn ? 1 : 0,
                    description: description.trim() || null,
                };

                await updateShift(currentId, data);
            } else {
                const data: Partial<Shift> = {
                    shift_name: trimmedName,
                    start_time: startTime ? startTime.format('HH:mm:ss') : undefined,
                    end_time: endTime ? endTime.format('HH:mm:ss') : undefined,
                    lunch_hours: lunchHours ? lunchHours.format('HH:mm:ss') : undefined,
                    break_hours: breakHours ? breakHours.format('HH:mm:ss') : undefined,
                    status,
                    allow_overtime: allowOvertime ? 1 : 0,
                    overtime_hours: allowOvertime && overtimeHours !== '' ? Number(overtimeHours) : 0,
                    min_overtime_minutes: allowOvertime && minOvertimeMinutes !== '' ? Number(minOvertimeMinutes) : 0,
                    half_day_threshold_type: halfDayThresholdType,
                    min_hours_for_half_day: minHoursForHalfDay !== '' ? Number(minHoursForHalfDay) : 0,
                    half_day_working_hours: halfDayThresholdType === 'By Working Hours' && halfDayWorkingHours !== '' ? Number(halfDayWorkingHours) : 4,
                    present_grace_minutes: presentGraceMinutes !== '' ? Math.max(0, Number(presentGraceMinutes)) : 0,
                    half_day_cutoff_time: halfDayThresholdType === 'By Timing' && halfDayCutoffTime ? halfDayCutoffTime.format('HH:mm:ss') : undefined,
                    include_lunch_for_half_day: includeLunchForHalfDay ? 1 : 0,
                    include_break_for_half_day: includeBreakForHalfDay ? 1 : 0,
                    enable_early_in_adjustment: enableEarlyInAdjustment ? 1 : 0,
                    early_in_employee_types: earlyInEmployeeTypes.trim(),
                    early_in_target_time: earlyInTargetTime ? earlyInTargetTime.format('HH:mm:ss') : '08:15:00',
                    enable_early_in_variation: enableVariation ? 1 : 0,
                    early_in_variation_minutes:
                        enableVariation && earlyInTargetTime && variationEndTime
                            ? Math.max(0, variationEndTime.diff(earlyInTargetTime, 'minute'))
                            : 0,
                    count_working_hours_from_adjusted_in: countWorkingHoursFromAdjustedIn ? 1 : 0,
                    description: description.trim(),
                };

                const created = await createShift(data);
                onCreated?.(created?.name || trimmedName);
            }

            onSuccess();
            onClose();
        } catch (err: any) {
            console.error(err);
            const msg = err.message || 'Failed to save';
            setError(msg);
            setSnackbar({ open: true, message: msg, severity: 'error' });
        } finally {
            setLoading(false);
        }
    };

    return (
        <Dialog
            open={open}
            onClose={onClose}
            fullWidth
            maxWidth="sm"
            PaperProps={{
                sx: {
                    borderRadius: 2,
                },
            }}
        >
            <DialogTitle sx={{ m: 0, p: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Typography variant="h6">{id ? 'Edit Shift' : 'New Shift'}</Typography>
                <IconButton onClick={onClose} sx={{ color: (theme) => theme.palette.grey[500] }}>
                    <Iconify icon="mingcute:close-line" />
                </IconButton>
            </DialogTitle>

            <DialogContent dividers>
                <Stack spacing={3} sx={{ py: 2 }}>
                    <TextField
                        required
                        fullWidth
                        label="Shift Name"
                        placeholder="e.g. General Shift, Morning Shift, Night Shift"
                        value={shiftName}
                        onChange={(e) => {
                            setShiftName(e.target.value);
                            if (error === 'required') setError('');
                        }}
                        error={error === 'required'}
                        helperText={error === 'required' ? 'Shift Name is required' : ''}
                        disabled={loading}
                        autoFocus
                        InputLabelProps={{ shrink: true }}
                        sx={{ '& .MuiFormLabel-asterisk': { color: 'red' } }}
                    />

                    <LocalizationProvider dateAdapter={AdapterDayjs}>
                        <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2 }}>
                            <TimePicker
                                label="Start Time"
                                value={startTime}
                                onChange={(newValue) => setStartTime(newValue)}
                                disabled={loading}
                                slotProps={{
                                    textField: {
                                        fullWidth: true,
                                        InputLabelProps: { shrink: true }
                                    }
                                }}
                            />

                            <TimePicker
                                label="End Time"
                                value={endTime}
                                onChange={(newValue) => setEndTime(newValue)}
                                disabled={loading}
                                slotProps={{
                                    textField: {
                                        fullWidth: true,
                                        InputLabelProps: { shrink: true }
                                    }
                                }}
                            />
                        </Box>

                        <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2 }}>
                            <TimePicker
                                label="Lunch Hours"
                                ampm={false}
                                format="HH:mm"
                                value={lunchHours}
                                onChange={(newValue) => setLunchHours(newValue)}
                                disabled={loading}
                                slotProps={{
                                    textField: {
                                        fullWidth: true,
                                        InputLabelProps: { shrink: true },
                                        helperText: 'e.g. 01:00 (1 hr lunch)'
                                    }
                                }}
                            />

                            <TimePicker
                                label="Break Hours"
                                ampm={false}
                                format="HH:mm"
                                value={breakHours}
                                onChange={(newValue) => setBreakHours(newValue)}
                                disabled={loading}
                                slotProps={{
                                    textField: {
                                        fullWidth: true,
                                        InputLabelProps: { shrink: true },
                                        helperText: 'e.g. 00:30 (30 mins break)'
                                    }
                                }}
                            />
                        </Box>
                    </LocalizationProvider>

                    <TextField
                        select
                        fullWidth
                        label="Status"
                        value={status}
                        onChange={(e) => setStatus(e.target.value)}
                        disabled={loading}
                        InputLabelProps={{ shrink: true }}
                    >
                        <MenuItem value="Active">Active</MenuItem>
                        <MenuItem value="Inactive">Inactive</MenuItem>
                    </TextField>

                    <FormControlLabel
                        control={
                            <CustomSwitch
                                checked={allowOvertime}
                                onChange={(e) => setAllowOvertime(e.target.checked)}
                                disabled={loading}
                            />
                        }
                        label="Allow Overtime"
                        sx={{
                            m: 0,
                            '& .MuiFormControlLabel-label': {
                                ml: 1,
                            },
                        }}
                    />

                    {allowOvertime && (
                        <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2 }}>
                            <TextField
                                fullWidth
                                type="number"
                                label="Official Overtime (Hours)"
                                placeholder="e.g. 2.0"
                                value={overtimeHours}
                                onChange={(e) => setOvertimeHours(e.target.value)}
                                disabled={loading}
                                InputLabelProps={{ shrink: true }}
                                inputProps={{ min: 0, step: 0.5 }}
                                helperText="Max official overtime allowed"
                            />
                            <TextField
                                fullWidth
                                type="number"
                                label="Min Threshold (Minutes)"
                                placeholder="e.g. 30"
                                value={minOvertimeMinutes}
                                onChange={(e) => setMinOvertimeMinutes(e.target.value)}
                                disabled={loading}
                                InputLabelProps={{ shrink: true }}
                                inputProps={{ min: 0, step: 5 }}
                                helperText="Min minutes before OT counts"
                            />
                        </Box>
                    )}

                    <Box sx={{ p: 2, borderRadius: 1.5, border: '1px solid', borderColor: 'divider' }}>
                        <Typography variant="subtitle2" sx={{ mb: 2, fontWeight: 700 }}>
                            Half Day Threshold
                        </Typography>
                        <Stack spacing={2}>
                            <TextField
                                select
                                fullWidth
                                label="Half Day Threshold Type"
                                value={halfDayThresholdType}
                                onChange={(e) => setHalfDayThresholdType(e.target.value as 'By Working Hours' | 'By Timing')}
                                disabled={loading}
                                InputLabelProps={{ shrink: true }}
                            >
                                <MenuItem value="By Working Hours">By Working Hours</MenuItem>
                                <MenuItem value="By Timing">By Timing (Cutoff Time)</MenuItem>
                            </TextField>

                            <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2 }}>
                                <TextField
                                    fullWidth
                                    type="number"
                                    label="Min Hours for Half Day"
                                    placeholder="e.g. 3"
                                    value={minHoursForHalfDay}
                                    onChange={(e) => setMinHoursForHalfDay(e.target.value)}
                                    disabled={loading}
                                    InputLabelProps={{ shrink: true }}
                                    inputProps={{ min: 0, step: 0.5 }}
                                    helperText="Below this = Absent (0 = no min)"
                                />
                                {halfDayThresholdType === 'By Working Hours' ? (
                                    <TextField
                                        fullWidth
                                        type="number"
                                        label="Max Hours for Half Day"
                                        placeholder="e.g. 4"
                                        value={halfDayWorkingHours}
                                        onChange={(e) => setHalfDayWorkingHours(e.target.value)}
                                        disabled={loading}
                                        InputLabelProps={{ shrink: true }}
                                        inputProps={{ min: 0.5, step: 0.5 }}
                                        helperText="Below this = Half Day, ≥ this = Present"
                                    />
                                ) : (
                                    <LocalizationProvider dateAdapter={AdapterDayjs}>
                                        <TimePicker
                                            label="Half Day Cutoff Time"
                                            value={halfDayCutoffTime}
                                            onChange={(newValue) => setHalfDayCutoffTime(newValue)}
                                            disabled={loading}
                                            slotProps={{
                                                textField: {
                                                    fullWidth: true,
                                                    InputLabelProps: { shrink: true },
                                                    helperText: 'e.g. 12:30 PM (Out ≤ or In ≥ cutoff)',
                                                },
                                            }}
                                        />
                                    </LocalizationProvider>
                                )}
                            </Box>

                            <TextField
                                fullWidth
                                type="number"
                                label="Present Grace (Minutes)"
                                placeholder="e.g. 10"
                                value={presentGraceMinutes}
                                onChange={(e) => setPresentGraceMinutes(e.target.value)}
                                disabled={loading}
                                InputLabelProps={{ shrink: true }}
                                inputProps={{ min: 0, step: 1 }}
                                helperText="Grace mins below Max Hours still marked Present (e.g. 10 mins → 7:50+ = Present)"
                            />

                            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 1.5, pt: 0.5 }}>
                                <FormControlLabel
                                    control={
                                        <CustomSwitch
                                            checked={includeLunchForHalfDay}
                                            onChange={(e) => setIncludeLunchForHalfDay(e.target.checked)}
                                            disabled={loading}
                                        />
                                    }
                                    label={
                                        <Typography variant="body2" sx={{ fontWeight: 500, ml: 1 }}>
                                            Include Lunch (Half Day)
                                        </Typography>
                                    }
                                    sx={{ m: 0 }}
                                />
                                <FormControlLabel
                                    control={
                                        <CustomSwitch
                                            checked={includeBreakForHalfDay}
                                            onChange={(e) => setIncludeBreakForHalfDay(e.target.checked)}
                                            disabled={loading}
                                        />
                                    }
                                    label={
                                        <Typography variant="body2" sx={{ fontWeight: 500, ml: 1 }}>
                                            Include Break (Half Day)
                                        </Typography>
                                    }
                                    sx={{ m: 0 }}
                                />
                            </Box>
                        </Stack>
                    </Box>

                    {/* Separate Early Punch-In Adjustment Card (Super Admin only) */}
                    {isSuperAdmin && (
                    <Box
                        sx={{
                            p: 2,
                            borderRadius: 1.5,
                            border: '1px solid',
                            borderColor: 'divider',
                            bgcolor: 'background.neutral',
                        }}
                    >
                        <FormControlLabel
                            control={
                                <CustomSwitch
                                    checked={enableEarlyInAdjustment}
                                    onChange={(e) => setEnableEarlyInAdjustment(e.target.checked)}
                                    disabled={loading}
                                />
                            }
                            label={
                                <Typography variant="subtitle2" sx={{ fontWeight: 700, ml: 1 }}>
                                    Enable Early Punch-In Adjustment
                                </Typography>
                            }
                            sx={{ m: 0, mb: enableEarlyInAdjustment ? 2 : 0 }}
                        />

                        {enableEarlyInAdjustment && (
                            <Stack spacing={2}>
                                <Autocomplete
                                    multiple
                                    disableCloseOnSelect
                                    fullWidth
                                    options={employeeTypeOptions}
                                    value={earlyInEmployeeTypes
                                        .split(',')
                                        .map((s) => s.trim())
                                        .filter(Boolean)}
                                    onChange={(_, newValue) => setEarlyInEmployeeTypes(newValue.join(', '))}
                                    disabled={loading}
                                    renderOption={(props, option, { selected: isSelected }) => (
                                        <li {...props} key={option}>
                                            <Typography variant="body2" sx={{ flexGrow: 1, fontWeight: isSelected ? 700 : 500 }}>
                                                {option}
                                            </Typography>
                                            {isSelected && (
                                                <Iconify
                                                    icon={'solar:check-circle-bold' as any}
                                                    width={18}
                                                    sx={{ color: 'primary.main', ml: 1 }}
                                                />
                                            )}
                                        </li>
                                    )}
                                    renderInput={(params) => (
                                        <TextField
                                            {...params}
                                            label="Applicable Employee Types"
                                            placeholder="Select Employee Types"
                                            helperText="Staff and unselected types keep actual punch-in time"
                                        />
                                    )}
                                />

                                {enableVariation ? (
                                    <>
                                        <TextField
                                            fullWidth
                                            label="Variation Timing (From – To)"
                                            value={
                                                earlyInTargetTime && earlyInTargetTime.isValid() && variationEndTime && variationEndTime.isValid()
                                                    ? `${earlyInTargetTime.format('hh:mm:ss A')} – ${variationEndTime.format('hh:mm:ss A')}`
                                                    : ''
                                            }
                                            onClick={(e) => !loading && setVariationAnchorEl(e.currentTarget)}
                                            disabled={loading}
                                            helperText={
                                                earlyInTargetTime && variationEndTime && variationEndTime.isValid() && earlyInTargetTime.isValid()
                                                    ? `Spread: ${Math.max(0, variationEndTime.diff(earlyInTargetTime, 'minute'))} mins`
                                                    : undefined
                                            }
                                            InputLabelProps={{ shrink: true }}
                                            InputProps={{
                                                readOnly: true,
                                                endAdornment: (
                                                    <InputAdornment position="end">
                                                        <Iconify icon={'solar:clock-circle-bold' as any} width={20} sx={{ color: 'text.secondary' }} />
                                                    </InputAdornment>
                                                ),
                                            }}
                                            sx={{ '& .MuiInputBase-root': { cursor: 'pointer' } }}
                                        />
                                        <Popover
                                            open={Boolean(variationAnchorEl)}
                                            anchorEl={variationAnchorEl}
                                            onClose={() => setVariationAnchorEl(null)}
                                            anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
                                            slotProps={{ paper: { sx: { p: 2, mt: 0.5, borderRadius: 1.5 } } }}
                                        >
                                            <LocalizationProvider dateAdapter={AdapterDayjs}>
                                                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} alignItems="center">
                                                    <TimePicker
                                                        label="From Time"
                                                        value={earlyInTargetTime}
                                                        onChange={(newValue) => setEarlyInTargetTime(newValue)}
                                                        views={['hours', 'minutes', 'seconds']}
                                                        format="hh:mm:ss A"
                                                        timeSteps={{ hours: 1, minutes: 1, seconds: 1 }}
                                                        slotProps={{ textField: { InputLabelProps: { shrink: true } } }}
                                                    />
                                                    <TimePicker
                                                        label="To Time"
                                                        value={variationEndTime}
                                                        minTime={earlyInTargetTime || undefined}
                                                        onChange={(newValue) => setVariationEndTime(newValue)}
                                                        views={['hours', 'minutes', 'seconds']}
                                                        format="hh:mm:ss A"
                                                        timeSteps={{ hours: 1, minutes: 1, seconds: 1 }}
                                                        slotProps={{ textField: { InputLabelProps: { shrink: true } } }}
                                                    />
                                                </Stack>
                                            </LocalizationProvider>
                                        </Popover>
                                    </>
                                ) : (
                                    <LocalizationProvider dateAdapter={AdapterDayjs}>
                                        <TimePicker
                                            label="Early In Target Time"
                                            value={earlyInTargetTime}
                                            onChange={(newValue) => setEarlyInTargetTime(newValue)}
                                            disabled={loading}
                                            views={['hours', 'minutes', 'seconds']}
                                            format="hh:mm:ss A"
                                            timeSteps={{ hours: 1, minutes: 1, seconds: 1 }}
                                            slotProps={{
                                                textField: {
                                                    fullWidth: true,
                                                    InputLabelProps: { shrink: true },
                                                },
                                            }}
                                        />
                                    </LocalizationProvider>
                                )}

                                <FormControlLabel
                                    control={
                                        <CustomSwitch
                                            checked={enableVariation}
                                            onChange={(e) => {
                                                const checked = e.target.checked;
                                                setEnableVariation(checked);
                                                if (checked && (!variationEndTime || !variationEndTime.isValid()) && earlyInTargetTime) {
                                                    setVariationEndTime(earlyInTargetTime.add(7, 'minute'));
                                                }
                                            }}
                                            disabled={loading}
                                        />
                                    }
                                    label={
                                        <Typography variant="body2" sx={{ fontWeight: 500, ml: 1 }}>
                                            Variation
                                        </Typography>
                                    }
                                    sx={{ m: 0 }}
                                />

                                <FormControlLabel
                                    control={
                                        <CustomSwitch
                                            checked={countWorkingHoursFromAdjustedIn}
                                            onChange={(e) => setCountWorkingHoursFromAdjustedIn(e.target.checked)}
                                            disabled={loading}
                                        />
                                    }
                                    label={
                                        <Typography variant="body2" sx={{ fontWeight: 500, ml: 1 }}>
                                            Count Working Hours &amp; OT from Adjusted In Time
                                        </Typography>
                                    }
                                    sx={{ m: 0 }}
                                />
                            </Stack>
                        )}
                    </Box>
                    )}

                    <TextField
                        fullWidth
                        multiline
                        rows={3}
                        label="Description"
                        placeholder="Add a brief description (Optional)"
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        disabled={loading}
                        InputLabelProps={{ shrink: true }}
                    />
                </Stack>
            </DialogContent>

            <DialogActions sx={{ p: 2 }}>
                <Button
                    onClick={handleSubmit}
                    variant="contained"
                    fullWidth
                    disabled={loading}
                    startIcon={loading ? <CircularProgress size={20} color="inherit" /> : null}
                    sx={{ bgcolor: '#059669', '&:hover': { bgcolor: '#047857' } }}
                >
                    {id ? 'Save Changes' : 'Create'}
                </Button>
            </DialogActions>

            <Snackbar
                open={snackbar.open}
                autoHideDuration={6000}
                onClose={() => setSnackbar({ ...snackbar, open: false })}
                anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
            >
                <Alert onClose={() => setSnackbar({ ...snackbar, open: false })} severity={snackbar.severity} sx={{ width: '100%' }}>
                    {snackbar.message}
                </Alert>
            </Snackbar>
        </Dialog>
    );
}

