import type { Dayjs } from 'dayjs';

import { useState, useEffect } from 'react';

import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import { TimePicker } from '@mui/x-date-pickers/TimePicker';
import CircularProgress from '@mui/material/CircularProgress';
import FormControlLabel from '@mui/material/FormControlLabel';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';

import { COMMON_COLORS } from 'src/theme';
import { createShift } from 'src/api/masters';

import { Iconify } from 'src/components/iconify';

import { CustomSwitch } from 'src/sections/email-settings/view/email-settings-view';

// ----------------------------------------------------------------------

type Props = {
    open: boolean;
    onClose: () => void;
    onCreate: (newShift: string) => void;
    currentShiftName?: string;
};

export function ShiftCreateDialog({ open, onClose, onCreate, currentShiftName = '' }: Props) {
    const [shiftName, setShiftName] = useState(currentShiftName);
    const [startTime, setStartTime] = useState<Dayjs | null>(null);
    const [endTime, setEndTime] = useState<Dayjs | null>(null);
    const [lunchHours, setLunchHours] = useState<Dayjs | null>(null);
    const [breakHours, setBreakHours] = useState<Dayjs | null>(null);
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
    const [description, setDescription] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    useEffect(() => {
        if (open) {
            setShiftName(currentShiftName);
            setStartTime(null);
            setEndTime(null);
            setLunchHours(null);
            setBreakHours(null);
            setAllowOvertime(false);
            setOvertimeHours('');
            setMinOvertimeMinutes(0);
            setHalfDayThresholdType('By Working Hours');
            setMinHoursForHalfDay(0);
            setHalfDayWorkingHours(4);
            setHalfDayCutoffTime(null);
            setIncludeLunchForHalfDay(false);
            setIncludeBreakForHalfDay(false);
            setDescription('');
            setError('');
        }
    }, [open, currentShiftName]);

    const handleSubmit = async () => {
        if (!shiftName.trim()) {
            setError('Shift Name is required');
            return;
        }

        try {
            setLoading(true);
            setError('');
            await createShift({
                shift_name: shiftName.trim(),
                start_time: startTime ? startTime.format('HH:mm:ss') : undefined,
                end_time: endTime ? endTime.format('HH:mm:ss') : undefined,
                lunch_hours: lunchHours ? lunchHours.format('HH:mm:ss') : undefined,
                break_hours: breakHours ? breakHours.format('HH:mm:ss') : undefined,
                allow_overtime: allowOvertime ? 1 : 0,
                overtime_hours: allowOvertime && overtimeHours !== '' ? Number(overtimeHours) : 0,
                min_overtime_minutes: allowOvertime && minOvertimeMinutes !== '' ? Number(minOvertimeMinutes) : 0,
                half_day_threshold_type: halfDayThresholdType,
                min_hours_for_half_day: minHoursForHalfDay !== '' ? Number(minHoursForHalfDay) : 0,
                half_day_working_hours: halfDayThresholdType === 'By Working Hours' && halfDayWorkingHours !== '' ? Number(halfDayWorkingHours) : 4,
                present_grace_minutes: halfDayThresholdType === 'By Working Hours' && presentGraceMinutes !== '' ? Math.max(0, Number(presentGraceMinutes)) : 0,
                half_day_cutoff_time: halfDayThresholdType === 'By Timing' && halfDayCutoffTime ? halfDayCutoffTime.format('HH:mm:ss') : undefined,
                include_lunch_for_half_day: includeLunchForHalfDay ? 1 : 0,
                include_break_for_half_day: includeBreakForHalfDay ? 1 : 0,
                description: description.trim() || undefined,
                status: 'Active'
            });
            onCreate(shiftName.trim());
            onClose();
        } catch (err: any) {
            console.error(err);
            setError(err.message || 'Failed to create shift');
        } finally {
            setLoading(false);
        }
    };

    return (
        <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
            <DialogTitle sx={{ m: 0, p: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Typography variant="h6">New Shift</Typography>
                </Box>
                <Iconify
                    icon="mingcute:close-line"
                    onClick={onClose}
                    sx={{ cursor: 'pointer', color: 'text.disabled' }}
                />
            </DialogTitle>

            <DialogContent dividers>
                <Box sx={{ py: 2, display: 'flex', flexDirection: 'column', gap: 3 }}>
                    <TextField
                        required
                        fullWidth
                        label="Shift Name"
                        placeholder="e.g. General Shift, Morning Shift, Night Shift"
                        value={shiftName}
                        onChange={(e) => {
                            setShiftName(e.target.value);
                            if (error) setError('');
                        }}
                        error={!!error}
                        helperText={error}
                        disabled={loading}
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
                                helperText="Max official overtime"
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

                            {halfDayThresholdType === 'By Working Hours' && (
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
                            )}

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
                </Box>
            </DialogContent>

            <DialogActions>
                <Button
                    onClick={handleSubmit}
                    variant="contained"
                    disabled={loading}
                    startIcon={loading ? <CircularProgress size={20} color="inherit" /> : null}
                    sx={{ bgcolor: COMMON_COLORS.emerald.main, color: 'common.white', '&:hover': { bgcolor: COMMON_COLORS.emerald.dark } }}
                >
                    Create
                </Button>
            </DialogActions>
        </Dialog>
    );
}
