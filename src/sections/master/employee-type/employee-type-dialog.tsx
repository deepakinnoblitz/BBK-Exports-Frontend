import type {
    EmployeeType
} from 'src/api/masters';

import { useState, useEffect } from 'react';

import Box from '@mui/material/Box';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import Snackbar from '@mui/material/Snackbar';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import CircularProgress from '@mui/material/CircularProgress';

import {
    getEmployeeType,
    createEmployeeType,
    updateEmployeeType,
    renameEmployeeType
} from 'src/api/masters';

import { Iconify } from 'src/components/iconify';

// ----------------------------------------------------------------------

type Props = {
    open: boolean;
    onClose: () => void;
    onSuccess: () => void;
    id?: string | null;
    initialName?: string;
    onCreated?: (createdName: string) => void;
};

export const EMPLOYEE_TYPE_OPTIONS = [
    'Staff',
    'Workers',
    'North Indian Worker',
    'Drivers',
    'Contractor',
    'House Keeping',
    'Security',
    'STP Employees',
];

export const STAFF_CATEGORY_OPTIONS = [
    'CTC',
    'Non CTC',
];

export function EmployeeTypeDialog({ open, onClose, onSuccess, id, initialName, onCreated }: Props) {
    const [employeeType, setEmployeeType] = useState('Staff');
    const [categoryType, setCategoryType] = useState('CTC');
    const [description, setDescription] = useState('');

    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [snackbar, setSnackbar] = useState<{ open: boolean; message: string; severity: 'success' | 'error' }>({
        open: false,
        message: '',
        severity: 'success',
    });

    const isStaff = employeeType === 'Staff';

    useEffect(() => {
        const fetchData = async () => {
            if (open) {
                if (id) {
                    try {
                        setLoading(true);
                        const data = await getEmployeeType(id);

                        // Parse base type and category if in "Type - Category" format
                        let rawType = data.employee_type || data.name || '';
                        let rawCategory = data.category_type || 'General';

                        if (rawType.includes(' - ')) {
                            const parts = rawType.split(' - ');
                            const base = parts[0].trim();
                            if (base === 'Staff') {
                                rawType = 'Staff';
                                if (parts.length > 1 && !data.category_type) {
                                    rawCategory = parts[1].trim();
                                }
                            } else {
                                // For non-staff (e.g. legacy Workers - Skilled), treat as Workers / General
                                rawType = base;
                                rawCategory = 'General';
                            }
                        }

                        const staffSelected = rawType === 'Staff';
                        setEmployeeType(rawType);
                        setCategoryType(
                            staffSelected
                                ? (['CTC', 'Non CTC'].includes(rawCategory) ? rawCategory : 'CTC')
                                : 'General'
                        );
                        setDescription(data.description || '');
                    } catch (err) {
                        console.error('Failed to fetch employee type:', err);
                        setSnackbar({ open: true, message: 'Failed to fetch details', severity: 'error' });
                    } finally {
                        setLoading(false);
                    }
                } else {
                    const matchedOpt = initialName
                        ? EMPLOYEE_TYPE_OPTIONS.find((opt) => opt.toLowerCase() === initialName.trim().toLowerCase())
                        : undefined;
                    setEmployeeType(matchedOpt || 'Staff');
                    setCategoryType(!matchedOpt || matchedOpt === 'Staff' ? 'CTC' : 'General');
                    setDescription('');
                }
                setError('');
            }
        };

        fetchData();
    }, [open, id, initialName]);

    const handleEmployeeTypeChange = (newType: string) => {
        setEmployeeType(newType);
        if (error === 'required') setError('');

        if (newType === 'Staff') {
            if (!['CTC', 'Non CTC'].includes(categoryType)) {
                setCategoryType('CTC');
            }
        } else {
            setCategoryType('General');
        }
    };

    const previewName = employeeType.trim()
        ? (isStaff && categoryType && categoryType !== 'General'
            ? `Staff - ${categoryType}`
            : employeeType.trim())
        : '';

    const handleSubmit = async () => {
        if (!employeeType.trim()) {
            setError('required');
            setSnackbar({ open: true, message: 'Employee Type is required', severity: 'error' });
            return;
        }

        try {
            setLoading(true);
            setError('');

            const finalName = previewName || employeeType.trim();

            if (id) {
                let currentId = id;
                if (finalName !== id) {
                    await renameEmployeeType(id, finalName);
                    currentId = finalName;
                }

                const data: Partial<EmployeeType> = {
                    employee_type: finalName,
                    category_type: isStaff ? categoryType : 'General',
                    description: description.trim(),
                };
                await updateEmployeeType(currentId, data);
            } else {
                const data: Partial<EmployeeType> = {
                    employee_type: finalName,
                    category_type: isStaff ? categoryType : 'General',
                    description: description.trim(),
                };
                const created = await createEmployeeType(data);
                onCreated?.(created?.name || finalName);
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
                <Typography variant="h6">{id ? 'Edit Employee Type' : 'New Employee Type'}</Typography>
                <Iconify icon="mingcute:close-line" onClick={onClose} sx={{ cursor: 'pointer', color: 'text.disabled' }} />
            </DialogTitle>

            <DialogContent dividers>
                <Box sx={{ py: 2, display: 'flex', flexDirection: 'column', gap: 3 }}>
                    <TextField
                        select
                        required
                        fullWidth
                        label="Employee Type"
                        value={employeeType}
                        onChange={(e) => handleEmployeeTypeChange(e.target.value)}
                        error={error === 'required'}
                        helperText={
                            error === 'required'
                                ? 'Employee Type is required'
                                : id
                                  ? 'Employee Type cannot be modified in edit mode'
                                  : ''
                        }
                        disabled={loading || !!id}
                        autoFocus={!id}
                        InputLabelProps={{ shrink: true }}
                        sx={{ '& .MuiFormLabel-asterisk': { color: 'red' } }}
                    >
                        {EMPLOYEE_TYPE_OPTIONS.map((opt) => (
                            <MenuItem key={opt} value={opt}>
                                {opt}
                            </MenuItem>
                        ))}
                    </TextField>

                    {isStaff && (
                        <TextField
                            select
                            fullWidth
                            label="Category Type"
                            value={categoryType}
                            onChange={(e) => setCategoryType(e.target.value)}
                            disabled={loading}
                            InputLabelProps={{ shrink: true }}
                        >
                            {STAFF_CATEGORY_OPTIONS.map((cat) => (
                                <MenuItem key={cat} value={cat}>
                                    {cat}
                                </MenuItem>
                            ))}
                        </TextField>
                    )}

                    {previewName && (
                        <Box sx={{ p: 1.5, borderRadius: 1, bgcolor: 'action.hover', border: (theme) => `1px dashed ${theme.palette.divider}` }}>
                            <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', mb: 0.5 }}>
                                Resulting System Name:
                            </Typography>
                            <Typography variant="subtitle2" sx={{ fontWeight: 700, color: 'primary.main' }}>
                                {previewName}
                            </Typography>
                        </Box>
                    )}

                    <TextField
                        fullWidth
                        multiline
                        rows={3}
                        label="Description"
                        placeholder="Optional description..."
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        disabled={loading}
                        InputLabelProps={{ shrink: true }}
                    />
                </Box>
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
