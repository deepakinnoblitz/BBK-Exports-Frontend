
import { useState, useEffect } from 'react';

import Box from '@mui/material/Box';
import Chip from '@mui/material/Chip';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import MenuItem from '@mui/material/MenuItem';
import Snackbar from '@mui/material/Snackbar';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import DialogTitle from '@mui/material/DialogTitle';
import Autocomplete from '@mui/material/Autocomplete';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import CircularProgress from '@mui/material/CircularProgress';

import { COMMON_COLORS } from 'src/theme';
import { fetchSalaryComponents } from 'src/api/hr-management';
import {
    getSalaryStructureComponent,
    createSalaryStructureComponent,
    updateSalaryStructureComponent
} from 'src/api/masters';

import { Iconify } from 'src/components/iconify';

// ----------------------------------------------------------------------

type Props = {
    open: boolean;
    onClose: () => void;
    onSuccess: (createdName?: string) => void | Promise<void>;
    id?: string | null;
    defaultType?: 'Earning' | 'Deduction';
    defaultName?: string;
};

const TYPE_OPTIONS = ['Earning', 'Deduction'];
const BASIS_OPTIONS = ['Full (Total Gross / CTC)', 'Selected Component(s)'];

export function SalaryStructureComponentDialog({ open, onClose, onSuccess, id, defaultType, defaultName }: Props) {
    const [componentName, setComponentName] = useState('');
    const [type, setType] = useState<string>('Earning');
    const [percentage, setPercentage] = useState<string>('');
    const [percentageBasis, setPercentageBasis] = useState<string>('Full (Total Gross / CTC)');
    const [selectedComponents, setSelectedComponents] = useState<string[]>([]);
    const [availableEarningOptions, setAvailableEarningOptions] = useState<string[]>([]);
    const [staticAmount, setStaticAmount] = useState<string>('');
    const [isPercentageFocused, setIsPercentageFocused] = useState(false);

    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [snackbar, setSnackbar] = useState<{
        open: boolean;
        message: string;
        severity: 'success' | 'error';
    }>({
        open: false,
        message: '',
        severity: 'success',
    });

    useEffect(() => {
        const fetchData = async () => {
            if (open) {
                try {
                    const allComponents = await fetchSalaryComponents();
                    const earningNames = allComponents
                        .filter((c: any) => c.type === 'Earning')
                        .map((c: any) => c.component_name || c.name || '')
                        .filter(Boolean);
                    setAvailableEarningOptions(earningNames);
                } catch (e) {
                    console.error('Failed to fetch earning components:', e);
                }

                if (id) {
                    try {
                        setLoading(true);
                        const data = await getSalaryStructureComponent(id);
                        setComponentName(data.component_name || data.name || '');
                        setType(data.type || 'Earning');
                        const percentVal = data.percentage != null && Number(data.percentage) > 0 ? String(data.percentage) : '';
                        setPercentage(percentVal);
                        setPercentageBasis(data.percentage_basis || 'Full (Total Gross / CTC)');
                        
                        let parsedSelected: string[] = [];
                        if (Array.isArray(data.selected_components)) {
                            parsedSelected = data.selected_components;
                        } else if (typeof data.selected_components === 'string' && data.selected_components.trim()) {
                            try {
                                parsedSelected = JSON.parse(data.selected_components);
                            } catch {
                                parsedSelected = data.selected_components.split(',').map((s: string) => s.trim()).filter(Boolean);
                            }
                        }
                        setSelectedComponents(parsedSelected);

                        setStaticAmount(percentVal ? '' : (data.static_amount != null && Number(data.static_amount) > 0 ? String(data.static_amount) : ''));
                    } catch (err) {
                        console.error('Failed to fetch component:', err);
                        setSnackbar({ open: true, message: 'Failed to fetch details', severity: 'error' });
                    } finally {
                        setLoading(false);
                    }
                } else {
                    setComponentName(defaultName || '');
                    setType(defaultType || 'Earning');
                    setPercentage('');
                    setPercentageBasis('Full (Total Gross / CTC)');
                    setSelectedComponents([]);
                    setStaticAmount('');
                }
                setError('');
            }
        };

        fetchData();
    }, [open, id, defaultType, defaultName]);

    const handleSubmit = async () => {
        if (!componentName.trim()) {
            setError('name');
            setSnackbar({ open: true, message: 'Component name is required', severity: 'error' });
            return;
        }

        try {
            setLoading(true);
            setError('');

            const percentNum = percentage !== '' && !Number.isNaN(parseFloat(percentage)) ? parseFloat(percentage) : 0;

            if (percentNum > 0 && percentageBasis === 'Selected Component(s)' && selectedComponents.length === 0) {
                const msg = 'Please select at least one base earning component for percentage calculation';
                setError(msg);
                setSnackbar({ open: true, message: msg, severity: 'error' });
                setLoading(false);
                return;
            }

            const staticAmountNum =
                staticAmount !== '' && !Number.isNaN(parseFloat(staticAmount)) ? parseFloat(staticAmount) : 0;

            const data: any = {
                component_name: componentName.trim(),
                type,
                percentage: percentNum,
                percentage_basis: percentNum > 0 ? percentageBasis : 'Full (Total Gross / CTC)',
                selected_components: percentNum > 0 && percentageBasis === 'Selected Component(s)' ? JSON.stringify(selectedComponents) : '[]',
                static_amount: staticAmountNum,
            };

            if (id) {
                await updateSalaryStructureComponent(id, data);
                await onSuccess(componentName.trim());
            } else {
                const created = await createSalaryStructureComponent(data);
                await onSuccess(created?.name || created?.component_name || componentName.trim());
            }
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

    const hasPercentage =
        isPercentageFocused ||
        (percentage.trim() !== '' && !Number.isNaN(parseFloat(percentage)) && parseFloat(percentage) > 0) ||
        percentage.trim() !== '';

    return (
        <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm" PaperProps={{ sx: { borderRadius: 2, boxShadow: (themeVar) => themeVar.customShadows.z24, } }}>
            <DialogTitle
                sx={{ m: 0, p: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
            >
                <Typography variant="h6">
                    {id ? 'Edit Salary Component' : 'New Salary Component'}
                </Typography>
                <Iconify
                    icon="mingcute:close-line"
                    onClick={onClose}
                    sx={{ cursor: 'pointer', color: 'text.disabled' }}
                />
            </DialogTitle>

            <DialogContent dividers>
                <Box sx={{ py: 2, display: 'flex', flexDirection: 'column', gap: 3 }}>
                    <Box display="grid" gridTemplateColumns={{ xs: '1fr', sm: '1fr 1fr' }} gap={3}>
                        <TextField
                            required
                            fullWidth
                            label="Component Name"
                            value={componentName}
                            onChange={(e) => {
                                setComponentName(e.target.value);
                                if (error === 'name') setError('');
                            }}
                            error={error === 'name'}
                            helperText={error === 'name' ? 'Component name is required' : ''}
                            disabled={loading}
                            autoFocus
                            InputLabelProps={{ shrink: true }}
                            sx={{ '& .MuiFormLabel-asterisk': { color: 'red' } }}
                        />

                        <TextField
                            select
                            fullWidth
                            label="Type"
                            value={type}
                            onChange={(e) => setType(e.target.value)}
                            disabled={loading}
                            InputLabelProps={{ shrink: true }}
                        >
                            {TYPE_OPTIONS.map((opt) => (
                                <MenuItem key={opt} value={opt}>
                                    {opt}
                                </MenuItem>
                            ))}
                        </TextField>

                        <TextField
                            fullWidth
                            label="Static Amount"
                            type="number"
                            value={staticAmount}
                            onChange={(e) => {
                                setStaticAmount(e.target.value);
                            }}
                            disabled={loading}
                            InputLabelProps={{ shrink: true }}
                            inputProps={{ min: 0, step: 0.01 }}
                            helperText="Leave blank if not applicable"
                            sx={{ gridColumn: '1 / -1' }}
                        />
                    </Box>
                </Box>
            </DialogContent>

            <DialogActions sx={{ p: 2 }}>
                <Button
                    onClick={handleSubmit}
                    variant="contained"
                    fullWidth
                    disabled={loading}
                    startIcon={loading ? <CircularProgress size={20} color="inherit" /> : null}
                    sx={{ bgcolor: COMMON_COLORS.primaryButton.bg, color: COMMON_COLORS.primaryButton.color, '&:hover': { bgcolor: COMMON_COLORS.primaryButton.hoverBg } }}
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
                <Alert
                    onClose={() => setSnackbar({ ...snackbar, open: false })}
                    severity={snackbar.severity}
                    sx={{ width: '100%' }}
                >
                    {snackbar.message}
                </Alert>
            </Snackbar>
        </Dialog>
    );
}
