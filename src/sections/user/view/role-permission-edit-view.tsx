import { useSnackbar } from 'notistack';
import { useState, useEffect } from 'react';
import { IoMdArrowBack } from 'react-icons/io';

import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import Alert from '@mui/material/Alert';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import Button from '@mui/material/Button';
import Switch from '@mui/material/Switch';
import Select from '@mui/material/Select';
import TableRow from '@mui/material/TableRow';
import MenuItem from '@mui/material/MenuItem';
import TableBody from '@mui/material/TableBody';
import TableHead from '@mui/material/TableHead';
import TextField from '@mui/material/TextField';
import TableCell from '@mui/material/TableCell';
import Typography from '@mui/material/Typography';
import InputLabel from '@mui/material/InputLabel';
import LoadingButton from '@mui/lab/LoadingButton';
import FormControl from '@mui/material/FormControl';
import { alpha, styled } from '@mui/material/styles';
import TableContainer from '@mui/material/TableContainer';
import CircularProgress from '@mui/material/CircularProgress';

import { useRouter } from 'src/routes/hooks';

import { DashboardContent } from 'src/layouts/dashboard';
import { COMMON_COLORS, COMMON_BUTTON_STYLES } from 'src/theme';

import { isActionAllowed } from './role-permission-create-view';

// Android 12 Switch Style
const Android12Switch = styled(Switch)(({ theme }) => ({
    width: 40,
    height: 24,
    padding: 0,
    '& .MuiSwitch-switchBase': {
        padding: 0,
        margin: 4,
        transitionDuration: '200ms',
        '&.Mui-checked': {
            transform: 'translateX(16px)',
            color: '#fff',
            '& + .MuiSwitch-track': {
                backgroundColor: theme.palette.primary.main,
                opacity: 1,
                border: 0,
            },
            '& .MuiSwitch-thumb': {
                backgroundColor: '#fff',
                width: 16,
                height: 16,
            },
        },
        '&.Mui-disabled + .MuiSwitch-track': {
            opacity: 0.5,
        },
    },
    '& .MuiSwitch-thumb': {
        boxSizing: 'border-box',
        width: 16,
        height: 16,
        backgroundColor: '#fff',
        boxShadow: 'none',
    },
    '& .MuiSwitch-track': {
        borderRadius: 24 / 2,
        backgroundColor: '#cbd5e1',
        opacity: 1,
        transition: theme.transitions.create(['background-color'], {
            duration: 200,
        }),
    },
}));

// Android 12 Button Style
const Android12Button = styled(Button)(({ theme }) => ({
    borderRadius: 20,
    textTransform: 'none',
    fontWeight: 500,
    padding: '8px 20px',
    fontSize: '0.925rem',
    boxShadow: 'none',
    '&:hover': {
        boxShadow: 'none',
    },
}));

// Android 12 Loading Button Style
const Android12LoadingButton = styled(LoadingButton)(({ theme }) => ({
    borderRadius: 20,
    textTransform: 'none',
    fontWeight: 500,
    padding: '8px 20px',
    fontSize: '0.925rem',
    boxShadow: 'none',
    '&:hover': {
        boxShadow: 'none',
    },
}));
import { getRolePermission, updateRolePermission, type PermissionAccess, getPopulatedPermissions } from 'src/api/permission-management';

import { Scrollbar } from 'src/components/scrollbar';
import { EmptyContent } from 'src/components/empty-content';

import { useAuth } from 'src/auth/auth-context';

interface RolePermissionEditViewProps {
    name: string;
    onBack?: () => void;
}

export function RolePermissionEditView({ name, onBack }: RolePermissionEditViewProps = { name: '' }) {
    const router = useRouter();
    const { enqueueSnackbar } = useSnackbar();
    const { refreshUser } = useAuth();
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [formError, setFormError] = useState<string | null>(null);

    const [frontendRoleName, setFrontendRoleName] = useState('');
    const [backendMasterRole, setBackendMasterRole] = useState('');
    const [status, setStatus] = useState<'Enabled' | 'Disabled'>('Enabled');
    const [permissions, setPermissions] = useState<PermissionAccess[]>([]);

    const [frontendRoleNameError, setFrontendRoleNameError] = useState(false);
    const [backendMasterRoleError, setBackendMasterRoleError] = useState(false);

    useEffect(() => {
        const loadRecord = async () => {
            setLoading(true);
            try {
                const doc = await getRolePermission(name);
                setFrontendRoleName(doc.frontend_role_name);
                setBackendMasterRole(doc.backend_master_role);
                setStatus(doc.status);
                setPermissions(doc.permissions || []);
            } catch (err: any) {
                setFormError(err.message || 'Failed to fetch details');
            } finally {
                setLoading(false);
            }
        };
        loadRecord();
    }, [name]);

    const handleReloadPermissions = async () => {
        if (!backendMasterRole) return;
        setLoading(true);
        try {
            const populated = await getPopulatedPermissions(backendMasterRole);
            // Merge existing permissions with the new default permissions from backend
            const merged = populated.map((newItem) => {
                const existing = permissions.find(
                    (p) => p.module_id === newItem.module_id && p.screen_id === newItem.screen_id
                );
                if (existing) {
                    return {
                        ...newItem,
                        add_permission: existing.add_permission,
                        edit_permission: existing.edit_permission,
                        view_permission: existing.view_permission,
                        delete_permission: existing.delete_permission,
                        export_permission: existing.export_permission,
                        import_permission: existing.import_permission,
                    };
                }
                return newItem;
            });
            setPermissions(merged);
            enqueueSnackbar('Permissions synced with defaults from backend successfully', { variant: 'success' });
        } catch (err: any) {
            enqueueSnackbar(err.message || 'Failed to sync permissions.', { variant: 'error' });
        } finally {
            setLoading(false);
        }
    };

    const hasOtherPermissionsEnabled = (row: PermissionAccess) =>
        Boolean(
            row.add_permission ||
                row.edit_permission ||
                row.delete_permission ||
                row.export_permission ||
                row.import_permission
        );

    const togglePermission = (idx: number, field: keyof PermissionAccess) => {
        if (!isActionAllowed(permissions[idx].module_id, permissions[idx].screen_id, field)) return;
        if (field === 'view_permission' && hasOtherPermissionsEnabled(permissions[idx])) return;
        const updated = [...permissions];
        const val = updated[idx][field] as number;
        const newVal = val ? 0 : 1;
        updated[idx] = {
            ...updated[idx],
            [field]: newVal
        };

        if (field !== 'view_permission' && newVal === 1) {
            updated[idx]['view_permission'] = 1;
        }

        setPermissions(updated);
    };

    const isRowAllChecked = (row: PermissionAccess) => {
        const fields: (keyof PermissionAccess)[] = [
            'add_permission',
            'edit_permission',
            'view_permission',
            'delete_permission',
            'export_permission',
            'import_permission'
        ];
        return fields.every((f) => {
            if (!isActionAllowed(row.module_id, row.screen_id, f)) return true;
            return !!row[f];
        });
    };

    const allSelected = permissions.length > 0 && permissions.every(isRowAllChecked);

    const handleSelectAll = () => {
        const targetVal = allSelected ? 0 : 1;
        const updated = permissions.map((p) => ({
            ...p,
            add_permission: isActionAllowed(p.module_id, p.screen_id, 'add_permission') ? targetVal : 0,
            edit_permission: isActionAllowed(p.module_id, p.screen_id, 'edit_permission') ? targetVal : 0,
            view_permission: isActionAllowed(p.module_id, p.screen_id, 'view_permission') ? targetVal : 0,
            delete_permission: isActionAllowed(p.module_id, p.screen_id, 'delete_permission') ? targetVal : 0,
            export_permission: isActionAllowed(p.module_id, p.screen_id, 'export_permission') ? targetVal : 0,
            import_permission: isActionAllowed(p.module_id, p.screen_id, 'import_permission') ? targetVal : 0,
        }));
        setPermissions(updated);
    };

    const toggleAllRowPermissions = (idx: number) => {
        const updated = [...permissions];
        const row = updated[idx];
        const allChecked = isRowAllChecked(row);
        const targetVal = allChecked ? 0 : 1;

        updated[idx] = {
            ...row,
            add_permission: isActionAllowed(row.module_id, row.screen_id, 'add_permission') ? targetVal : 0,
            edit_permission: isActionAllowed(row.module_id, row.screen_id, 'edit_permission') ? targetVal : 0,
            view_permission: isActionAllowed(row.module_id, row.screen_id, 'view_permission') ? targetVal : 0,
            delete_permission: isActionAllowed(row.module_id, row.screen_id, 'delete_permission') ? targetVal : 0,
            export_permission: isActionAllowed(row.module_id, row.screen_id, 'export_permission') ? targetVal : 0,
            import_permission: isActionAllowed(row.module_id, row.screen_id, 'import_permission') ? targetVal : 0,
        };

        setPermissions(updated);
    };

    const getRowSpan = (rows: PermissionAccess[], index: number) => {
        const currentFriendly = getFriendlyModuleName(rows[index].module_id);
        if (index > 0 && getFriendlyModuleName(rows[index - 1].module_id) === currentFriendly) {
            return 0;
        }
        let span = 1;
        for (let i = index + 1; i < rows.length; i++) {
            if (getFriendlyModuleName(rows[i].module_id) === currentFriendly) {
                span++;
            } else {
                break;
            }
        }
        return span;
    };

    const getFriendlyModuleName = (module: string) => {
        if (module === 'deal') return 'Prospects';
        if (module === 'account') return 'Company';
        if (module === 'contact') return 'Clients';
        if (module === 'purchase_collection') return 'Purchase Settlement';
        if (module.startsWith('email_') || module.startsWith('whatsapp_')) {
            return module.startsWith('email_') ? 'Mail Automation' : 'WhatsApp Automation';
        }
        if (module.startsWith('asset_')) return 'Asset';
        if (module === 'expense_tracker' || module === 'reimbursement_claims') return 'Expenses';
        if (module === 'job_openings' || module === 'job_applicants' || module === 'employee_referrals') return 'Recruitment';
        if (module === 'attendance_list') return 'Attendance';
        if (module === 'shift_roster' || module === 'shift_rotation') return 'Shift Management';
        if (module === 'line_roster' || module === 'line_rotation') return 'Line Management';
        if (module === 'hr_document_templates') return 'Document Generator';
        if (module.startsWith('master_')) return 'Masters';
        if (module.startsWith('report_')) return 'Reports';
        return module.split('_').map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');
    };

    const getFriendlyScreenName = (screen: string) => {
        if (screen === 'Purchase Collections') return 'Purchase Settlements';
        return screen;
    };

    const handleSave = async () => {
        let hasError = false;
        if (!frontendRoleName.trim()) {
            setFrontendRoleNameError(true);
            hasError = true;
        }
        if (!backendMasterRole) {
            setBackendMasterRoleError(true);
            hasError = true;
        }
        if (hasError) {
            enqueueSnackbar('Please fill all required fields', { variant: 'error' });
            return;
        }
        setSaving(true);
        setFormError(null);
        try {
            const cleanedPermissions = permissions.map((p) => ({
                ...p,
                add_permission: (isActionAllowed(p.module_id, p.screen_id, 'add_permission') && p.add_permission) ? 1 : 0,
                edit_permission: (isActionAllowed(p.module_id, p.screen_id, 'edit_permission') && p.edit_permission) ? 1 : 0,
                view_permission: (isActionAllowed(p.module_id, p.screen_id, 'view_permission') && p.view_permission) ? 1 : 0,
                delete_permission: (isActionAllowed(p.module_id, p.screen_id, 'delete_permission') && p.delete_permission) ? 1 : 0,
                export_permission: (isActionAllowed(p.module_id, p.screen_id, 'export_permission') && p.export_permission) ? 1 : 0,
                import_permission: (isActionAllowed(p.module_id, p.screen_id, 'import_permission') && p.import_permission) ? 1 : 0,
            }));

            const payload = {
                frontend_role_name: frontendRoleName,
                backend_master_role: backendMasterRole,
                status,
                permissions: cleanedPermissions,
            };
            await updateRolePermission(name, payload);
            await refreshUser();
            enqueueSnackbar('Role permission updated successfully', { variant: 'success' });
        } catch (err: any) {
            enqueueSnackbar(err.message || 'Failed to save configuration.', { variant: 'error' });
        } finally {
            setSaving(false);
        }
    };

    const handleGoBack = () => {
        if (onBack) {
            onBack();
        } else {
            router.push('/users?subtab=role_permissions');
        }
    };

    const renderToggleCell = (row: PermissionAccess, idx: number, key: keyof PermissionAccess) => {
        const allowed = isActionAllowed(row.module_id, row.screen_id, key);
        if (!allowed) {
            return (
                <TableCell align="center" sx={{ borderRight: '1px solid rgba(224, 224, 224, 1)', color: 'text.disabled' }}>
                    -
                </TableCell>
            );
        }
        const value = row[key];
        const isViewLocked = key === 'view_permission' && hasOtherPermissionsEnabled(row);
        return (
            <TableCell align="center" sx={{ borderRight: '1px solid rgba(224, 224, 224, 1)' }}>
                <Android12Switch
                    checked={!!value || isViewLocked}
                    disabled={isViewLocked}
                    onChange={() => togglePermission(idx, key)}
                />
            </TableCell>
        );
    };

    return (
        <DashboardContent maxWidth="xl">
            <Stack direction="row" alignItems="center" justifyContent="space-between" mb={5} mt={3}>
                <Typography variant="h4">Edit Role Permission</Typography>
                <Stack direction="row" spacing={2}>
                    <Button
                        variant="outlined"
                        color="inherit"
                        onClick={handleGoBack}
                        startIcon={<IoMdArrowBack size={20} />}
                        sx={{
                            borderRadius: 1.5,
                            fontWeight: 600,
                            textTransform: 'none',
                            px: 2.5,
                            '&:hover': {
                                bgcolor: (theme) => alpha(theme.palette.text.primary, 0.04),
                                borderColor: 'text.primary',
                            }
                        }}
                    >
                        Go Back
                    </Button>
                    <Button
                        variant="outlined"
                        onClick={handleSelectAll}
                        sx={{
                            borderRadius: 1.5,
                            fontWeight: 600,
                            textTransform: 'none',
                            px: 2.5,
                            borderColor: COMMON_COLORS.emerald.main,
                            color: COMMON_COLORS.emerald.main,
                            '&:hover': {
                                bgcolor: (theme) => alpha(COMMON_COLORS.emerald.main, 0.04),
                                borderColor: COMMON_COLORS.emerald.dark,
                                color: COMMON_COLORS.emerald.dark,
                            }
                        }}
                    >
                        {allSelected ? 'Deselect All' : 'Select All'}
                    </Button>
                    <Button
                        variant="outlined"
                        onClick={handleReloadPermissions}
                        sx={{
                            borderRadius: 1.5,
                            fontWeight: 600,
                            textTransform: 'none',
                            px: 2.5,
                            borderColor: COMMON_COLORS.emerald.main,
                            color: COMMON_COLORS.emerald.main,
                            '&:hover': {
                                bgcolor: (theme) => alpha(COMMON_COLORS.emerald.main, 0.04),
                                borderColor: COMMON_COLORS.emerald.dark,
                                color: COMMON_COLORS.emerald.dark,
                            }
                        }}
                    >
                        Sync/Reload Defaults
                    </Button>
                    <Button
                        variant="contained"
                        onClick={handleSave}
                        disabled={saving}
                        sx={{
                            borderRadius: 1.5,
                            ...COMMON_BUTTON_STYLES.primary,
                            textTransform: 'none',
                            fontWeight: 600,
                            px: 2.5,
                        }}
                    >
                        {saving ? <CircularProgress size={20} color="inherit" /> : 'Save Role Permission'}
                    </Button>
                </Stack>
            </Stack>

            {loading ? (
                <Box sx={{ display: 'flex', justifyContent: 'center', py: 10 }}>
                    <CircularProgress />
                </Box>
            ) : (
                <Card sx={{ p: 3, overflow: 'visible' }}>
                    {formError && permissions.length === 0 && <Alert severity="error" sx={{ mb: 3 }}>{formError}</Alert>}

                    <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'repeat(3, 1fr)' }, gap: 3, mb: 4 }}>
                        <TextField
                            required
                            fullWidth
                            label="Frontend Role Name"
                            value={frontendRoleName}
                            error={frontendRoleNameError}
                            helperText={frontendRoleNameError ? 'Frontend Role Name is required' : ''}
                            onChange={(e) => {
                                setFrontendRoleName(e.target.value);
                                if (frontendRoleNameError) setFrontendRoleNameError(false);
                            }}
                        />

                        <FormControl fullWidth required error={backendMasterRoleError}>
                            <InputLabel id="backend-master-role-select-label">Backend Master Role</InputLabel>
                            <Select
                                labelId="backend-master-role-select-label"
                                label="Backend Master Role"
                                value={backendMasterRole}
                                disabled
                            >
                                <MenuItem value="HR">HR</MenuItem>
                                <MenuItem value="Employee">Employee</MenuItem>
                            </Select>
                        </FormControl>

                        <FormControl fullWidth>
                            <InputLabel id="status-select-label">Status</InputLabel>
                            <Select
                                labelId="status-select-label"
                                label="Status"
                                value={status}
                                onChange={(e) => setStatus(e.target.value as any)}
                            >
                                <MenuItem value="Enabled">Enabled</MenuItem>
                                <MenuItem value="Disabled">Disabled</MenuItem>
                            </Select>
                        </FormControl>
                    </Box>

                    <TableContainer sx={{ border: '1px solid rgba(224, 224, 224, 1)', borderRadius: 1, overflow: 'visible' }}>
                        <Table size="medium">
                            <TableHead
                                sx={{
                                    '& .MuiTableCell-root': {
                                        position: 'sticky',
                                        top: {
                                            xs: 'calc(var(--layout-top-accent-height, 36px) + var(--layout-header-mobile-height, 64px))',
                                            md: 'calc(var(--layout-top-accent-height, 36px) + var(--layout-header-desktop-height, 72px))',
                                        },
                                        zIndex: 2,
                                    },
                                }}
                            >
                                <TableRow sx={{ bgcolor: COMMON_COLORS.emerald.main }}>
                                    <TableCell align="center" sx={{ fontWeight: 800, color: 'common.white', borderRight: '1px solid rgba(224, 224, 224, 1)', bgcolor: COMMON_COLORS.emerald.main }}>Modules</TableCell>
                                    <TableCell sx={{ fontWeight: 800, color: 'common.white', borderRight: '1px solid rgba(224, 224, 224, 1)', bgcolor: COMMON_COLORS.emerald.main }}>Screens</TableCell>
                                    <TableCell align="center" sx={{ fontWeight: 800, color: 'common.white', borderRight: '1px solid rgba(224, 224, 224, 1)', bgcolor: COMMON_COLORS.emerald.main }}>All</TableCell>
                                    <TableCell align="center" sx={{ fontWeight: 800, color: 'common.white', borderRight: '1px solid rgba(224, 224, 224, 1)', bgcolor: COMMON_COLORS.emerald.main }}>Add</TableCell>
                                    <TableCell align="center" sx={{ fontWeight: 800, color: 'common.white', borderRight: '1px solid rgba(224, 224, 224, 1)', bgcolor: COMMON_COLORS.emerald.main }}>Edit</TableCell>
                                    <TableCell align="center" sx={{ fontWeight: 800, color: 'common.white', borderRight: '1px solid rgba(224, 224, 224, 1)', bgcolor: COMMON_COLORS.emerald.main }}>View</TableCell>
                                    <TableCell align="center" sx={{ fontWeight: 800, color: 'common.white', borderRight: '1px solid rgba(224, 224, 224, 1)', bgcolor: COMMON_COLORS.emerald.main }}>Delete</TableCell>
                                    <TableCell align="center" sx={{ fontWeight: 800, color: 'common.white', borderRight: '1px solid rgba(224, 224, 224, 1)', bgcolor: COMMON_COLORS.emerald.main }}>Export</TableCell>
                                    <TableCell align="center" sx={{ fontWeight: 800, color: 'common.white', borderRight: '1px solid rgba(224, 224, 224, 1)', bgcolor: COMMON_COLORS.emerald.main }}>Import</TableCell>
                                </TableRow>
                            </TableHead>

                                <TableBody>
                                    {permissions.length > 0 ? (
                                        permissions.map((row, idx) => {
                                            const span = getRowSpan(permissions, idx);
                                            return (
                                                <TableRow key={idx} hover sx={{ borderBottom: '1px solid rgba(224, 224, 224, 1)' }}>
                                                    {span > 0 && (
                                                        <TableCell
                                                            rowSpan={span}
                                                            align="center"
                                                            sx={{
                                                                fontWeight: 700,
                                                                color: 'text.primary',
                                                                bgcolor: (theme) => alpha(theme.palette.primary.main, 0.02),
                                                                borderRight: '1px solid rgba(224, 224, 224, 1)',
                                                                borderBottom: '1px solid rgba(224, 224, 224, 1)',
                                                                verticalAlign: 'middle',
                                                                py: 2,
                                                            }}
                                                        >
                                                            {getFriendlyModuleName(row.module_id)}
                                                        </TableCell>
                                                    )}
                                                    <TableCell sx={{ borderRight: '1px solid rgba(224, 224, 224, 1)' }}>
                                                        {getFriendlyScreenName(row.screen_id)}
                                                    </TableCell>
                                                    <TableCell align="center" sx={{ borderRight: '1px solid rgba(224, 224, 224, 1)' }}>
                                                        <Android12Switch
                                                            checked={isRowAllChecked(row)}
                                                            onChange={() => toggleAllRowPermissions(idx)}
                                                        />
                                                    </TableCell>
                                                    {renderToggleCell(row, idx, 'add_permission')}
                                                    {renderToggleCell(row, idx, 'edit_permission')}
                                                    {renderToggleCell(row, idx, 'view_permission')}
                                                    {renderToggleCell(row, idx, 'delete_permission')}
                                                    {renderToggleCell(row, idx, 'export_permission')}
                                                    {renderToggleCell(row, idx, 'import_permission')}
                                                </TableRow>
                                            );
                                        })
                                    ) : (
                                        <TableRow>
                                            <TableCell colSpan={9} align="center" sx={{ py: 6 }}>
                                                <EmptyContent
                                                    title="No permissions loaded"
                                                    description="Select Backend Master Role to load the fields."
                                                    icon="solar:video-library-bold-duotone"
                                                />
                                            </TableCell>
                                        </TableRow>
                                    )}
                                </TableBody>
                            </Table>
                    </TableContainer>
                </Card>
            )}
        </DashboardContent>
    );
}


