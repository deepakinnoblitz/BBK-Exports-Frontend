import type { MuiTelInputInfo } from 'mui-tel-input';

import dayjs from 'dayjs';
import { MuiTelInput } from 'mui-tel-input';
import { LuUserCheck } from 'react-icons/lu';
import { TbMoneybagPlus } from "react-icons/tb";
import { GrDocumentLocked } from "react-icons/gr";
import { memo, useRef, useMemo, useState, useEffect, useCallback } from 'react';

import Tab from '@mui/material/Tab';
import Box from '@mui/material/Box';
import Tabs from '@mui/material/Tabs';
import Card from '@mui/material/Card';
import Alert from '@mui/material/Alert';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import { LoadingButton } from '@mui/lab';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import { alpha } from '@mui/material/styles';
import Checkbox from '@mui/material/Checkbox';
import Snackbar from '@mui/material/Snackbar';
import TableRow from '@mui/material/TableRow';
import MenuItem from '@mui/material/MenuItem';
import TableHead from '@mui/material/TableHead';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TextField from '@mui/material/TextField';
import IconButton from '@mui/material/IconButton';
import Typography from '@mui/material/Typography';
import DialogTitle from '@mui/material/DialogTitle';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import TableContainer from '@mui/material/TableContainer';
import TablePagination from '@mui/material/TablePagination';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import CircularProgress from '@mui/material/CircularProgress';
import FormControlLabel from '@mui/material/FormControlLabel';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import Autocomplete, { createFilterOptions } from '@mui/material/Autocomplete';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';

import { useRouter } from 'src/routes/hooks';

import { useEmployees } from 'src/hooks/useEmployees';

import { fNumber } from 'src/utils/format-number';
import {
    validatePhoneNumber,
    isDialCodeOnlyPhone,
    cleanPhoneForDisplay,
    normalizeIdentityField,
    UNIQUE_EMPLOYEE_FIELDS,
    normalizePhoneForStorage,
    validateIdentityFieldFormat,
    EMPLOYEE_IDENTITY_FIELD_LABELS,
} from 'src/utils/employee-validation';

import { COMMON_COLORS } from 'src/theme';
import { getDoctypeList } from 'src/api/leads';
import { uploadFile } from 'src/api/data-import';
import { getStates, getCities } from 'src/api/location';
import { DashboardContent } from 'src/layouts/dashboard';
import { getSkill, getBusTravelRoute, fetchBankAccounts } from 'src/api/masters';
import { getHRSettings, fetchFrappeList, getHRPermissions, getDocTypeMetadata, fetchSalaryComponents } from 'src/api/hr-management';
import { saveEmployeeFaceEmbedding, createLineRosterAssignment, clearEmployeeFaceEmbedding, fetchEffectiveLineForEmployee, deleteOrCancelLineRosterAssignment } from 'src/api/line-roster';
import { fetchEffectiveShiftForEmployee, createRosterAssignment as createShiftRosterAssignment, deleteOrCancelRosterAssignment as deleteOrCancelShiftRosterAssignment } from 'src/api/shift-roster';
import { getEmployee, renameEmployee, createEmployee, updateEmployee, deleteEmployee, getNextEmployeeId, checkEmployeeIdAvailable, checkEmployeeFieldAvailable, checkEmployeeFieldsAvailable } from 'src/api/employees';

import { Label } from 'src/components/label';
import { Iconify } from 'src/components/iconify';
import { Scrollbar } from 'src/components/scrollbar';
import { EmptyContent } from 'src/components/empty-content';
import { ConfirmDialog } from 'src/components/confirm-dialog';

import { useAuth } from 'src/auth/auth-context';

import { TableNoData } from '../../lead/table-no-data';
import { EmployeeTableRow } from '../employee-table-row';
import { TableEmptyRows } from '../../lead/table-empty-rows';
import { ShiftDialog } from '../../master/shift/shift-dialog';
import { SkillDialog } from '../../master/skill/skill-dialog';
import { EmployeeImportDialog } from '../employee-import-dialog';
import EmployeeTableFiltersDrawer from '../employee-table-filters-drawer';
import { QualificationCreateDialog } from '../qualification-create-dialog';
import { LineOrderDialog } from '../../master/line-order/line-order-dialog';
import { DepartmentDialog } from '../../master/department/department-dialog';
import { LineStatusDialog } from '../../master/line-status/line-status-dialog';
import { BloodGroupDialog } from '../../master/blood-group/blood-group-dialog';
import { DesignationDialog } from '../../master/designation/designation-dialog';
import { EmployeeFaceEnrollmentDialog } from '../employee-face-enrollment-dialog';
import { BankAccountDialog } from '../../master/bank-account/bank-account-dialog';
import { EmployeeTypeDialog } from '../../master/employee-type/employee-type-dialog';
import { EmployeeLineChangeConfirmDialog } from '../employee-line-change-confirm-dialog';
import { EmployeeShiftChangeConfirmDialog } from '../employee-shift-change-confirm-dialog';
import { SalaryComponentFormDialog } from '../../salary-slips/salary-component-form-dialog';
import { BusTravelRouteDialog } from '../../master/bus-travel-route/bus-travel-route-dialog';
// ----------------------------------------------------------------------

const filter = createFilterOptions<any>();
import { LeadTableHead as EmployeeTableHead } from '../../lead/lead-table-head';
import { EmployeeDetailsDialog } from '../../report/employee/employee-details-dialog';
import { LeadTableToolbar as EmployeeTableToolbar } from '../../lead/lead-table-toolbar';

// ----------------------------------------------------------------------

const SalaryRow = memo(({
    index,
    type,
    row,
    componentOptions,
    hrSettings,
    onRowChange,
    onRowRemove,
    hasError,
    onCreateComponent,
}: {
    index: number;
    type: 'Earning' | 'Deduction';
    row: any;
    componentOptions: string[];
    hrSettings: any;
    onRowChange: (index: number, type: 'Earning' | 'Deduction', field: string, value: any) => void;
    onRowRemove: (index: number, type: 'Earning' | 'Deduction') => void;
    hasError: boolean;
    onCreateComponent?: (type: 'Earning' | 'Deduction', index: number, initialName?: string) => void;
}) => {
    const amountInputRef = useRef<HTMLInputElement>(null);

    return (
        <TableRow
            sx={{
                '&:hover': { bgcolor: (theme) => alpha(theme.palette.primary.main, 0.02) },
                borderBottom: (theme) => `1px solid ${alpha(theme.palette.grey[500], 0.1)}`
            }}
        >
            <TableCell sx={{ py: 1 }}>
                <Autocomplete
                    fullWidth
                    size="small"
                    options={componentOptions}
                    value={row.component_name || ''}
                    filterOptions={(options, params) => {
                        const filtered = filter(options, params);
                        const { inputValue } = params;
                        const isExisting = options.some(
                            (opt: any) => (typeof opt === 'string' ? opt : opt?.component_name || '').toLowerCase().trim() === inputValue.toLowerCase().trim()
                        );
                        if (inputValue.trim() !== '' && !isExisting) {
                            filtered.push(`__CREATE_NEW__:${inputValue.trim()}`);
                        } else {
                            filtered.push('__CREATE_NEW__:');
                        }
                        return filtered;
                    }}
                    getOptionLabel={(option) => {
                        if (typeof option === 'string') {
                            if (option.startsWith('__CREATE_NEW__:')) {
                                const val = option.replace('__CREATE_NEW__:', '');
                                return val ? `+ Create Component "${val}"` : '+ Create New Component';
                            }
                            return option;
                        }
                        return '';
                    }}
                    onChange={(e, newValue) => {
                        if (typeof newValue === 'string' && newValue.startsWith('__CREATE_NEW__:')) {
                            const inputVal = newValue.replace('__CREATE_NEW__:', '');
                            if (onCreateComponent) {
                                onCreateComponent(type, index, inputVal);
                            }
                            return;
                        }
                        onRowChange(index, type, 'component_name', newValue || '');
                    }}
                    renderOption={(props, option) => {
                        const { key, ...otherProps } = props;
                        const isCreate = typeof option === 'string' && option.startsWith('__CREATE_NEW__:');
                        if (isCreate) {
                            const val = option.replace('__CREATE_NEW__:', '');
                            return (
                                <Box
                                    key={key || 'create-component-option'}
                                    component="li"
                                    {...otherProps}
                                    sx={{
                                        color: 'primary.main',
                                        fontWeight: 700,
                                        bgcolor: (theme) => alpha(theme.palette.primary.main, 0.08),
                                        borderTop: (theme) => `1px dashed ${alpha(theme.palette.primary.main, 0.3)}`,
                                        py: 1,
                                        px: 1.5,
                                        mt: 0.5,
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: 1,
                                        cursor: 'pointer',
                                        '&:hover': {
                                            bgcolor: (theme) => alpha(theme.palette.primary.main, 0.16),
                                        },
                                    }}
                                >
                                    <Iconify icon="solar:add-circle-bold" width={20} />
                                    <Typography variant="subtitle2" sx={{ fontWeight: 700, fontSize: '0.85rem' }}>
                                        {val ? `Create Component "${val}"` : 'Create New Component'}
                                    </Typography>
                                </Box>
                            );
                        }
                        return (
                            <Box key={key || (typeof option === 'string' ? option : 'option')} component="li" {...otherProps} sx={{ typography: 'body2' }}>
                                {typeof option === 'string' ? option : ''}
                            </Box>
                        );
                    }}
                    renderInput={(params) => (
                        <TextField
                            {...params}
                            variant="standard"
                            placeholder="Select Component"
                            error={!row.component_name && hasError}
                            InputProps={{
                                ...params.InputProps,
                                disableUnderline: true,
                                sx: {
                                    typography: 'body2',
                                    fontWeight: 500,
                                    color: !row.component_name ? 'error.main' : 'inherit'
                                }
                            }}
                        />
                    )}
                />
            </TableCell>
            <TableCell
                align="right"
                onClick={() => amountInputRef.current?.focus()}
                sx={{ py: 1, px: 2, cursor: 'text' }}
            >
                <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
                    <Stack direction="row" alignItems="center" spacing={0.5} sx={{ width: 140 }}>
                        <Typography
                            variant="body2"
                            sx={{
                                color: 'text.primary',
                                fontWeight: 600,
                                fontFamily: "Arial, 'sans-serif'",
                                userSelect: 'none',
                                flexShrink: 0,
                            }}
                        >
                            {hrSettings.currency_symbol}
                        </Typography>
                        <TextField
                            fullWidth
                            size="small"
                            type="number"
                            variant="standard"
                            inputRef={amountInputRef}
                            value={row.amount === 0 || row.amount === '0' || row.amount === undefined || row.amount === null ? '' : row.amount}
                            placeholder="0"
                            onChange={(e) => {
                                const cleaned = e.target.value.replace(/^0+(?=\d)/, '');
                                onRowChange(index, type, 'amount', cleaned === '' ? 0 : cleaned);
                            }}
                            onBlur={() => {
                                onRowChange(index, type, 'amount', parseFloat(String(row.amount || 0)) || 0);
                            }}
                            inputProps={{ min: 0, step: 'any', sx: { textAlign: 'right', typography: 'body2', fontWeight: 600, p: 0 } }}
                            InputProps={{ disableUnderline: true }}
                        />
                    </Stack>
                </Box>
            </TableCell>
            <TableCell align="center" sx={{ py: 1 }}>
                <IconButton
                    size="small"
                    onClick={() => onRowRemove(index, type)}
                    sx={{ color: 'text.disabled', '&:hover': { color: 'error.main' } }}
                >
                    <Iconify icon="solar:trash-bin-trash-bold" width={18} />
                </IconButton>
            </TableCell>
        </TableRow>
    );
});

SalaryRow.displayName = 'SalaryRow';

// ----------------------------------------------------------------------

export function EmployeeView() {
    const router = useRouter();
    const [page, setPage] = useState(0);
    const [rowsPerPage, setRowsPerPage] = useState(10);
    const [filterName, setFilterName] = useState('');
    const [order, setOrder] = useState<'asc' | 'desc'>('asc');
    const [orderBy, setOrderBy] = useState('name');
    const [selected, setSelected] = useState<string[]>([]);

    const { user } = useAuth();
    const hasCustomPerms = user?.permissions?.custom_permissions_assigned && user?.permissions?.actions?.employee;
    const canCreateEmployee = hasCustomPerms && user?.permissions?.actions?.employee ? !!user?.permissions?.actions?.employee?.create : true;
    const empActionPerms = user?.permissions?.actions?.employee_list || user?.permissions?.actions?.employee;
    const canImportEmployee = hasCustomPerms && empActionPerms ? !!empActionPerms.import : true;
    const [openImport, setOpenImport] = useState(false);

    // Department Create Dialog State
    const [openDepartmentCreate, setOpenDepartmentCreate] = useState(false);
    const [departmentSearch, setDepartmentSearch] = useState('');

    // Blood Group Create Dialog State
    const [openBloodGroupCreate, setOpenBloodGroupCreate] = useState(false);
    const [bloodGroupSearch, setBloodGroupSearch] = useState('');

    // Qualification Create Dialog State
    const [openQualificationCreate, setOpenQualificationCreate] = useState(false);
    const [qualificationSearch, setQualificationSearch] = useState('');

    // Designation Create Dialog State
    const [openDesignationCreate, setOpenDesignationCreate] = useState(false);
    const [designationSearch, setDesignationSearch] = useState('');

    // Line Order Create Dialog State
    const [openLineOrderCreate, setOpenLineOrderCreate] = useState(false);
    const [lineOrderSearch, setLineOrderSearch] = useState('');

    // Line Status Create Dialog State
    const [openLineStatusCreate, setOpenLineStatusCreate] = useState(false);
    const [lineStatusSearch, setLineStatusSearch] = useState('');

    // Shift Create Dialog State
    const [openShiftCreate, setOpenShiftCreate] = useState(false);
    const [shiftSearch, setShiftSearch] = useState('');

    // Bus Route Create Dialog State
    const [openBusRouteCreate, setOpenBusRouteCreate] = useState(false);
    const [busRouteSearch, setBusRouteSearch] = useState('');

    // Employee Type Create Dialog State
    const [openEmployeeTypeCreate, setOpenEmployeeTypeCreate] = useState(false);
    const [employeeTypeSearch, setEmployeeTypeSearch] = useState('');

    // Skill Create Dialog State
    const [openSkillCreate, setOpenSkillCreate] = useState(false);
    const [skillSearch, setSkillSearch] = useState('');

    // Bank Account Create Dialog State
    const [openBankAccountCreate, setOpenBankAccountCreate] = useState(false);
    const [bankAccountLoading, setBankAccountLoading] = useState(false);
    const bankAccountSearchTimerRef = useRef<NodeJS.Timeout | null>(null);

    // Salary Component Create Dialog State
    const [openSalaryComponentCreate, setOpenSalaryComponentCreate] = useState(false);
    const [salaryComponentType, setSalaryComponentType] = useState<'Earning' | 'Deduction'>('Earning');
    const [salaryComponentInitialName, setSalaryComponentInitialName] = useState('');
    const [salaryComponentTargetRow, setSalaryComponentTargetRow] = useState<{ type: 'Earning' | 'Deduction'; index: number } | null>(null);

    const [openCreate, setOpenCreate] = useState(false);
    const [creating, setCreating] = useState(false);
    const [currentEmployeeId, setCurrentEmployeeId] = useState<string | null>(null);
    const [openDetails, setOpenDetails] = useState(false);
    const [detailsId, setDetailsId] = useState<string | null>(null);
    const [userEmployeeMap, setUserEmployeeMap] = useState<Record<string, { employeeId: string; employeeName: string }>>({});

    // Line change confirmation dialog states
    const [originalEmployeeLine, setOriginalEmployeeLine] = useState('');
    const [openLineChangeConfirm, setOpenLineChangeConfirm] = useState(false);
    const [pendingEmployeeData, setPendingEmployeeData] = useState<any>(null);
    const [employeeLineHistory, setEmployeeLineHistory] = useState<any[]>([]);
    const [confirmLineLoading, setConfirmLineLoading] = useState(false);

    // Shift change confirmation dialog states
    const [originalEmployeeShift, setOriginalEmployeeShift] = useState('');
    const [openShiftChangeConfirm, setOpenShiftChangeConfirm] = useState(false);
    const [employeeShiftHistory, setEmployeeShiftHistory] = useState<any[]>([]);
    const [confirmShiftLoading, setConfirmShiftLoading] = useState(false);

    // Filter State
    const [filters, setFilters] = useState({
        department: 'all',
        employee_type: 'all',
        production_type: 'all',
        designation: 'all',
        skill: 'all',
        line: 'all',
        shift: 'all',
        status: 'all',
        country: '',
        state: '',
        city: '',
    });
    const [openFilters, setOpenFilters] = useState(false);

    // Hybrid Form state
    const [fieldMap, setFieldMap] = useState<Record<string, any>>({});
    const [formData, setFormData] = useState<Record<string, any>>({
        status: 'Active',
        ctc: 0,
        skip_probation: 0,
        country: 'India',
        weekly_off: 'Sunday',
    });
    const [fieldOptions, setFieldOptions] = useState<Record<string, any[]>>({});
    const [stateOptions, setStateOptions] = useState<string[]>([]);
    const [cityOptions, setCityOptions] = useState<string[]>([]);
    const [salaryComponents, setSalaryComponents] = useState<any[]>([]);
    const [serverAlert, setServerAlert] = useState<{ message: string, severity: 'success' | 'error' | 'warning' | 'info' }>({
        message: '',
        severity: 'info'
    });

    const [busRoutePoints, setBusRoutePoints] = useState<any[]>([]);
    const [loadingRoutePoints, setLoadingRoutePoints] = useState(false);

    const [skillLevels, setSkillLevels] = useState<any[]>([]);
    const [loadingSkillLevels, setLoadingSkillLevels] = useState(false);

    const loadSkillLevels = useCallback(async (skillName: string) => {
        if (!skillName) {
            setSkillLevels([]);
            return;
        }
        try {
            setLoadingSkillLevels(true);
            const skillDoc = await getSkill(skillName);
            setSkillLevels(skillDoc?.levels || []);
        } catch (err) {
            console.error('Failed to load skill levels:', err);
            setSkillLevels([]);
        } finally {
            setLoadingSkillLevels(false);
        }
    }, []);

    const loadBusRoutePoints = useCallback(async (routeName: string) => {
        if (!routeName) {
            setBusRoutePoints([]);
            return;
        }
        try {
            setLoadingRoutePoints(true);
            const routeDoc = await getBusTravelRoute(routeName);
            setBusRoutePoints(routeDoc?.points || []);
        } catch (err) {
            console.error('Failed to load bus route points:', err);
            setBusRoutePoints([]);
        } finally {
            setLoadingRoutePoints(false);
        }
    }, []);

    const loadBankAccounts = useCallback(async (query: string = '', preserveAccount?: string) => {
        try {
            setBankAccountLoading(true);
            const res = await fetchBankAccounts({
                page: 1,
                page_size: 50,
                fields: ['name', 'bank_account_name', 'account_number', 'status'],
                filters: [['Bank Account', 'status', '!=', 'Inactive']],
                search: query.trim() || undefined,
                orderBy: 'name',
                order: 'asc'
            });
            const accounts: any[] = res?.data || [];

            const targetAccount = preserveAccount !== undefined ? preserveAccount : formData.bank_account;
            if (targetAccount && !accounts.some((opt: any) => (typeof opt === 'string' ? opt : opt?.name) === targetAccount)) {
                try {
                    const singleRes = await getDoctypeList('Bank Account', ['name', 'bank_account_name', 'account_number'], { name: targetAccount });
                    if (singleRes && singleRes.length > 0) {
                        accounts.unshift(singleRes[0]);
                    }
                } catch (e) {
                    // ignore
                }
            }

            setFieldOptions(prev => ({
                ...prev,
                'bank_account': accounts
            }));
        } catch (err) {
            console.error('Failed to fetch bank accounts:', err);
        } finally {
            setBankAccountLoading(false);
        }
    }, [formData.bank_account]);


    const [hrSettings, setHRSettings] = useState<{ default_currency: string; currency_symbol: string; default_locale: string }>({
        default_currency: 'INR',
        currency_symbol: '₹',
        default_locale: 'en-IN'
    });

    // Alert & Dialog State
    const [confirmDelete, setConfirmDelete] = useState<{ open: boolean, id: string | null }>({ open: false, id: null });
    const [deleting, setDeleting] = useState<boolean>(false);
    const [snackbar, setSnackbar] = useState<{ open: boolean; message: string; severity: 'success' | 'error' | 'info' | 'warning' }>({
        open: false,
        message: '',
        severity: 'success',
    });
    const [uploading, setUploading] = useState(false);
    const [formErrors, setFormErrors] = useState<Record<string, string>>({});
    const [currentTab, setCurrentTab] = useState(0);

    // Face Enrollment Modal State
    const [enrollModal, setEnrollModal] = useState<{
        open: boolean;
        employeeId: string;
        employeeName: string;
        department?: string;
        designation?: string;
        currentPhoto?: string;
    }>({
        open: false,
        employeeId: '',
        employeeName: '',
        department: '',
        designation: '',
        currentPhoto: '',
    });

    // Permissions State
    const [permissions, setPermissions] = useState<{ read: boolean; write: boolean; delete: boolean }>({
        read: true,
        write: true,
        delete: true,
    });

    const { data, total, loading, refetch } = useEmployees(
        page + 1,
        rowsPerPage,
        filterName,
        orderBy,
        order,
        filters.department,
        filters.designation,
        filters.status,
        filters.country,
        filters.state,
        filters.city,
        null,
        null,
        undefined,
        filters.employee_type,
        filters.production_type,
        filters.skill,
        filters.line,
        filters.shift
    );

    const notFound = !data.length && !!filterName;
    const empty = !data.length && !filterName && !loading;

    useEffect(() => {
        getHRPermissions('Employee').then(setPermissions);
        getHRSettings().then(setHRSettings);
        fetchSalaryComponents().then(setSalaryComponents);

        getDocTypeMetadata('Employee').then((meta) => {
            // Create a lookup map for fields and pre-compile visibility functions
            const map: Record<string, any> = {};
            meta.fields.forEach((f: any) => {
                const field = { ...f };
                if (field.depends_on) {
                    let expr = field.depends_on;
                    if (expr.startsWith('eval:')) expr = expr.replace('eval:', '');
                    expr = expr.replace(/doc\./g, 'formData.');

                    try {
                        field._visibility_fn = new Function('formData', `try { return ${expr}; } catch(e) { return true; }`);
                    } catch (e) {
                        console.error(`Failed to compile depends_on for ${field.fieldname}`, e);
                        field._visibility_fn = () => true;
                    }
                }
                map[f.fieldname] = field;
            });
            setFieldMap(map);

            // Fetch Link options (excluding explicitly handled doctypes)
            meta.fields.forEach((field: any) => {
                if (
                    field.fieldtype === 'Link' &&
                    field.options &&
                    field.fieldname !== 'user' &&
                    field.fieldname !== 'department' &&
                    field.fieldname !== 'designation'
                ) {
                    getDoctypeList(field.options, ['name'])
                        .then((options) => {
                            setFieldOptions(prev => ({ ...prev, [field.fieldname]: options }));
                        })
                        .catch(console.error);
                }
            });

            // Explicitly fetch options for Department with status: 'Active'
            getDoctypeList('Department', ['name', 'department_name', 'status'], { status: 'Active' })
                .then((options) => {
                    setFieldOptions(prev => ({ ...prev, 'department': options }));
                })
                .catch(console.error);

            // Explicitly fetch options for Designation with status: 'Active'
            getDoctypeList('Designation', ['name', 'designation_name', 'status'], { status: 'Active' })
                .then((options) => {
                    setFieldOptions(prev => ({ ...prev, 'designation': options }));
                })
                .catch(console.error);

            // Explicitly fetch options for user (User Login Email) and build employee assignment map
            Promise.all([
                getDoctypeList('User', ['name', 'full_name', 'email'], { enabled: 1 }),
                getDoctypeList('Employee', ['name', 'employee_name', 'user'])
            ]).then(([users, employees]) => {
                const userAssignedMap: Record<string, { employeeId: string; employeeName: string }> = {};
                (employees || []).forEach((emp: any) => {
                    if (emp.user && String(emp.user).trim()) {
                        userAssignedMap[String(emp.user).trim()] = {
                            employeeId: emp.name,
                            employeeName: emp.employee_name || emp.name,
                        };
                    }
                });
                setUserEmployeeMap(userAssignedMap);
                setFieldOptions(prev => ({ ...prev, 'user': users }));
            }).catch(console.error);

            // Explicitly fetch initial 50 rich options for bank_account
            loadBankAccounts('');

            // Explicitly fetch options for blood_group
            getDoctypeList('Blood Group', ['name', 'blood_group'])
                .then((options) => {
                    setFieldOptions(prev => ({ ...prev, 'blood_group': options }));
                })
                .catch(console.error);

            // Explicitly fetch options for qualification
            getDoctypeList('Qualification', ['name', 'qualification'])
                .then((options) => {
                    setFieldOptions(prev => ({ ...prev, 'qualification': options }));
                })
                .catch(console.error);

            // Explicitly fetch options for line_order (Active only)
            getDoctypeList('Line Order', ['name', 'line_name', 'status'], { status: 'Active' })
                .then((options) => {
                    setFieldOptions(prev => ({ ...prev, 'line_order': options }));
                })
                .catch(console.error);

            // Explicitly fetch options for line_status (Active only)
            getDoctypeList('Line Status', ['name', 'line_status_name', 'status'], { status: 'Active' })
                .then((options) => {
                    setFieldOptions(prev => ({ ...prev, 'line_status': options }));
                })
                .catch(console.error);

            // Explicitly fetch options for shift (Active only)
            getDoctypeList('Shift', ['name', 'shift_name', 'status'], { status: 'Active' })
                .then((options) => {
                    setFieldOptions(prev => ({ ...prev, 'shift': options }));
                })
                .catch(console.error);

            // Explicitly fetch options for bus_travel_route (Active only)
            getDoctypeList('Bus Travel Route', ['name', 'route_name', 'status'], { status: 'Active' })
                .then((options) => {
                    setFieldOptions(prev => ({ ...prev, 'bus_travel_route': options }));
                })
                .catch(console.error);

            // Explicitly fetch options for employee_type
            getDoctypeList('Employee Type', ['name', 'employee_type', 'category_type'])
                .then((options) => {
                    setFieldOptions(prev => ({ ...prev, 'employee_type': options }));
                })
                .catch(console.error);

            // Explicitly fetch options for skill (Active only: is_active = 1)
            getDoctypeList('Skill', ['name', 'skill_name', 'is_active'], { is_active: 1 })
                .then((options) => {
                    setFieldOptions(prev => ({ ...prev, 'skill': options }));
                })
                .catch(console.error);
        }).catch(console.error);
    }, []);

    // Memoized component lists to avoid filtering during render
    const earningComponents = useMemo(() =>
        salaryComponents.filter(c => c.type === 'Earning').map(c => c.component_name),
        [salaryComponents]);

    const deductionComponents = useMemo(() =>
        salaryComponents.filter(c => c.type === 'Deduction').map(c => c.component_name),
        [salaryComponents]);

    // Memoized totals calculation
    const totals = useMemo(() => {
        const earnings = formData.earnings || [];
        const deductions = formData.deductions || [];

        const total_earnings = earnings.reduce((sum: number, item: any) => sum + (parseFloat(item.amount) || 0), 0);
        const total_deductions = deductions.reduce((sum: number, item: any) => sum + (parseFloat(item.amount) || 0), 0);

        return {
            total_earnings,
            total_deductions,
            net_salary: total_earnings - total_deductions
        };
    }, [formData.earnings, formData.deductions]);


    // Integrated into handleInputChange for performance and consistency

    const cleanPhoneNumber = (val: string) => {
        if (!val) return '';
        if (val.includes('-') || (val.startsWith('+') && !val.includes(' '))) {
            return cleanPhoneForDisplay(val);
        }
        return val;
    };

    const handlePhoneChange = (fieldname: string, newValue: string, _info?: MuiTelInputInfo) => {
        setFormData((prev) => ({ ...prev, [fieldname]: newValue }));
        if (formErrors[fieldname]) {
            setFormErrors((prev) => ({ ...prev, [fieldname]: '' }));
        }
    };

    const handlePhoneBlur = async (fieldname: 'phone' | 'office_phone_number', info?: MuiTelInputInfo) => {
        const label = EMPLOYEE_IDENTITY_FIELD_LABELS[fieldname] || 'Phone Number';
        const rawVal = String(formData[fieldname] || '');

        if (isDialCodeOnlyPhone(rawVal)) {
            setFormData((prev) => ({ ...prev, [fieldname]: '' }));
            setFormErrors((prev) => {
                if (!prev[fieldname]) return prev;
                const next = { ...prev };
                delete next[fieldname];
                return next;
            });
            return;
        }

        const formatErr = validatePhoneNumber(rawVal, label, { info });
        if (formatErr) {
            setFormErrors((prev) => ({ ...prev, [fieldname]: formatErr }));
            return;
        }

        if (fieldname === 'phone') {
            const normalized = normalizePhoneForStorage(rawVal);
            const check = await checkEmployeeFieldAvailable('phone', normalized, currentEmployeeId);
            if (!check.valid || !check.available) {
                setFormErrors((prev) => ({ ...prev, phone: check.message }));
            }
        }
    };

    const handleIdentityFieldBlur = async (fieldname: string) => {
        const rawVal = formData[fieldname];
        const normalized = normalizeIdentityField(fieldname, rawVal);

        if (rawVal !== normalized) {
            setFormData((prev) => ({ ...prev, [fieldname]: normalized }));
        }

        if (!normalized) {
            setFormErrors((prev) => {
                if (!prev[fieldname]) return prev;
                const next = { ...prev };
                delete next[fieldname];
                return next;
            });
            return;
        }

        const formatErr = validateIdentityFieldFormat(fieldname, normalized);
        if (formatErr) {
            setFormErrors((prev) => ({ ...prev, [fieldname]: formatErr }));
            return;
        }

        const check = await checkEmployeeFieldAvailable(fieldname, normalized, currentEmployeeId);
        if (!check.valid || !check.available) {
            setFormErrors((prev) => ({ ...prev, [fieldname]: check.message }));
        } else {
            setFormErrors((prev) => {
                if (!prev[fieldname]) return prev;
                const next = { ...prev };
                delete next[fieldname];
                return next;
            });
        }
    };

    const handleInputChange = async (fieldname: string, value: any) => {
        let finalValue = value;
        if (fieldname === 'pan_number' && typeof finalValue === 'string') {
            finalValue = finalValue.toUpperCase();
        }

        if (fieldname === 'bus_travel_route') {
            setFormData(prev => ({
                ...prev,
                bus_travel_route: finalValue,
                bus_route_point: ''
            }));
            if (finalValue) {
                loadBusRoutePoints(finalValue);
            } else {
                setBusRoutePoints([]);
            }
            return;
        }

        if (fieldname === 'skill') {
            setFormData(prev => ({
                ...prev,
                skill: finalValue,
                skill_level: ''
            }));
            if (finalValue) {
                loadSkillLevels(finalValue);
            } else {
                setSkillLevels([]);
            }
            return;
        }

        setFormData(prev => {
            const next = { ...prev, [fieldname]: finalValue };
            if (fieldname === 'status' && finalValue === 'Active') {
                next.date_of_leaving = '';
            }
            if (fieldname === 'line_order' && !finalValue) {
                next.line_status = '';
            }
            if (fieldname === 'employee_type' || fieldname === 'department') {
                const isSec = String(next.employee_type || '').toLowerCase().includes('security') || String(next.department || '').toLowerCase().includes('security');
                if (!isSec) {
                    next.weekly_off = 'Sunday';
                }
            }
            return next;
        });

        // Clear error when typing
        if (formErrors[fieldname]) {
            setFormErrors(prev => ({ ...prev, [fieldname]: '' }));
        }

        // Handle country change - fetch states
        if (fieldname === 'country' && finalValue) {
            const states = await getStates(finalValue);
            setStateOptions(['', ...states, 'Others']);
            // Reset state and city when country changes
            setFormData(prev => ({ ...prev, state: '', city: '' }));
            setCityOptions([]);
        }

        // Handle state change - fetch cities
        if (fieldname === 'state' && finalValue && formData.country) {
            if (finalValue === 'Others') {
                setCityOptions(['Others']);
            } else {
                const cities = await getCities(formData.country, finalValue);
                setCityOptions(['', ...cities, 'Others']);
            }
            // Reset city when state changes
            setFormData(prev => ({ ...prev, city: '' }));
        }
    };

    const handleAddSalaryRow = (type: 'Earning' | 'Deduction') => {
        const field = type === 'Earning' ? 'earnings' : 'deductions';
        const newRow = { component_name: '', amount: 0, type };

        setFormData(prev => {
            const currentRows = prev[field] || [];
            return {
                ...prev,
                [field]: [...currentRows, newRow]
            };
        });
    };

    const handleRemoveSalaryRow = (index: number, type: 'Earning' | 'Deduction') => {
        const field = type === 'Earning' ? 'earnings' : 'deductions';
        setFormData(prev => {
            const currentRows = [...(prev[field] || [])];
            currentRows.splice(index, 1);
            return {
                ...prev,
                [field]: currentRows
            };
        });
    };

    const handleSalaryRowChange = useCallback((index: number, type: 'Earning' | 'Deduction', field: string, value: any) => {
        const dataField = type === 'Earning' ? 'earnings' : 'deductions';
        setFormData(prev => {
            const currentRows = [...(prev[dataField] || [])];
            let updatedRow = { ...currentRows[index], [field]: value };

            if (field === 'component_name' && value) {
                const compObj = salaryComponents.find((c: any) => (c.component_name || c.name) === value);
                if (compObj) {
                    const staticAmt = parseFloat(compObj.static_amount) || 0;
                    updatedRow = {
                        ...updatedRow,
                        component_name: value,
                        amount: staticAmt > 0 ? staticAmt : (updatedRow.amount || 0),
                        percentage: compObj.percentage,
                        percentage_basis: compObj.percentage_basis,
                        selected_components: compObj.selected_components,
                    };
                }
            }

            currentRows[index] = updatedRow;
            return {
                ...prev,
                [dataField]: currentRows
            };
        });

        // Clear component error when typing
        if (formErrors.salary_components) {
            setFormErrors(prev => ({ ...prev, salary_components: '' }));
        }
    }, [formErrors.salary_components, salaryComponents]);

    const handleOpenCreateSalaryComponent = useCallback((type: 'Earning' | 'Deduction', index?: number, initialName: string = '') => {
        setSalaryComponentType(type);
        setSalaryComponentInitialName(initialName);
        if (index !== undefined) {
            setSalaryComponentTargetRow({ type, index });
        } else {
            setSalaryComponentTargetRow(null);
        }
        setOpenSalaryComponentCreate(true);
    }, []);

    const handleSalaryComponentCreated = useCallback(async (newComponent: any) => {
        try {
            const allComps = await fetchSalaryComponents();
            setSalaryComponents(allComps);

            if (newComponent?.component_name && salaryComponentTargetRow) {
                handleSalaryRowChange(
                    salaryComponentTargetRow.index,
                    salaryComponentTargetRow.type,
                    'component_name',
                    newComponent.component_name
                );
                if (newComponent.static_amount) {
                    handleSalaryRowChange(
                        salaryComponentTargetRow.index,
                        salaryComponentTargetRow.type,
                        'amount',
                        newComponent.static_amount
                    );
                }
            }
            setSnackbar({ open: true, message: `Salary Component "${newComponent?.component_name || ''}" created successfully`, severity: 'success' });
        } catch (err) {
            console.error('Failed to reload salary components:', err);
        } finally {
            setOpenSalaryComponentCreate(false);
            setSalaryComponentTargetRow(null);
        }
    }, [handleSalaryRowChange, salaryComponentTargetRow]);


    const handleDefaultSplitting = async () => {
        const ctcValue = parseFloat(formData.ctc) || 0;
        if (ctcValue <= 0) {
            setSnackbar({ open: true, message: 'Please enter a valid CTC amount first', severity: 'warning' });
            return;
        }

        try {
            const defaults = salaryComponents.filter(comp => comp.is_default);

            if (defaults.length === 0) {
                setSnackbar({ open: true, message: 'No default salary components found. Please configure them in Masters.', severity: 'warning' });
                return;
            }

            const defaultEarnings = defaults.filter(comp => comp.type === 'Earning');
            const defaultDeductions = defaults.filter(comp => comp.type === 'Deduction');

            const fullBasisEarnings = defaultEarnings.filter(comp => (comp.percentage_basis || 'Full (Total Gross / CTC)') === 'Full (Total Gross / CTC)');
            const totalEarningPercent = fullBasisEarnings.reduce((sum, comp) => sum + (parseFloat(comp.percentage) || 0), 0);

            if (totalEarningPercent !== 100 && fullBasisEarnings.length > 0) {
                setSnackbar({
                    open: true,
                    message: `Invalid configuration: Total Default Earning percentage must be exactly 100%. (Current total: ${totalEarningPercent.toFixed(2)}%)`,
                    severity: 'error'
                });
                return;
            }

            const earnings: any[] = defaultEarnings.map((comp: any) => {
                const pct = parseFloat(comp.percentage) || 0;
                const amount = pct > 0 ? Math.round(((ctcValue * pct) / 100) * 100) / 100 : (parseFloat(comp.static_amount) || 0);
                return {
                    component_name: comp.component_name,
                    amount,
                    type: comp.type,
                    percentage: comp.percentage,
                    percentage_basis: comp.percentage_basis,
                    selected_components: comp.selected_components,
                };
            });

            const deductions: any[] = defaultDeductions.map((comp: any) => {
                const pct = parseFloat(comp.percentage) || 0;
                const amount = pct > 0 ? Math.round(((ctcValue * pct) / 100) * 100) / 100 : (parseFloat(comp.static_amount) || 0);
                return {
                    component_name: comp.component_name,
                    amount,
                    type: comp.type,
                    percentage: comp.percentage,
                    percentage_basis: comp.percentage_basis,
                    selected_components: comp.selected_components,
                };
            });

            setFormData(prev => ({
                ...prev,
                earnings,
                deductions
            }));

            setSnackbar({ open: true, message: 'Default splitting applied successfully', severity: 'success' });
        } catch (error) {
            console.error('Failed to apply default splitting:', error);
            setSnackbar({ open: true, message: 'Failed to apply splitting', severity: 'error' });
        }
    };

    const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>, fieldname: string) => {
        const file = event.target.files?.[0];
        event.target.value = '';
        if (!file) return;

        const fileNameLower = file.name.toLowerCase();
        const fileTypeLower = (file.type || '').toLowerCase();
        const allowedImageExts = ['.png', '.jpg', '.jpeg'];
        const allowedMimeTypes = ['image/png', 'image/jpeg', 'image/jpg'];
        const isImage =
            allowedImageExts.some((ext) => fileNameLower.endsWith(ext)) &&
            (!fileTypeLower || allowedMimeTypes.includes(fileTypeLower));

        if (!isImage) {
            setSnackbar({
                open: true,
                message: 'Only JPG and PNG images (.jpg, .jpeg, .png) are allowed for Profile Picture.',
                severity: 'error',
            });
            return;
        }

        const MAX_FILE_SIZE = 5 * 1024 * 1024;
        if (file.size > MAX_FILE_SIZE) {
            setSnackbar({
                open: true,
                message: 'Profile Picture size exceeds 5MB limit. Please upload an image smaller than 5MB.',
                severity: 'error',
            });
            return;
        }

        try {
            setUploading(true);
            const uploaded = await uploadFile(file, 'Employee', currentEmployeeId || 'new', fieldname);
            handleInputChange(fieldname, uploaded.file_url);
            setSnackbar({ open: true, message: 'Image uploaded successfully', severity: 'success' });
            if (formErrors[fieldname]) {
                setFormErrors(prev => ({ ...prev, [fieldname]: '' }));
            }
        } catch (error: any) {
            console.error('Upload failed:', error);
            setSnackbar({ open: true, message: error.message || 'Upload failed', severity: 'error' });
        } finally {
            setUploading(false);
        }
    };
    const handleOpenCreate = async () => {
        setCurrentEmployeeId(null);
        let previewId = '';
        try {
            previewId = await getNextEmployeeId();
        } catch (e) {
            console.error('Failed to load next employee ID preview:', e);
        }
        setFormData({
            status: 'Active',
            ctc: 0,
            skip_probation: 0,
            country: 'India',
            weekly_off: 'Sunday',
            documents: [],
            name: previewId,
            employee_id: previewId,
        });
        setBusRoutePoints([]);
        setFormErrors({});
        loadBankAccounts('');
        getDoctypeList('Skill', ['name', 'skill_name', 'is_active'], { is_active: 1 })
            .then((options) => setFieldOptions(prev => ({ ...prev, skill: options })))
            .catch(console.error);
        getDoctypeList('Bus Travel Route', ['name', 'route_name', 'status'], { status: 'Active' })
            .then((options) => setFieldOptions(prev => ({ ...prev, bus_travel_route: options })))
            .catch(console.error);
        setOpenCreate(true);
        setCurrentTab(0);

        // Load states for India by default
        const states = await getStates('India');
        setStateOptions(['', ...states, 'Others']);
    };

    const handleCloseCreate = () => {
        setOpenCreate(false);
        setFormErrors({});
        setCurrentEmployeeId(null);
        setFormData({ status: 'Active', ctc: 0, skip_probation: 0, country: 'India', weekly_off: 'Sunday', documents: [] });
        setBusRoutePoints([]);
        setServerAlert({ message: '', severity: 'info' });
        setStateOptions([]);
        setCityOptions([]);
        setCurrentTab(0);
        setOriginalEmployeeLine('');
        setOpenLineChangeConfirm(false);
        setPendingEmployeeData(null);
        setEmployeeLineHistory([]);
        setOriginalEmployeeShift('');
        setOpenShiftChangeConfirm(false);
        setEmployeeShiftHistory([]);
    };


    const handleOpenDetails = (id: string) => {
        router.push(`/employee/${id}/view`);
    };

    const handleCloseDetails = () => {
        setOpenDetails(false);
        setDetailsId(null);
    };

    const handleCloseSnackbar = () => {
        setSnackbar((prev) => ({ ...prev, open: false }));
    };

    const handleDeleteClick = (id: string) => {
        setConfirmDelete({ open: true, id });
    };

    const handleConfirmDelete = async () => {
        if (!confirmDelete.id) return;
        try {
            setDeleting(true);
            await deleteEmployee(confirmDelete.id);
            setSnackbar({ open: true, message: 'Employee deleted successfully', severity: 'success' });
            setConfirmDelete({ open: false, id: null });
            await refetch();
        } catch (e: any) {
            console.error('Delete employee error:', e);
            const rawMsg = (e?.message || '').trim();
            const displayMessage = rawMsg
                ? (rawMsg.toLowerCase().startsWith('failed to delete') ? rawMsg : `Failed to delete employee: ${rawMsg}`)
                : 'Failed to delete employee';
            setSnackbar({ open: true, message: displayMessage, severity: 'error' });
        } finally {
            setDeleting(false);
            setConfirmDelete({ open: false, id: null });
        }
    };



    const handleSelectAllRows = (checked: boolean) => {
        if (checked) {
            const newSelected = data.map((n) => n.name);
            setSelected(newSelected);
            return;
        }
        setSelected([]);
    };

    const handleSelectRow = (id: string) => {
        const selectedIndex = selected.indexOf(id);
        let newSelected: string[] = [];

        if (selectedIndex === -1) {
            newSelected = newSelected.concat(selected, id);
        } else if (selectedIndex === 0) {
            newSelected = newSelected.concat(selected.slice(1));
        } else if (selectedIndex === selected.length - 1) {
            newSelected = newSelected.concat(selected.slice(0, -1));
        } else if (selectedIndex > 0) {
            newSelected = newSelected.concat(
                selected.slice(0, selectedIndex),
                selected.slice(selectedIndex + 1)
            );
        }
        setSelected(newSelected);
    };

    const handleFilters = (update: any) => {
        setFilters((prev) => ({ ...prev, ...update }));
        setPage(0);
    };

    const handleResetFilters = () => {
        setFilterName('');
        setFilters({
            department: 'all',
            employee_type: 'all',
            production_type: 'all',
            designation: 'all',
            skill: 'all',
            line: 'all',
            shift: 'all',
            status: 'all',
            country: '',
            state: '',
            city: '',
        });
        setPage(0);
    };

    const activeFilterCount =
        (filterName ? 1 : 0) +
        (filters.department !== 'all' ? 1 : 0) +
        (filters.employee_type !== 'all' ? 1 : 0) +
        (filters.production_type !== 'all' ? 1 : 0) +
        (filters.designation !== 'all' ? 1 : 0) +
        (filters.skill !== 'all' ? 1 : 0) +
        (filters.line !== 'all' ? 1 : 0) +
        (filters.shift !== 'all' ? 1 : 0) +
        (filters.status !== 'all' ? 1 : 0) +
        (filters.country !== '' ? 1 : 0) +
        (filters.state !== '' ? 1 : 0) +
        (filters.city !== '' ? 1 : 0);

    const canReset = !!filterName || filters.department !== 'all' || filters.employee_type !== 'all' || filters.production_type !== 'all' || filters.designation !== 'all' || filters.skill !== 'all' || filters.line !== 'all' || filters.shift !== 'all' || filters.status !== 'all' || filters.country !== '' || filters.state !== '' || filters.city !== '';

    const handleBulkDelete = async () => {
        try {
            await Promise.all(selected.map((id) => deleteEmployee(id)));
            setSnackbar({ open: true, message: `${selected.length} employees deleted successfully`, severity: 'success' });
            setSelected([]);
            await refetch();
        } catch (e: any) {
            setSnackbar({ open: true, message: e.message || 'Error during bulk delete', severity: 'error' });
        }
    };

    const focusValidationField = (fieldname?: string, targetTab?: number) => {
        if (targetTab !== undefined) {
            setCurrentTab(targetTab);
        }
        if (!fieldname) return;

        window.setTimeout(() => {
            const container =
                (document.querySelector(`[data-field="${fieldname}"]`) as HTMLElement | null) ||
                (document.querySelector(`[name="${fieldname}"]`) as HTMLElement | null);
            if (!container) return;

            container.scrollIntoView({ behavior: 'smooth', block: 'center' });

            const focusTarget =
                (container.matches('input, select, textarea') ? container : null) ||
                (container.querySelector(
                    '[role="spinbutton"], input:not([type="hidden"]):not([disabled]), textarea:not([disabled]), select:not([disabled]), [role="combobox"], [tabindex="0"]'
                ) as HTMLElement | null);

            focusTarget?.focus({ preventScroll: true });
        }, 180);
    };

    const validateForm = (): { isValid: boolean; firstErrorField?: string; firstErrorMessage?: string; errorTab?: number } => {
        const errors: Record<string, string> = {};
        let errorTab = 0;

        if (!(formData.name || formData.employee_id || '').trim()) {
            errors.employee_id = 'Employee ID is required';
        }

        const requiredFields = [
            { name: 'employee_name', label: 'Employee Name' },
            { name: 'employee_type', label: 'Employee Type' },
            { name: 'date_of_joining', label: 'Joining Date' },
            { name: 'status', label: 'Status' }
        ];

        requiredFields.forEach(field => {
            const value = formData[field.name];
            if (!value) {
                errors[field.name] = `${field.label} is required`;
            }
        });

        if (formData.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
            errors.email = 'Invalid email format';
        }

        if (formData.personal_email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.personal_email)) {
            errors.personal_email = 'Invalid email format';
        }

        const personalPhoneErr = validatePhoneNumber(
            formData.phone,
            EMPLOYEE_IDENTITY_FIELD_LABELS.phone
        );
        if (personalPhoneErr) {
            errors.phone = personalPhoneErr;
        }

        const officePhoneErr = validatePhoneNumber(
            formData.office_phone_number,
            EMPLOYEE_IDENTITY_FIELD_LABELS.office_phone_number
        );
        if (officePhoneErr) {
            errors.office_phone_number = officePhoneErr;
        }

        for (const idField of ['aadhar_number', 'pan_number', 'uan_number', 'esi_no', 'pf_number'] as const) {
            const idErr = validateIdentityFieldFormat(idField, formData[idField]);
            if (idErr) {
                errors[idField] = idErr;
            }
        }

        if (formErrors.bank_account) {
            errors.bank_account = formErrors.bank_account;
        }

        if (formErrors.user) {
            errors.user = formErrors.user;
        }

        if (formData.bus_travel_route && !formData.bus_route_point) {
            errors.bus_route_point = 'Bus Route Point is required when Bus - Travel Route is selected';
        }

        if (formData.status === 'Inactive' || formData.status === 'Left') {
            if (!formData.date_of_leaving) {
                errors.date_of_leaving = `Date of Leaving (DOL) is required when status is ${formData.status}`;
            } else if (formData.date_of_joining && new Date(formData.date_of_leaving) < new Date(formData.date_of_joining)) {
                errors.date_of_leaving = 'Date of Leaving cannot be before Joining Date';
            }
        }

        // Check if any error in Tab 0
        if (Object.keys(errors).length > 0) {
            errorTab = 0;
        }

        // Salary Table Validation (Tab 1)
        const incompleteEarnings = (formData.earnings || []).some((row: any) => !row.component_name);
        const incompleteDeductions = (formData.deductions || []).some((row: any) => !row.component_name);

        if (incompleteEarnings || incompleteDeductions) {
            if (Object.keys(errors).length === 0) errorTab = 1;
            errors.salary_components = 'Please select a Component Name for all salary rows';
        }

        // Document Table Validation (Tab 2)
        const FORBIDDEN_DOC_EXTS = ['.mp3', '.wav', '.aac', '.m4a', '.ogg', '.wma', '.flac', '.mp4', '.mkv', '.avi', '.mov', '.flv', '.wmv', '.webm', '.gif'];
        const documents = formData.documents || [];
        for (let i = 0; i < documents.length; i++) {
            const doc = documents[i];
            if (!doc.title || (!doc.attachment && !doc.pendingFile)) {
                if (Object.keys(errors).length === 0) errorTab = 2;
                errors.documents = `Please complete Title and Attachment for all document rows (Row ${i + 1})`;
                break;
            }
            const file = doc.pendingFile;
            const attachName = (doc.attachment || '').split('?')[0].split('#')[0];
            const checkName = file?.name || attachName;
            const ext = checkName ? `.${checkName.split('.').pop()?.toLowerCase()}` : '';
            if (FORBIDDEN_DOC_EXTS.includes(ext) || file?.type?.startsWith('audio/') || file?.type?.startsWith('video/') || file?.type === 'image/gif') {
                if (Object.keys(errors).length === 0) errorTab = 2;
                errors.documents = `Audio, video, and GIF files are not allowed in Documents (Row ${i + 1}: ${checkName})`;
                break;
            }
        }

        setFormErrors(errors);

        const isValid = Object.keys(errors).length === 0;
        const firstErrorField = Object.keys(errors)[0];
        const firstErrorMessage = errors[firstErrorField];

        return { isValid, firstErrorField, firstErrorMessage, errorTab };
    };

    const handleCreate = async () => {
        const validationResult = validateForm();
        if (!validationResult.isValid) {
            focusValidationField(validationResult.firstErrorField, validationResult.errorTab);

            const errorMessage = validationResult.firstErrorMessage || 'Please correct the errors in the form';
            setSnackbar({ open: true, message: errorMessage, severity: 'error' });
            return;
        }

        try {
            setCreating(true);
            setServerAlert({ message: '', severity: 'info' });

            const dataToSave: any = { ...formData, ...totals };
            if (dataToSave.employee_name) dataToSave.employee_name = dataToSave.employee_name.trim();
            if (dataToSave.employee_id) dataToSave.employee_id = dataToSave.employee_id.trim();
            if (dataToSave.email && dataToSave.email.trim()) {
                dataToSave.email = dataToSave.email.trim();
            } else {
                dataToSave.email = null;
            }
            if (dataToSave.personal_email) dataToSave.personal_email = dataToSave.personal_email.trim();

            dataToSave.phone = normalizePhoneForStorage(dataToSave.phone);
            dataToSave.office_phone_number = normalizePhoneForStorage(dataToSave.office_phone_number);

            for (const idField of UNIQUE_EMPLOYEE_FIELDS) {
                if (idField === 'phone') continue;
                dataToSave[idField] = normalizeIdentityField(idField, dataToSave[idField]);
            }

            // Server-side format & uniqueness verification before uploads, rename, or confirmation dialogs
            const fieldsToVerify: Record<string, string> = {};
            for (const field of UNIQUE_EMPLOYEE_FIELDS) {
                if (dataToSave[field]) {
                    fieldsToVerify[field] = dataToSave[field];
                }
            }
            if (dataToSave.office_phone_number) {
                fieldsToVerify.office_phone_number = dataToSave.office_phone_number;
            }

            if (Object.keys(fieldsToVerify).length > 0) {
                const uniqueCheck = await checkEmployeeFieldsAvailable(fieldsToVerify, currentEmployeeId);
                if (!uniqueCheck.valid) {
                    const nextErrors: Record<string, string> = {};
                    Object.entries(uniqueCheck.results || {}).forEach(([fname, res]) => {
                        if (!res.valid || !res.available) {
                            nextErrors[fname] = res.message;
                        }
                    });
                    const firstField = Object.keys(nextErrors)[0];
                    const firstMsg = nextErrors[firstField] || 'Please check duplicate or invalid fields';
                    setFormErrors((prev) => ({ ...prev, ...nextErrors }));
                    setServerAlert({ message: firstMsg, severity: 'error' });
                    setSnackbar({ open: true, message: firstMsg, severity: 'error' });
                    focusValidationField(firstField, 0);
                    setCreating(false);
                    return;
                }
            }

            // Handle pending document uploads
            const documents = [...(dataToSave.documents || [])];

            for (let i = 0; i < documents.length; i++) {
                if (documents[i].pendingFile) {
                    try {
                        const uploaded = await uploadFile(
                            documents[i].pendingFile,
                            'Employee',
                            currentEmployeeId || 'new',
                            'documents'
                        );
                        documents[i].attachment = uploaded.file_url;
                        delete documents[i].pendingFile;
                    } catch (uploadErr: any) {
                        console.error('File upload failed for row', i, uploadErr);
                        throw new Error(`Failed to upload ${documents[i].title || 'document'}: ${uploadErr.message}`);
                    }
                }
            }

            dataToSave.documents = documents;

            if (currentEmployeeId) {
                let targetId = currentEmployeeId;
                const newDocName = (formData.name || formData.employee_id || '').trim();

                if (!newDocName) {
                    setFormErrors(prev => ({ ...prev, employee_id: 'Employee ID is required' }));
                    setSnackbar({ open: true, message: 'Employee ID is required', severity: 'error' });
                    focusValidationField('employee_id', 0);
                    setCreating(false);
                    return;
                }

                // If user edited Employee ID (doc name), rename the document
                if (newDocName && newDocName !== currentEmployeeId) {
                    const check = await checkEmployeeIdAvailable(newDocName, currentEmployeeId);
                    if (!check.available) {
                        setFormErrors(prev => ({ ...prev, employee_id: check.message }));
                        setServerAlert({ message: check.message, severity: 'error' });
                        setSnackbar({ open: true, message: check.message, severity: 'error' });
                        focusValidationField('employee_id', 0);
                        setCreating(false);
                        return;
                    }

                    try {
                        const renamed = await renameEmployee(currentEmployeeId, newDocName);
                        targetId = renamed;
                        setCurrentEmployeeId(targetId);
                        dataToSave.name = targetId;
                        dataToSave.employee_id = targetId;
                    } catch (renameErr: any) {
                        const renameMsg = `Failed to rename Employee: ${renameErr.message || 'ID may already exist.'}`;
                        setFormErrors(prev => ({ ...prev, employee_id: renameErr.message || 'ID may already exist.' }));
                        setServerAlert({
                            message: renameMsg,
                            severity: 'error'
                        });
                        setSnackbar({ open: true, message: renameMsg, severity: 'error' });
                        focusValidationField('employee_id', 0);
                        setCreating(false);
                        return;
                    }
                } else {
                    dataToSave.employee_id = targetId;
                }

                // Check if shift was changed from default settings
                const defaultShift = (originalEmployeeShift || '').trim();
                const newShift = (formData.shift || '').trim();
                const shiftChanged = newShift !== defaultShift;

                // Check if line_order was changed from default settings
                const defaultLine = (originalEmployeeLine || '').trim();
                const newLine = (formData.line_order || '').trim();
                const lineChanged = newLine !== defaultLine;

                if (shiftChanged) {
                    setPendingEmployeeData(dataToSave);
                    setOpenShiftChangeConfirm(true);
                    setCreating(false);
                    return;
                }

                if (lineChanged) {
                    if (!newLine) {
                        dataToSave.line_order = null;
                        try {
                            const activeLineAssignments: any = await fetchFrappeList('Employee Line Roster', {
                                page: 1,
                                page_size: 20,
                                filters: [
                                    ['employee', '=', targetId],
                                    ['status', '=', 'Active'],
                                ],
                                fields: ['name'],
                            });
                            for (const assignment of activeLineAssignments?.data || []) {
                                await deleteOrCancelLineRosterAssignment(assignment.name, 'Line order cleared via Edit Employee', true);
                            }
                            setEmployeeLineHistory((prev) => prev.map((item) => item.status === 'Active' ? { ...item, status: 'Cancelled' } : item));
                        } catch (lineCancelErr) {
                            console.error('Failed to cancel active line roster assignments:', lineCancelErr);
                        }
                    } else {
                        setPendingEmployeeData(dataToSave);
                        setOpenLineChangeConfirm(true);
                        setCreating(false);
                        return;
                    }
                }

                // Commit pending face biometrics only when user clicks Update Employee
                if (dataToSave._faceBiometricsPendingClear) {
                    try {
                        const clearRes = await clearEmployeeFaceEmbedding(targetId);
                        if (clearRes?.modified) {
                            dataToSave.modified = clearRes.modified;
                        }
                    } catch (clearErr) {
                        console.error('Failed to clear biometrics:', clearErr);
                    }
                } else if (dataToSave._faceBiometricsPendingSave && dataToSave.face_descriptor) {
                    try {
                        const bioRes = await saveEmployeeFaceEmbedding({
                            employee: targetId,
                            face_descriptor: dataToSave.face_descriptor,
                            face_3d_landmarks: dataToSave.face_3d_landmarks,
                            face_image: dataToSave.face_enrolled_image,
                        });
                        if (bioRes?.face_enrolled_image) {
                            dataToSave.face_enrolled_image = bioRes.face_enrolled_image;
                        }
                        if (bioRes?.modified) {
                            dataToSave.modified = bioRes.modified;
                        }
                    } catch (bioErr) {
                        console.error('Failed to save face biometrics:', bioErr);
                    }
                }
                delete dataToSave._faceBiometricsPendingSave;
                delete dataToSave._faceBiometricsPendingClear;

                if (dataToSave.face_descriptor && typeof dataToSave.face_descriptor === 'object') {
                    dataToSave.face_descriptor = JSON.stringify(dataToSave.face_descriptor);
                }
                if (dataToSave.face_3d_landmarks && typeof dataToSave.face_3d_landmarks === 'object') {
                    dataToSave.face_3d_landmarks = JSON.stringify(dataToSave.face_3d_landmarks);
                }

                console.log("Saving Employee", dataToSave);
                await updateEmployee(targetId, dataToSave as any);
                handleCloseCreate();
                setSnackbar({
                    open: true,
                    message: newDocName && newDocName !== currentEmployeeId
                        ? `Employee renamed to ${targetId} and updated successfully`
                        : 'Employee updated successfully',
                    severity: 'success'
                });
            } else {
                const customId = (formData.name || formData.employee_id || '').trim();
                if (!customId) {
                    setFormErrors(prev => ({ ...prev, employee_id: 'Employee ID is required' }));
                    setSnackbar({ open: true, message: 'Employee ID is required', severity: 'error' });
                    focusValidationField('employee_id', 0);
                    setCreating(false);
                    return;
                }

                // Check uniqueness before creating
                const check = await checkEmployeeIdAvailable(customId);
                if (!check.available) {
                    setFormErrors(prev => ({ ...prev, employee_id: check.message }));
                    setServerAlert({ message: check.message, severity: 'error' });
                    setSnackbar({ open: true, message: check.message, severity: 'error' });
                    focusValidationField('employee_id', 0);
                    setCreating(false);
                    return;
                }

                const pendingFaceSave = Boolean(dataToSave._faceBiometricsPendingSave && dataToSave.face_descriptor);
                const pendingFacePayload = pendingFaceSave
                    ? {
                        face_descriptor: dataToSave.face_descriptor,
                        face_3d_landmarks: dataToSave.face_3d_landmarks,
                        face_image: dataToSave.face_enrolled_image,
                    }
                    : null;
                if (typeof dataToSave.face_enrolled_image === 'string' && dataToSave.face_enrolled_image.startsWith('data:image')) {
                    delete dataToSave.face_enrolled_image;
                }
                delete dataToSave._faceBiometricsPendingSave;
                delete dataToSave._faceBiometricsPendingClear;
                if (dataToSave.face_descriptor && typeof dataToSave.face_descriptor === 'object') {
                    dataToSave.face_descriptor = JSON.stringify(dataToSave.face_descriptor);
                }
                if (dataToSave.face_3d_landmarks && typeof dataToSave.face_3d_landmarks === 'object') {
                    dataToSave.face_3d_landmarks = JSON.stringify(dataToSave.face_3d_landmarks);
                }

                dataToSave.name = customId;
                dataToSave.employee_id = customId;
                await createEmployee(dataToSave as any);
                if (pendingFacePayload) {
                    try {
                        await saveEmployeeFaceEmbedding({
                            employee: customId,
                            ...pendingFacePayload,
                        });
                    } catch (bioErr) {
                        console.error('Failed to save face biometrics after create:', bioErr);
                    }
                }
                handleCloseCreate();
                setSnackbar({ open: true, message: 'Employee created successfully', severity: 'success' });
            }
            await refetch();

        } catch (err: any) {
            console.error(err);
            const msg = err.message || 'Error saving employee';
            const lower = msg.toLowerCase();
            const fieldErrorMatchers: Array<[string, string]> = [
                ['aadhar', 'aadhar_number'],
                ['pan number', 'pan_number'],
                ['uan', 'uan_number'],
                ['esi', 'esi_no'],
                ['pf number', 'pf_number'],
                ['bank account', 'bank_account'],
                ['user login', 'user'],
                ['user', 'user'],
                ['bus route point', 'bus_route_point'],
                ['document', 'documents'],
                ['personal phone', 'phone'],
                ['office phone', 'office_phone_number'],
                ['personal email', 'personal_email'],
                ['joining date', 'date_of_joining'],
                ['date of leaving', 'date_of_leaving'],
                ['employee name', 'employee_name'],
                ['employee_id', 'employee_id'],
                ['employee id', 'employee_id'],
                ['email', 'email'],
            ];
            const matched = fieldErrorMatchers.find(([needle]) => lower.includes(needle));
            if (matched) {
                setFormErrors((prev) => ({ ...prev, [matched[1]]: msg }));
                if (matched[1] === 'documents') {
                    setCurrentTab(2);
                } else {
                    focusValidationField(matched[1], 0);
                }
            } else if (lower.includes('duplicate entry')) {
                setCurrentTab(0);
            }
            setServerAlert({ message: msg, severity: 'error' });
        } finally {
            setCreating(false);
        }
    };

    const handleConfirmLineChange = async (changeDate: string, changeReason: string) => {
        if (!currentEmployeeId || !pendingEmployeeData) return;

        try {
            setConfirmLineLoading(true);

            // 1. Save the newly added line assignment record before updating Employee so history captures the previous default line
            const newAssignmentPayload: any = {
                employee: currentEmployeeId,
                line_order: formData.line_order,
                effective_from: changeDate,
                effective_to: null, // applies to all subsequent and future dates automatically
                assignment_type: 'Line Change',
                status: 'Active',
                reason: changeReason || `Line changed from default "${originalEmployeeLine || 'None'}" to "${formData.line_order}" via Edit Employee on ${changeDate}`,
            };

            await createLineRosterAssignment(newAssignmentPayload);

            // 2. Update Employee doctype with the newly selected line_order (and any other pending employee changes)
            const employeeData = {
                ...pendingEmployeeData,
                line_order: formData.line_order,
            };

            if (employeeData._faceBiometricsPendingClear) {
                try {
                    const clearRes = await clearEmployeeFaceEmbedding(currentEmployeeId);
                    if (clearRes?.modified) {
                        employeeData.modified = clearRes.modified;
                    }
                } catch (clearErr) {
                    console.error('Failed to clear biometrics:', clearErr);
                }
            } else if (employeeData._faceBiometricsPendingSave && employeeData.face_descriptor) {
                try {
                    const bioRes = await saveEmployeeFaceEmbedding({
                        employee: currentEmployeeId,
                        face_descriptor: employeeData.face_descriptor,
                        face_3d_landmarks: employeeData.face_3d_landmarks,
                        face_image: employeeData.face_enrolled_image,
                    });
                    if (bioRes?.face_enrolled_image) {
                        employeeData.face_enrolled_image = bioRes.face_enrolled_image;
                    }
                    if (bioRes?.modified) {
                        employeeData.modified = bioRes.modified;
                    }
                } catch (bioErr) {
                    console.error('Failed to save face biometrics:', bioErr);
                }
            }
            delete employeeData._faceBiometricsPendingSave;
            delete employeeData._faceBiometricsPendingClear;

            if (employeeData.face_descriptor && typeof employeeData.face_descriptor === 'object') {
                employeeData.face_descriptor = JSON.stringify(employeeData.face_descriptor);
            }
            if (employeeData.face_3d_landmarks && typeof employeeData.face_3d_landmarks === 'object') {
                employeeData.face_3d_landmarks = JSON.stringify(employeeData.face_3d_landmarks);
            }

            await updateEmployee(currentEmployeeId, employeeData as any);

            setOpenLineChangeConfirm(false);
            handleCloseCreate();
            setSnackbar({
                open: true,
                message: `Employee updated. Line changed to "${formData.line_order}" for ${formData.employee_name || 'employee'} effective ${changeDate} (applied to all future dates).`,
                severity: 'success',
            });
            await refetch();
        } catch (err: any) {
            console.error('Failed to update employee line change:', err);
            setSnackbar({
                open: true,
                message: err.message || 'Failed to update employee and line change',
                severity: 'error',
            });
        } finally {
            setConfirmLineLoading(false);
        }
    };

    const handleDeleteLineHistoryItem = async (historyItemName: string) => {
        try {
            await deleteOrCancelLineRosterAssignment(historyItemName, 'Deleted by user from Edit Employee dialog', true);
            setEmployeeLineHistory((prev) => prev.filter((item) => item.name !== historyItemName));
            setSnackbar({
                open: true,
                message: 'Line assignment record deleted. Employee reverted to default settings for those dates.',
                severity: 'success',
            });
            await refetch();
        } catch (err: any) {
            console.error('Failed to delete line history item:', err);
            setSnackbar({
                open: true,
                message: err.message || 'Failed to delete line assignment record',
                severity: 'error',
            });
        }
    };

    const handleConfirmShiftChange = async (changeDate: string, changeReason: string) => {
        if (!currentEmployeeId || !pendingEmployeeData) return;

        try {
            setConfirmShiftLoading(true);

            // 1. Save the newly added shift assignment record before updating Employee so history captures the previous default shift
            const newAssignmentPayload: any = {
                employee: currentEmployeeId,
                shift: formData.shift,
                effective_from: changeDate,
                effective_to: null, // applies to all subsequent and future dates automatically
                assignment_type: 'Shift Change',
                status: 'Active',
                reason: changeReason || `Shift changed from default "${originalEmployeeShift || 'None'}" to "${formData.shift}" via Edit Employee on ${changeDate}`,
            };

            await createShiftRosterAssignment(newAssignmentPayload);

            // 2. Update Employee doctype with the newly selected shift (keeping line_order unchanged until line confirm if also modified)
            const defaultLine = (originalEmployeeLine || '').trim();
            const newLine = (formData.line_order || '').trim();
            const hasPendingLineChange = Boolean(newLine && newLine !== defaultLine);

            const employeeData = {
                ...pendingEmployeeData,
                shift: formData.shift,
                ...(hasPendingLineChange
                    ? { line_order: originalEmployeeLine }
                    : (newLine !== defaultLine && !newLine ? { line_order: null } : {})),
            };

            if (newLine !== defaultLine && !newLine) {
                try {
                    const activeLineAssignments: any = await fetchFrappeList('Employee Line Roster', {
                        page: 1,
                        page_size: 20,
                        filters: [
                            ['employee', '=', currentEmployeeId],
                            ['status', '=', 'Active'],
                        ],
                        fields: ['name'],
                    });
                    for (const assignment of activeLineAssignments?.data || []) {
                        await deleteOrCancelLineRosterAssignment(assignment.name, 'Line order cleared via Edit Employee', true);
                    }
                    setEmployeeLineHistory((prev) => prev.map((item) => item.status === 'Active' ? { ...item, status: 'Cancelled' } : item));
                } catch (lineCancelErr) {
                    console.error('Failed to cancel active line roster assignments on shift confirm:', lineCancelErr);
                }
            }

            if (employeeData._faceBiometricsPendingClear) {
                try {
                    const clearRes = await clearEmployeeFaceEmbedding(currentEmployeeId);
                    if (clearRes?.modified) {
                        employeeData.modified = clearRes.modified;
                    }
                } catch (clearErr) {
                    console.error('Failed to clear biometrics:', clearErr);
                }
            } else if (employeeData._faceBiometricsPendingSave && employeeData.face_descriptor) {
                try {
                    const bioRes = await saveEmployeeFaceEmbedding({
                        employee: currentEmployeeId,
                        face_descriptor: employeeData.face_descriptor,
                        face_3d_landmarks: employeeData.face_3d_landmarks,
                        face_image: employeeData.face_enrolled_image,
                    });
                    if (bioRes?.face_enrolled_image) {
                        employeeData.face_enrolled_image = bioRes.face_enrolled_image;
                    }
                    if (bioRes?.modified) {
                        employeeData.modified = bioRes.modified;
                    }
                } catch (bioErr) {
                    console.error('Failed to save face biometrics:', bioErr);
                }
            }
            delete employeeData._faceBiometricsPendingSave;
            delete employeeData._faceBiometricsPendingClear;

            if (employeeData.face_descriptor && typeof employeeData.face_descriptor === 'object') {
                employeeData.face_descriptor = JSON.stringify(employeeData.face_descriptor);
            }
            if (employeeData.face_3d_landmarks && typeof employeeData.face_3d_landmarks === 'object') {
                employeeData.face_3d_landmarks = JSON.stringify(employeeData.face_3d_landmarks);
            }

            const updatedEmp = await updateEmployee(currentEmployeeId, employeeData as any);

            setOpenShiftChangeConfirm(false);

            // Check if line was also changed
            if (hasPendingLineChange) {
                setPendingEmployeeData((prev: any) => ({
                    ...prev,
                    ...(updatedEmp?.modified ? { modified: updatedEmp.modified } : {}),
                    ...(employeeData.face_enrolled_image !== undefined ? { face_enrolled_image: employeeData.face_enrolled_image } : {}),
                    _faceBiometricsPendingSave: false,
                    _faceBiometricsPendingClear: false,
                }));
                setOpenLineChangeConfirm(true);
                return;
            }

            handleCloseCreate();
            setSnackbar({
                open: true,
                message: `Employee updated. Shift changed to "${formData.shift}" for ${formData.employee_name || 'employee'} effective ${changeDate} (applied to all future dates).`,
                severity: 'success',
            });
            await refetch();
        } catch (err: any) {
            console.error('Failed to update employee shift change:', err);
            setSnackbar({
                open: true,
                message: err.message || 'Failed to update employee and shift change',
                severity: 'error',
            });
        } finally {
            setConfirmShiftLoading(false);
        }
    };

    const handleDeleteShiftHistoryItem = async (historyItemName: string) => {
        try {
            await deleteOrCancelShiftRosterAssignment(historyItemName, 'Deleted by user from Edit Employee dialog', true);
            setEmployeeShiftHistory((prev) => prev.filter((item) => item.name !== historyItemName));
            setSnackbar({
                open: true,
                message: 'Shift assignment record deleted. Employee reverted to default settings for those dates.',
                severity: 'success',
            });
            await refetch();
        } catch (err: any) {
            console.error('Failed to delete shift history item:', err);
            setSnackbar({
                open: true,
                message: err.message || 'Failed to delete shift assignment record',
                severity: 'error',
            });
        }
    };

    const handleClearBiometrics = () => {
        setFormData((prev) => ({
            ...prev,
            face_enrolled: 0,
            face_enrolled_at: '',
            face_enrolled_image: '',
            face_descriptor: null,
            face_3d_landmarks: null,
            _faceBiometricsPendingClear: true,
            _faceBiometricsPendingSave: false,
        }));
        setSnackbar({
            open: true,
            message: 'Face biometrics removed! Click "Update Employee" to save changes.',
            severity: 'info',
        });
    };

    const handleEditRow = async (id: string) => {
        try {
            setCurrentEmployeeId(id);
            const fullDoc = await getEmployee(id);
            if (fullDoc) {
                const cleanedRow = { ...fullDoc };
                if (cleanedRow.phone) cleanedRow.phone = cleanPhoneNumber(cleanedRow.phone);
                if (cleanedRow.office_phone_number) cleanedRow.office_phone_number = cleanPhoneNumber(cleanedRow.office_phone_number);
                cleanedRow.name = id;
                cleanedRow.employee_id = id;

                // Resolve currently active effective shift & line if assigned
                try {
                    const [effectiveShift, effectiveLine] = await Promise.all([
                        fetchEffectiveShiftForEmployee(id),
                        fetchEffectiveLineForEmployee(id),
                    ]);
                    if (effectiveShift) {
                        cleanedRow.shift = effectiveShift;
                    }
                    if (effectiveLine) {
                        cleanedRow.line_order = effectiveLine;
                    }
                } catch (resolveErr) {
                    console.error('Failed to resolve effective shift/line:', resolveErr);
                }

                setFormData(cleanedRow);
                setOriginalEmployeeLine(cleanedRow.line_order || '');
                setOriginalEmployeeShift(cleanedRow.shift || '');

                // Fetch line roster history for this employee
                try {
                    const lineHistoryRes: any = await fetchFrappeList('Employee Line Roster', {
                        page: 1,
                        page_size: 50,
                        filters: [['employee', '=', id]],
                        fields: ['name', 'line_order', 'line_name', 'effective_from', 'effective_to', 'status', 'assignment_type', 'modified', 'creation'],
                        orderBy: 'effective_from',
                        order: 'desc',
                    });
                    setEmployeeLineHistory(lineHistoryRes?.data || []);
                } catch (historyErr) {
                    console.error('Failed to load line roster history:', historyErr);
                    setEmployeeLineHistory([]);
                }

                // Fetch shift roster history for this employee
                try {
                    const shiftHistoryRes: any = await fetchFrappeList('Employee Shift Roster', {
                        page: 1,
                        page_size: 50,
                        filters: [['employee', '=', id]],
                        fields: ['name', 'shift', 'shift_name', 'effective_from', 'effective_to', 'status', 'assignment_type', 'modified', 'creation'],
                        orderBy: 'effective_from',
                        order: 'desc',
                    });
                    setEmployeeShiftHistory(shiftHistoryRes?.data || []);
                } catch (shiftHistoryErr) {
                    console.error('Failed to load shift roster history:', shiftHistoryErr);
                    setEmployeeShiftHistory([]);
                }

                if (cleanedRow.bus_travel_route) {
                    loadBusRoutePoints(cleanedRow.bus_travel_route);
                } else {
                    setBusRoutePoints([]);
                }

                if (cleanedRow.skill) {
                    loadSkillLevels(cleanedRow.skill);
                } else {
                    setSkillLevels([]);
                }

                if (cleanedRow.bank_account) {
                    loadBankAccounts('', cleanedRow.bank_account);
                } else {
                    loadBankAccounts('');
                }

                if (cleanedRow.department) {
                    setFieldOptions(prev => {
                        const existing = prev['department'] || [];
                        const hasDept = existing.some((d: any) => (typeof d === 'string' ? d : (d.department_name || d.name)) === cleanedRow.department);
                        if (!hasDept) {
                            return { ...prev, department: [{ name: cleanedRow.department, department_name: cleanedRow.department }, ...existing] };
                        }
                        return prev;
                    });
                }

                if (cleanedRow.designation) {
                    setFieldOptions(prev => {
                        const existing = prev['designation'] || [];
                        const hasDesig = existing.some((d: any) => (typeof d === 'string' ? d : (d.designation_name || d.name)) === cleanedRow.designation);
                        if (!hasDesig) {
                            return { ...prev, designation: [{ name: cleanedRow.designation, designation_name: cleanedRow.designation }, ...existing] };
                        }
                        return prev;
                    });
                }

                if (cleanedRow.skill) {
                    setFieldOptions(prev => {
                        const existing = prev['skill'] || [];
                        const hasSkill = existing.some((s: any) => (typeof s === 'string' ? s : (s.skill_name || s.name)) === cleanedRow.skill);
                        if (!hasSkill) {
                            return { ...prev, skill: [{ name: cleanedRow.skill, skill_name: cleanedRow.skill }, ...existing] };
                        }
                        return prev;
                    });
                }

                if (cleanedRow.bus_travel_route) {
                    setFieldOptions(prev => {
                        const existing = prev['bus_travel_route'] || [];
                        const hasRoute = existing.some((r: any) => (typeof r === 'string' ? r : (r.route_name || r.name)) === cleanedRow.bus_travel_route);
                        if (!hasRoute) {
                            return { ...prev, bus_travel_route: [{ name: cleanedRow.bus_travel_route, route_name: cleanedRow.bus_travel_route }, ...existing] };
                        }
                        return prev;
                    });
                }

                // Fetch states if country exists
                if (cleanedRow.country) {
                    const states = await getStates(cleanedRow.country);
                    setStateOptions(['', ...states, 'Others']);
                    if (cleanedRow.state) {
                        const cities = await getCities(cleanedRow.country, cleanedRow.state);
                        setCityOptions(['', ...cities, 'Others']);
                    }
                }
            }
            setOpenCreate(true);
        } catch (error) {
            console.error('Failed to load employee details:', error);
            setSnackbar({ open: true, message: 'Failed to load employee details', severity: 'error' });
        }
    };

    const onChangePage = (event: unknown, newPage: number) => {
        setPage(newPage);
    };

    const onChangeRowsPerPage = (event: React.ChangeEvent<HTMLInputElement>) => {
        setRowsPerPage(parseInt(event.target.value, 10));
        setPage(0);
    };

    const evaluateVisibility = (fieldname: string) => {
        const field = fieldMap[fieldname];
        if (!field) return true;
        if (field.hidden) return false;
        if (!field._visibility_fn) return true;

        return field._visibility_fn(formData);
    };

    const formatPointDisplayTime = (timeStr?: string) => {
        if (!timeStr) return '';
        const norm = timeStr.includes(':') && timeStr.split(':')[0].length === 1 ? `0${timeStr}` : timeStr;
        const parsed = dayjs(`2000-01-01T${norm.length === 5 ? `${norm}:00` : norm}`);
        return parsed.isValid() ? parsed.format('hh:mm A') : timeStr;
    };

    const renderFieldControl = (fieldname: string, label: string, type: string = 'text', options: any[] = [], extraProps: any = {}, required: boolean = false) => {
        if (!evaluateVisibility(fieldname)) return null;

        const defaultPlaceholder = (type === 'select' || type === 'link')
            ? `Select ${label}`
            : `Enter ${label}`;

        const commonProps = {
            fullWidth: true,
            label,
            placeholder: extraProps.placeholder !== undefined ? extraProps.placeholder : defaultPlaceholder,
            name: fieldname, // Add name attribute for scroll-to-error functionality
            value: formData[fieldname] || '',
            onChange: (e: any) => handleInputChange(fieldname, e.target.value),
            InputLabelProps: { shrink: true },
            required,
            error: !!formErrors[fieldname],
            helperText: formErrors[fieldname],
            ...extraProps,
            InputProps: {
                ...extraProps.InputProps,
            },
            sx: {
                '& .MuiFormLabel-asterisk': {
                    color: 'red',
                },
                ...extraProps.sx
            }
        };

        if (type === 'phone') {
            return (
                <MuiTelInput
                    {...commonProps}
                    defaultCountry="IN"
                    value={cleanPhoneNumber(formData[fieldname] || '')}
                    onChange={(newValue: string, info: MuiTelInputInfo) =>
                        handlePhoneChange(fieldname, newValue, info)
                    }
                    onBlur={(_event: any, info: MuiTelInputInfo) =>
                        handlePhoneBlur(fieldname as 'phone' | 'office_phone_number', info)
                    }
                />
            );
        }



        if (fieldname === 'bank_account') {
            const selectedAccount = options.find((opt: any) => {
                const optVal = typeof opt === 'string' ? opt : opt?.name;
                return optVal === formData[fieldname];
            });

            return (
                <Autocomplete
                    fullWidth
                    options={options}
                    loading={bankAccountLoading}
                    value={selectedAccount || formData[fieldname] || null}
                    onChange={(event, newValue: any) => {
                        if (newValue?.isNew || newValue === 'Create Bank Account' || newValue?.name === 'Create Bank Account' || newValue?.bank_account_name === 'Create Bank Account') {
                            setOpenBankAccountCreate(true);
                        } else {
                            const value = typeof newValue === 'object' && newValue?.name ? newValue.name : newValue;
                            handleInputChange(fieldname, value || '');
                            if (value) {
                                checkEmployeeFieldAvailable('bank_account', value, currentEmployeeId).then((check) => {
                                    if (!check.valid || !check.available) {
                                        setFormErrors((prev) => ({ ...prev, bank_account: check.message }));
                                    } else {
                                        setFormErrors((prev) => {
                                            const next = { ...prev };
                                            delete next.bank_account;
                                            return next;
                                        });
                                    }
                                });
                            } else {
                                setFormErrors((prev) => {
                                    const next = { ...prev };
                                    delete next.bank_account;
                                    return next;
                                });
                            }
                        }
                    }}
                    onInputChange={(event, newInputValue, reason) => {
                        if (reason === 'input') {
                            if (bankAccountSearchTimerRef.current) {
                                clearTimeout(bankAccountSearchTimerRef.current);
                            }
                            bankAccountSearchTimerRef.current = setTimeout(() => {
                                loadBankAccounts(newInputValue);
                            }, 300);
                        } else if (reason === 'clear') {
                            if (bankAccountSearchTimerRef.current) {
                                clearTimeout(bankAccountSearchTimerRef.current);
                            }
                            loadBankAccounts('');
                        }
                    }}
                    getOptionLabel={(option: any) => {
                        if (typeof option === 'string') return option;
                        if (option?.bank_account_name && option?.account_number) {
                            return `${option.bank_account_name} (${option.account_number})`;
                        }
                        if (option?.bank_account_name) return option.bank_account_name;
                        if (option?.name) return option.name;
                        return '';
                    }}
                    filterOptions={(listOptions, params) => {
                        const { inputValue } = params;
                        const filtered = listOptions.filter((option: any) => {
                            const searchStr = (typeof option === 'string'
                                ? option
                                : `${option.bank_account_name || ''} ${option.account_number || ''} ${option.name || ''}`
                            ).toLowerCase();
                            return searchStr.includes(inputValue.toLowerCase());
                        });

                        const hasCreateOption = filtered.some((option: any) =>
                            (typeof option === 'string' ? option : (option.bank_account_name || option.name)) === 'Create Bank Account' || option.isNew
                        );
                        if (!hasCreateOption) {
                            filtered.push({
                                inputValue: inputValue || '',
                                name: 'Create Bank Account',
                                bank_account_name: 'Create Bank Account',
                                isNew: true,
                            });
                        }
                        return filtered;
                    }}
                    renderOption={(props, option: any) => (
                        <Box
                            component="li"
                            {...props}
                            sx={{
                                py: '6px !important',
                                ...(option.isNew && {
                                    color: 'primary.main',
                                    fontWeight: 600,
                                    bgcolor: (theme) => alpha(theme.palette.primary.main, 0.08),
                                    borderTop: (theme) => `1px solid ${theme.palette.divider}`,
                                    mt: 0.5,
                                    py: 3,
                                    minHeight: '56px',
                                    '&:hover': {
                                        bgcolor: (theme) => alpha(theme.palette.primary.main, 0.16),
                                    }
                                })
                            }}
                        >
                            {option.isNew ? (
                                <Stack direction="row" alignItems="center" spacing={1.5}>
                                    <Iconify icon={"solar:add-circle-bold" as any} width={18} />
                                    <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>Create Bank Account</Typography>
                                </Stack>
                            ) : (
                                <Stack spacing={0.5}>
                                    <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                                        {typeof option === 'string' ? option : (option.bank_account_name || option.name)}
                                    </Typography>
                                    {typeof option === 'object' && option.account_number && (
                                        <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                                            Account: {option.account_number}
                                        </Typography>
                                    )}
                                </Stack>
                            )}
                        </Box>
                    )}
                    isOptionEqualToValue={(option: any, value: any) => {
                        const optionValue = typeof option === 'string' ? option : option?.name;
                        const testValue = typeof value === 'string' ? value : value?.name;
                        return optionValue === testValue;
                    }}
                    renderInput={(params) => (
                        <TextField
                            {...params}
                            label={label}
                            placeholder={`Select ${label}`}
                            required={required}
                            error={!!formErrors[fieldname]}
                            helperText={formErrors[fieldname]}
                            InputLabelProps={{ shrink: true }}
                            InputProps={{
                                ...params.InputProps,
                                endAdornment: (
                                    <>
                                        {bankAccountLoading ? <CircularProgress color="inherit" size={20} /> : null}
                                        {params.InputProps.endAdornment}
                                    </>
                                ),
                            }}
                            sx={{
                                '& .MuiFormLabel-asterisk': {
                                    color: 'red',
                                },
                                ...extraProps.sx
                            }}
                        />
                    )}
                />
            );
        }

        if (fieldname === 'skill_level') {
            const selectedLevel = skillLevels.find((l: any) => {
                const lName = typeof l === 'string' ? l : l?.level_name;
                const lId = typeof l === 'object' ? l?.name : '';
                return lName === formData[fieldname] || lId === formData[fieldname];
            });

            return (
                <Autocomplete
                    fullWidth
                    forcePopupIcon
                    openOnFocus
                    noOptionsText="No Skill Level"
                    options={skillLevels}
                    value={selectedLevel || (formData[fieldname] ? { level_name: formData[fieldname] } : null)}
                    disabled={!formData.skill || loadingSkillLevels}
                    onChange={(event, newValue: any) => {
                        const val = typeof newValue === 'object' && newValue ? (newValue.level_name || newValue.name || '') : (newValue || '');
                        handleInputChange(fieldname, val);
                    }}
                    onInputChange={(_, newInputValue, reason) => {
                        if (reason === 'input' || reason === 'clear') {
                            handleInputChange(fieldname, newInputValue || '');
                        }
                    }}
                    getOptionLabel={(option: any) => {
                        if (typeof option === 'string') return option;
                        if (option?.level_name) return option.level_name;
                        return option?.name || '';
                    }}
                    isOptionEqualToValue={(option: any, value: any) => {
                        const optVal = typeof option === 'string' ? option : (option?.level_name || option?.name);
                        const currentVal = typeof value === 'string' ? value : (value?.level_name || value?.name);
                        return optVal === currentVal;
                    }}
                    renderInput={(params) => (
                        <TextField
                            {...params}
                            label={label}
                            placeholder={!formData.skill ? 'Select Skill first' : (loadingSkillLevels ? 'Loading levels...' : `Select ${label}`)}
                            required={required}
                            error={!!formErrors[fieldname]}
                            helperText={formErrors[fieldname]}
                            InputLabelProps={{ shrink: true }}
                            sx={{
                                '& .MuiFormLabel-asterisk': { color: 'red' },
                                ...extraProps.sx
                            }}
                        />
                    )}
                    renderOption={(props, option: any) => {
                        const name = typeof option === 'string' ? option : (option?.level_name || option?.name || '');
                        const desc = typeof option === 'object' ? option?.description : '';
                        return (
                            <Box component="li" {...props} key={option?.name || name}>
                                <Box sx={{ display: 'flex', flexDirection: 'column', width: '100%', py: 0.25 }}>
                                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                                        {name}
                                    </Typography>
                                    {desc && (
                                        <Typography variant="caption" color="text.secondary">
                                            {desc}
                                        </Typography>
                                    )}
                                </Box>
                            </Box>
                        );
                    }}
                />
            );
        }

        if (fieldname === 'bus_route_point') {
            const selectedPoint = busRoutePoints.find((p: any) => {
                const pName = typeof p === 'string' ? p : p?.point_name;
                const pId = typeof p === 'object' ? p?.name : '';
                return pName === formData[fieldname] || pId === formData[fieldname];
            });

            return (
                <Autocomplete
                    fullWidth
                    options={busRoutePoints}
                    value={selectedPoint || (formData[fieldname] ? { point_name: formData[fieldname] } : null)}
                    disabled={!formData.bus_travel_route || loadingRoutePoints}
                    onChange={(event, newValue: any) => {
                        const val = typeof newValue === 'object' && newValue ? (newValue.point_name || newValue.name || '') : (newValue || '');
                        handleInputChange(fieldname, val);
                        if (val) {
                            setFormErrors((prev) => {
                                const next = { ...prev };
                                delete next.bus_route_point;
                                return next;
                            });
                        }
                    }}
                    getOptionLabel={(option: any) => {
                        if (typeof option === 'string') return option;
                        if (option?.point_name) return option.point_name;
                        return option?.name || '';
                    }}
                    isOptionEqualToValue={(option: any, value: any) => {
                        const optVal = typeof option === 'string' ? option : (option?.point_name || option?.name);
                        const currentVal = typeof value === 'string' ? value : (value?.point_name || value?.name);
                        return optVal === currentVal || option?.name === currentVal || option?.point_name === currentVal;
                    }}
                    renderInput={(params) => (
                        <TextField
                            {...params}
                            label={label}
                            placeholder={!formData.bus_travel_route ? "Select Bus Route first" : (loadingRoutePoints ? "Loading points..." : `Select ${label}`)}
                            required={required}
                            error={!!formErrors[fieldname]}
                            helperText={formErrors[fieldname]}
                            InputLabelProps={{ shrink: true }}
                            sx={{
                                '& .MuiFormLabel-asterisk': { color: 'red' },
                                ...extraProps.sx
                            }}
                        />
                    )}
                    renderOption={(props, option: any) => {
                        const name = typeof option === 'string' ? option : (option?.point_name || option?.name || '');
                        const pickup = typeof option === 'object' && option?.pickup_time ? formatPointDisplayTime(option.pickup_time) : null;
                        const drop = typeof option === 'object' && option?.drop_time ? formatPointDisplayTime(option.drop_time) : null;
                        return (
                            <Box component="li" {...props} key={option?.name || name}>
                                <Box sx={{ display: 'flex', flexDirection: 'column', width: '100%', py: 0.5 }}>
                                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                                        {name}
                                    </Typography>
                                    {(pickup || drop) && (
                                        <Typography variant="caption" sx={{ color: 'text.secondary', mt: 0.25 }}>
                                            {pickup ? `Pickup: ${pickup}` : ''}{pickup && drop ? ' • ' : ''}{drop ? `Drop: ${drop}` : ''}
                                        </Typography>
                                    )}
                                </Box>
                            </Box>
                        );
                    }}
                />
            );
        }

        if (fieldname === 'user') {
            const selectedUserOption = (options || []).find(
                (opt: any) => (typeof opt === 'object' ? opt?.name : opt) === formData.user
            );

            return (
                <Autocomplete
                    fullWidth
                    options={options}
                    value={selectedUserOption || (formData.user ? { name: formData.user, full_name: formData.user, email: formData.user } : null)}
                    onChange={(event, newValue: any) => {
                        const value = typeof newValue === 'object' && newValue ? (newValue.name || newValue.email || '') : (newValue || '');
                        handleInputChange('user', value || '');
                        if (value) {
                            checkEmployeeFieldAvailable('user', value, currentEmployeeId).then((check) => {
                                if (!check.valid || !check.available) {
                                    setFormErrors((prev) => ({ ...prev, user: check.message }));
                                } else {
                                    setFormErrors((prev) => {
                                        const next = { ...prev };
                                        delete next.user;
                                        return next;
                                    });
                                }
                            });
                        } else {
                            setFormErrors((prev) => {
                                const next = { ...prev };
                                delete next.user;
                                return next;
                            });
                        }
                    }}
                    getOptionDisabled={(option: any) => {
                        const optUser = typeof option === 'object' ? (option.name || option.email) : option;
                        const mapping = userEmployeeMap[optUser];
                        return Boolean(mapping && mapping.employeeId !== currentEmployeeId);
                    }}
                    getOptionLabel={(option) => {
                        if (typeof option === 'string') return option;
                        return option?.name || option?.email || '';
                    }}
                    isOptionEqualToValue={(option: any, value: any) => {
                        const optVal = typeof option === 'string' ? option : (option?.name || option?.email);
                        const valVal = typeof value === 'string' ? value : (value?.name || value?.email);
                        return optVal === valVal;
                    }}
                    filterOptions={(opts: any[], state) => {
                        const query = state.inputValue.toLowerCase().trim();
                        if (!query) return opts;
                        return opts.filter((opt: any) => {
                            const name = (opt?.name || '').toLowerCase();
                            const fullName = (opt?.full_name || '').toLowerCase();
                            const email = (opt?.email || '').toLowerCase();
                            const roles = (opt?.roles || '').toLowerCase();
                            return name.includes(query) || fullName.includes(query) || email.includes(query) || roles.includes(query);
                        });
                    }}
                    renderOption={(props, option: any) => {
                        const { key, ...optionProps } = props;
                        const fullName = typeof option === 'object' ? (option.full_name || option.name) : option;
                        const email = typeof option === 'object' ? (option.email || option.name) : option;

                        let rolesDisplay = 'Role: None';
                        if (typeof option === 'object' && option.roles) {
                            const rolesArr = Array.isArray(option.roles_list)
                                ? option.roles_list
                                : (typeof option.roles === 'string'
                                    ? option.roles.split(',').map((r: string) => r.trim()).filter(Boolean)
                                    : []);

                            if (rolesArr.length > 5) {
                                const first5 = rolesArr.slice(0, 5).join(', ');
                                const remaining = rolesArr.length - 5;
                                rolesDisplay = `Roles: ${first5} (+${remaining} more)`;
                            } else if (rolesArr.length > 1) {
                                rolesDisplay = `Roles: ${rolesArr.join(', ')}`;
                            } else if (rolesArr.length === 1) {
                                rolesDisplay = `Role: ${rolesArr[0]}`;
                            }
                        }

                        const optKey = typeof option === 'object' ? (option.name || option.email) : option;
                        const mapping = userEmployeeMap[optKey];
                        const isAssignedOther = Boolean(mapping && mapping.employeeId !== currentEmployeeId);

                        return (
                            <Box component="li" key={key || email} {...optionProps}>
                                <Stack spacing={0.5} sx={{ width: '100%', py: 0.5 }}>
                                    <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
                                        {fullName}
                                        {email && email !== fullName && (
                                            <Box
                                                component="span"
                                                sx={{
                                                    color: 'text.secondary',
                                                    fontWeight: 400,
                                                    ml: 0.5,
                                                }}
                                            >
                                                • {email}
                                            </Box>
                                        )}
                                    </Typography>
                                    <Typography variant="caption" sx={{ color: 'primary.main', display: 'block', fontSize: '13px' }}>
                                        {rolesDisplay}
                                    </Typography>
                                    {isAssignedOther && (
                                        <Typography variant="caption" sx={{ color: 'error.main', fontWeight: 600, display: 'block' }}>
                                            Already assigned to {mapping.employeeName} ({mapping.employeeId})
                                        </Typography>
                                    )}
                                </Stack>
                            </Box>
                        );
                    }}
                    renderInput={(params) => (
                        <TextField
                            {...params}
                            label={label}
                            placeholder={`Select ${label}`}
                            required={required}
                            error={!!formErrors[fieldname]}
                            helperText={formErrors[fieldname]}
                            InputLabelProps={{ shrink: true }}
                            sx={{
                                '& .MuiFormLabel-asterisk': {
                                    color: 'red',
                                },
                                ...extraProps.sx
                            }}
                        />
                    )}
                />
            );
        }

        if (type === 'autocomplete') {
            // Determine if field should be disabled based on dependencies
            let disabled = false;
            let placeholder = `Select ${label}`;

            if (fieldname === 'state' && !formData.country) {
                disabled = true;
                placeholder = 'Please select Country first';
            } else if (fieldname === 'city' && !formData.state) {
                disabled = true;
                placeholder = 'Please select State first';
            }

            return (
                <Autocomplete
                    fullWidth
                    options={options}
                    value={formData[fieldname] || ''}
                    onChange={(event, newValue: any) => {
                        // Handle both string values and objects with point_name or name property
                        const value = typeof newValue === 'object' && newValue ? (newValue.point_name || newValue.name || '') : (newValue || '');
                        handleInputChange(fieldname, value || '');
                    }}
                    getOptionLabel={(option) => {
                        // Handle both string options and objects with point_name or name property
                        if (typeof option === 'string') return option;
                        if (option?.point_name) return option.point_name;
                        if (option?.name) return option.name;
                        return '';
                    }}
                    isOptionEqualToValue={(option, value) => {
                        // Handle comparison for both strings and objects
                        const optionValue = typeof option === 'string' ? option : (option?.point_name || option?.name);
                        return optionValue === value;
                    }}
                    disabled={disabled}
                    renderInput={(params) => (
                        <TextField
                            {...params}
                            label={label}
                            placeholder={placeholder}
                            required={required}
                            error={!!formErrors[fieldname]}
                            helperText={formErrors[fieldname]}
                            InputLabelProps={{ shrink: true }}
                            sx={{
                                '& .MuiFormLabel-asterisk': {
                                    color: 'red',
                                },
                                ...extraProps.sx
                            }}
                        />
                    )}
                    freeSolo
                />
            );
        }

        if (fieldname === 'department') {
            return (
                <Autocomplete
                    fullWidth
                    options={options}
                    value={formData[fieldname] || ''}
                    onChange={(event, newValue: any) => {
                        if (newValue?.isNew || newValue === 'Create Department' || newValue?.name === 'Create Department') {
                            setOpenDepartmentCreate(true);
                            setDepartmentSearch(newValue?.inputValue || '');
                        } else {
                            const value = typeof newValue === 'object' && newValue?.name ? newValue.name : newValue;
                            handleInputChange(fieldname, value || '');
                        }
                    }}
                    filterOptions={(currentOptions, params) => {
                        const filtered = filter(currentOptions, params);
                        const { inputValue } = params;
                        const hasCreateOption = filtered.some((option: any) =>
                            (typeof option === 'string' ? option : option.name) === 'Create Department' || option.isNew
                        );
                        if (!hasCreateOption) {
                            filtered.push({
                                inputValue: inputValue || '',
                                name: 'Create Department',
                                isNew: true,
                            });
                        }
                        return filtered;
                    }}
                    renderOption={(props, option) => (
                        <Box component="li" {...props} sx={{
                            typography: 'body2',
                            ...(option.isNew && {
                                color: 'primary.main',
                                fontWeight: 600,
                                bgcolor: (theme) => alpha(theme.palette.primary.main, 0.08),
                                borderTop: (theme) => `1px solid ${theme.palette.divider}`,
                                mt: 0.5,
                                py: 3, minHeight: '56px',
                                '&:hover': {
                                    bgcolor: (theme) => alpha(theme.palette.primary.main, 0.16),
                                }
                            })
                        }}>
                            {option.isNew ? (
                                <Stack direction="row" alignItems="center" spacing={1.5}>
                                    <Iconify icon={"solar:add-circle-bold" as any} width={18} />
                                    <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>Create Department</Typography>
                                </Stack>
                            ) : (
                                typeof option === 'string' ? option : option.name
                            )}
                        </Box>
                    )}
                    getOptionLabel={(option) => {
                        // Handle both string options and objects with name property
                        if (typeof option === 'string') return option;
                        if (option?.name) return option.name;
                        return '';
                    }}
                    isOptionEqualToValue={(option, value) => {
                        // Handle comparison for both strings and objects
                        const optionValue = typeof option === 'string' ? option : option?.name;
                        return optionValue === value;
                    }}
                    renderInput={(params) => (
                        <TextField
                            {...params}
                            label={label}
                            placeholder={`Select ${label}`}
                            required={required}
                            error={!!formErrors[fieldname]}
                            helperText={formErrors[fieldname]}
                            InputLabelProps={{ shrink: true }}
                            sx={{
                                '& .MuiFormLabel-asterisk': {
                                    color: 'red',
                                },
                                ...extraProps.sx
                            }}
                        />
                    )}
                    freeSolo
                    selectOnFocus
                    clearOnBlur
                    handleHomeEndKeys
                />
            );
        }

        if (fieldname === 'blood_group') {
            return (
                <Autocomplete
                    fullWidth
                    options={options}
                    value={formData[fieldname] || null}
                    onChange={(event, newValue: any) => {
                        if (!newValue) {
                            handleInputChange(fieldname, '');
                            return;
                        }
                        if (newValue?.isNew || newValue === 'Create Blood Group' || newValue?.name === 'Create Blood Group' || newValue?.blood_group === 'Create Blood Group') {
                            setOpenBloodGroupCreate(true);
                            setBloodGroupSearch(newValue?.inputValue || '');
                        } else {
                            const value = typeof newValue === 'object' && newValue ? (newValue.blood_group || newValue.name) : newValue;
                            handleInputChange(fieldname, value || '');
                        }
                    }}
                    filterOptions={(currentOptions, params) => {
                        const filtered = filter(currentOptions, params);
                        const { inputValue } = params;
                        const hasCreateOption = filtered.some((option: any) =>
                            (typeof option === 'string' ? option : (option.blood_group || option.name)) === 'Create Blood Group' || option.isNew
                        );
                        if (!hasCreateOption) {
                            filtered.push({
                                inputValue: inputValue || '',
                                name: 'Create Blood Group',
                                blood_group: 'Create Blood Group',
                                isNew: true,
                            });
                        }
                        return filtered;
                    }}
                    renderOption={(props, option: any) => (
                        <Box component="li" {...props} sx={{
                            typography: 'body2',
                            ...(option.isNew && {
                                color: 'primary.main',
                                fontWeight: 600,
                                bgcolor: (theme) => alpha(theme.palette.primary.main, 0.08),
                                borderTop: (theme) => `1px solid ${theme.palette.divider}`,
                                mt: 0.5,
                                py: 3, minHeight: '56px',
                                '&:hover': {
                                    bgcolor: (theme) => alpha(theme.palette.primary.main, 0.16),
                                }
                            })
                        }}>
                            {option.isNew ? (
                                <Stack direction="row" alignItems="center" spacing={1.5}>
                                    <Iconify icon={"solar:add-circle-bold" as any} width={18} />
                                    <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>Create Blood Group</Typography>
                                </Stack>
                            ) : (
                                typeof option === 'string' ? option : (option.blood_group || option.name)
                            )}
                        </Box>
                    )}
                    getOptionLabel={(option: any) => {
                        if (typeof option === 'string') return option;
                        if (option?.blood_group) return option.blood_group;
                        if (option?.name) return option.name;
                        return '';
                    }}
                    isOptionEqualToValue={(option: any, value: any) => {
                        const optionValue = typeof option === 'string' ? option : (option.blood_group || option.name);
                        return optionValue === value || option?.name === value;
                    }}
                    renderInput={(params) => (
                        <TextField
                            {...params}
                            label={label}
                            placeholder={`Select ${label}`}
                            required={required}
                            error={!!formErrors[fieldname]}
                            helperText={formErrors[fieldname]}
                            InputLabelProps={{ shrink: true }}
                            sx={{
                                '& .MuiFormLabel-asterisk': {
                                    color: 'red',
                                },
                                ...extraProps.sx
                            }}
                        />
                    )}
                    freeSolo
                    selectOnFocus
                    clearOnBlur
                    handleHomeEndKeys
                />
            );
        }

        if (fieldname === 'qualification') {
            return (
                <Autocomplete
                    fullWidth
                    options={options}
                    value={formData[fieldname] || null}
                    onChange={(event, newValue: any) => {
                        if (!newValue) {
                            handleInputChange(fieldname, '');
                            return;
                        }
                        if (newValue?.isNew || newValue === 'Create Qualification' || newValue?.name === 'Create Qualification' || newValue?.qualification === 'Create Qualification') {
                            setOpenQualificationCreate(true);
                            setQualificationSearch(newValue?.inputValue || '');
                        } else {
                            const value = typeof newValue === 'object' && newValue ? (newValue.qualification || newValue.name) : newValue;
                            handleInputChange(fieldname, value || '');
                        }
                    }}
                    filterOptions={(currentOptions, params) => {
                        const filtered = filter(currentOptions, params);
                        const { inputValue } = params;
                        const hasCreateOption = filtered.some((option: any) =>
                            (typeof option === 'string' ? option : (option.qualification || option.name)) === 'Create Qualification' || option.isNew
                        );
                        if (!hasCreateOption) {
                            filtered.push({
                                inputValue: inputValue || '',
                                name: 'Create Qualification',
                                qualification: 'Create Qualification',
                                isNew: true,
                            });
                        }
                        return filtered;
                    }}
                    renderOption={(props, option: any) => (
                        <Box component="li" {...props} sx={{
                            typography: 'body2',
                            ...(option.isNew && {
                                color: 'primary.main',
                                fontWeight: 600,
                                bgcolor: (theme) => alpha(theme.palette.primary.main, 0.08),
                                borderTop: (theme) => `1px solid ${theme.palette.divider}`,
                                mt: 0.5,
                                py: 3, minHeight: '56px',
                                '&:hover': {
                                    bgcolor: (theme) => alpha(theme.palette.primary.main, 0.16),
                                }
                            })
                        }}>
                            {option.isNew ? (
                                <Stack direction="row" alignItems="center" spacing={1.5}>
                                    <Iconify icon={"solar:add-circle-bold" as any} width={18} />
                                    <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>Create Qualification</Typography>
                                </Stack>
                            ) : (
                                typeof option === 'string' ? option : (option.qualification || option.name)
                            )}
                        </Box>
                    )}
                    getOptionLabel={(option: any) => {
                        if (typeof option === 'string') return option;
                        if (option?.qualification) return option.qualification;
                        if (option?.name) return option.name;
                        return '';
                    }}
                    isOptionEqualToValue={(option: any, value: any) => {
                        const optionValue = typeof option === 'string' ? option : (option.qualification || option.name);
                        return optionValue === value || option?.name === value;
                    }}
                    renderInput={(params) => (
                        <TextField
                            {...params}
                            label={label}
                            placeholder={`Select ${label}`}
                            required={required}
                            error={!!formErrors[fieldname]}
                            helperText={formErrors[fieldname]}
                            InputLabelProps={{ shrink: true }}
                            sx={{
                                '& .MuiFormLabel-asterisk': {
                                    color: 'red',
                                },
                                ...extraProps.sx
                            }}
                        />
                    )}
                    freeSolo
                    selectOnFocus
                    clearOnBlur
                    handleHomeEndKeys
                />
            );
        }

        if (fieldname === 'designation') {
            return (
                <Autocomplete
                    fullWidth
                    options={options}
                    value={formData[fieldname] || null}
                    onChange={(event, newValue: any) => {
                        if (!newValue) {
                            handleInputChange(fieldname, '');
                            return;
                        }
                        if (newValue?.isNew || newValue === 'Create Designation' || newValue?.name === 'Create Designation' || newValue?.designation_name === 'Create Designation') {
                            setOpenDesignationCreate(true);
                            setDesignationSearch(newValue?.inputValue || '');
                        } else {
                            const value = typeof newValue === 'object' && newValue ? (newValue.designation_name || newValue.name) : newValue;
                            handleInputChange(fieldname, value || '');
                        }
                    }}
                    filterOptions={(currentOptions, params) => {
                        const filtered = filter(currentOptions, params);
                        const { inputValue } = params;
                        const hasCreateOption = filtered.some((option: any) =>
                            (typeof option === 'string' ? option : (option.designation_name || option.name)) === 'Create Designation' || option.isNew
                        );
                        if (!hasCreateOption) {
                            filtered.push({
                                inputValue: inputValue || '',
                                name: 'Create Designation',
                                designation_name: 'Create Designation',
                                isNew: true,
                            });
                        }
                        return filtered;
                    }}
                    renderOption={(props, option: any) => (
                        <Box component="li" {...props} sx={{
                            typography: 'body2',
                            ...(option.isNew && {
                                color: 'primary.main',
                                fontWeight: 600,
                                bgcolor: (theme) => alpha(theme.palette.primary.main, 0.08),
                                borderTop: (theme) => `1px solid ${theme.palette.divider}`,
                                mt: 0.5,
                                py: 3, minHeight: '56px',
                                '&:hover': {
                                    bgcolor: (theme) => alpha(theme.palette.primary.main, 0.16),
                                }
                            })
                        }}>
                            {option.isNew ? (
                                <Stack direction="row" alignItems="center" spacing={1.5}>
                                    <Iconify icon={"solar:add-circle-bold" as any} width={18} />
                                    <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>Create Designation</Typography>
                                </Stack>
                            ) : (
                                typeof option === 'string' ? option : (option.designation_name || option.name)
                            )}
                        </Box>
                    )}
                    getOptionLabel={(option: any) => {
                        if (typeof option === 'string') return option;
                        if (option?.designation_name) return option.designation_name;
                        if (option?.name) return option.name;
                        return '';
                    }}
                    isOptionEqualToValue={(option: any, value: any) => {
                        const optionValue = typeof option === 'string' ? option : (option.designation_name || option.name);
                        return optionValue === value || option?.name === value;
                    }}
                    renderInput={(params) => (
                        <TextField
                            {...params}
                            label={label}
                            placeholder={`Select ${label}`}
                            required={required}
                            error={!!formErrors[fieldname]}
                            helperText={formErrors[fieldname]}
                            InputLabelProps={{ shrink: true }}
                            sx={{
                                '& .MuiFormLabel-asterisk': {
                                    color: 'red',
                                },
                                ...extraProps.sx
                            }}
                        />
                    )}
                    freeSolo
                    selectOnFocus
                    clearOnBlur
                    handleHomeEndKeys
                />
            );
        }

        if (fieldname === 'line_order') {
            return (
                <Autocomplete
                    fullWidth
                    options={options}
                    value={formData[fieldname] || null}
                    onChange={(event, newValue: any) => {
                        if (!newValue) {
                            handleInputChange(fieldname, '');
                            return;
                        }
                        if (newValue?.isNew || newValue === 'Create Line Order' || newValue?.name === 'Create Line Order' || newValue?.line_name === 'Create Line Order') {
                            setOpenLineOrderCreate(true);
                            setLineOrderSearch(newValue?.inputValue || '');
                        } else {
                            const value = typeof newValue === 'object' && newValue ? (newValue.line_name || newValue.name) : newValue;
                            handleInputChange(fieldname, value || '');
                        }
                    }}
                    filterOptions={(currentOptions, params) => {
                        const filtered = filter(currentOptions, params);
                        const { inputValue } = params;
                        const hasCreateOption = filtered.some((option: any) =>
                            (typeof option === 'string' ? option : (option.line_name || option.name)) === 'Create Line Order' || option.isNew
                        );
                        if (!hasCreateOption) {
                            filtered.push({
                                inputValue: inputValue || '',
                                name: 'Create Line Order',
                                line_name: 'Create Line Order',
                                isNew: true,
                            });
                        }
                        return filtered;
                    }}
                    renderOption={(props, option: any) => (
                        <Box component="li" {...props} sx={{
                            typography: 'body2',
                            ...(option.isNew && {
                                color: 'primary.main',
                                fontWeight: 600,
                                bgcolor: (theme) => alpha(theme.palette.primary.main, 0.08),
                                borderTop: (theme) => `1px solid ${theme.palette.divider}`,
                                mt: 0.5,
                                py: 3, minHeight: '56px',
                                '&:hover': {
                                    bgcolor: (theme) => alpha(theme.palette.primary.main, 0.16),
                                }
                            })
                        }}>
                            {option.isNew ? (
                                <Stack direction="row" alignItems="center" spacing={1.5}>
                                    <Iconify icon={"solar:add-circle-bold" as any} width={18} />
                                    <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>Create Line Order</Typography>
                                </Stack>
                            ) : (
                                typeof option === 'string' ? option : (option.line_name || option.name)
                            )}
                        </Box>
                    )}
                    getOptionLabel={(option: any) => {
                        if (typeof option === 'string') return option;
                        if (option?.line_name) return option.line_name;
                        if (option?.name) return option.name;
                        return '';
                    }}
                    isOptionEqualToValue={(option: any, value: any) => {
                        if (!value) return false;
                        const optionValue = typeof option === 'string' ? option : (option.line_name || option.name);
                        return optionValue === value || option?.name === value;
                    }}
                    renderInput={(params) => (
                        <TextField
                            {...params}
                            label={label}
                            placeholder={`Select ${label}`}
                            required={required}
                            error={!!formErrors[fieldname]}
                            helperText={formErrors[fieldname]}
                            InputLabelProps={{ shrink: true }}
                            sx={{
                                '& .MuiFormLabel-asterisk': {
                                    color: 'red',
                                },
                                ...extraProps.sx
                            }}
                        />
                    )}
                    freeSolo
                    selectOnFocus
                    clearOnBlur
                    handleHomeEndKeys
                />
            );
        }

        if (fieldname === 'line_status') {
            return (
                <Autocomplete
                    fullWidth
                    options={options}
                    value={formData[fieldname] || null}
                    onChange={(event, newValue: any) => {
                        if (!newValue) {
                            handleInputChange(fieldname, '');
                            return;
                        }
                        if (newValue?.isNew || newValue === 'Create Line Status' || newValue?.name === 'Create Line Status' || newValue?.line_status_name === 'Create Line Status') {
                            setOpenLineStatusCreate(true);
                            setLineStatusSearch(newValue?.inputValue || '');
                        } else {
                            const value = typeof newValue === 'object' && newValue ? (newValue.line_status_name || newValue.name) : newValue;
                            handleInputChange(fieldname, value || '');
                        }
                    }}
                    filterOptions={(currentOptions, params) => {
                        const filtered = filter(currentOptions, params);
                        const { inputValue } = params;
                        const hasCreateOption = filtered.some((option: any) =>
                            (typeof option === 'string' ? option : (option.line_status_name || option.name)) === 'Create Line Status' || option.isNew
                        );
                        if (!hasCreateOption) {
                            filtered.push({
                                inputValue: inputValue || '',
                                name: 'Create Line Status',
                                line_status_name: 'Create Line Status',
                                isNew: true,
                            });
                        }
                        return filtered;
                    }}
                    renderOption={(props, option: any) => (
                        <Box component="li" {...props} sx={{
                            typography: 'body2',
                            ...(option.isNew && {
                                color: 'primary.main',
                                fontWeight: 600,
                                bgcolor: (theme) => alpha(theme.palette.primary.main, 0.08),
                                borderTop: (theme) => `1px solid ${theme.palette.divider}`,
                                mt: 0.5,
                                py: 3, minHeight: '56px',
                                '&:hover': {
                                    bgcolor: (theme) => alpha(theme.palette.primary.main, 0.16),
                                }
                            })
                        }}>
                            {option.isNew ? (
                                <Stack direction="row" alignItems="center" spacing={1.5}>
                                    <Iconify icon={"solar:add-circle-bold" as any} width={18} />
                                    <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>Create Line Status</Typography>
                                </Stack>
                            ) : (
                                typeof option === 'string' ? option : (option.line_status_name || option.name)
                            )}
                        </Box>
                    )}
                    getOptionLabel={(option: any) => {
                        if (typeof option === 'string') return option;
                        if (option?.line_status_name) return option.line_status_name;
                        if (option?.name) return option.name;
                        return '';
                    }}
                    isOptionEqualToValue={(option: any, value: any) => {
                        if (!value) return false;
                        const optionValue = typeof option === 'string' ? option : (option.line_status_name || option.name);
                        return optionValue === value || option?.name === value;
                    }}
                    renderInput={(params) => (
                        <TextField
                            {...params}
                            label={label}
                            placeholder={`Select ${label}`}
                            required={required}
                            error={!!formErrors[fieldname]}
                            helperText={formErrors[fieldname]}
                            InputLabelProps={{ shrink: true }}
                            sx={{
                                '& .MuiFormLabel-asterisk': {
                                    color: 'red',
                                },
                                ...extraProps.sx
                            }}
                        />
                    )}
                    freeSolo
                    selectOnFocus
                    clearOnBlur
                    handleHomeEndKeys
                />
            );
        }

        if (fieldname === 'shift') {
            return (
                <Autocomplete
                    fullWidth
                    options={options}
                    value={formData[fieldname] || null}
                    onChange={(event, newValue: any) => {
                        if (!newValue) {
                            handleInputChange(fieldname, '');
                            return;
                        }
                        if (newValue?.isNew || newValue === 'Create Shift' || newValue?.name === 'Create Shift' || newValue?.shift_name === 'Create Shift') {
                            setOpenShiftCreate(true);
                            setShiftSearch(newValue?.inputValue || '');
                        } else {
                            const value = typeof newValue === 'object' && newValue ? (newValue.shift_name || newValue.name) : newValue;
                            handleInputChange(fieldname, value || '');
                        }
                    }}
                    filterOptions={(currentOptions, params) => {
                        const filtered = filter(currentOptions, params);
                        const { inputValue } = params;
                        const hasCreateOption = filtered.some((option: any) =>
                            (typeof option === 'string' ? option : (option.shift_name || option.name)) === 'Create Shift' || option.isNew
                        );
                        if (!hasCreateOption) {
                            filtered.push({
                                inputValue: inputValue || '',
                                name: 'Create Shift',
                                shift_name: 'Create Shift',
                                isNew: true,
                            });
                        }
                        return filtered;
                    }}
                    renderOption={(props, option: any) => (
                        <Box component="li" {...props} sx={{
                            typography: 'body2',
                            ...(option.isNew && {
                                color: 'primary.main',
                                fontWeight: 600,
                                bgcolor: (theme) => alpha(theme.palette.primary.main, 0.08),
                                borderTop: (theme) => `1px solid ${theme.palette.divider}`,
                                mt: 0.5,
                                py: 3, minHeight: '56px',
                                '&:hover': {
                                    bgcolor: (theme) => alpha(theme.palette.primary.main, 0.16),
                                }
                            })
                        }}>
                            {option.isNew ? (
                                <Stack direction="row" alignItems="center" spacing={1.5}>
                                    <Iconify icon={"solar:add-circle-bold" as any} width={18} />
                                    <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>Create Shift</Typography>
                                </Stack>
                            ) : (
                                typeof option === 'string' ? option : (option.shift_name || option.name)
                            )}
                        </Box>
                    )}
                    getOptionLabel={(option: any) => {
                        if (typeof option === 'string') return option;
                        if (option?.shift_name) return option.shift_name;
                        if (option?.name) return option.name;
                        return '';
                    }}
                    isOptionEqualToValue={(option: any, value: any) => {
                        const optionValue = typeof option === 'string' ? option : (option.shift_name || option.name);
                        return optionValue === value || option?.name === value;
                    }}
                    renderInput={(params) => (
                        <TextField
                            {...params}
                            label={label}
                            placeholder={`Select ${label}`}
                            required={required}
                            error={!!formErrors[fieldname]}
                            helperText={formErrors[fieldname]}
                            InputLabelProps={{ shrink: true }}
                            sx={{
                                '& .MuiFormLabel-asterisk': {
                                    color: 'red',
                                },
                                ...extraProps.sx
                            }}
                        />
                    )}
                    freeSolo
                    selectOnFocus
                    clearOnBlur
                    handleHomeEndKeys
                />
            );
        }

        if (fieldname === 'bus_travel_route') {
            return (
                <Autocomplete
                    fullWidth
                    options={options}
                    value={formData[fieldname] || null}
                    onChange={(event, newValue: any) => {
                        if (!newValue) {
                            handleInputChange(fieldname, '');
                            return;
                        }
                        if (newValue?.isNew || newValue === 'Create Route' || newValue?.name === 'Create Route' || newValue?.route_name === 'Create Route') {
                            setOpenBusRouteCreate(true);
                            setBusRouteSearch(newValue?.inputValue || '');
                        } else {
                            const value = typeof newValue === 'object' && newValue ? (newValue.route_name || newValue.name) : newValue;
                            handleInputChange(fieldname, value || '');
                        }
                    }}
                    filterOptions={(currentOptions, params) => {
                        const filtered = filter(currentOptions, params);
                        const { inputValue } = params;
                        const hasCreateOption = filtered.some((option: any) =>
                            (typeof option === 'string' ? option : (option.route_name || option.name)) === 'Create Route' || option.isNew
                        );
                        if (!hasCreateOption) {
                            filtered.push({
                                inputValue: inputValue || '',
                                name: 'Create Route',
                                route_name: 'Create Route',
                                isNew: true,
                            });
                        }
                        return filtered;
                    }}
                    renderOption={(props, option: any) => (
                        <Box component="li" {...props} sx={{
                            typography: 'body2',
                            ...(option.isNew && {
                                color: 'primary.main',
                                fontWeight: 600,
                                bgcolor: (theme) => alpha(theme.palette.primary.main, 0.08),
                                borderTop: (theme) => `1px solid ${theme.palette.divider}`,
                                mt: 0.5,
                                py: 3, minHeight: '56px',
                                '&:hover': {
                                    bgcolor: (theme) => alpha(theme.palette.primary.main, 0.16),
                                }
                            })
                        }}>
                            {option.isNew ? (
                                <Stack direction="row" alignItems="center" spacing={1.5}>
                                    <Iconify icon={"solar:add-circle-bold" as any} width={18} />
                                    <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>Create Bus - Travel Route</Typography>
                                </Stack>
                            ) : (
                                typeof option === 'string' ? option : (option.route_name || option.name)
                            )}
                        </Box>
                    )}
                    getOptionLabel={(option: any) => {
                        if (typeof option === 'string') return option;
                        if (option?.route_name) return option.route_name;
                        if (option?.name) return option.name;
                        return '';
                    }}
                    isOptionEqualToValue={(option: any, value: any) => {
                        const optionValue = typeof option === 'string' ? option : (option.route_name || option.name);
                        return optionValue === value || option?.name === value;
                    }}
                    renderInput={(params) => (
                        <TextField
                            {...params}
                            label={label}
                            placeholder={`Select ${label}`}
                            required={required}
                            error={!!formErrors[fieldname]}
                            helperText={formErrors[fieldname]}
                            InputLabelProps={{ shrink: true }}
                            sx={{
                                '& .MuiFormLabel-asterisk': {
                                    color: 'red',
                                },
                                ...extraProps.sx
                            }}
                        />
                    )}
                    freeSolo
                    selectOnFocus
                    clearOnBlur
                    handleHomeEndKeys
                />
            );
        }

        if (fieldname === 'employee_type') {
            return (
                <Autocomplete
                    fullWidth
                    options={options}
                    value={formData[fieldname] || null}
                    onChange={(event, newValue: any) => {
                        if (!newValue) {
                            handleInputChange(fieldname, '');
                            return;
                        }
                        if (newValue?.isNew || newValue === 'Create Employee Type' || newValue?.name === 'Create Employee Type' || newValue?.employee_type === 'Create Employee Type') {
                            setOpenEmployeeTypeCreate(true);
                            setEmployeeTypeSearch(newValue?.inputValue || '');
                        } else {
                            const value = typeof newValue === 'object' && newValue ? (newValue.employee_type || newValue.name) : newValue;
                            handleInputChange(fieldname, value || '');
                        }
                    }}
                    filterOptions={(currentOptions, params) => {
                        const filtered = filter(currentOptions, params);
                        const { inputValue } = params;
                        const hasCreateOption = filtered.some((option: any) =>
                            (typeof option === 'string' ? option : (option.employee_type || option.name)) === 'Create Employee Type' || option.isNew
                        );
                        if (!hasCreateOption) {
                            filtered.push({
                                inputValue: inputValue || '',
                                name: 'Create Employee Type',
                                employee_type: 'Create Employee Type',
                                isNew: true,
                            });
                        }
                        return filtered;
                    }}
                    renderOption={(props, option: any) => (
                        <Box component="li" {...props} sx={{
                            typography: 'body2',
                            ...(option.isNew && {
                                color: 'primary.main',
                                fontWeight: 600,
                                bgcolor: (theme) => alpha(theme.palette.primary.main, 0.08),
                                borderTop: (theme) => `1px solid ${theme.palette.divider}`,
                                mt: 0.5,
                                py: 3, minHeight: '56px',
                                '&:hover': {
                                    bgcolor: (theme) => alpha(theme.palette.primary.main, 0.16),
                                }
                            })
                        }}>
                            {option.isNew ? (
                                <Stack direction="row" alignItems="center" spacing={1.5}>
                                    <Iconify icon={"solar:add-circle-bold" as any} width={18} />
                                    <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
                                        Create Employee Type {option.inputValue ? `"${option.inputValue}"` : ''}
                                    </Typography>
                                </Stack>
                            ) : (
                                <Box sx={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <Typography variant="body2" sx={{ fontWeight: 500 }}>
                                        {typeof option === 'string' ? option : (option.employee_type || option.name)}
                                    </Typography>
                                    {typeof option === 'object' && option.category_type && option.category_type !== 'General' && (
                                        <Typography variant="caption" sx={{ color: 'text.secondary', bgcolor: 'action.hover', px: 0.75, py: 0.25, borderRadius: 0.5 }}>
                                            {option.category_type}
                                        </Typography>
                                    )}
                                </Box>
                            )}
                        </Box>
                    )}
                    getOptionLabel={(option) => (typeof option === 'string' ? option : (option.employee_type || option.name || ''))}
                    isOptionEqualToValue={(option, value) => {
                        const optVal = typeof option === 'string' ? option : (option.employee_type || option.name);
                        const val = typeof value === 'string' ? value : (value?.employee_type || value?.name);
                        return optVal === val;
                    }}
                    renderInput={(params) => (
                        <TextField
                            {...params}
                            label={label}
                            placeholder={`Select ${label}`}
                            required={required}
                            error={!!formErrors[fieldname]}
                            helperText={formErrors[fieldname]}
                            InputLabelProps={{ shrink: true }}
                            sx={{
                                '& .MuiFormLabel-asterisk': {
                                    color: 'red',
                                },
                                ...extraProps.sx
                            }}
                        />
                    )}
                    freeSolo
                    selectOnFocus
                    clearOnBlur
                    handleHomeEndKeys
                />
            );
        }

        if (fieldname === 'skill') {
            return (
                <Autocomplete
                    fullWidth
                    options={options}
                    value={formData[fieldname] || null}
                    onChange={(event, newValue: any) => {
                        if (!newValue) {
                            handleInputChange(fieldname, '');
                            return;
                        }
                        if (newValue?.isNew || newValue === 'Create Skill' || newValue?.name === 'Create Skill' || newValue?.skill_name === 'Create Skill') {
                            setOpenSkillCreate(true);
                            setSkillSearch(newValue?.inputValue || '');
                        } else {
                            const value = typeof newValue === 'object' && newValue ? (newValue.skill_name || newValue.name) : newValue;
                            handleInputChange(fieldname, value || '');
                        }
                    }}
                    filterOptions={(currentOptions, params) => {
                        const filtered = filter(currentOptions, params);
                        const { inputValue } = params;
                        const hasCreateOption = filtered.some((option: any) =>
                            (typeof option === 'string' ? option : (option.skill_name || option.name)) === 'Create Skill' || option.isNew
                        );
                        if (!hasCreateOption) {
                            filtered.push({
                                inputValue: inputValue || '',
                                name: 'Create Skill',
                                skill_name: 'Create Skill',
                                isNew: true,
                            });
                        }
                        return filtered;
                    }}
                    renderOption={(props, option: any) => (
                        <Box component="li" {...props} sx={{
                            typography: 'body2',
                            ...(option.isNew && {
                                color: 'primary.main',
                                fontWeight: 600,
                                bgcolor: (theme) => alpha(theme.palette.primary.main, 0.08),
                                borderTop: (theme) => `1px solid ${theme.palette.divider}`,
                                mt: 0.5,
                                py: 3, minHeight: '56px',
                                '&:hover': {
                                    bgcolor: (theme) => alpha(theme.palette.primary.main, 0.16),
                                }
                            })
                        }}>
                            {option.isNew ? (
                                <Stack direction="row" alignItems="center" spacing={1.5}>
                                    <Iconify icon={"solar:add-circle-bold" as any} width={18} />
                                    <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
                                        Create Skill {option.inputValue ? `"${option.inputValue}"` : ''}
                                    </Typography>
                                </Stack>
                            ) : (
                                <Box sx={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <Typography variant="body2" sx={{ fontWeight: 500 }}>
                                        {typeof option === 'string' ? option : (option.skill_name || option.name)}
                                    </Typography>
                                </Box>
                            )}
                        </Box>
                    )}
                    getOptionLabel={(option) => (typeof option === 'string' ? option : (option.skill_name || option.name || ''))}
                    isOptionEqualToValue={(option, value) => {
                        const optVal = typeof option === 'string' ? option : (option.skill_name || option.name);
                        const val = typeof value === 'string' ? value : (value?.skill_name || value?.name);
                        return optVal === val;
                    }}
                    renderInput={(params) => (
                        <TextField
                            {...params}
                            label={label}
                            placeholder={`Select ${label}`}
                            required={required}
                            error={!!formErrors[fieldname]}
                            helperText={formErrors[fieldname]}
                            InputLabelProps={{ shrink: true }}
                            sx={{
                                '& .MuiFormLabel-asterisk': {
                                    color: 'red',
                                },
                                ...extraProps.sx
                            }}
                        />
                    )}
                    freeSolo
                    selectOnFocus
                    clearOnBlur
                    handleHomeEndKeys
                />
            );
        }

        if (type === 'select' || type === 'link') {
            const selectPlaceholder = extraProps.placeholder || `Select ${label}`;
            return (
                <TextField
                    {...commonProps}
                    select
                    SelectProps={{
                        displayEmpty: true,
                        renderValue: (selectedVal: any) => {
                            if (!selectedVal || selectedVal === '') {
                                return (
                                    <Box
                                        component="span"
                                        sx={{
                                            color: 'text.disabled',
                                        }}
                                    >
                                        {selectPlaceholder}
                                    </Box>
                                );
                            }
                            const match = options.find((opt: any) => {
                                const val = typeof opt === 'object' ? (opt.name || opt.qualification || opt.blood_group) : opt;
                                return val === selectedVal;
                            });
                            if (match && typeof match === 'object') {
                                return match.qualification || match.blood_group || match.name || selectedVal;
                            }
                            return selectedVal;
                        },
                        ...extraProps.SelectProps,
                    }}
                >
                    <MenuItem value="" disabled sx={{ color: 'text.disabled' }}>
                        {selectPlaceholder}
                    </MenuItem>
                    {options.map((opt: any) => {
                        const val = typeof opt === 'object' ? (opt.name || opt.qualification || opt.blood_group) : opt;
                        const display = typeof opt === 'object' ? (opt.qualification || opt.blood_group || opt.name) : opt;
                        return (
                            <MenuItem key={val} value={val}>{display}</MenuItem>
                        );
                    })}
                </TextField>
            );
        }

        if (type === 'date') {
            return (
                <DatePicker
                    label={label}
                    value={formData[fieldname] ? dayjs(formData[fieldname]) : null}
                    onChange={(newValue) => handleInputChange(fieldname, newValue?.format('YYYY-MM-DD') || '')}
                    slotProps={{
                        textField: {
                            name: fieldname,
                            fullWidth: true,
                            required,
                            error: !!formErrors[fieldname],
                            helperText: formErrors[fieldname],
                            InputLabelProps: { shrink: true },
                            sx: commonProps.sx
                        }
                    }}
                />
            );
        }
        if (type === 'number') return <TextField {...commonProps} type="number" />;

        if (type === 'file') {
            return (
                <Box>
                    <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', mb: 1 }}>
                        {label} {required && <span style={{ color: 'red' }}>*</span>}
                    </Typography>
                    <Stack direction="row" spacing={2} alignItems="center">
                        {formData[fieldname] && (
                            <Box
                                component="img"
                                src={formData[fieldname]}
                                sx={{ width: 64, height: 64, borderRadius: 1, objectFit: 'cover', border: '1px solid', borderColor: 'divider' }}
                            />
                        )}
                        <Button
                            variant="outlined"
                            component="label"
                            startIcon={uploading ? <CircularProgress size={20} /> : <Iconify icon={"solar:upload-minimalistic-bold" as any} />}
                            disabled={uploading}
                        >
                            {uploading ? 'Uploading...' : (formData[fieldname] ? 'Change Image' : 'Upload Image')}
                            <input type="file" hidden accept=".jpg,.jpeg,.png,image/jpeg,image/png" onChange={(e) => handleFileUpload(e, fieldname)} />
                        </Button>
                    </Stack>
                </Box>
            );
        }

        if (type === 'checkbox') {
            return (
                <FormControlLabel
                    control={
                        <Checkbox
                            checked={!!formData[fieldname]}
                            onChange={(e) => handleInputChange(fieldname, e.target.checked ? 1 : 0)}
                        />
                    }
                    label={label}
                />
            );
        }

        return <TextField {...commonProps} />;
    };

    const renderField = (
        fieldname: string,
        label: string,
        type: string = 'text',
        options: any[] = [],
        extraProps: any = {},
        required: boolean = false
    ) => {
        const control = renderFieldControl(fieldname, label, type, options, extraProps, required);
        if (!control) return null;

        return (
            <Box
                data-field={fieldname}
                sx={extraProps?.sx?.gridColumn ? { gridColumn: extraProps.sx.gridColumn } : undefined}
            >
                {control}
            </Box>
        );
    };

    const renderSalaryTable = (type: 'Earning' | 'Deduction') => {
        const rows = type === 'Earning' ? (formData.earnings || []) : (formData.deductions || []);

        return (
            <Box sx={{ mt: 3 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1.5 }}>
                    <Typography variant="subtitle2" sx={{
                        fontWeight: 700,
                        color: type === 'Earning' ? 'success.main' : 'error.main',
                        textTransform: 'uppercase',
                        letterSpacing: 1
                    }}>
                        {type === 'Earning' ? 'Earnings' : 'Deductions'}
                    </Typography>
                    <Stack direction="row" spacing={1} alignItems="center">
                        <Button
                            size="small"
                            variant="text"
                            startIcon={<Iconify icon="solar:add-circle-bold" width={18} />}
                            onClick={() => handleAddSalaryRow(type)}
                            sx={{
                                color: COMMON_COLORS.emerald.main,
                                fontWeight: 700,
                                fontSize: '0.85rem',
                                '&:hover': {
                                    bgcolor: alpha(COMMON_COLORS.emerald.main, 0.08),
                                    color: COMMON_COLORS.emerald.dark,
                                }
                            }}
                        >
                            Add Row
                        </Button>
                    </Stack>
                </Box>
                <TableContainer sx={{
                    border: (theme) => `1px solid ${alpha(theme.palette.grey[500], 0.2)}`,
                    borderRadius: 1.25,
                    overflow: 'hidden',
                    bgcolor: 'background.paper',
                    boxShadow: (theme) => theme.customShadows.z1
                }}>
                    <Table size="small">
                        <TableHead>
                            <TableRow>
                                <TableCell sx={{ py: 1.5, bgcolor: COMMON_COLORS.emerald.main, color: 'common.white', fontWeight: 700, width: '60%' }}>
                                    Component Name *
                                </TableCell>
                                <TableCell align="right" sx={{ py: 1.5, bgcolor: COMMON_COLORS.emerald.main, color: 'common.white', fontWeight: 700, width: '35%' }}>
                                    Amount
                                </TableCell>
                                <TableCell width={48} sx={{ py: 1.5, bgcolor: COMMON_COLORS.emerald.main }} />
                            </TableRow>
                        </TableHead>
                        <TableBody>
                            {rows.map((row: any, index: number) => (
                                <SalaryRow
                                    key={index}
                                    index={index}
                                    type={type}
                                    row={row}
                                    componentOptions={type === 'Earning' ? earningComponents : deductionComponents}
                                    hrSettings={hrSettings}
                                    onRowChange={handleSalaryRowChange}
                                    onRowRemove={handleRemoveSalaryRow}
                                    onCreateComponent={handleOpenCreateSalaryComponent}
                                    hasError={formData.earnings?.length > 0 || formData.deductions?.length > 0}
                                />
                            ))}
                            {rows.length === 0 && (
                                <TableRow>
                                    <TableCell colSpan={3} align="center" sx={{ py: 3, typography: 'body2', color: 'text.disabled' }}>
                                        No data available
                                    </TableCell>
                                </TableRow>
                            )}
                        </TableBody>
                    </Table>
                </TableContainer>
            </Box>
        );
    };

    const handleAddDocumentRow = () => {
        setFormData(prev => {
            const currentRows = prev.documents || [];
            return {
                ...prev,
                documents: [...currentRows, { title: '', attachment: '', description: '' }]
            };
        });
    };

    const handleRemoveDocumentRow = (index: number) => {
        setFormData(prev => {
            const currentRows = [...(prev.documents || [])];
            currentRows.splice(index, 1);
            return {
                ...prev,
                documents: currentRows
            };
        });
    };

    const handleDocumentRowChange = (index: number, field: string, value: any) => {
        setFormData(prev => {
            const currentRows = [...(prev.documents || [])];
            currentRows[index] = { ...currentRows[index], [field]: value };
            return {
                ...prev,
                documents: currentRows
            };
        });
    };

    const renderDocumentsTable = () => {
        const rows = formData.documents || [];

        return (
            <Box sx={{ mt: 3 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 3 }}>
                    <Typography variant="h6" sx={{ color: 'primary.main' }}>Documents</Typography>
                    <Button
                        size="small"
                        variant="text"
                        startIcon={<Iconify icon="solar:add-circle-bold" />}
                        onClick={handleAddDocumentRow}
                        sx={{
                            color: COMMON_COLORS.emerald.main,
                            fontWeight: 700,
                            '&:hover': {
                                bgcolor: alpha(COMMON_COLORS.emerald.main, 0.08),
                                color: COMMON_COLORS.emerald.dark,
                            }
                        }}
                    >
                        Add Document
                    </Button>
                </Box>
                <TableContainer sx={{
                    border: (theme) => `1px solid ${alpha(theme.palette.grey[500], 0.2)}`,
                    borderRadius: 1.25,
                    overflow: 'hidden',
                    bgcolor: 'background.paper',
                    boxShadow: (theme) => theme.customShadows.z1
                }}>
                    <Table size="small">
                        <TableHead>
                            <TableRow>
                                <TableCell sx={{ py: 1.5, bgcolor: COMMON_COLORS.emerald.main, color: 'common.white', fontWeight: 700, width: '30%' }}>
                                    Title *
                                </TableCell>
                                <TableCell sx={{ py: 1.5, bgcolor: COMMON_COLORS.emerald.main, color: 'common.white', fontWeight: 700, width: '30%' }}>
                                    Attachment *
                                </TableCell>
                                <TableCell sx={{ py: 1.5, bgcolor: COMMON_COLORS.emerald.main, color: 'common.white', fontWeight: 700, width: '35%' }}>
                                    Description
                                </TableCell>
                                <TableCell width={48} sx={{ py: 1.5, bgcolor: COMMON_COLORS.emerald.main }} />
                            </TableRow>
                        </TableHead>
                        <TableBody>
                            {rows.map((row: any, index: number) => (
                                <TableRow key={index} sx={{ borderBottom: (theme) => `1px solid ${alpha(theme.palette.grey[500], 0.1)}` }}>
                                    <TableCell sx={{ py: 1 }}>
                                        <TextField
                                            fullWidth
                                            size="small"
                                            variant="standard"
                                            placeholder="Enter title"
                                            value={row.title || ''}
                                            onChange={(e) => handleDocumentRowChange(index, 'title', e.target.value)}
                                            InputProps={{ disableUnderline: true, sx: { typography: 'body2' } }}
                                        />
                                    </TableCell>
                                    <TableCell
                                        sx={{
                                            py: 1,
                                            cursor: 'pointer',
                                            transition: (theme) => theme.transitions.create('background-color'),
                                            '&:hover': { bgcolor: (theme) => alpha(theme.palette.primary.main, 0.04) }
                                        }}
                                    >
                                        <Box component="label" sx={{ display: 'flex', alignItems: 'center', width: '100%', cursor: 'pointer' }}>
                                            <input
                                                type="file"
                                                accept=".pdf,.doc,.docx,.xls,.xlsx,.csv,.jpg,.jpeg,.png"
                                                hidden
                                                onChange={(e) => {
                                                    const file = e.target.files?.[0];
                                                    if (file) {
                                                        const FORBIDDEN_DOC_EXTS = ['.mp3', '.wav', '.aac', '.m4a', '.ogg', '.wma', '.flac', '.mp4', '.mkv', '.avi', '.mov', '.flv', '.wmv', '.webm', '.gif'];
                                                        const fileExt = file.name ? `.${file.name.split('.').pop()?.toLowerCase()}` : '';
                                                        const isForbidden =
                                                            FORBIDDEN_DOC_EXTS.includes(fileExt) ||
                                                            file.type.startsWith('audio/') ||
                                                            file.type.startsWith('video/') ||
                                                            file.type === 'image/gif';

                                                        if (isForbidden) {
                                                            setSnackbar({
                                                                open: true,
                                                                message: 'Audio, video, and GIF files are not allowed. Please upload documents (PDF, Word, Excel) or images (JPG, PNG).',
                                                                severity: 'error',
                                                            });
                                                            e.target.value = '';
                                                            return;
                                                        }

                                                        handleDocumentRowChange(index, 'pendingFile', file);
                                                        if (!row.title) {
                                                            handleDocumentRowChange(index, 'title', file.name.split('.')[0]);
                                                        }
                                                    }
                                                }}
                                            />
                                            <Stack direction="row" spacing={1} alignItems="center" sx={{ flexGrow: 1, minWidth: 0 }}>
                                                <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                                                    {row.attachment || row.pendingFile ? (
                                                        <Typography
                                                            variant="body2"
                                                            noWrap
                                                            sx={{
                                                                color: 'primary.main',
                                                                fontWeight: 600,
                                                                textDecoration: 'underline'
                                                            }}
                                                            onClick={(e) => {
                                                                e.preventDefault();
                                                                e.stopPropagation();
                                                                if (row.attachment) {
                                                                    window.open(row.attachment);
                                                                } else if (row.pendingFile) {
                                                                    const url = URL.createObjectURL(row.pendingFile);
                                                                    window.open(url);
                                                                }
                                                            }}
                                                        >
                                                            {row.attachment ? row.attachment.split('/').pop() : row.pendingFile.name}
                                                        </Typography>
                                                    ) : (
                                                        <Typography variant="body2" color="text.disabled">Click to select file</Typography>
                                                    )}
                                                </Box>
                                                {(row.attachment || row.pendingFile) ? (
                                                    <IconButton
                                                        size="small"
                                                        onClick={(e) => {
                                                            e.preventDefault();
                                                            e.stopPropagation();
                                                            handleDocumentRowChange(index, 'attachment', '');
                                                            handleDocumentRowChange(index, 'pendingFile', null);
                                                        }}
                                                        sx={{ color: 'error.main', p: 0.5 }}
                                                    >
                                                        <Iconify icon="solar:close-circle-bold" width={16} />
                                                    </IconButton>
                                                ) : (
                                                    <Iconify icon="solar:upload-minimalistic-bold" width={18} sx={{ color: 'text.disabled' }} />
                                                )}
                                            </Stack>
                                        </Box>
                                    </TableCell>
                                    <TableCell sx={{ py: 1 }}>
                                        <TextField
                                            fullWidth
                                            size="small"
                                            variant="standard"
                                            placeholder="Enter description"
                                            value={row.description || ''}
                                            onChange={(e) => handleDocumentRowChange(index, 'description', e.target.value)}
                                            InputProps={{ disableUnderline: true, sx: { typography: 'body2' } }}
                                        />
                                    </TableCell>
                                    <TableCell align="center">
                                        <IconButton size="small" onClick={() => handleRemoveDocumentRow(index)} sx={{ color: 'text.disabled', '&:hover': { color: 'error.main' } }}>
                                            <Iconify icon="solar:trash-bin-trash-bold" width={18} />
                                        </IconButton>
                                    </TableCell>
                                </TableRow>
                            ))}
                            {rows.length === 0 && (
                                <TableRow>
                                    <TableCell colSpan={4} align="center" sx={{ py: 3, typography: 'body2', color: 'text.disabled' }}>
                                        No documents added
                                    </TableCell>
                                </TableRow>
                            )}
                        </TableBody>
                    </Table>
                </TableContainer>
            </Box>
        );
    };

    const sortOptions = [
        { value: 'id_asc', label: 'Employee ID: A to Z' },
        { value: 'id_desc', label: 'Employee ID: Z to A' },
        { value: 'newest', label: 'Newest First' },
        { value: 'oldest', label: 'Oldest First' },
        { value: 'name_asc', label: 'Name: A to Z' },
        { value: 'name_desc', label: 'Name: Z to A' },
    ];

    const getSortByValue = () => {
        if (orderBy === 'name') {
            return order === 'asc' ? 'id_asc' : 'id_desc';
        }
        if (orderBy === 'modified') {
            return order === 'desc' ? 'newest' : 'oldest';
        }
        if (orderBy === 'employee_name') {
            return order === 'asc' ? 'name_asc' : 'name_desc';
        }
        return 'id_asc';
    };

    const handleSortChange = (value: string) => {
        if (value === 'id_asc') {
            setOrderBy('name');
            setOrder('asc');
        } else if (value === 'id_desc') {
            setOrderBy('name');
            setOrder('desc');
        } else if (value === 'newest') {
            setOrderBy('modified');
            setOrder('desc');
        } else if (value === 'oldest') {
            setOrderBy('modified');
            setOrder('asc');
        } else if (value === 'name_asc') {
            setOrderBy('employee_name');
            setOrder('asc');
        } else if (value === 'name_desc') {
            setOrderBy('employee_name');
            setOrder('desc');
        }
    };

    return (
        <DashboardContent maxWidth={false} sx={{ mt: 2 }}>
            <Box sx={{ mb: 5, display: 'flex', alignItems: 'center' }}>
                <Typography variant="h4" sx={{ flexGrow: 1 }}>
                    Employees
                </Typography>

                <Stack direction="row" spacing={1.5}>
                    {canImportEmployee && (
                        <Button
                            variant="outlined"
                            startIcon={<Iconify icon="solar:import-bold-duotone" />}
                            onClick={() => setOpenImport(true)}
                            sx={{
                                color: COMMON_COLORS.emerald.main,
                                borderColor: COMMON_COLORS.emerald.main,
                                '&:hover': {
                                    borderColor: COMMON_COLORS.emerald.dark,
                                    bgcolor: alpha(COMMON_COLORS.emerald.main, 0.08),
                                },
                            }}
                        >
                            Import
                        </Button>
                    )}

                    {canCreateEmployee && (
                        <Button
                            variant="contained"
                            startIcon={<Iconify icon="mingcute:add-line" />}
                            onClick={handleOpenCreate}
                            sx={{
                                bgcolor: COMMON_COLORS.primaryButton.bg,
                                color: COMMON_COLORS.primaryButton.color,
                                '&:hover': { bgcolor: COMMON_COLORS.primaryButton.hoverBg },
                            }}
                        >
                            New Employee
                        </Button>
                    )}
                </Stack>
            </Box>

            <Card>
                <EmployeeTableToolbar
                    numSelected={selected.length}
                    filterName={filterName}
                    onFilterName={(e: React.ChangeEvent<HTMLInputElement>) => {
                        setFilterName(e.target.value);
                        setPage(0);
                    }}
                    onDelete={handleBulkDelete}
                    searchPlaceholder="Search employees by name, Employee ID..."
                    sortOptions={sortOptions}
                    sortBy={getSortByValue()}
                    onSortChange={handleSortChange}
                    onOpenFilter={() => setOpenFilters(true)}
                    canReset={canReset}
                    filterCount={activeFilterCount}
                />



                <Scrollbar>
                    <TableContainer sx={{ overflow: 'unset' }}>
                        <Table sx={{ minWidth: 960, borderCollapse: 'collapse' }}>
                            <EmployeeTableHead
                                order={order}
                                orderBy={orderBy}
                                rowCount={total}
                                numSelected={selected.length}
                                onSelectAllRows={(checked: boolean) => handleSelectAllRows(checked)}
                                hideCheckbox
                                showIndex
                                headLabel={[
                                    { id: 'employee_name', label: 'Name', minWidth: 160 },
                                    { id: 'employee_type', label: 'Employee Type', minWidth: 130 },
                                    { id: 'skill', label: 'Skill', minWidth: 120 },
                                    { id: 'department', label: 'Department', minWidth: 120 },
                                    { id: 'designation', label: 'Designation', minWidth: 120 },
                                    { id: 'status', label: 'Status', minWidth: 100 },
                                    { id: 'face_enrolled', label: 'Face Biometrics', minWidth: 130 },
                                    { id: '', label: 'Actions', align: 'right' },
                                ]}
                            />

                            <TableBody>
                                {loading ? (
                                    <TableRow>
                                        <TableCell colSpan={9} align="center" sx={{ py: 10 }}>
                                            <CircularProgress sx={{ color: '#059669' }} />
                                        </TableCell>
                                    </TableRow>
                                ) : (
                                    <>
                                        {data.map((row, index) => (
                                            <EmployeeTableRow
                                                key={row.name}
                                                index={page * rowsPerPage + index}
                                                hideCheckbox
                                                row={{
                                                    id: row.name,
                                                    employeeId: row.employee_id,
                                                    name: row.employee_name,
                                                    employeeType: row.employee_type,
                                                    skill: row.skill,
                                                    skillLevel: row.skill_level,
                                                    department: row.department,
                                                    designation: row.designation,
                                                    status: row.status,
                                                    faceEnrolled: row.face_enrolled,
                                                }}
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
                                                <TableCell colSpan={9}>
                                                    <EmptyContent
                                                        title="No employees found"
                                                        description="Click 'New Employee' to add your first team member."
                                                        icon="solar:users-group-rounded-bold-duotone"
                                                        sx={{ py: 5 }}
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
                    onPageChange={onChangePage}
                    rowsPerPageOptions={[10, 25, 50]}
                    onRowsPerPageChange={onChangeRowsPerPage}
                />
            </Card>

            {/* CREATE/EDIT DIALOG */}
            <Dialog open={openCreate} onClose={handleCloseCreate} fullWidth maxWidth="lg" PaperProps={{ sx: { borderRadius: 2, boxShadow: (themeVar) => themeVar.customShadows.z24, } }}>
                <DialogTitle sx={{ m: 0, p: 2, px: 3, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    {currentEmployeeId ? 'Edit Employee' : 'New Employee'}
                    <IconButton onClick={handleCloseCreate} sx={{ color: (theme) => theme.palette.grey[500] }}>
                        <Iconify icon="mingcute:close-line" />
                    </IconButton>
                </DialogTitle>

                <DialogContent dividers sx={{ p: 0 }}>
                    <Tabs
                        value={currentTab}
                        onChange={(e, newValue) => setCurrentTab(newValue)}
                        sx={{
                            px: 4,
                            bgcolor: 'transparent',
                            borderBottom: (theme) => `1px solid ${theme.palette.divider}`,
                            '& .MuiTabs-indicator': {
                                height: 3,
                                borderRadius: '3px 3px 0 0',
                                bgcolor: COMMON_COLORS.emerald.main,
                            },
                            '& .MuiTab-root': {
                                py: 2,
                                minHeight: 48,
                                fontWeight: 700,
                                fontSize: '0.875rem',
                                color: 'text.secondary',
                                '&.Mui-selected': {
                                    color: COMMON_COLORS.emerald.main,
                                },
                                '& .MuiTab-iconWrapper': {
                                    mr: '10px !important',
                                }
                            }
                        }}
                    >
                        <Tab
                            label="Employee Info"
                            icon={<LuUserCheck size={20} />}
                            iconPosition="start"
                        />
                        <Tab
                            label="Salary Info"
                            icon={<TbMoneybagPlus size={20} />}
                            iconPosition="start"
                        />
                        <Tab
                            label="Documents"
                            icon={<GrDocumentLocked size={20} />}
                            iconPosition="start"
                        />
                        <Tab
                            label="Face Biometrics"
                            icon={<Iconify icon={"solar:face-scan-circle-bold" as any} width={20} />}
                            iconPosition="start"
                        />
                    </Tabs>

                    <LocalizationProvider dateAdapter={AdapterDayjs}>
                        <Box sx={{ p: 4, pt: 3 }}>
                            {currentTab === 0 && (
                                <Box>
                                    {/* Section 1: Personal Information */}
                                    <>
                                        <Typography variant="h6" sx={{ mb: 3, color: 'primary.main' }}>Personal Information</Typography>
                                        <Box display="grid" gridTemplateColumns={{ xs: '1fr', sm: '1fr 1fr' }} gap={3} sx={{ mb: 4 }}>
                                            <Box data-field="employee_id">
                                                <TextField
                                                    fullWidth
                                                    label="Employee ID *"
                                                    name="employee_id"
                                                    value={formData.name || formData.employee_id || ''}
                                                    onChange={(e) => {
                                                        const val = e.target.value.trim();
                                                        handleInputChange('name', val);
                                                        handleInputChange('employee_id', val);
                                                        if (formErrors.name || formErrors.employee_id) {
                                                            setFormErrors((prev) => {
                                                                const copy = { ...prev };
                                                                delete copy.name;
                                                                delete copy.employee_id;
                                                                return copy;
                                                            });
                                                        }
                                                    }}
                                                    onBlur={async () => {
                                                        const val = (formData.name || formData.employee_id || '').trim();
                                                        if (!val) {
                                                            setFormErrors((prev) => ({ ...prev, employee_id: 'Employee ID is required' }));
                                                            return;
                                                        }
                                                        const check = await checkEmployeeIdAvailable(val, currentEmployeeId);
                                                        if (!check.available) {
                                                            setFormErrors((prev) => ({ ...prev, employee_id: check.message }));
                                                        }
                                                    }}
                                                    placeholder="e.g. SDB111111, BEPL111111"
                                                    InputLabelProps={{ shrink: true }}
                                                    error={!!formErrors.name || !!formErrors.employee_id}
                                                    helperText={formErrors.employee_id || formErrors.name || "Enter custom Employee ID or keep the generated series ID"}
                                                />
                                            </Box>
                                            {renderField('employee_name', 'Employee Name', 'text', [], {}, true)}
                                            {renderField('father_husband_name', 'Father/Husband Name')}
                                            {renderField('email', 'Email')}
                                            {renderField('personal_email', 'Personal Email')}
                                            {renderField('phone', 'Personal Phone Number', 'phone')}
                                            {renderField('office_phone_number', 'Office Phone', 'phone')}
                                            {renderField('dob', 'Date of Birth', 'date')}
                                            {renderField('blood_group', 'Blood Group', 'link', fieldOptions['blood_group'] || [])}
                                            {renderField('sex', 'Gender', 'select', ['Male', 'Female', 'Other'])}
                                            {renderField('marital_status', 'Marital Status', 'select', ['Single', 'Married', 'Other'])}
                                            {renderField('qualification', 'Qualification', 'link', fieldOptions['qualification'] || [])}
                                            {renderField('aadhar_number', 'Aadhar Number', 'text', [], {
                                                placeholder: 'Enter 12-digit Aadhar Number',
                                                onBlur: () => handleIdentityFieldBlur('aadhar_number'),
                                            })}
                                            {renderField('country', 'Country', 'autocomplete', fieldOptions['country'] || [])}
                                            {renderField('state', 'State', 'autocomplete', stateOptions)}
                                            {renderField('city', 'City', 'autocomplete', cityOptions)}
                                            {renderField('full_address', 'Full Address', 'text', [], { multiline: true, rows: 2, sx: { gridColumn: { sm: 'span 2' } } })}
                                            {renderField('profile_picture', 'Profile Picture', 'file')}
                                        </Box>
                                    </>

                                    {/* Section 2: Employment Details */}
                                    <>
                                        <Typography variant="h6" sx={{ mb: 3, color: 'primary.main' }}>Employment Details</Typography>
                                        <Box display="grid" gridTemplateColumns={{ xs: '1fr', sm: '1fr 1fr' }} gap={3} sx={{ mb: 4 }}>
                                            {renderField('department', 'Department', 'link', fieldOptions['department'] || [])}
                                            {renderField('designation', 'Designation', 'link', fieldOptions['designation'] || [])}
                                            {renderField('employee_type', 'Employee Type', 'link', fieldOptions['employee_type'] || [], {}, true)}
                                            {(String(formData.employee_type || '').toLowerCase().includes('security') || String(formData.department || '').toLowerCase().includes('security')) && renderField('weekly_off', 'Weekly Off', 'select', ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'])}
                                            <Box
                                                display="grid"
                                                gridTemplateColumns={formData.skill ? '1fr 1fr' : '1fr'}
                                                gap={1.5}
                                            >
                                                {renderField('skill', 'Skill', 'link', fieldOptions['skill'] || [])}
                                                {formData.skill && renderField('skill_level', 'Skill Level', 'autocomplete', skillLevels)}
                                            </Box>
                                            {renderField('production_type', 'Production Type', 'select', ['Production', 'Non Production'])}
                                            {renderField('line_order', 'Line', 'link', fieldOptions['line_order'] || [])}
                                            {formData.line_order && renderField('line_status', 'Line Status', 'link', fieldOptions['line_status'] || [])}
                                            {renderField('shift', 'Shift', 'link', fieldOptions['shift'] || [])}
                                            {renderField('bus_travel_route', 'Bus - Travel Route', 'link', fieldOptions['bus_travel_route'] || [])}
                                            {formData.bus_travel_route && renderField('bus_route_point', 'Bus Route Point', 'autocomplete', busRoutePoints, {}, true)}
                                            {renderField('date_of_joining', 'Joining Date', 'date', [], {}, true)}
                                            {renderField('user', 'User Login (Email)', 'autocomplete', fieldOptions['user'] || [], {}, false)}
                                            {renderField('status', 'Status', 'select', ['Active', 'Inactive', 'Left'], {}, true)}
                                            {(formData.status === 'Inactive' || formData.status === 'Left') && renderField('date_of_leaving', 'Date of Leaving (DOL)', 'date', [], {}, true)}
                                            {renderField('skip_probation', 'Skip Probation', 'checkbox')}
                                        </Box>
                                    </>

                                    {/* Section 3: Financial & Bank Details */}
                                    <>
                                        <Typography variant="h6" sx={{ mb: 3, color: 'primary.main' }}>Financial & Bank Details</Typography>
                                        <Box display="grid" gridTemplateColumns={{ xs: '1fr', sm: '1fr 1fr' }} gap={3} sx={{ mb: 4 }}>
                                            {renderField('bank_account', 'Bank Account', 'autocomplete', fieldOptions['bank_account'] || [])}
                                            {renderField('pf_number', 'PF Number', 'text', [], {
                                                onBlur: () => handleIdentityFieldBlur('pf_number'),
                                            })}
                                            {renderField('uan_number', 'UAN Number', 'text', [], {
                                                placeholder: 'Enter 12-digit UAN Number',
                                                onBlur: () => handleIdentityFieldBlur('uan_number'),
                                            })}
                                            {renderField('esi_no', 'ESI No', 'text', [], {
                                                onBlur: () => handleIdentityFieldBlur('esi_no'),
                                            })}
                                            {renderField('pan_number', 'PAN Number', 'text', [], {
                                                placeholder: 'e.g. ABCDE1234F',
                                                inputProps: { maxLength: 10 },
                                                onBlur: () => handleIdentityFieldBlur('pan_number'),
                                            })}
                                        </Box>
                                    </>
                                </Box>
                            )}

                            {currentTab === 1 && (
                                <Box>
                                    {/* Section 4: Salary & breakdown */}
                                    <Typography variant="h6" sx={{ mb: 3, color: 'primary.main' }}>Salary Details</Typography>

                                    {/* CTC Field - Full Width */}
                                    <Box sx={{ mb: 3 }}>
                                        {renderField('ctc', 'CTC (Yearly)', 'number', [], {}, false)}
                                    </Box>

                                    {/* Two Column Layout: Earnings and Deductions */}
                                    <Box data-field="salary_components">
                                        {formErrors.salary_components && (
                                            <Alert severity="error" sx={{ mb: 2 }}>
                                                {formErrors.salary_components}
                                            </Alert>
                                        )}
                                        <Box display="grid" gridTemplateColumns={{ xs: '1fr', sm: '1fr 1fr' }} gap={3}>
                                            {/* Left Column - Earnings */}
                                            <Box>
                                                {renderSalaryTable('Earning')}
                                            </Box>

                                            {/* Right Column - Deductions */}
                                            <Box>
                                                {renderSalaryTable('Deduction')}
                                            </Box>
                                        </Box>
                                    </Box>

                                    {/* Net Salary Summary */}
                                    <Box sx={{ mt: 4, p: 3, borderRadius: 2, bgcolor: (theme) => alpha(theme.palette.primary.main, 0.05), border: (theme) => `1px dashed ${alpha(theme.palette.primary.main, 0.3)}` }}>
                                        <Stack direction="row" justifyContent="space-between" alignItems="center">
                                            <Box>
                                                <Typography variant="subtitle2" sx={{ color: 'text.secondary' }}>Net Salary (Monthly)</Typography>
                                                <Typography variant="h4" sx={{ color: 'primary.main', fontWeight: 800, display: 'flex', alignItems: 'center' }}>
                                                    <Box component="span" sx={{ fontFamily: "Arial, 'sans-serif'", mr: 1, fontSize: '0.8em' }}>{hrSettings.currency_symbol}</Box>
                                                    {fNumber(totals.net_salary || 0, { locale: hrSettings.default_locale })}
                                                </Typography>
                                            </Box>
                                            <Stack direction="row" spacing={4}>
                                                <Box sx={{ textAlign: 'right' }}>
                                                    <Typography variant="caption" sx={{ color: 'text.secondary' }}>Total Earnings</Typography>
                                                    <Typography variant="subtitle1" sx={{ fontWeight: 700, color: 'success.main', display: 'flex', alignItems: 'center' }}>
                                                        + <Box component="span" sx={{ fontFamily: "Arial, 'sans-serif'", mx: 0.5 }}>{hrSettings.currency_symbol}</Box>
                                                        {fNumber(totals.total_earnings || 0, { locale: hrSettings.default_locale })}
                                                    </Typography>
                                                </Box>
                                                <Box sx={{ textAlign: 'right' }}>
                                                    <Typography variant="caption" sx={{ color: 'text.secondary' }}>Total Deductions</Typography>
                                                    <Typography variant="subtitle1" sx={{ fontWeight: 700, color: 'error.main', display: 'flex', alignItems: 'center' }}>
                                                        - <Box component="span" sx={{ fontFamily: "Arial, 'sans-serif'", mx: 0.5 }}>{hrSettings.currency_symbol}</Box>
                                                        {fNumber(totals.total_deductions || 0, { locale: hrSettings.default_locale })}
                                                    </Typography>
                                                </Box>
                                            </Stack>
                                        </Stack>
                                    </Box>
                                </Box>
                            )}

                            {currentTab === 2 && (
                                <Box data-field="documents">
                                    {formErrors.documents && (
                                        <Alert severity="error" sx={{ mb: 2 }}>
                                            {formErrors.documents}
                                        </Alert>
                                    )}
                                    {renderDocumentsTable()}
                                </Box>
                            )}

                            {currentTab === 3 && (
                                <Box sx={{ py: 1 }}>
                                    {formData.face_enrolled ? (
                                        <Card sx={{ p: 3, borderRadius: 2, border: (t) => `1px solid ${alpha(COMMON_COLORS.emerald.main, 0.3)}`, bgcolor: (t) => alpha(COMMON_COLORS.emerald.main, 0.02) }}>
                                            <Stack spacing={3}>
                                                <Stack direction="row" alignItems="center" justifyContent="space-between" flexWrap="wrap" gap={2}>
                                                    <Stack direction="row" alignItems="center" spacing={1.5}>
                                                        <Box
                                                            sx={{
                                                                width: 40,
                                                                height: 40,
                                                                borderRadius: '10px',
                                                                bgcolor: alpha(COMMON_COLORS.emerald.main, 0.15),
                                                                color: COMMON_COLORS.emerald.main,
                                                                display: 'flex',
                                                                alignItems: 'center',
                                                                justifyContent: 'center',
                                                            }}
                                                        >
                                                            <Iconify icon={"solar:shield-check-bold" as any} width={24} />
                                                        </Box>
                                                        <Box>
                                                            <Typography variant="subtitle1" sx={{ fontWeight: 800 }}>
                                                                Face Biometrics Enrolled & Verified
                                                            </Typography>
                                                            <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                                                                Enrolled on: {formData.face_enrolled_at ? dayjs(formData.face_enrolled_at).format('DD MMM YYYY, hh:mm A') : 'Recorded in database'}
                                                            </Typography>
                                                        </Box>
                                                    </Stack>

                                                    <Label color="success" variant="filled" startIcon={<Iconify icon={"solar:check-circle-bold" as any} width={14} />}>
                                                        Kiosk Ready
                                                    </Label>
                                                </Stack>

                                                <Box display="grid" gridTemplateColumns={{ xs: '1fr', sm: '200px 1fr' }} gap={3} alignItems="center">
                                                    <Box sx={{ position: 'relative', width: { xs: 180, sm: 200 }, height: 220, mx: { xs: 'auto', sm: 0 }, borderRadius: 2, overflow: 'hidden', border: (t) => `2px solid ${COMMON_COLORS.emerald.main}`, boxShadow: '0 4px 14px rgba(0,0,0,0.08)' }}>
                                                        <Box
                                                            component="img"
                                                            src={formData.face_enrolled_image || formData.profile_picture || '/assets/placeholder.svg'}
                                                            alt={formData.employee_name}
                                                            sx={{ width: '100%', height: '100%', objectFit: 'cover' }}
                                                        />
                                                        <Box
                                                            sx={{
                                                                position: 'absolute',
                                                                bottom: 0,
                                                                left: 0,
                                                                right: 0,
                                                                py: 0.5,
                                                                textAlign: 'center',
                                                                bgcolor: 'rgba(0,0,0,0.65)',
                                                                color: '#ffffff',
                                                                fontSize: 10,
                                                                fontWeight: 700,
                                                                backdropFilter: 'blur(4px)',
                                                            }}
                                                        >
                                                            Enrolled Reference Photo
                                                        </Box>
                                                    </Box>

                                                    <Stack spacing={1.5}>
                                                        <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                                                            Biometric Verification Status
                                                        </Typography>

                                                        <Stack spacing={1}>
                                                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, typography: 'body2', color: 'text.secondary' }}>
                                                                <Iconify icon={"solar:check-circle-bold" as any} width={16} sx={{ color: COMMON_COLORS.emerald.main }} />
                                                                128-D facial vector embedding generated and stored
                                                            </Box>
                                                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, typography: 'body2', color: 'text.secondary' }}>
                                                                <Iconify icon={"solar:check-circle-bold" as any} width={16} sx={{ color: COMMON_COLORS.emerald.main }} />
                                                                Live kiosk matching enabled for line changes & attendance
                                                            </Box>
                                                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, typography: 'body2', color: 'text.secondary' }}>
                                                                <Iconify icon={"solar:check-circle-bold" as any} width={16} sx={{ color: COMMON_COLORS.emerald.main }} />
                                                                Biometric identifier: {currentEmployeeId}
                                                            </Box>
                                                        </Stack>

                                                        <Stack direction="row" spacing={1.5} sx={{ pt: 2 }} flexWrap="wrap">
                                                            <Button
                                                                variant="contained"
                                                                size="small"
                                                                startIcon={<Iconify icon={"solar:camera-bold" as any} />}
                                                                onClick={() =>
                                                                    setEnrollModal({
                                                                        open: true,
                                                                        employeeId: currentEmployeeId || formData.employee_id || '',
                                                                        employeeName: formData.employee_name || '',
                                                                        department: formData.department,
                                                                        designation: formData.designation,
                                                                        currentPhoto: formData.face_enrolled_image || formData.profile_picture,
                                                                    })
                                                                }
                                                                sx={{
                                                                    bgcolor: COMMON_COLORS.emerald.main,
                                                                    color: '#ffffff',
                                                                    borderRadius: 1.5,
                                                                    fontWeight: 700,
                                                                    '&:hover': { bgcolor: COMMON_COLORS.emerald.dark },
                                                                }}
                                                            >
                                                                Re-enroll Face Photo
                                                            </Button>

                                                            <Button
                                                                variant="outlined"
                                                                size="small"
                                                                color="error"
                                                                startIcon={<Iconify icon={"solar:trash-bin-trash-bold" as any} />}
                                                                onClick={handleClearBiometrics}
                                                                sx={{ borderRadius: 1.5, fontWeight: 700 }}
                                                            >
                                                                Remove Biometrics
                                                            </Button>
                                                        </Stack>
                                                    </Stack>
                                                </Box>
                                            </Stack>
                                        </Card>
                                    ) : (
                                        <Card sx={{ p: 4, textAlign: 'center', borderRadius: 2, bgcolor: (t) => alpha(t.palette.grey[500], 0.04), border: (t) => `1px solid ${alpha(t.palette.grey[500], 0.16)}` }}>
                                            <Box
                                                sx={{
                                                    width: 64,
                                                    height: 64,
                                                    borderRadius: '50%',
                                                    bgcolor: alpha(COMMON_COLORS.emerald.main, 0.12),
                                                    color: COMMON_COLORS.emerald.main,
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'center',
                                                    mx: 'auto',
                                                    mb: 2,
                                                }}
                                            >
                                                <Iconify icon={"solar:face-scan-circle-bold" as any} width={34} />
                                            </Box>
                                            <Typography variant="h6" sx={{ fontWeight: 800, mb: 1 }}>
                                                Biometrics Not Enrolled
                                            </Typography>
                                            <Typography variant="body2" sx={{ color: 'text.secondary', maxWidth: 480, mx: 'auto', mb: 3 }}>
                                                This employee does not have facial recognition biometrics on file yet. Enrolling their face allows automated hands-free worker line reassignments at the Face Line Change Kiosk.
                                            </Typography>
                                            <Button
                                                variant="contained"
                                                startIcon={<Iconify icon={"solar:face-scan-circle-bold" as any} />}
                                                onClick={() =>
                                                    setEnrollModal({
                                                        open: true,
                                                        employeeId: currentEmployeeId || formData.employee_id || '',
                                                        employeeName: formData.employee_name || '',
                                                        department: formData.department,
                                                        designation: formData.designation,
                                                        currentPhoto: formData.profile_picture,
                                                    })
                                                }
                                                sx={{
                                                    bgcolor: COMMON_COLORS.emerald.main,
                                                    color: '#ffffff',
                                                    fontWeight: 700,
                                                    px: 3,
                                                    py: 1,
                                                    borderRadius: 2,
                                                    boxShadow: (t) => `0 4px 14px ${alpha(COMMON_COLORS.emerald.main, 0.35)}`,
                                                    '&:hover': { bgcolor: COMMON_COLORS.emerald.dark },
                                                }}
                                            >
                                                Enroll Face Biometrics Now
                                            </Button>
                                        </Card>
                                    )}
                                </Box>
                            )}
                        </Box>
                    </LocalizationProvider>
                </DialogContent>


                <DialogActions sx={{ px: 4, py: 2 }}>
                    <LoadingButton
                        variant="contained"
                        onClick={handleCreate}
                        loading={creating}
                        sx={{ bgcolor: COMMON_COLORS.emerald.main, color: 'common.white', '&:hover': { bgcolor: COMMON_COLORS.emerald.dark } }}
                    >
                        {currentEmployeeId ? 'Update Employee' : 'Create Employee'}
                    </LoadingButton>
                </DialogActions>
            </Dialog>

            <ConfirmDialog
                open={confirmDelete.open}
                onClose={() => {
                    if (!deleting) {
                        setConfirmDelete({ open: false, id: null });
                    }
                }}
                isLoading={deleting}
                title="Confirm Delete"
                content="Are you sure you want to delete this employee?"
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

            <EmployeeLineChangeConfirmDialog
                open={openLineChangeConfirm}
                onClose={() => setOpenLineChangeConfirm(false)}
                onConfirm={handleConfirmLineChange}
                loading={confirmLineLoading}
                employee={{
                    id: currentEmployeeId || formData.employee_id || '',
                    name: formData.employee_name || '',
                    department: formData.department,
                    designation: formData.designation,
                }}
                defaultLine={originalEmployeeLine}
                newLine={formData.line_order}
                existingHistory={employeeLineHistory}
                onDeleteHistoryItem={handleDeleteLineHistoryItem}
            />

            <EmployeeShiftChangeConfirmDialog
                open={openShiftChangeConfirm}
                onClose={() => setOpenShiftChangeConfirm(false)}
                onConfirm={handleConfirmShiftChange}
                loading={confirmShiftLoading}
                employee={{
                    id: currentEmployeeId || formData.employee_id || '',
                    name: formData.employee_name || '',
                    department: formData.department,
                    designation: formData.designation,
                }}
                defaultShift={originalEmployeeShift}
                newShift={formData.shift}
                existingHistory={employeeShiftHistory}
                onDeleteHistoryItem={handleDeleteShiftHistoryItem}
            />

            {enrollModal.open && (
                <EmployeeFaceEnrollmentDialog
                    open={enrollModal.open}
                    onClose={() => setEnrollModal((prev) => ({ ...prev, open: false }))}
                    employeeId={enrollModal.employeeId}
                    employeeName={enrollModal.employeeName}
                    department={enrollModal.department}
                    designation={enrollModal.designation}
                    currentPhoto={enrollModal.currentPhoto}
                    saveImmediately={false}
                    onSuccess={(res) => {
                        if (!currentEmployeeId || currentEmployeeId === enrollModal.employeeId) {
                            setFormData((prev) => ({
                                ...prev,
                                face_enrolled: 1,
                                face_enrolled_image: res.face_enrolled_image || prev.face_enrolled_image,
                                face_enrolled_at: res.face_enrolled_at || dayjs().format('YYYY-MM-DD HH:mm:ss'),
                                face_descriptor: res.face_descriptor || prev.face_descriptor,
                                face_3d_landmarks: res.face_3d_landmarks || prev.face_3d_landmarks,
                                _faceBiometricsPendingSave: true,
                                _faceBiometricsPendingClear: false,
                            }));
                        }
                        setSnackbar({
                            open: true,
                            message: currentEmployeeId
                                ? 'Face biometrics captured! Click "Update Employee" to save changes.'
                                : 'Face biometrics captured! Click "Create Employee" to save employee & biometrics.',
                            severity: 'success',
                        });
                    }}
                />
            )}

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

            <EmployeeDetailsDialog
                open={openDetails}
                onClose={handleCloseDetails}
                employeeId={detailsId}
            />

            <EmployeeImportDialog
                open={openImport}
                onClose={() => setOpenImport(false)}
                onSuccess={refetch}
            />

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

            <EmployeeTableFiltersDrawer
                open={openFilters}
                onOpen={() => setOpenFilters(true)}
                onClose={() => setOpenFilters(false)}
                filters={filters}
                onFilters={handleFilters}
                canReset={canReset}
                onResetFilters={handleResetFilters}
                departmentOptions={fieldOptions['department'] || []}
                designationOptions={fieldOptions['designation'] || []}
                employeeTypeOptions={fieldOptions['employee_type'] || []}
                skillOptions={fieldOptions['skill'] || []}
                lineOptions={fieldOptions['line_order'] || []}
                shiftOptions={fieldOptions['shift'] || []}
            />

            <DepartmentDialog
                open={openDepartmentCreate}
                onClose={() => setOpenDepartmentCreate(false)}
                onSuccess={() => { }}
                onCreated={async (newDepartment) => {
                    handleInputChange('department', newDepartment);
                    try {
                        const freshOptions = await getDoctypeList('Department', ['name', 'department_name', 'status'], { status: 'Active' });
                        setFieldOptions(prev => ({
                            ...prev,
                            department: freshOptions
                        }));
                    } catch (err) {
                        console.error('Failed to re-fetch department options:', err);
                    }
                    setSnackbar({ open: true, message: 'Department created successfully', severity: 'success' });
                }}
            />

            <BloodGroupDialog
                open={openBloodGroupCreate}
                onClose={() => setOpenBloodGroupCreate(false)}
                initialName={bloodGroupSearch}
                onSuccess={() => { }}
                onCreated={async (newBloodGroup) => {
                    setFieldOptions(prev => {
                        const existing = prev['blood_group'] || [];
                        const exists = existing.some((opt: any) => (typeof opt === 'string' ? opt : (opt.blood_group || opt.name)) === newBloodGroup);
                        if (exists) return prev;
                        return {
                            ...prev,
                            blood_group: [...existing, { name: newBloodGroup, blood_group: newBloodGroup }]
                        };
                    });
                    handleInputChange('blood_group', newBloodGroup);
                    try {
                        const freshOptions = await getDoctypeList('Blood Group', ['name', 'blood_group']);
                        setFieldOptions(prev => ({
                            ...prev,
                            blood_group: freshOptions
                        }));
                    } catch (err) {
                        console.error('Failed to re-fetch blood group options:', err);
                    }
                    setSnackbar({ open: true, message: 'Blood Group created successfully', severity: 'success' });
                }}
            />

            <QualificationCreateDialog
                open={openQualificationCreate}
                onClose={() => setOpenQualificationCreate(false)}
                currentQualificationName={qualificationSearch}
                onCreate={async (newQualification) => {
                    // Optimistically add to options and set value
                    setFieldOptions(prev => {
                        const existing = prev['qualification'] || [];
                        const exists = existing.some((opt: any) => (typeof opt === 'string' ? opt : (opt.qualification || opt.name)) === newQualification);
                        if (exists) return prev;
                        return {
                            ...prev,
                            qualification: [...existing, { name: newQualification, qualification: newQualification }]
                        };
                    });

                    // Update form data with newly created qualification
                    handleInputChange('qualification', newQualification);

                    // Re-fetch Qualification options from backend
                    try {
                        const freshOptions = await getDoctypeList('Qualification', ['name', 'qualification']);
                        setFieldOptions(prev => ({
                            ...prev,
                            qualification: freshOptions
                        }));
                    } catch (err) {
                        console.error('Failed to re-fetch qualification options:', err);
                    }

                    setSnackbar({ open: true, message: 'Qualification created successfully', severity: 'success' });
                }}
            />

            <DesignationDialog
                open={openDesignationCreate}
                onClose={() => setOpenDesignationCreate(false)}
                initialName={designationSearch}
                onSuccess={() => { }}
                onCreated={async (newDesignation) => {
                    setFieldOptions(prev => {
                        const existing = prev['designation'] || [];
                        const exists = existing.some((opt: any) => (typeof opt === 'string' ? opt : (opt.designation_name || opt.name)) === newDesignation);
                        if (exists) return prev;
                        return {
                            ...prev,
                            designation: [...existing, { name: newDesignation, designation_name: newDesignation }]
                        };
                    });
                    handleInputChange('designation', newDesignation);
                    try {
                        const freshOptions = await getDoctypeList('Designation', ['name', 'designation_name', 'status'], { status: 'Active' });
                        setFieldOptions(prev => ({
                            ...prev,
                            designation: freshOptions
                        }));
                    } catch (err) {
                        console.error('Failed to re-fetch designation options:', err);
                    }
                    setSnackbar({ open: true, message: 'Designation created successfully', severity: 'success' });
                }}
            />

            <LineOrderDialog
                open={openLineOrderCreate}
                onClose={() => setOpenLineOrderCreate(false)}
                initialName={lineOrderSearch}
                onSuccess={() => { }}
                onCreated={async (newLineOrder) => {
                    setFieldOptions(prev => {
                        const existing = prev['line_order'] || [];
                        const exists = existing.some((opt: any) => (typeof opt === 'string' ? opt : (opt.line_name || opt.name)) === newLineOrder);
                        if (exists) return prev;
                        return {
                            ...prev,
                            line_order: [...existing, { name: newLineOrder, line_name: newLineOrder }]
                        };
                    });
                    handleInputChange('line_order', newLineOrder);
                    try {
                        const freshOptions = await getDoctypeList('Line Order', ['name', 'line_name', 'status'], { status: 'Active' });
                        setFieldOptions(prev => ({
                            ...prev,
                            line_order: freshOptions
                        }));
                    } catch (err) {
                        console.error('Failed to re-fetch line order options:', err);
                    }
                    setSnackbar({ open: true, message: 'Line Order created successfully', severity: 'success' });
                }}
            />

            <LineStatusDialog
                open={openLineStatusCreate}
                onClose={() => setOpenLineStatusCreate(false)}
                initialName={lineStatusSearch}
                onSuccess={() => { }}
                onCreated={async (newLineStatus) => {
                    setFieldOptions(prev => {
                        const existing = prev['line_status'] || [];
                        const exists = existing.some((opt: any) => (typeof opt === 'string' ? opt : (opt.line_status_name || opt.name)) === newLineStatus);
                        if (exists) return prev;
                        return {
                            ...prev,
                            line_status: [...existing, { name: newLineStatus, line_status_name: newLineStatus }]
                        };
                    });
                    handleInputChange('line_status', newLineStatus);
                    try {
                        const freshOptions = await getDoctypeList('Line Status', ['name', 'line_status_name', 'status'], { status: 'Active' });
                        setFieldOptions(prev => ({
                            ...prev,
                            line_status: freshOptions
                        }));
                    } catch (err) {
                        console.error('Failed to re-fetch line status options:', err);
                    }
                    setSnackbar({ open: true, message: 'Line Status created successfully', severity: 'success' });
                }}
            />

            <ShiftDialog
                open={openShiftCreate}
                onClose={() => setOpenShiftCreate(false)}
                initialName={shiftSearch}
                onSuccess={() => { }}
                onCreated={async (newShift) => {
                    setFieldOptions(prev => {
                        const existing = prev['shift'] || [];
                        const exists = existing.some((opt: any) => (typeof opt === 'string' ? opt : (opt.shift_name || opt.name)) === newShift);
                        if (exists) return prev;
                        return {
                            ...prev,
                            shift: [...existing, { name: newShift, shift_name: newShift }]
                        };
                    });
                    handleInputChange('shift', newShift);
                    try {
                        const freshOptions = await getDoctypeList('Shift', ['name', 'shift_name', 'status'], { status: 'Active' });
                        setFieldOptions(prev => ({
                            ...prev,
                            shift: freshOptions
                        }));
                    } catch (err) {
                        console.error('Failed to re-fetch shift options:', err);
                    }
                    setSnackbar({ open: true, message: 'Shift created successfully', severity: 'success' });
                }}
            />

            <BusTravelRouteDialog
                open={openBusRouteCreate}
                onClose={() => setOpenBusRouteCreate(false)}
                initialName={busRouteSearch}
                onSuccess={() => { }}
                onCreated={async (newRoute) => {
                    setFieldOptions(prev => {
                        const existing = prev['bus_travel_route'] || [];
                        const exists = existing.some((opt: any) => (typeof opt === 'string' ? opt : (opt.route_name || opt.name)) === newRoute);
                        if (exists) return prev;
                        return {
                            ...prev,
                            bus_travel_route: [...existing, { name: newRoute, route_name: newRoute }]
                        };
                    });
                    handleInputChange('bus_travel_route', newRoute);
                    loadBusRoutePoints(newRoute);
                    try {
                        const freshOptions = await getDoctypeList('Bus Travel Route', ['name', 'route_name']);
                        setFieldOptions(prev => ({
                            ...prev,
                            bus_travel_route: freshOptions
                        }));
                    } catch (err) {
                        console.error('Failed to re-fetch bus travel route options:', err);
                    }
                    setSnackbar({ open: true, message: 'Bus Travel Route created successfully', severity: 'success' });
                }}
            />

            <EmployeeTypeDialog
                open={openEmployeeTypeCreate}
                onClose={() => setOpenEmployeeTypeCreate(false)}
                initialName={employeeTypeSearch}
                onSuccess={() => { }}
                onCreated={async (newType) => {
                    setFieldOptions(prev => {
                        const existing = prev['employee_type'] || [];
                        const exists = existing.some((opt: any) => (typeof opt === 'string' ? opt : (opt.employee_type || opt.name)) === newType);
                        if (exists) return prev;
                        return {
                            ...prev,
                            employee_type: [...existing, { name: newType, employee_type: newType }]
                        };
                    });
                    handleInputChange('employee_type', newType);
                    try {
                        const freshOptions = await getDoctypeList('Employee Type', ['name', 'employee_type', 'category_type']);
                        setFieldOptions(prev => ({
                            ...prev,
                            employee_type: freshOptions
                        }));
                    } catch (err) {
                        console.error('Failed to re-fetch employee type options:', err);
                    }
                    setSnackbar({ open: true, message: 'Employee Type created successfully', severity: 'success' });
                }}
            />

            <SkillDialog
                open={openSkillCreate}
                onClose={() => setOpenSkillCreate(false)}
                initialName={skillSearch}
                onSuccess={() => { }}
                onCreated={async (newSkill) => {
                    setFieldOptions(prev => {
                        const existing = prev['skill'] || [];
                        const exists = existing.some((opt: any) => (typeof opt === 'string' ? opt : (opt.skill_name || opt.name)) === newSkill);
                        if (exists) return prev;
                        return {
                            ...prev,
                            skill: [...existing, { name: newSkill, skill_name: newSkill }]
                        };
                    });
                    handleInputChange('skill', newSkill);
                    try {
                        const freshOptions = await getDoctypeList('Skill', ['name', 'skill_name']);
                        setFieldOptions(prev => ({
                            ...prev,
                            skill: freshOptions
                        }));
                    } catch (err) {
                        console.error('Failed to re-fetch skill options:', err);
                    }
                    setSnackbar({ open: true, message: 'Skill created successfully', severity: 'success' });
                }}
            />

            <BankAccountDialog
                open={openBankAccountCreate}
                onClose={() => setOpenBankAccountCreate(false)}
                onSuccess={async (newAccount?: any) => {
                    const accountName = typeof newAccount === 'object' && newAccount?.name
                        ? newAccount.name
                        : (typeof newAccount === 'string' ? newAccount : '');

                    try {
                        await loadBankAccounts('', accountName);
                    } catch (err) {
                        console.error('Failed to re-fetch bank account options:', err);
                    }

                    if (accountName) {
                        handleInputChange('bank_account', accountName);
                        checkEmployeeFieldAvailable('bank_account', accountName, currentEmployeeId).then((check) => {
                            if (!check.valid || !check.available) {
                                setFormErrors((prev) => ({ ...prev, bank_account: check.message }));
                            } else {
                                setFormErrors((prev) => {
                                    const next = { ...prev };
                                    delete next.bank_account;
                                    return next;
                                });
                            }
                        });
                    }

                    setSnackbar({ open: true, message: 'Bank Account created successfully', severity: 'success' });
                }}
            />

            <SalaryComponentFormDialog
                open={openSalaryComponentCreate}
                onClose={() => {
                    setOpenSalaryComponentCreate(false);
                    setSalaryComponentTargetRow(null);
                }}
                onSuccess={handleSalaryComponentCreated}
                initialName={salaryComponentInitialName}
                defaultType={salaryComponentType}
            />
        </DashboardContent>
    );
}
